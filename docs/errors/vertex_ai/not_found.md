---
title: "修復 Vertex AI 404 NOT_FOUND（找不到發佈者模型）"
description: "解決 LiteLLM 中由區域模型可用性、錯誤的 vertex_location 或錯誤的發佈者模型 ID 造成的 Google Vertex AI HTTP 404 NOT_FOUND 錯誤。"
sidebar_label: "404 NOT_FOUND"
slug: /errors/vertex-ai/not-found
keywords:
  [
    vertex ai 404 not_found,
    publisher model was not found,
    vertex_location model availability,
    litellm vertex ai NotFoundError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `404 NOT_FOUND` {#google-vertex-ai-404-not_found}

當所請求的模型未部署在所設定的 `vertex_location`、預覽模型需要 `vertex_location: global`、模型 ID 已淘汰或拼寫錯誤，或合作夥伴模型未在 Model Garden 中啟用時，Google Vertex AI 回傳 HTTP `404`（`NOT_FOUND` / `Publisher Model ... was not found or your project does not have access to it`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.NotFoundError: Vertex_aiException - {\"error\":{\"code\":404,\"message\":\"Publisher Model `projects/my-gcp-project/locations/us-west1/publishers/google/models/{{gemini_pro}}` was not found or your project does not have access to it.\",\"status\":\"NOT_FOUND\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "404"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Vertex AI HTTP `404` 回應對應至 `litellm.NotFoundError`（繼承自 `openai.NotFoundError`），附帶 `llm_provider="vertex_ai"` 與 `status_code=404`。LiteLLM 不會在同一部署上重試 `404`。

## 修復：使用支援的 `vertex_location` 或 `global` 端點 {#fix-use-a-supported-vertex_location-or-global-endpoint}

確認模型在您設定的 `vertex_location` 中可用（許多較新的預覽 Gemini 模型在 `global` 或 `us-central1` 上提供，而 Vertex AI 上的 Anthropic Claude 則在 `us-east5` 與 `europe-west1` 等區域提供）。您也可以設定次要區域或備援模型群組，以防區域淘汰。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: global
  - model_name: gemini-regional-backup
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

router_settings:
  fallbacks:
    - gemini-prod:
        - gemini-regional-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import litellm

try:
    response = litellm.completion(
        model="vertex_ai/{{gemini_pro}}",
        vertex_project="my-gcp-project",
        vertex_location="global",
        messages=[{"role": "user", "content": "Hello from Vertex AI."}],
    )
except litellm.NotFoundError as e:
    print(f"Verify model ID, Model Garden enablement, and vertex_location: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Vertex AI 提供者文件](/docs/providers/vertex)
- [Vertex AI 403 PERMISSION_DENIED 與驗證](/docs/errors/vertex-ai/permission-denied)
- [Vertex AI 429 RESOURCE_EXHAUSTED](/docs/errors/vertex-ai/resource-exhausted)
