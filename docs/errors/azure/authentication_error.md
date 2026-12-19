---
title: "修復 Azure OpenAI 401 與 403 驗證錯誤"
description: "解決 LiteLLM 中的 Azure OpenAI 401 Unauthorized 與 403 PermissionDenied 錯誤，涵蓋 API 金鑰、Microsoft Entra ID 權杖與 RBAC 角色指派。"
sidebar_label: "401 與 403 驗證錯誤"
slug: /errors/azure/authentication-error
keywords:
  [
    azure openai 401 unauthorized,
    azure openai 403 permission denied,
    azure entra id cognitive services openai user,
    litellm azure authenticationerror,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `401` 與 `403` 驗證錯誤 {#azure-openai-401-and-403-authentication-errors}

當 `api_key` 不屬於 `api_base` 中的資源、Azure 資源上已停用本機 API 金鑰驗證而改用 Microsoft Entra ID，或 Entra ID 主體缺乏 `Cognitive Services OpenAI User` RBAC 角色時，Azure OpenAI 回傳 HTTP `401`（`Unauthorized` / `Access denied due to invalid subscription key`）。當某些端點上的 RBAC 權限失敗、Azure Private Endpoint 或防火牆規則封鎖閘道的出口 IP，或資源被暫停時，則回傳 HTTP `403`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.AuthenticationError: AzureException AuthenticationError - Access denied due to invalid subscription key or wrong API endpoint.",
    "type": "invalid_request_error",
    "param": null,
    "code": "401"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Azure HTTP `401` 與金鑰遺失錯誤對應至 `litellm.AuthenticationError`（`status_code=401`、`llm_provider="azure"`）。Azure HTTP `403` 回應則落到 `litellm.APIError`，附帶 `status_code=403`（`llm_provider="azure"`）。兩者都不會在同一部署上重試。

## 修復：讓憑證與資源驗證模式一致（API 金鑰 vs Entra ID） {#fix-align-credentials-with-resource-auth-mode-api-key-vs-entra-id}

確認您的 Azure OpenAI 資源是否設定了 `disableLocalAuth: true`。如果啟用了本機驗證，請透過 `os.environ/AZURE_API_KEY` 傳入該資源對應的 `AZURE_API_KEY`。如果停用了本機驗證（在 Enterprise Azure 訂閱中是標準做法），請以 Microsoft Entra ID 驗證（`azure_ad_token`，或透過 `azure_ad_token_provider` 使用 `DefaultAzureCredential`），並將該主體指派該 Azure 資源上的 **Cognitive Services OpenAI User** 角色。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_version: "2024-10-21"
      # Use api_key when local auth is enabled, or configure Entra ID:
      api_key: os.environ/AZURE_API_KEY
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Entra ID)">

```python showLineNumbers
import litellm
from azure.identity import DefaultAzureCredential, get_bearer_token_provider

token_provider = get_bearer_token_provider(
    DefaultAzureCredential(),
    # Use "https://ai.azure.com/.default" for Azure AI Foundry resources,
    # or "https://cognitiveservices.azure.com/.default" for classic *.openai.azure.com resources.
    "https://cognitiveservices.azure.com/.default",
)

try:
    response = litellm.completion(
        model="azure/{{openai_large}}",
        api_base="https://your-resource.openai.azure.com/",
        api_version="2024-10-21",
        azure_ad_token_provider=token_provider,
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Azure rejected the API key or Entra ID token: {e.message}")
except litellm.APIError as e:
    if e.status_code == 403:
        print(f"Check Cognitive Services OpenAI User RBAC role and firewall rules: {e.message}")
    else:
        raise
```

</TabItem>
</Tabs>

如果您的 Azure OpenAI 部署在多個具有不同金鑰的 Azure 資源上使用 Responses API，並回傳 `400 invalid_encrypted_content`，請在 `router_settings.optional_pre_call_checks` 下啟用 `encrypted_content_affinity`，讓後續回合固定在建立該加密項目的資源上。

## 相關指南 {#related-guides}

- [Azure OpenAI 提供者文件](/docs/providers/azure/)
- [Azure OpenAI 404 DeploymentNotFound](/docs/errors/azure/deployment-not-found)
- [診斷錯誤：提供者 vs 閘道](/docs/proxy/error_diagnosis)
