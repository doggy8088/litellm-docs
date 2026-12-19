---
title: "以 PTU 溢出與多區域路由修復 Azure OpenAI 429 RateLimitError"
description: "使用依優先順序的 PTU 到 PayGo 溢出、多區域負載平衡與自動冷卻，處理 LiteLLM 中的 Azure OpenAI HTTP 429 RateLimitError。"
sidebar_label: "429 RateLimitError"
slug: /errors/azure/rate-limit-error
keywords:
  [
    azure openai 429 rate limit,
    azure ptu spillover,
    litellm azure load balancing,
    azure openai throttling,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `429 RateLimitError` {#azure-openai-429-ratelimiterror}

當部署超出其指派的每分鐘權杖數（TPM）或每分鐘請求數（RPM）配額，或 Provisioned Throughput Unit（PTU）部署達到 100% 使用率時，Azure OpenAI 回傳 HTTP `429`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.RateLimitError: AzureException - Requests to the ChatCompletions_Create Operation under Azure OpenAI API have exceeded token rate limit of your current OpenAI S0 pricing tier.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Azure OpenAI `429` 回應對應至 `litellm.RateLimitError`（`status_code=429`、`llm_provider="azure"`）。在多部署模型群組上，LiteLLM Router 會自動冷卻被限流的部署，並將後續請求路由到同一群組中健康的部署，或下一個優先順序 `order`。

## 修復：PTU 到 PayGo 的優先順序溢出與多區域彙集 {#fix-ptu-to-paygo-priority-spillover-and-multi-region-pooling}

在您的 Provisioned Throughput（PTU）部署上使用 `order: 1`，在其他 Azure 區域的 Pay-as-you-Go（PayGo）部署上使用 `order: 2`，讓 LiteLLM 先最大化您預付的 PTU 容量，並在 Azure 回傳 `429` 時自動將溢出流量溢出到 PayGo。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-ptu-eastus.openai.azure.com/
      api_key: os.environ/AZURE_PTU_API_KEY
      api_version: "2024-10-21"
      order: 1
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-paygo-westus.openai.azure.com/
      api_key: os.environ/AZURE_PAYGO_API_KEY
      api_version: "2024-10-21"
      order: 2

router_settings:
  enable_pre_call_checks: true
  num_retries: 2
  cooldown_time: 30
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
            "model_name": "azure-prod",
            "litellm_params": {
                "model": "azure/{{openai_large}}",
                "api_base": "https://your-ptu-eastus.openai.azure.com/",
                "api_key": os.environ["AZURE_PTU_API_KEY"],
                "api_version": "2024-10-21",
                "order": 1,
            },
        },
        {
            "model_name": "azure-prod",
            "litellm_params": {
                "model": "azure/{{openai_large}}",
                "api_base": "https://your-paygo-westus.openai.azure.com/",
                "api_key": os.environ["AZURE_PAYGO_API_KEY"],
                "api_version": "2024-10-21",
                "order": 2,
            },
        },
    ],
    enable_pre_call_checks=True,
    num_retries=2,
    cooldown_time=30,
)

try:
    response = router.completion(
        model="azure-prod",
        messages=[{"role": "user", "content": "Generate a quarterly summary."}],
    )
except litellm.RateLimitError as e:
    print(f"Both PTU and PayGo Azure deployments were throttled: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Azure OpenAI 提供者文件](/docs/providers/azure/)
- [負載平衡與優先順序排序](/docs/proxy/load_balancing)
- [錯誤參考：這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)
