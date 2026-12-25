---
title: "修復 Azure OpenAI 內容篩選錯誤 (ResponsibleAIPolicyViolation)"
description: "處理 LiteLLM 中的 Azure OpenAI 400 content_filter 與 ResponsibleAIPolicyViolation 錯誤，檢視 innererror 篩選詳細資料，並設定 content_policy_fallbacks。"
sidebar_label: "內容篩選 (400)"
slug: /errors/azure/content-filter
keywords:
  [
    azure openai content_filter,
    ResponsibleAIPolicyViolation,
    azure content policy violation,
    litellm ContentPolicyViolationError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI 內容篩選錯誤（`ResponsibleAIPolicyViolation`） {#azure-openai-content-filter-error-responsibleaipolicyviolation}

當提示詞或產生的完成結果觸發 Azure AI Foundry 內容篩選政策（仇恨、暴力、性、自殘或越獄偵測）時，Azure OpenAI 回傳 HTTP `400`，附帶 `code: "content_filter"` 與 `innererror.code: "ResponsibleAIPolicyViolation"`（或 `ContentFiltered`）。

## 錯誤負載 {#error-payload}

LiteLLM 在 `error.provider_specific_fields` 內保留 Azure 結構化的 `innererror` 篩選明細：

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: AzureException - The response was filtered due to the prompt triggering Azure OpenAI's content management policy.",
    "type": "invalid_request_error",
    "param": null,
    "code": "content_filter",
    "provider_specific_fields": {
      "innererror": {
        "code": "ResponsibleAIPolicyViolation",
        "content_filter_result": {
          "hate": { "filtered": true, "severity": "high" },
          "jailbreak": { "filtered": false, "detected": false },
          "self_harm": { "filtered": false, "severity": "safe" },
          "sexual": { "filtered": false, "severity": "safe" },
          "violence": { "filtered": false, "severity": "safe" }
        }
      }
    }
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Azure 的結構化錯誤碼（`content_filter`、`content_policy_violation`，以及內部碼 `ResponsibleAIPolicyViolation` / `ContentFiltered`）以及 Azure 安全系統的錯誤措辭（`content_filter_policy` 與篩選訊息）正規化為 `litellm.ContentPolicyViolationError`（HTTP `400`，為 `litellm.BadRequestError` 的子類別）。它以 `inner_error`、舊版 `innererror` 與 `azure_error` 填入 `e.provider_specific_fields`。

<SinceVersion v="1.117.0" /> 在 `azure/` 部署上的圖片生成或圖片編輯呼叫，若 Azure 以 `400` 與 `code: "moderation_blocked"` 拒絕，也會引發 `litellm.ContentPolicyViolationError`，因此 `content_policy_fallbacks` 適用於被封鎖的圖片提示詞。較早的版本引發的是 `litellm.BadRequestError`。

## 修復：檢視 `provider_specific_fields` 或設定 `content_policy_fallbacks` {#fix-inspect-provider_specific_fields-or-configure-content_policy_fallbacks}

檢視 `e.provider_specific_fields["innererror"]["content_filter_result"]`，記錄是哪個類別觸發了篩選。如果 Azure 的預設篩選在特定領域提示詞（例如醫療、法律或安全分析）上產生誤判，請在 Azure AI Foundry 中調整您的自訂內容篩選，或透過 `content_policy_fallbacks` 將 `ContentPolicyViolationError` 路由到次要部署。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
  - model_name: openai-fallback
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  content_policy_fallbacks:
    - azure-prod:
        - openai-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm
from litellm.exceptions import ContentPolicyViolationError

try:
    response = litellm.completion(
        model="azure/{{openai_large}}",
        api_base="https://your-resource.openai.azure.com/",
        api_key=os.environ["AZURE_API_KEY"],
        api_version="2024-10-21",
        messages=[{"role": "user", "content": "Analyze this incident report."}],
    )
except ContentPolicyViolationError as e:
    fields = e.provider_specific_fields or {}
    inner = fields.get("inner_error") or fields.get("innererror") or {}
    filter_result = inner.get("content_filter_result") or {}
    print(f"Azure filter code: {inner.get('code')}, results: {filter_result}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [例外對應：Azure 內容政策內部錯誤](/docs/exception_mapping#accessing-provider-specific-error-details)
- [Azure OpenAI 提供者文件](/docs/providers/azure/)
- [備援：內容政策備援](/docs/proxy/reliability)
