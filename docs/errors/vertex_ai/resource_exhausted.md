---
title: "以多區域備援修復 Vertex AI 429 RESOURCE_EXHAUSTED"
description: "使用多區域 Vertex 路由、自動冷卻與跨提供者備援，處理 LiteLLM 中的 Google Vertex AI 與 Gemini HTTP 429 RESOURCE_EXHAUSTED 錯誤。"
sidebar_label: "429 RESOURCE_EXHAUSTED"
slug: /errors/vertex-ai/resource-exhausted
keywords:
  [
    vertex ai 429 resource_exhausted,
    gemini quota exceeded 429,
    vertex ai dynamic shared quota,
    litellm vertex ai fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `429 RESOURCE_EXHAUSTED` {#google-vertex-ai-429-resource_exhausted}

當您的專案超出其每區域配額，或 Vertex AI 在單一區域的 Dynamic Shared Quota（DSQ）池暫時容量不足時，Google Vertex AI 回傳 HTTP `429`（`RESOURCE_EXHAUSTED`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.RateLimitError: litellm.RateLimitError: vertex_aiException - {\"error\":{\"code\":429,\"message\":\"Resource exhausted. Please try again later.\",\"status\":\"RESOURCE_EXHAUSTED\"}}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對來自 Vertex AI 的 `429 Quota exceeded`、`Quota exceeded for`、`Resource exhausted`、`Unable to submit request because the service is temporarily out of capacity`，以及包裝 `"code": 429` 的上游 5xx 信封，並拋出 `litellm.RateLimitError`（`status_code=429`、`llm_provider="vertex_ai"`）。在具有多個部署的模型群組上，LiteLLM Router 會自動冷卻被限流的區域，並將後續呼叫路由到健康的部署。

## 修復：彙集多個 GCP 區域（或 `global`）並加入備援 {#fix-pool-multiple-gcp-regions-or-global-and-add-a-fallback}

在相同 `model_name` 下設定多個 Vertex AI 區域（或對支援全域端點的 Gemini 模型使用 `vertex_location: global`），並在每個 Vertex 區域都飽和時，加入備援到另一個提供者或 Gemini 層級。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: europe-west4
  - model_name: gemini-fallback
    litellm_params:
      model: gemini/{{gemini_pro}}
      api_key: os.environ/GEMINI_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - gemini-prod:
        - gemini-fallback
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
            "model_name": "gemini-prod",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
        {
            "model_name": "gemini-prod",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "europe-west4",
            },
        },
        {
            "model_name": "gemini-fallback",
            "litellm_params": {
                "model": "gemini/{{gemini_pro}}",
                "api_key": os.environ["GEMINI_API_KEY"],
            },
        },
    ],
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"gemini-prod": ["gemini-fallback"]}],
)

try:
    response = router.completion(
        model="gemini-prod",
        messages=[{"role": "user", "content": "Summarize this architecture doc."}],
    )
except litellm.RateLimitError as e:
    print(f"All Vertex AI regions and fallbacks throttled: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Vertex AI 提供者文件](/docs/providers/vertex)
- [備援（提供者備援）](/docs/proxy/reliability)
- [錯誤參考：這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)
