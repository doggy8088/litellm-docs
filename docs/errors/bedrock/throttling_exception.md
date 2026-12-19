---
title: "以自動備援修復 AWS Bedrock ThrottlingException (429)"
description: "使用跨區域負載平衡、自動部署冷卻、重試與跨提供者備援，處理 LiteLLM 中的 AWS Bedrock ThrottlingException（HTTP 429）。"
sidebar_label: "ThrottlingException (429)"
slug: /errors/bedrock/throttling-exception
keywords:
  [
    aws bedrock throttlingexception,
    bedrock 429 error,
    bedrock too many requests,
    bedrock automatic fallback,
    litellm bedrock rate limit,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ThrottlingException` (429) {#aws-bedrock-throttlingexception-429}

當您的帳戶在某區域超出其隨需每分鐘權杖數（TPM）或每分鐘請求數（RPM）配額，或 Bedrock 的區域容量池已飽和時，AWS Bedrock 回傳 `ThrottlingException`（HTTP `429`）。

## 錯誤負載 {#error-payload}

當 Bedrock 透過 LiteLLM AI Gateway 限流呼叫時，回應在 `error.message` 中標明 `BedrockException` 並回傳 HTTP `429`：

```json
{
  "error": {
    "message": "litellm.RateLimitError: BedrockException: Rate Limit Error - {\"message\":\"Too many requests, please wait before trying again.\"}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對來自 Bedrock 的 `ThrottlingException` 與 `throttlingException`，並拋出 `litellm.RateLimitError`（繼承自 `openai.RateLimitError`），附帶 `llm_provider="bedrock"` 與 `status_code=429`。

在具有多個部署的模型群組上，LiteLLM Router 在收到 `429` 時會自動將部署置於冷卻，並將後續請求路由到其餘健康的部署。在 OpenAI 形狀的 proxy 路由上，Bedrock `429` 在 `error.message` 中帶有 `BedrockException`，且沒有閘道的 `rate_limited_by` 標頭；帶有 `retry-after` 與 `rate_limited_by` 標頭的 `429` 則來自 LiteLLM 虛擬金鑰或團隊速率限制。請參閱[這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)。

## 修復：跨區域負載平衡與自動備援 {#fix-cross-region-load-balancing-and-automatic-fallbacks}

吸收 Bedrock `ThrottlingException` 尖峰最可靠的方法，是在相同 `model_name` 下彙集多個 AWS 區域，讓路由器自動冷卻被限流的區域，並在每個 Bedrock 區域都飽和時設定跨提供者備援（例如 Anthropic 或 Vertex AI）。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
  - model_name: claude-prod
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-west-2
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
  - model_name: claude-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-fallback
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
            "model_name": "claude-prod",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
            },
        },
        {
            "model_name": "claude-prod",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-west-2",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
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
    fallbacks=[{"claude-prod": ["claude-fallback"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Summarize our Q4 metrics."}],
    )
except litellm.RateLimitError as e:
    print(f"All Bedrock regions and fallbacks throttled: {e.message}")
```

</TabItem>
</Tabs>

## 其他 AWS 端檢查 {#additional-aws-side-checks}

如果您使用單一區域模型 ID（例如 `bedrock/anthropic.<model-id>`），切換到 Bedrock 跨區域推論設定檔前綴（`us.` 或 `eu.`）可讓 AWS 在回傳 `ThrottlingException` 之前，在您的 AWS 帳戶內跨多個區域路由突發流量。對於持續高吞吐量的工作負載，請在 AWS 主控台申請 Service Quotas 提升，或佈建 Bedrock Provisioned Throughput，並以 `order: 1` 設定在隨需 `order: 2` 溢出部署之前。

## 相關指南 {#related-guides}

- [AWS Bedrock 提供者文件](/docs/providers/bedrock)
- [備援（提供者備援）](/docs/proxy/reliability)
- [錯誤參考：這是哪一種 429？](/docs/proxy/error_reference#which-429-is-this)
