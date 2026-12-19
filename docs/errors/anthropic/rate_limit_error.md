---
title: "以重試與備援修復 Anthropic 429 rate_limit_error"
description: "使用多金鑰負載平衡、冷卻與跨提供者 Claude 備援，解決 LiteLLM 中的 Anthropic HTTP 429 rate_limit_error（RPM、ITPM 與 OTPM 限制）。"
sidebar_label: "429 rate_limit_error"
slug: /errors/anthropic/rate-limit-error
keywords:
  [
    anthropic 429 rate_limit_error,
    claude api rate limit,
    anthropic itpm otpm limit,
    litellm anthropic fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `429 rate_limit_error` {#anthropic-429-rate_limit_error}

當您的組織超出其每分鐘請求數（RPM）、每分鐘輸入權杖數（ITPM）或每分鐘輸出權杖數（OTPM）層級限制時，Anthropic 回傳 HTTP `429` 與 `rate_limit_error`。大型代理程式迴圈與長上下文編碼工作階段最常先觸及 ITPM 限制，即使 RPM 很低也一樣。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.RateLimitError: AnthropicException - {\"type\":\"error\",\"error\":{\"type\":\"rate_limit_error\",\"message\":\"This request would exceed your organization's rate limit of 40,000 input tokens per minute.\"}}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Anthropic `429` 回應對應至 `litellm.RateLimitError`（繼承自 `openai.RateLimitError`），附帶 `llm_provider="anthropic"` 與 `status_code=429`。

在 `/v1/messages` 與 `/claude_code_gateway` 路由上，閘道端的速率限制其 `error.message` 以 `Rate limit exceeded for` 開頭，而上游 Anthropic `429` 則在 `error.message` 中標明 `AnthropicException`（或在 `/anthropic/` 直通路由上帶有 Anthropic 的 `request-id` 回應標頭）。請參閱 [Anthropic Messages 路由上的錯誤](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)。

## 修復：在金鑰之間分散，或溢出到 Bedrock / Vertex AI {#fix-distribute-across-keys-or-spill-over-to-bedrock--vertex-ai}

在相同 `model_name` 下對多把 Anthropic 組織金鑰做負載平衡（同一 Anthropic 組織內的金鑰共用一個 RPM/ITPM/OTPM 上限），或設定自動備援到 AWS Bedrock 或 Vertex AI 上的 Claude。請注意，每月層級支出上限也會回傳 HTTP `429` `rate_limit_error`（`enforced_spend_limit_reached`，且無 `retry-after` 標頭）；在上限提高之前，對同一組織的重試都會失敗，因此需要跨提供者的 `fallbacks`。啟用 Anthropic 提示詞快取也能降低有效的 ITPM 消耗，因為在支援的層級上，快取的輸入權杖不計入 Anthropic 的標準 ITPM 上限。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tpm: 40000
      rpm: 50
  - model_name: claude-vertex-backup
    litellm_params:
      model: vertex_ai/{{anthropic}}
      vertex_project: my-gcp-project
      vertex_location: us-east5

router_settings:
  routing_strategy: usage-based-routing-v2
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-vertex-backup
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
                "tpm": 40000,
                "rpm": 50,
            },
        },
        {
            "model_name": "claude-vertex-backup",
            "litellm_params": {
                "model": "vertex_ai/{{anthropic}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-east5",
            },
        },
    ],
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"claude-prod": ["claude-vertex-backup"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Refactor this module."}],
    )
except litellm.RateLimitError as e:
    print(f"Anthropic and Vertex AI Claude fallback both rate-limited: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [Anthropic 529 overloaded_error](/docs/errors/anthropic/overloaded-error)
- [Anthropic 提供者文件](/docs/providers/anthropic)
- [備援（提供者備援）](/docs/proxy/reliability)
