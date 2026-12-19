---
title: "修復 LiteLLM 中的 Anthropic 400 invalid_request_error"
description: "修復 LiteLLM 中的 Anthropic HTTP 400 invalid_request_error，包括 prompt is too long 上下文視窗錯誤、max_tokens 限制與不支援的參數。"
sidebar_label: "400 invalid_request_error"
slug: /errors/anthropic/invalid-request-error
keywords:
  [
    anthropic 400 invalid_request_error,
    anthropic prompt is too long,
    anthropic max_tokens error,
    litellm anthropic bad request,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `400 invalid_request_error` {#anthropic-400-invalid_request_error}

當請求超出模型的上下文視窗（`prompt is too long`）、將 `max_tokens` 設得高於模型的輸出上限、傳送 Anthropic 不接受的參數，或違反訊息排序規則（例如相鄰訊息角色相同，或 `tool_use` / `tool_result` 區塊不配對）時，Anthropic 回傳 HTTP `400` 與 `invalid_request_error`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.ContextWindowExceededError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"prompt is too long: 215400 tokens > 200000 maximum\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 在拋出錯誤前會檢查 Anthropic 的 `400` 訊息：
- 包含 `prompt is too long`、`prompt: length` 或其他上下文視窗模式的訊息會拋出 `litellm.ContextWindowExceededError`，並觸發 `context_window_fallbacks`。
- 包含 `content filtering policy` 的訊息會拋出 `litellm.ContentPolicyViolationError`。
- 所有其他 HTTP `400` 與 `413` 回應會拋出 `litellm.BadRequestError`。

## 修復：捨棄不支援的參數並設定 `context_window_fallbacks` {#fix-drop-unsupported-params-and-configure-context_window_fallbacks}

當用戶端將 OpenAI 特有的欄位（例如 `logprobs` 或 `seed`）傳送給 Anthropic 時，請啟用 `drop_params: true`，並加入 `context_window_fallbacks`，將超出 Anthropic 視窗的提示詞路由到上下文較大的部署。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-default
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: large-context-fallback
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

litellm_settings:
  drop_params: true

router_settings:
  context_window_fallbacks:
    - claude-default:
        - large-context-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

litellm.drop_params = True

router = Router(
    model_list=[
        {
            "model_name": "claude-default",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "large-context-fallback",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    context_window_fallbacks=[{"claude-default": ["large-context-fallback"]}],
)

try:
    response = router.completion(
        model="claude-default",
        messages=[{"role": "user", "content": "Analyze this log archive."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt too long for all configured models: {e.message}")
except litellm.BadRequestError as e:
    print(f"Anthropic rejected request parameters or message structure: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Anthropic 提供者文件](/docs/providers/anthropic)
- [備援：上下文視窗備援](/docs/proxy/reliability)
- [例外對應](/docs/exception_mapping)
