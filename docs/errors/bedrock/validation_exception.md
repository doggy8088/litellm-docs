---
title: "修復 AWS Bedrock ValidationException (400)"
description: "修復 LiteLLM 中的 AWS Bedrock ValidationException（HTTP 400），包括上下文視窗超出錯誤、不支援的參數，以及格式錯誤的 thinking 或 tool 區塊。"
sidebar_label: "ValidationException (400)"
slug: /errors/bedrock/validation-exception
keywords:
  [
    aws bedrock validationexception,
    bedrock 400 error,
    bedrock context window exceeded,
    litellm bedrock drop_params,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ValidationException` (400) {#aws-bedrock-validationexception-400}

當請求超出模型的上下文視窗、包含目標 Bedrock 模型不支援的參數、對所選區域使用無效的模型識別字，或違反嚴格的訊息排序規則（例如 Claude `thinking` 區塊或 `tool_use` / `tool_result` 配對）時，AWS Bedrock 回傳 `ValidationException`（HTTP `400`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.BadRequestError: BedrockException - {\"message\":\"Input is too long for requested model.\"}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 在選擇例外類別前會檢查 Bedrock 錯誤字串。當訊息符合已知的上下文長度模式（例如 `Input is too long for requested model` 或 `prompt is too long`）時，LiteLLM 拋出 `litellm.ContextWindowExceededError`，並觸發 `context_window_fallbacks`。當 Bedrock Converse 對預設 Converse 模型回傳 `"The provided model identifier is invalid"` 時，LiteLLM 拋出 `litellm.NotFoundError`（HTTP `404`）。所有其他 `ValidationException` HTTP `400` 回應都對應至 `litellm.BadRequestError`。

## 修復：捨棄不支援的參數並設定上下文視窗備援 {#fix-drop-unsupported-params-and-configure-context-window-fallbacks}

兩項設定可解決多提供者設定中大多數 Bedrock `ValidationException` 失敗。啟用 `drop_params: true`，讓 Bedrock 不接受的 OpenAI 特有請求參數在上游呼叫前被移除，並設定 `context_window_fallbacks`，讓過大的提示詞自動路由到上下文較大的部署。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-primary
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
  - model_name: large-context-fallback
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

litellm_settings:
  drop_params: true

router_settings:
  context_window_fallbacks:
    - bedrock-primary:
        - large-context-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import litellm
from litellm import Router

litellm.drop_params = True

router = Router(
    model_list=[
        {
            "model_name": "bedrock-primary",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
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
    context_window_fallbacks=[{"bedrock-primary": ["large-context-fallback"]}],
)

try:
    response = router.completion(
        model="bedrock-primary",
        messages=[{"role": "user", "content": "Analyze this full transcript."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt exceeded all configured context windows: {e.message}")
except litellm.BadRequestError as e:
    print(f"Bedrock rejected request shape: {e.message}")
```

</TabItem>
</Tabs>

如果錯誤對較新的 Bedrock 模型提及 `on-demand throughput isn't supported`，請使用跨區域推論設定檔 ID（`bedrock/us.anthropic.<model>` 或 `bedrock/eu.anthropic.<model>`），而非裸的區域基礎模型 ID。

## 相關指南 {#related-guides}

- [AWS Bedrock 提供者文件](/docs/providers/bedrock)
- [備援（提供者備援）](/docs/proxy/reliability)
- [例外對應](/docs/exception_mapping)
