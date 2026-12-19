---
title: "以自動備援修復 Anthropic 529 overloaded_error"
description: "透過自動重試與冷卻，備援到 AWS Bedrock 或 Vertex AI Claude 部署，處理 LiteLLM 中的 Anthropic HTTP 529 overloaded_error。"
sidebar_label: "529 overloaded_error"
slug: /errors/anthropic/overloaded-error
keywords:
  [
    anthropic 529 overloaded_error,
    claude api overloaded,
    anthropic 529 fallback,
    litellm anthropic overloaded,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `529 overloaded_error` {#anthropic-529-overloaded_error}

當 Anthropic 的直接 API 遇到暫時流量尖峰或區域容量緊縮時，Anthropic 回傳 HTTP `529` 與 `overloaded_error`。由於錯誤是由上游負載而非您的請求造成，以退避方式重試，或備援到託管於 AWS Bedrock 或 Google Vertex AI 的 Claude，都能順利恢復。

## 錯誤負載 {#error-payload}

在 OpenAI 形狀的路由（`/v1/chat/completions`）上，LiteLLM 將錯誤包裝為 `InternalServerError`：

```json
{
  "error": {
    "message": "litellm.InternalServerError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"Overloaded\"}}",
    "type": "internal_server_error",
    "param": null,
    "code": "500"
  }
}
```

在 Anthropic Messages 路由（`/v1/messages`、`/claude_code_gateway/v1/messages` 與 `/anthropic/`）上，LiteLLM 保留 HTTP `529` 與 Anthropic 的 `overloaded_error` 類型，讓 Anthropic SDK 與 Claude Code 能原生處理。請參閱 [Anthropic Messages 路由上的錯誤](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)。

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對 Anthropic 回應中的 `overloaded_error` 與 `Overloaded`，並拋出 `litellm.InternalServerError`，附帶 `llm_provider="anthropic"` 與 `provider_status_code=529`。LiteLLM Router 將 `InternalServerError` 視為可重試，並符合冷卻與 `fallbacks` 的資格。

## 修復：備援到 AWS Bedrock 或 Vertex AI 上的 Claude {#fix-fail-over-to-claude-on-aws-bedrock-or-vertex-ai}

由於 AWS Bedrock 與 Google Vertex AI 在獨立的容量池上託管相同的 Claude 模型家族，將直接 Anthropic 與 Bedrock 或 Vertex AI 配對在您的備援鏈中，可在保留相同 Claude 模型家族的同時，減少 `529 overloaded_error` 的停機時間。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-bedrock-backup
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-bedrock-backup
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
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "claude-bedrock-backup",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"claude-prod": ["claude-bedrock-backup"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Review this pull request diff."}],
    )
except litellm.InternalServerError as e:
    print(f"Anthropic and Bedrock backup both failed: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Anthropic 提供者文件](/docs/providers/anthropic)
- [AWS Bedrock ThrottlingException (429)](/docs/errors/bedrock/throttling-exception)
- [錯誤參考：Anthropic Messages 路由](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)
