---
title: "修復 OpenAI 400 content_policy_violation 錯誤"
description: "以 ContentPolicyViolationError、content_policy_fallbacks 與呼叫前防護欄，處理 LiteLLM 中的 OpenAI content_policy_violation（HTTP 400）。"
sidebar_label: "content_policy_violation (400)"
slug: /errors/openai/content-policy-violation
keywords:
  [
    openai content_policy_violation,
    litellm ContentPolicyViolationError,
    litellm content_policy_fallbacks,
    openai safety rejection,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `content_policy_violation` (400) {#openai-content_policy_violation-400}

當提示詞、圖片或網路安全檢查觸發 OpenAI 的使用政策，且 API 拒絕產生回應時，OpenAI 回傳 HTTP `400` 與 `content_policy_violation`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: OpenAIException - Your request was rejected as a result of our safety system.",
    "type": "invalid_request_error",
    "param": null,
    "code": "content_policy_violation"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 OpenAI 內容政策與網路政策拒絕對應至 `litellm.ContentPolicyViolationError`（`litellm.BadRequestError` 與 `openai.BadRequestError` 的子類別），附帶 `status_code=400`。

由於 `ContentPolicyViolationError` 與一般 `BadRequestError` 不同，您可以將安全拒絕與格式錯誤的 JSON 錯誤分開處理，方式是向呼叫者回傳受控的拒絕訊息，或透過 `content_policy_fallbacks` 將誤判路由到次要模型群組。

## 修復：處理 `ContentPolicyViolationError` 或設定 `content_policy_fallbacks` {#fix-handle-contentpolicyviolationerror-or-configure-content_policy_fallbacks}

只有當您的應用程式有意備援到另一個經過審核的模型時（例如安全研究或紅隊提示詞在較嚴格的篩選器上誤判），才使用 `content_policy_fallbacks`。否則，請攔截 `ContentPolicyViolationError` 並回傳對使用者友善的訊息，而不重試同一部署。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-primary
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: fallback-model
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  content_policy_fallbacks:
    - openai-primary:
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
            "model_name": "openai-primary",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "fallback-model",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    content_policy_fallbacks=[{"openai-primary": ["fallback-model"]}],
)

try:
    response = router.completion(
        model="openai-primary",
        messages=[{"role": "user", "content": "Explain how SQL injection scanners work."}],
    )
except litellm.ContentPolicyViolationError as e:
    print(f"Request blocked by provider safety policy: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [備援：內容政策備援](/docs/proxy/reliability)
- [Azure OpenAI 內容篩選錯誤](/docs/errors/azure/content-filter)
- [例外對應](/docs/exception_mapping)
