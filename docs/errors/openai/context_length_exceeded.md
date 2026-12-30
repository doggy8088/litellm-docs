---
title: "修復 OpenAI 400 context_length_exceeded 錯誤"
description: "使用 context_window_fallbacks 備援到上下文較大的模型與自動提示詞截斷，處理 LiteLLM 中的 OpenAI context_length_exceeded（HTTP 400）。"
sidebar_label: "context_length_exceeded (400)"
slug: /errors/openai/context-length-exceeded
keywords:
  [
    openai context_length_exceeded,
    maximum context length error,
    litellm context_window_fallbacks,
    litellm ContextWindowExceededError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `context_length_exceeded` (400) {#openai-context_length_exceeded-400}

當提示詞權杖、工具定義與所請求 `max_tokens`（或 `max_completion_tokens`）的總和超出模型的最大上下文視窗時，OpenAI 回傳 HTTP `400` 與 `context_length_exceeded`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.ContextWindowExceededError: ContextWindowExceededError: OpenAIException - This model's maximum context length is 128000 tokens. However, your messages resulted in 142310 tokens.",
    "type": "invalid_request_error",
    "param": "messages",
    "code": "context_length_exceeded"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 偵測來自 OpenAI 的上下文視窗錯誤字串，並拋出 `litellm.ContextWindowExceededError`（`litellm.BadRequestError` 與 `openai.BadRequestError` 的子類別）。

由於它是專屬的例外類別，LiteLLM Router 會在一般 `fallbacks` 之前，透過相符的 `context_window_fallbacks` 項目路由 `ContextWindowExceededError`，讓過大的請求直接備援到上下文視窗較大的模型，而不必重試同一個太小的模型。若 `retry_policy` 設定了 `BadRequestErrorRetries` 或 `DefaultRetries`，情況會不同：它對該錯誤的重試會先執行，最終可能仍落在同一個模型上。

## 修復：以 `context_window_fallbacks` 路由過大的提示詞 {#fix-route-oversized-prompts-with-context_window_fallbacks}

設定 `context_window_fallbacks`，將過大的提示詞傳送到上下文較大的部署（例如 Gemini 或上下文較大的 OpenAI/Anthropic 模型）。設定 `enable_pre_call_checks: true` 也能讓路由器在進行上游呼叫前，略過其設定 `max_input_tokens` 小於傳入提示詞的部署。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-default
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: long-context-model
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

router_settings:
  enable_pre_call_checks: true
  context_window_fallbacks:
    - openai-default:
        - long-context-model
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
            "model_name": "openai-default",
            "litellm_params": {
                "model": "openai/{{openai_small}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "long-context-model",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    enable_pre_call_checks=True,
    context_window_fallbacks=[{"openai-default": ["long-context-model"]}],
)

try:
    response = router.completion(
        model="openai-default",
        messages=[{"role": "user", "content": "Review this large repository dump."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt exceeded both primary and fallback context windows: {e.message}")
```

</TabItem>
</Tabs>

您也可以在呼叫模型前以 `litellm.token_counter(model="{{openai_small}}", messages=messages)` 檢視提示詞權杖數，以便在用戶端修剪對話歷史或摘要較舊的訊息。

## 相關指南 {#related-guides}

- [備援：上下文視窗備援](/docs/proxy/reliability)
- [OpenAI 提供者文件](/docs/providers/openai)
- [例外對應](/docs/exception_mapping)
