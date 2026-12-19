---
title: "修復 Azure OpenAI 404 DeploymentNotFound 錯誤"
description: "透過比對您的 Azure 部署名稱、api_base URL 與 api_version，解決 LiteLLM 中的 Azure OpenAI 404 DeploymentNotFound (NotFoundError)。"
sidebar_label: "404 DeploymentNotFound"
slug: /errors/azure/deployment-not-found
keywords:
  [
    azure openai DeploymentNotFound,
    azure 404 resource not found,
    litellm azure NotFoundError,
    azure api_version mismatch,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `404 DeploymentNotFound` {#azure-openai-404-deploymentnotfound}

當在 `azure/` 之後傳入的部署名稱不存在於目標 Azure OpenAI 資源中、`api_base` 指向錯誤的資源或包含 LiteLLM 已經會附加的尾隨 `/openai/deployments/...` 路徑段，或 `api_version` 不支援所呼叫的端點時，Azure OpenAI 回傳 HTTP `404` 與 `DeploymentNotFound`。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.NotFoundError: AzureException NotFoundError - The API deployment for this resource does not exist.",
    "type": "invalid_request_error",
    "param": null,
    "code": "404"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對 `DeploymentNotFound`（以及來自 Azure 的 HTTP `404` 回應），並拋出 `litellm.NotFoundError`（繼承自 `openai.NotFoundError`），附帶 `llm_provider="azure"` 與 `status_code=404`。

## 修復：比對部署名稱、基礎 URL 與 API 版本 {#fix-match-deployment-name-base-url-and-api-version}

確認您部署設定中的三個欄位。第一，`model` 必須使用 `azure/<your-azure-deployment-name>`，其中 `<your-azure-deployment-name>` 是您在 Azure AI Foundry 中建立的部署名稱，不一定是底層基礎模型名稱。第二，將 `api_base` 設為資源根目錄（`https://<your-resource>.openai.azure.com/`）。第三，使用支援您所呼叫端點的 `api_version`（例如結構化輸出與較新模型使用 `2024-10-21` 或更新版本）。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: azure/my-prod-deployment
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="azure/my-prod-deployment",
        api_base="https://your-resource.openai.azure.com/",
        api_key=os.environ["AZURE_API_KEY"],
        api_version="2024-10-21",
        messages=[{"role": "user", "content": "Hello from Azure OpenAI."}],
    )
except litellm.NotFoundError as e:
    print(f"Verify Azure deployment name, api_base, and api_version: {e.message}")
```

</TabItem>
</Tabs>

請注意，新建立的 Azure OpenAI 部署在 Azure 完成佈建期間，最長 5 分鐘內可能回傳 `DeploymentNotFound`。

## 相關指南 {#related-guides}

- [Azure OpenAI 提供者文件](/docs/providers/azure/)
- [Azure OpenAI 401 與 403 驗證錯誤](/docs/errors/azure/authentication-error)
- [錯誤參考](/docs/proxy/error_reference)
