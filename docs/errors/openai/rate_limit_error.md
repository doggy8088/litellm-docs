---
title: "修復 OpenAI 429 RateLimitError 與 insufficient_quota"
description: "使用多金鑰負載平衡、冷卻與 Azure 或 Anthropic 備援，診斷並修復 LiteLLM 中的 OpenAI HTTP 429 RateLimitError（RPM/TPM 限制與 insufficient_quota）。"
sidebar_label: "429 RateLimitError"
slug: /errors/openai/rate-limit-error
keywords:
  [
    openai 429 ratelimiterror,
    openai insufficient_quota,
    openai rate limit exceeded,
    litellm openai fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `429 RateLimitError` 與 `insufficient_quota` {#openai-429-ratelimiterror-and-insufficient_quota}

OpenAI 對兩種不同情況回傳 HTTP `429`：當您的組織觸及每分鐘請求數（RPM）或每分鐘權杖數（TPM）上限時的暫時速率限制限流，以及當您的預付餘額或每月支出上限已達時的計費耗盡（`insufficient_quota`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.RateLimitError: RateLimitError: OpenAIException - Rate limit reached for {{openai_small}} in organization org-example on requests per min (RPM): Limit 500, Used 500.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 OpenAI `429` 回應對應至 `litellm.RateLimitError`（繼承自 `openai.RateLimitError`），附帶 `llm_provider="openai"` 與 `status_code=429`。

若要確認 `429` 來自 OpenAI 還是 LiteLLM AI Gateway 本身的虛擬金鑰限制器，請檢查回應標頭與 `error.message`。訊息包含 `OpenAIException` 且不帶 `rate_limited_by` 標頭的回應來自 OpenAI；帶有 `rate_limited_by`、`rate_limit_type` 與 `retry-after` 的回應則來自 LiteLLM 的速率限制器。在 Python SDK 中，請檢查 `e.category == RateLimitErrorCategory.VENDOR_RATE_LIMIT` 與 `LITELLM_RATE_LIMIT` 的區別。請參閱[這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)。

## 修復：在部署之間負載平衡並跨提供者備援 {#fix-load-balance-across-deployments-and-fall-back-across-providers}

當模型群組包含多個部署時（例如 OpenAI 加 Azure OpenAI，或多把 OpenAI 組織金鑰），LiteLLM Router 會自動將被 `429` 限流的部署置於冷卻，並將流量傳送到健康的同群組部署。加入 `fallbacks` 目標可處理 `insufficient_quota` 或主要群組的完全耗盡。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      rpm: 500
      tpm: 200000
  - model_name: openai-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
      rpm: 500
  - model_name: claude-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: usage-based-routing-v2
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - openai-prod:
        - claude-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router
from litellm.exceptions import RateLimitErrorCategory

router = Router(
    model_list=[
        {
            "model_name": "openai-prod",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
                "rpm": 500,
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
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"openai-prod": ["claude-fallback"]}],
)

try:
    response = router.completion(
        model="openai-prod",
        messages=[{"role": "user", "content": "Draft a changelog entry."}],
    )
except litellm.RateLimitError as e:
    if e.category == RateLimitErrorCategory.VENDOR_RATE_LIMIT:
        print(f"Upstream OpenAI rate limit or quota error: {e.message}")
    else:
        print(f"LiteLLM rate limit ({e.rate_limit_type}): {e.message}")
```

</TabItem>
</Tabs>

如果 `error.message` 包含 `You exceeded your current quota`，在您加入計費額度或在 OpenAI 儀表板提高組織的每月預算之前，重試將持續失敗；請依賴備援到另一個提供者的 `fallbacks`，讓正式環境請求在此期間持續成功。

## 相關指南 {#related-guides}

- [OpenAI 提供者文件](/docs/providers/openai)
- [錯誤參考：這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)
- [備援（提供者備援）](/docs/proxy/reliability)
