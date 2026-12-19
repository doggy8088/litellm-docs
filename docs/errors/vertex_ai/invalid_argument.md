---
title: "修復 Vertex AI 400 INVALID_ARGUMENT 錯誤"
description: "解決 LiteLLM 中的 Google Vertex AI 與 Gemini HTTP 400 INVALID_ARGUMENT 錯誤，包括負載大小限制、工具結構描述驗證與不支援的 OpenAI 參數。"
sidebar_label: "400 INVALID_ARGUMENT"
slug: /errors/vertex-ai/invalid-argument
keywords:
  [
    vertex ai 400 invalid_argument,
    gemini invalid_argument error,
    vertex ai request payload size exceeds,
    litellm vertex ai drop_params,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `400 INVALID_ARGUMENT` {#google-vertex-ai-400-invalid_argument}

當請求超出負載或權杖限制、傳送 Gemini 不支援的 OpenAI 參數、在函式呼叫工具定義中包含 Vertex AI 拒絕的 JSON Schema 關鍵字（例如 `additionalProperties` 或不支援的 `$ref` 結構），或傳入無效的多模態附件 URI 時，Google Vertex AI 回傳 HTTP `400`（`INVALID_ARGUMENT`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.BadRequestError: Vertex_aiException - {\"error\":{\"code\":400,\"message\":\"Request contains an invalid argument.\",\"status\":\"INVALID_ARGUMENT\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 先檢查 Vertex AI 錯誤字串：
- `400 Request payload size exceeds` 與已知的上下文視窗訊息會拋出 `litellm.ContextWindowExceededError`，並觸發 `context_window_fallbacks`。
- `The response was blocked.` 與 `Output blocked by content filtering policy` 會拋出 `litellm.ContentPolicyViolationError`，並觸發 `content_policy_fallbacks`。
- 所有其他 HTTP `400` `INVALID_ARGUMENT` 回應會拋出 `litellm.BadRequestError`。

## 修復：啟用 `drop_params` 並處理負載或政策拒絕 {#fix-enable-drop_params-and-handle-payload-or-policy-rejections}

啟用 `drop_params: true`，讓既有 OpenAI SDK 用戶端傳送的 OpenAI 專有參數在 LiteLLM 呼叫 Vertex AI 前自動移除。對於過大的 Vertex AI 請求（`400 Request payload size exceeds` 或超出 Gemini 的 1,048,576 權杖輸入限制），請修剪提示詞，或透過 `gs://` Cloud Storage URI 參照大型媒體檔案，而非內嵌 base64；如果 Vertex AI 封鎖回應（`ContentPolicyViolationError`），請設定 `content_policy_fallbacks`。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-default
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
  - model_name: claude-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  drop_params: true

router_settings:
  content_policy_fallbacks:
    - gemini-default:
        - claude-fallback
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
            "model_name": "gemini-default",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_flash}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
        {
            "model_name": "claude-fallback",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    content_policy_fallbacks=[{"gemini-default": ["claude-fallback"]}],
)

try:
    response = router.completion(
        model="gemini-default",
        messages=[{"role": "user", "content": "Extract structured fields from this document."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Request exceeded payload or context window limit; trim input or use gs:// URIs: {e.message}")
except litellm.BadRequestError as e:
    print(f"Vertex AI rejected request parameters or tool schema: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Vertex AI 提供者文件](/docs/providers/vertex)
- [例外對應](/docs/exception_mapping)
- [備援（提供者備援）](/docs/proxy/reliability)
