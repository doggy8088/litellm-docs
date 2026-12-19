---
title: "修復 AWS Bedrock ServiceUnavailableException (503) 與逾時"
description: "使用 LiteLLM 逾時、重試與備援，從 AWS Bedrock ServiceUnavailableException (503)、InternalServerException (500) 與 ModelTimeoutException (408) 中恢復。"
sidebar_label: "ServiceUnavailable 與逾時"
slug: /errors/bedrock/service-unavailable-timeout
keywords:
  [
    aws bedrock serviceunavailableexception,
    bedrock modeltimeoutexception,
    bedrock 503 error,
    litellm bedrock timeout,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ServiceUnavailableException` (503) 與逾時 {#aws-bedrock-serviceunavailableexception-503-and-timeouts}

在暫時區域容量問題期間，或長時間推理與大上下文提示詞所需時間超過您設定的請求逾時時，AWS Bedrock 回傳 `ServiceUnavailableException`（HTTP `503`）、`InternalServerException`（HTTP `500`），或 `ModelTimeoutException` / 讀取逾時（HTTP `408`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.Timeout: BedrockException: Timeout Error - Read timeout on endpoint URL",
    "type": "timeout_error",
    "param": null,
    "code": "408"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Bedrock 連線與讀取逾時（`Connect timeout on endpoint URL` 或 `timed out`）對應至 `litellm.Timeout`（HTTP `408`，繼承自 `openai.APITimeoutError`）。標準 Bedrock HTTP `500`（`InternalServerException`）與 `503`（`ServiceUnavailableException`）失敗都對應至 `litellm.ServiceUnavailableError`；只有訊息包含 `"Could not process image"` 的 HTTP `500` 回應才會拋出 `litellm.InternalServerError`。這些全都可由 LiteLLM Router 重試，並符合部署冷卻與備援路由資格。

## 修復：調整逾時、重試與備援部署 {#fix-tune-timeouts-retries-and-failover-deployments}

設定切合實際的每部署 `timeout`（串流呼叫則設定 `stream_timeout`），讓緩慢的完成結果不會無限期掛住 worker 執行緒，並將 `num_retries` 與次要 Bedrock 區域或提供者備援配對。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      timeout: 60
      stream_timeout: 30
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-west-2
      timeout: 60
      stream_timeout: 30
  - model_name: anthropic-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      timeout: 60

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - bedrock-claude:
        - anthropic-backup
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
            "model_name": "bedrock-claude",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "timeout": 60,
            },
        },
        {
            "model_name": "anthropic-backup",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
                "timeout": 60,
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"bedrock-claude": ["anthropic-backup"]}],
)

try:
    response = router.completion(
        model="bedrock-claude",
        messages=[{"role": "user", "content": "Generate a release checklist."}],
    )
except (litellm.Timeout, litellm.ServiceUnavailableError) as e:
    print(f"Bedrock and fallback unavailable: {e.status_code} {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [AWS Bedrock 提供者文件](/docs/providers/bedrock)
- [LiteLLM Proxy 中的逾時設定](/docs/proxy/timeout)
- [備援（提供者備援）](/docs/proxy/reliability)
