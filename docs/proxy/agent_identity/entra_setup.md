---
title: Microsoft Entra 設定
sidebar_label: Microsoft Entra 設定
description: 逐步點擊指南，將 Microsoft Entra 代理程式連接到 LiteLLM，用於自主與委派工作流程。
---

# Microsoft Entra 設定 {#microsoft-entra-setup}

<SinceVersion v="1.105.0" />

本指南逐步說明如何將 Microsoft Entra AI 代理程式連接到 LiteLLM（已於 v1.105.0 推出，並在 v1.108.28 LTS 上可用）。您將設定 Microsoft Entra 發出 v2 存取權杖、將 LiteLLM 連接到您的租用戶、註冊您的代理程式、取得 Entra 權杖，並確認附 Spend Log 歸屬的 `200` 完成回應。

## 開始之前 {#before-you-begin}

請確認您具備：

- 執行中的 LiteLLM Enterprise，具備 PostgreSQL（以下範例為 `http://localhost:4000`）。
- 您的 LiteLLM master key（`<LITELLM_MASTER_KEY>`）。
- 存取 **Microsoft Entra 系統管理中心**（`entra.microsoft.com`）的權限，可註冊應用程式、編輯應用程式 manifest 並授予管理員同意。
- LiteLLM 中至少設定了一個模型（以下範例稱為 `my-allowed-model`）。
- 對於**委派**代理程式：LiteLLM 上同一租用戶可運作的 Microsoft SSO（請參閱[管理員 UI SSO（Microsoft）](../admin_ui_sso.md)）。

## 步驟 1：在 Microsoft Entra 中設定您的應用程式 {#step-1-set-up-your-apps-in-microsoft-entra}

### 1a. 複製您的租用戶 ID {#1a-copy-your-tenant-id}

1. 登入 **Microsoft Entra 系統管理中心**。
2. 開啟 **Identity > Overview**。
3. 複製您的 **Tenant ID**（例如 `11111111-2222-3333-4444-555555555555` 的 UUID）。

### 1b. 為 LiteLLM 註冊 API 應用程式 {#1b-register-an-api-app-for-litellm}

此應用程式代表您的 LiteLLM 閘道，並定義代理程式要求的對象、存取權杖版本與權限。

1. 開啟 **Identity > Applications > App registrations > New registration**。
2. 將其命名為 `litellm-gateway` 並按一下 **Register**。
3. 在 **Overview** 上，複製 **Application (client) ID**（`<LITELLM_API_APP_ID>`）。此 GUID 是 Entra 放入 v2 存取權杖的 `audience`。
4. 開啟 **Manifest**（Microsoft Graph 應用程式 manifest），將 `api.requestedAccessTokenVersion` 設為 `2`，然後按一下 **Save**。僅呼叫 `/v2.0/token` 端點不會將新的 API 應用程式從 v1 切換為 v2 存取權杖。
5. 開啟 **Expose an API**，按一下 **Application ID URI** 旁的 **Add**，並接受預設值（`api://<LITELLM_API_APP_ID>`）。代理程式在要求範圍時使用此 URI（`api://<LITELLM_API_APP_ID>/.default` 或 `api://<LITELLM_API_APP_ID>/user_impersonation`）。
6. 加入您的代理程式模式所需的權限：
   - **對於委派代理程式：** 在 **Expose an API** 上，按一下 **Add a scope**，將 **Scope name** 設為 `user_impersonation`，選擇 **Admins and users**，然後按一下 **Add scope**。
   - **對於自主代理程式：** 開啟 **App roles > Create app role**，將 **Allowed member types** 設為 **Applications**，將 **Value** 設為 `Agent.Invoke`，然後按一下 **Apply**。

### 1c. 為您的代理程式註冊應用程式 {#1c-register-an-app-for-your-agent}

1. 開啟 **App registrations > New registration**，為其命名（例如 `entra-batch-agent` 或 `entra-copilot`），然後按一下 **Register**。
2. 複製 **Application (client) ID**。這是您代理程式的 `client_id`。
3. 開啟 **API permissions > Add a permission > My APIs > litellm-gateway**：
   - **自主：** 選取 **Application permissions**，勾選 `Agent.Invoke`，然後按一下 **Add permissions**。
   - **委派：** 選取 **Delegated permissions**，勾選 `user_impersonation`，然後按一下 **Add permissions**。
