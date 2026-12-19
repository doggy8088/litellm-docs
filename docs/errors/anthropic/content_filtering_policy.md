---
title: "修復 Anthropic 內容篩選政策錯誤 (400)"
description: "以 ContentPolicyViolationError 與 content_policy_fallbacks 處理 LiteLLM 中的 Anthropic 內容篩選政策拒絕（HTTP 400）。"
sidebar_label: "內容篩選政策 (400)"
slug: /errors/anthropic/content-filtering-policy
keywords:
  [
    anthropic content filtering policy,
    claude output blocked by content filtering policy,
    litellm ContentPolicyViolationError,
    litellm content_policy_fallbacks,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic 內容篩選政策錯誤 (400) {#anthropic-content-filtering-policy-error-400}

當 Anthropic 的安全分類器封鎖提示詞或產生的輸出時，Anthropic 回傳 HTTP `400` 與 `Output blocked by content filtering policy`。透過 Google Vertex AI 呼叫 Claude 時也會出現相同訊息。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"Output blocked by content filtering policy\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對 Anthropic 回應中的 `content filtering policy`（以及 Vertex AI Claude 回應中的 `Output blocked by content filtering policy`），並拋出 `litellm.ContentPolicyViolationError`（HTTP `400`，為 `litellm.BadRequestError` 的子類別）。

## 修復：攔截 `ContentPolicyViolationError` 或設定 `content_policy_fallbacks` {#fix-catch-contentpolicyviolationerror-or-set-content_policy_fallbacks}

攔截 `ContentPolicyViolationError`，向您的使用者回傳清楚的拒絕訊息，而不觸發不必要的重試。如果您的工作流程在篩選誤判時有意備援到另一個經過審核的模型，請在 LiteLLM Router 上設定 `content_policy_fallbacks`。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-primary
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: fallback-model
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  content_policy_fallbacks:
    - claude-primary:
        - fallback-model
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
            "model_name": "claude-primary",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "fallback-model",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
    ],
    content_policy_fallbacks=[{"claude-primary": ["fallback-model"]}],
)

try:
    response = router.completion(
        model="claude-primary",
        messages=[{"role": "user", "content": "Summarize this security advisory."}],
    )
except litellm.ContentPolicyViolationError as e:
    print(f"Blocked by Anthropic content filter: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [備援：內容政策備援](/docs/proxy/reliability)
- [Azure OpenAI 內容篩選錯誤](/docs/errors/azure/content-filter)
- [例外對應](/docs/exception_mapping)
