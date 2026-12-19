---
title: "修復 OpenAI 401 invalid_api_key (AuthenticationError)"
description: "透過區分上游 OpenAI 金鑰失敗與 LiteLLM Gateway 虛擬金鑰錯誤，解決 OpenAI 401 invalid_api_key 與 LiteLLM AuthenticationError。"
sidebar_label: "401 invalid_api_key"
slug: /errors/openai/invalid-api-key
keywords:
  [
    openai 401 invalid_api_key,
    openai incorrect api key provided,
    litellm authenticationerror,
    litellm openai 401,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `401 invalid_api_key`（`AuthenticationError`） {#openai-401-invalid_api_key-authenticationerror}

透過 LiteLLM 呼叫 OpenAI 時出現 HTTP `401`，表示部署上設定的上游 `OPENAI_API_KEY` 被 OpenAI 拒絕（已撤銷、輸入錯誤，或缺乏組織／專案權限），或用戶端向閘道傳送了無效的 LiteLLM 虛擬金鑰。

## 錯誤負載 {#error-payload}

上游 OpenAI 金鑰拒絕會在 `error.message` 中標明 `OpenAIException`：

```json
{
  "error": {
    "message": "litellm.AuthenticationError: OpenAIException - Incorrect API key provided: sk-your-key. You can find your API key at https://platform.openai.com/account/api-keys.",
    "type": "invalid_request_error",
    "param": null,
    "code": "invalid_api_key"
  }
}
```

如果 `error.message` 不包含 `OpenAIException`，且 `error.type` 為 `token_not_found_in_db`、`expired_key` 或 `auth_error`，則是 LiteLLM AI Gateway 在聯絡 OpenAI 前拒絕了您用戶端的虛擬金鑰。請參閱[診斷錯誤](/docs/proxy/error_diagnosis)。

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將上游 OpenAI `401` 錯誤對應至 `litellm.AuthenticationError`（繼承自 `openai.AuthenticationError`），附帶 `llm_provider="openai"` 與 `status_code=401`。LiteLLM 不會在同一部署上重試 `401`，因為以相同憑證重複呼叫會再次失敗。

## 修復：乾淨地參照環境變數並避免過時金鑰 {#fix-reference-environment-variables-cleanly-and-avoid-stale-keys}

將提供者憑證存放在環境變數中（`os.environ/OPENAI_API_KEY`），而非在 `config.yaml` 中硬編碼字面值，並確認在 Kubernetes 或 Docker 中掛載機密時沒有注入尾隨空白或換行。如果您執行多個 OpenAI 專案或組織，也可以設定備援部署，讓已撤銷的金鑰不致拖垮模型群組。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      organization: os.environ/OPENAI_ORG_ID
  - model_name: openai-backup
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"

router_settings:
  fallbacks:
    - openai-prod:
        - openai-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="openai/{{openai_large}}",
        api_key=os.environ["OPENAI_API_KEY"].strip(),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"OpenAI rejected the API key: {e.message}")
```

</TabItem>
</Tabs>

在執行中的閘道上輪替 `OPENAI_API_KEY` 時，請更新環境變數或機密管理工具項目並重新載入部署（或如果模型存放在資料庫中，透過 `/model/update` 更新模型憑證）。

## 相關指南 {#related-guides}

- [診斷錯誤：提供者 vs 閘道](/docs/proxy/error_diagnosis)
- [OpenAI 提供者文件](/docs/providers/openai)
- [錯誤參考：閘道錯誤類型](/docs/proxy/error_reference#gateway-error-types)