4. 按一下 **Grant admin consent for \<your tenant\>** 並確認。
5. 開啟 **Certificates & secrets > New client secret** 並複製密鑰值，讓您的代理程式可以要求權杖。
6. **僅限委派代理程式：** 開啟 **Authentication > Add a platform**，並加入您的聊天應用程式用於 OAuth 2.0 Authorization Code 流程的 Redirect URI。

### 1d. 複製 Enterprise Application Object ID（僅限自主代理程式） {#1d-copy-the-enterprise-application-object-id-autonomous-agents-only}

如果您的代理程式僅為委派模式，請略過此步驟。

1. 開啟 **Identity > Applications > Enterprise applications**。
2. 搜尋您的代理程式應用程式（`entra-batch-agent`）並開啟它。
3. 在 **Overview** 上，複製 **Object ID**。這是您的 `service_principal_id`。

:::caution 請勿使用 App Registration Object ID
Entra 在 **App registrations** 下顯示一個 Object ID，在 **Enterprise applications** 下顯示另一個不同的 Object ID。`service_principal_id` 一律複製 **Enterprise applications > Overview > Object ID**。Entra 會將該 Enterprise Application Object ID 放入存取權杖的 `oid` 宣告中。
:::

## 步驟 2：將 LiteLLM 連接到您的 Entra 租用戶 {#step-2-connect-litellm-to-your-entra-tenant}

開啟您的 LiteLLM `config.yaml`。啟用 JWT 驗證，並使用步驟 1b 的 Tenant ID 與 API 應用程式的 **Application (client) ID**（`<LITELLM_API_APP_ID>`）加入您的 Entra v2.0 發行者：

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://login.microsoftonline.com/<TENANT_ID>/v2.0"
        jwks_url: "https://login.microsoftonline.com/<TENANT_ID>/discovery/v2.0/keys"
        audience: "<LITELLM_API_APP_ID>"
```

:::caution 將 `litellm_jwtauth` 巢狀放在 `general_settings` 下
如果您將 `litellm_jwtauth` 放在 `config.yaml` 的最上層，LiteLLM 會忽略它，且 `/v1/agents/identity/providers` 將回傳 `[]`。
:::

如果您計畫使用**委派**代理程式，請為同一租用戶在 LiteLLM 上設定 Microsoft SSO（請參閱[管理員 UI SSO（Microsoft）](../admin_ui_sso.md)）。在您的 **SSO 應用程式註冊**（與代理程式應用程式分開）上註冊 `<PROXY_BASE_URL>/sso/callback` 作為 Redirect URI，並在 LiteLLM 上設定全部三個環境變數：

```bash
export MICROSOFT_TENANT="<TENANT_ID>"
export MICROSOFT_CLIENT_ID="<SSO_APP_CLIENT_ID>"
export MICROSOFT_CLIENT_SECRET="<SSO_APP_CLIENT_SECRET>"
```

`MICROSOFT_CLIENT_SECRET` 是您的 LiteLLM SSO 應用程式註冊的密鑰，而非步驟 1c 中代理程式應用程式的用戶端密鑰。未設定 `MICROSOFT_CLIENT_SECRET` 會讓代理程式註冊成功，但互動式 Microsoft SSO 登入會以 HTTP 500 失敗。

### 驗證步驟 2 {#verify-step-2}

重新啟動 LiteLLM，然後詢問 LiteLLM 哪些代理程式發行者處於作用中：

```bash
curl -s "http://localhost:4000/v1/agents/identity/providers" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

預期輸出（清單包含所有已設定的代理程式發行者；請確認您的 Entra 發行者有出現）：

```json
["https://login.microsoftonline.com/<TENANT_ID>/v2.0"]
```

如果您的發行者遺失，請檢查 `litellm_jwtauth` 是否縮排在 `general_settings` 下，且已設定 `enable_jwt_auth: true` 與 `audience`，然後重新啟動 LiteLLM。

## 步驟 3：在 LiteLLM 中註冊您的代理程式 {#step-3-register-your-agent-in-litellm}

所有 Entra ID（`tenant_id`、`client_id`、`service_principal_id`）都必須是 UUID。自主代理程式選擇**選項 A**，委派代理程式選擇**選項 B**。

