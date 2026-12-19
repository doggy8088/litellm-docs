---
title: "修復 Vertex AI 403 PERMISSION_DENIED 與 401 驗證錯誤"
description: "透過修復 GCP IAM 角色、ADC 與服務帳戶憑證，解決 LiteLLM 中的 Google Vertex AI 403 PERMISSION_DENIED、API 未啟用與 401 UNAUTHENTICATED 錯誤。"
sidebar_label: "403 PERMISSION_DENIED 與驗證"
slug: /errors/vertex-ai/permission-denied
keywords:
  [
    vertex ai 403 permission_denied,
    vertex ai api has not been used in project,
    vertex ai roles/aiplatform.user,
    litellm vertex ai credentials,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `403 PERMISSION_DENIED` 與驗證錯誤 {#google-vertex-ai-403-permission_denied-and-auth-errors}

當服務帳戶或 Workload Identity 主體缺乏目標 GCP 專案上的 `roles/aiplatform.user` IAM 角色，或 Vertex AI API（`aiplatform.googleapis.com`）未在該專案中啟用時，Google Vertex AI 回傳 HTTP `403`（`PERMISSION_DENIED`）。當 Application Default Credentials（ADC）遺失或過期，或將無效的 Google AI Studio 金鑰傳入 `gemini/` 模型時，則回傳 HTTP `401`（`UNAUTHENTICATED` 或 `API key not valid`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.BadRequestError: Vertex_aiException BadRequestError - {\"error\":{\"code\":403,\"message\":\"Permission 'aiplatform.endpoints.predict' denied on resource\",\"status\":\"PERMISSION_DENIED\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "403"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 `API key not valid.` 與 HTTP `401`（`UNAUTHENTICATED`）回應都對應至 `litellm.AuthenticationError`。對於錯誤主體包含 `403` 的 Vertex AI HTTP `403` 回應，LiteLLM 拋出 HTTP 狀態 `403` 的 `litellm.BadRequestError`（`Vertex AI API has not been used in project` 則為狀態 `400`）；主體中沒有字面 `403` 的 HTTP `403` 回應則落到 `litellm.PermissionDeniedError`。這些都不會在同一部署上重試。

## 修復：授予 `roles/aiplatform.user` 並傳入明確的 Vertex 憑證 {#fix-grant-rolesaiplatformuser-and-pass-explicit-vertex-credentials}

在 GCP 中確認三個項目：在您的目標專案中啟用 `aiplatform.googleapis.com`（`gcloud services enable aiplatform.googleapis.com --project <project-id>`）、授予服務帳戶 `roles/aiplatform.user`，並乾淨地傳入 `vertex_project`、`vertex_location` 與 `vertex_credentials`（或掛載 `GOOGLE_APPLICATION_CREDENTIALS` / Workload Identity）。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: vertex-gemini
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
      vertex_credentials: os.environ/VERTEX_CREDENTIALS_JSON
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="vertex_ai/{{gemini_pro}}",
        vertex_project="my-gcp-project",
        vertex_location="us-central1",
        vertex_credentials=os.environ.get("VERTEX_CREDENTIALS_JSON"),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Invalid API key or expired Google OAuth token: {e.message}")
except (litellm.BadRequestError, litellm.PermissionDeniedError) as e:
    print(f"Check Vertex AI API enablement and roles/aiplatform.user IAM grant: {e.message}")
```

</TabItem>
</Tabs>

呼叫 Vertex AI 上的合作夥伴模型（例如 Vertex AI 上的 Anthropic Claude）時，您也必須先在 Vertex AI Model Garden 中為您的專案啟用該合作夥伴模型，請求才能成功。

## 相關指南 {#related-guides}

- [Vertex AI 提供者文件](/docs/providers/vertex)
- [Vertex AI 404 NOT_FOUND](/docs/errors/vertex-ai/not-found)
- [診斷錯誤：提供者 vs 閘道](/docs/proxy/error_diagnosis)
