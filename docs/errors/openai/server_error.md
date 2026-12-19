---
title: "修復 OpenAI 500 InternalServerError 與 503 ServiceUnavailableError"
description: "使用重試、部署冷卻與跨提供者備援，從 LiteLLM 中的 OpenAI HTTP 500 server_error 與 503 server_is_overloaded 失敗中恢復。"
sidebar_label: "500 與 503 伺服器錯誤"
slug: /errors/openai/server-error
keywords:
  [
    openai 500 server_error,
    openai 503 service unavailable,
    openai server_is_overloaded,
    litellm InternalServerError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `500` 與 `503` 伺服器錯誤 {#openai-500-and-503-server-errors}

當 OpenAI 的推論伺服器遇到暫時內部故障或容量尖峰時，OpenAI 回傳 HTTP `500`（`server_error`）或 HTTP `503`（`service_unavailable_error` / `server_is_overloaded`）。這些失敗與您的請求負載無關，應以退避方式重試或備援到另一個提供者。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.InternalServerError: InternalServerError: OpenAIException - The server had an error while processing your request. Sorry about that!",
    "type": "server_error",
    "param": null,
    "code": "500"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 OpenAI `500` 錯誤對應至 `litellm.InternalServerError`（繼承自 `openai.InternalServerError`），並將 `503` 錯誤對應至 `litellm.ServiceUnavailableError`。請注意，在抵達 OpenAI 前的網路或 DNS 失敗也會以 HTTP `500` 呈現，`error.message` 中帶有 `Connection error.`；請參閱[錯誤參考：HTTP 狀態碼](/docs/proxy/error_reference#http-status-codes)。

當串流請求在 HTTP `200` 已傳送後於串流中途失敗時，LiteLLM 會發出 SSE `data: {"error": ...}` 框架，而非變更 HTTP 狀態碼。請參閱[串流錯誤](/docs/proxy/error_reference#streaming-errors)。

## 修復：設定重試、冷卻與提供者備援 {#fix-configure-retries-cooldowns-and-provider-failover}

結合 `num_retries`、`allowed_fails`、`cooldown_time` 與跨提供者的 `fallbacks` 項目，讓暫時的 OpenAI 中斷自動恢復，而不將 `500`/`503` 錯誤冒泡給終端使用者。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: chat-primary
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: chat-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - chat-primary:
        - chat-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "chat-primary",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "chat-backup",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"chat-primary": ["chat-backup"]}],
)

try:
    response = router.completion(
        model="chat-primary",
        messages=[{"role": "user", "content": "Summarize this incident."}],
    )
except (litellm.InternalServerError, litellm.ServiceUnavailableError) as e:
    print(f"Primary and backup providers failed: {e.status_code} {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [錯誤參考：重試與備援](/docs/proxy/error_reference#retries-and-fallbacks)
- [錯誤參考：串流錯誤](/docs/proxy/error_reference#streaming-errors)
- [備援（提供者備援）](/docs/proxy/reliability)