### 選項 A：自主代理程式（無人參與） {#option-a-autonomous-agent-no-human}

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "entra-batch-agent",
    "execution_mode": "autonomous",
    "enabled": true,
    "identity": {
      "provider": "microsoft_entra",
      "tenant_id": "<TENANT_ID>",
      "client_id": "<AGENT_CLIENT_ID>",
      "service_principal_id": "<ENTERPRISE_APP_OBJECT_ID>",
      "required_roles": ["Agent.Invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

若也要授予 MCP 工具，請在 `object_permission` 內加入 `"mcp_access_groups": ["<GROUP_NAME>"]`。從回應中複製 `agent_id`。

### 選項 B：委派代理程式（代表員工行事） {#option-b-delegated-agent-acting-for-an-employee}

預設情況下，`required_scopes` 為 `["user_impersonation"]`。如果您希望 LiteLLM 接受為您的 LiteLLM API 應用程式授予的任何非空範圍，請傳入 `"required_scopes": []`。

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "entra-copilot",
    "execution_mode": "delegated",
    "enabled": true,
    "identity": {
      "provider": "microsoft_entra",
      "tenant_id": "<TENANT_ID>",
      "client_id": "<AGENT_CLIENT_ID>",
      "required_scopes": ["user_impersonation"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

如果您設定 `execution_mode: "both"`，也請包含 `service_principal_id`。

從回應中複製 `agent_id`。

## 步驟 4：透過 Microsoft SSO 登入並授予呼叫者存取權（僅限委派） {#step-4-sign-in-via-microsoft-sso-and-grant-caller-access-delegated-only}

如果您建立的是自主代理程式，請略過此步驟。

委派 Entra 呼叫在第一個請求成功之前需要兩件事：

1. **一次性的 Microsoft SSO 登入：** 每位員工必須至少透過 Microsoft SSO 登入 LiteLLM UI 一次。該互動式登入會將其 Entra `oid` 連結到其 LiteLLM 使用者帳號。在他們登入一次之前，委派呼叫會以 `The delegated user must first sign in through trusted Microsoft SSO` 失敗。
2. **呼叫者授權：** 將 `agent_id` 直接授予員工，或授予他們所屬的團隊。若要透過團隊授予，請先取得團隊並檢查 `team_info.object_permission.agents`。如果它為 `null` 或空值，只傳入 `["<NEW_AGENT_ID>"]`；否則包含既有 ID，以免覆寫它們：

```bash
curl -s "http://localhost:4000/team/info?team_id=<TEAM_ID>" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

```bash
curl -X POST "http://localhost:4000/team/update" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<TEAM_ID>",
    "object_permission": {
      "agents": ["<NEW_AGENT_ID>"]
    }
  }'
```

## 步驟 5：取得 Entra 權杖並傳送測試請求 {#step-5-get-an-entra-token-and-send-a-test-request}

### 取得權杖 {#get-a-token}

- **自主代理程式：** 使用代理程式的 Client ID、Client secret 與 Application ID URI 範圍（`api://<LITELLM_API_APP_ID>/.default`）要求 Entra v2.0 存取權杖：

```bash
curl -s -X POST "https://login.microsoftonline.com/<TENANT_ID>/oauth2/v2.0/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=<AGENT_CLIENT_ID>" \
  -d "client_secret=<AGENT_CLIENT_SECRET>" \
  -d "scope=api://<LITELLM_API_APP_ID>/.default" \
  -d "grant_type=client_credentials"
```

從回應中複製 `access_token` 值。

- **委派代理程式：** 請員工透過 Entra Authorization Code 流程登入您的應用程式，要求 `api://<LITELLM_API_APP_ID>/user_impersonation`，並複製回傳的存取權杖。

### 以 Entra 權杖呼叫 LiteLLM {#call-litellm-with-the-entra-token}

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer <ENTRA_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

確認回應回傳 HTTP `200` 且 `choices` 陣列非空。

### 驗證步驟 5 {#verify-step-5}

檢查代理程式在 LiteLLM 中的狀態：

```bash
curl -s "http://localhost:4000/v1/agents/<AGENT_ID>/identity" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

確認 `identity.active` 為 `true`，且 `last_authenticated_at` 與您的測試呼叫時間相符。在該請求的 LiteLLM Spend Logs 中，確認 `metadata.actor_agent_id`（一律設定）與 `metadata.verified_human_user_id`（在委派呼叫上設定）。

## 後續步驟 {#next-steps}

- 在[子代理程式與 MCP](./subagents_and_mcp.md)中將代理程式連接到 MCP 伺服器。
- 在[最佳做法與疑難排解](./best_practices.md)中檢閱正式環境安全性與 Entra 錯誤修正方式。
