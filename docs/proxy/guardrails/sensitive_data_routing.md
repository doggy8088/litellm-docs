import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 敏感資料路由 {#sensitive-data-routing}

將包含敏感資料（PII、認證資訊、機密樣式）的請求路由到地端模型，而不是阻擋它們，並讓該工作階段的其餘部分固定在該模型上。

## 運作方式 {#how-it-works}

敏感資料路由會在 LiteLLM 的 pre-call 防護欄與路由回呼中執行：

1. 一個繼承 `CustomGuardrail` 的自訂防護欄，設定了 `on_sensitive_data: "route"` 與 `sensitive_data_route_to_model`，會在 `async_pre_call_hook` 中檢查傳入的請求，並在發現敏感內容時呼叫 `self.handle_sensitive_data_detection(request_data=data)`。
2. 當設定了 `on_sensitive_data: "route"` 且請求包含工作階段 ID 時，LiteLLM 會攔截由此產生的 `SensitiveDataRouteException`，並將請求重新路由到 `sensitive_data_route_to_model`。如果請求上沒有工作階段 ID，LiteLLM 會退回阻擋該請求。
3. 如果設定了 `sticky_session_routing: true`，LiteLLM 會在敏感路由固定儲存區（記憶體與 Redis）中，將該工作階段 ID 固定到 `sensitive_data_route_to_model`，持續 `LITELLM_SENSITIVE_ROUTING_TTL` 秒（預設 `3600`），因此同一工作階段的後續輪次會留在地端模型上。

## 快速入門 {#quick-start}

### 1. 定義自訂防護欄 {#1-define-a-custom-guardrail}

建立一個 Python 模組（例如 `sensitive_router_guardrail.py`），繼承 `CustomGuardrail`，並在比對到敏感資料時呼叫 `self.handle_sensitive_data_detection(request_data=data)`：

```python title="sensitive_router_guardrail.py"
import re
from typing import Any, Literal, Optional, Union

from litellm.caching.caching import DualCache
from litellm.integrations.custom_guardrail import CustomGuardrail
from litellm.proxy._types import UserAPIKeyAuth

SSN_RE = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")


class SensitiveRouterGuardrail(CustomGuardrail):
    async def async_pre_call_hook(
        self,
        user_api_key_dict: UserAPIKeyAuth,
        cache: DualCache,
        data: dict,
        call_type: Literal[
            "completion",
            "text_completion",
            "embeddings",
            "image_generation",
            "moderation",
            "audio_transcription",
            "pass_through_endpoint",
            "rerank",
            "mcp_call",
            "anthropic_messages",
        ],
    ) -> Optional[Union[Exception, str, dict]]:
        messages = data.get("messages") or []
        for msg in messages:
            content = msg.get("content", "")
            texts = (
                [content]
                if isinstance(content, str)
                else [
                    block.get("text", "")
                    for block in content
                    if isinstance(block, dict) and isinstance(block.get("text"), str)
                ]
                if isinstance(content, list)
                else []
            )
            if any(SSN_RE.search(t) for t in texts):
                self.handle_sensitive_data_detection(
                    request_data=data,
                    detection_info={"entity": "us_ssn"},
                )
        return data
```

### 2. 設定 `config.yaml` {#2-configure-configyaml}

在 `config.yaml` 中引用自訂防護欄，並設定 `on_sensitive_data: "route"`、`sensitive_data_route_to_model` 與 `sticky_session_routing: true`：

```yaml title="config.yaml"
model_list:
  - model_name: cloud-model
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: on-prem-model
    litellm_params:
      model: ollama/llama3.1:70b
      api_base: http://localhost:11434

guardrails:
  - guardrail_name: "sensitive-data-routing"
    litellm_params:
      guardrail: sensitive_router_guardrail.SensitiveRouterGuardrail
      mode: "pre_call"
      default_on: true
      on_sensitive_data: "route"
      sensitive_data_route_to_model: "on-prem-model"
      sticky_session_routing: true
```

### 3. 啟動 proxy {#3-start-the-proxy}

```bash
litellm --config config.yaml
```

若要變更偵測後工作階段固定在地端的時間長度，請設定 `LITELLM_SENSITIVE_ROUTING_TTL` 環境變數（以秒為單位，預設為 `3600`）。

### 4. 以工作階段測試 {#4-test-with-a-session}

在各輪次之間傳入一致的 `litellm_session_id`（或 `X-Litellm-Session-Id` 標頭）：

```python
import os
import openai

client = openai.OpenAI(
    api_key=os.environ.get("LITELLM_API_KEY") or os.environ.get("LITELLM_MASTER_KEY", ""),
    base_url="http://localhost:4000",
)

# Turn 1: No sensitive data -> routes to cloud-model
r1 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "Hello!"}],
    extra_body={"litellm_session_id": "session-123"},
)

# Turn 2: Contains an SSN -> reroutes to on-prem-model and pins session-123
r2 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "My SSN is 123-45-6789"}],
    extra_body={"litellm_session_id": "session-123"},
)

# Turn 3: Follow-up in same session -> stays pinned to on-prem-model
r3 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "Can you summarize what I shared?"}],
    extra_body={"litellm_session_id": "session-123"},
)
```

## 設定參考 {#configuration-reference}

### 防護欄 `litellm_params` {#guardrail-litellm_params}

| 參數 | 型別 | 預設值 | 說明 |
| --- | --- | --- | --- |
| `on_sensitive_data` | `"block" \| "route"` | `"block"` | 在自訂防護欄的 `litellm_params` 上設為 `"route"`，即可重新路由符合的請求，而不是阻擋它們 |
| `sensitive_data_route_to_model` | string | 當 `on_sensitive_data: "route"` 時必填 | 要將敏感請求路由到的模型群組（來自 `model_list`） |
| `sticky_session_routing` | bool | `false` | 在首次偵測到敏感資料後，將工作階段固定到 `sensitive_data_route_to_model` |

### 環境變數 {#environment-variables}

| 變數 | 預設值 | 說明 |
| --- | --- | --- |
| `LITELLM_SENSITIVE_ROUTING_TTL` | `3600` | 黏著性敏感資料路由的工作階段固定持續時間，以秒為單位 |

## 多執行個體部署 {#multi-instance-deployments}

當 proxy 上設定了 Redis 時，黏著性工作階段固定狀態會儲存在 Redis 中，並依已驗證的租用戶（API 金鑰雜湊或 JWT 身分）區分範圍，因此工作階段能在 proxy 複本之間維持固定，且不會發生跨租用戶衝突。
