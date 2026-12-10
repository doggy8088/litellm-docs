---
title: Okta 設定
sidebar_label: Okta 設定
description: 逐步點擊指南，將 Okta 代理程式連接到 LiteLLM，用於自主與委派工作流程。
---

# Okta 設定 {#okta-setup}

<SinceVersion v="1.114.0" />

本指南逐步說明如何將 Okta AI 代理程式從頭到尾連接到 LiteLLM（在 v1.114.0 與 dev 版本中可用）。您將設定 Okta、將 LiteLLM 連接到 Okta、註冊您的代理程式、取得真正的 Okta 權杖，並確認附 Spend Log 歸屬的 `200` 完成回應。

## 開始之前 {#before-you-begin}

請確認您具備：

- 執行中的 LiteLLM Enterprise，具備 PostgreSQL（以下範例為 `http://localhost:4000`）。
- 您的 LiteLLM master key（`<LITELLM_MASTER_KEY>`）。
- 存取 **Okta Admin Console** 的權限，可建立應用程式並編輯 Authorization Server。
- LiteLLM 中至少設定了一個模型（以下範例稱為 `my-allowed-model`）。

## 步驟 1：在 Okta 中設定您的 Authorization Server 與應用程式 {#step-1-set-up-your-authorization-server-and-app-in-okta}

### 1a. 複製您的 Authorization Server 詳細資訊 {#1a-copy-your-authorization-server-details}

1. 登入 **Okta Admin Console**。
2. 開啟 **Security > API > Authorization Servers**。
3. 按一下您的自訂授權伺服器（例如 **default**）。
4. 從 **Settings** 索引標籤複製兩個值：
   - **Issuer URI**（例如 `https://acme.okta.com/oauth2/default`）
   - **Audience**（例如 `api://litellm-gateway`）

:::tip 直接權杖需要自訂授權伺服器
直接 Okta 存取權杖需要附 `/oauth2/<server-id>` 的自訂授權伺服器 URL（例如 `https://acme.okta.com/oauth2/default`）。沒有 `/oauth2/<server-id>` 的組織 URL（`https://acme.okta.com`）僅適用於[傳入 Okta Cross App Access（ID-JAG）](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only)。
:::

### 1b. 為 LiteLLM 加入範圍 {#1b-add-a-scope-for-litellm}

1. 在同一個 Authorization Server 內，開啟 **Scopes** 索引標籤。
2. 按一下 **Add Scope**。
3. 將 **Name** 設為 `litellm.invoke`，然後按一下 **Create**。
4. 開啟 **Access Policies** 索引標籤，開啟您的政策規則（例如 **Default Policy > Default Policy Rule**），並確認已勾選 **Client Credentials**（自主）或 **Authorization Code**（委派），且 **Scopes requested** 允許 `litellm.invoke`（或 **Any scopes**）。

### 1c. 為您的代理程式建立 Okta 應用程式 {#1c-create-an-okta-app-for-your-agent}

開啟 **Applications > Applications > Create App Integration**：

- **對於自主代理程式（無人參與）：** 選取 **API Services**，為其命名（例如 `nightly-triage-agent`），然後按一下 **Save**。複製 **Client ID**（`0oa...`）與 **Client secret**。
- **對於委派代理程式（代表員工行事）：** 選取 **OIDC - OpenID Connect**（Web 或 Native App），啟用 **Authorization Code**，設定您的聊天應用程式的 **Sign-in redirect URI**，指派將使用它的員工或群組，然後按一下 **Save**。複製 **Client ID**（`0oa...`）。

## 步驟 2：將 LiteLLM 連接到您的 Okta 伺服器 {#step-2-connect-litellm-to-your-okta-server}

開啟您的 LiteLLM `config.yaml`。啟用 JWT 驗證，並加入您在步驟 1a 複製的 Okta 發行者：

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://acme.okta.com/oauth2/default"
        jwks_url: "https://acme.okta.com/oauth2/default/v1/keys"
        audience: "api://litellm-gateway"
        agent_identity_provider: okta
        okta_org: "acme.okta.com"
        user_id_jwt_field: "sub"
```

:::caution 將 `litellm_jwtauth` 巢狀放在 `general_settings` 下
如果您將 `litellm_jwtauth` 放在 `config.yaml` 的最上層，LiteLLM 會忽略它，且 `/v1/agents/identity/providers/okta` 將回傳 `[]`。
:::

每個欄位的意義：

- `issuer`：步驟 1a 的 **Issuer URI**。
- `jwks_url`：您的 Issuer URI 加上結尾的 `/v1/keys`。LiteLLM 使用此 URL 檢查 Okta 權杖簽章。
- `audience`：步驟 1a 的 **Audience**。請勿停用對象驗證；如果您在 Okta 代理程式發行者上關閉它，LiteLLM 會拒絕啟動。
- `agent_identity_provider: okta`：告訴 LiteLLM，來自此伺服器的 Okta 權杖可以驗證已註冊的代理程式。
- `okta_org`：您的 Okta 網域，不含空格或斜線（例如 `acme.okta.com`）。
- `user_id_jwt_field`：在委派呼叫上與已登入員工的 LiteLLM `user_id` 相符的權杖宣告（例如 `sub` 或 `uid`）。僅當您的 Okta 權杖的 `sub` 宣告是電子郵件地址時，才加入 `user_email_jwt_field: "sub"`；否則將 `user_email_jwt_field` 設為存放電子郵件的宣告（或省略它）。

### 驗證步驟 2 {#verify-step-2}

重新啟動 LiteLLM，然後詢問 LiteLLM 哪些 Okta 發行者處於作用中：

```bash
curl -s "http://localhost:4000/v1/agents/identity/providers/okta" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

預期輸出：

```json
["https://acme.okta.com/oauth2/default"]
```

如果您得到 `[]`，請檢查 `litellm_jwtauth` 是否縮排在 `general_settings` 下，且 `enable_jwt_auth: true`、`audience`、`agent_identity_provider: okta` 與 `okta_org` 都已設定，然後重新啟動 LiteLLM。

## 步驟 3：在 LiteLLM 中註冊您的代理程式 {#step-3-register-your-agent-in-litellm}

背景代理程式選擇**選項 A**，面向員工的助理選擇**選項 B**。

### 選項 A：自主代理程式（無人參與） {#option-a-autonomous-agent-no-human}

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "nightly-triage-agent",
    "execution_mode": "autonomous",
    "enabled": true,
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/default",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

若也要授予 MCP 工具，請在 `object_permission` 內加入 `"mcp_access_groups": ["<GROUP_NAME>"]`。如果您的代理程式使用 Okta Workload Identity Principal，請在 `identity` 內加入 `"workload_principal_id": "wlp..."`。

從回應中複製 `agent_id`。

### 選項 B：委派代理程式（代表員工行事） {#option-b-delegated-agent-acting-for-an-employee}

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "eng-assistant",
    "execution_mode": "delegated",
    "enabled": true,
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/default",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

從回應中複製 `agent_id`。

## 步驟 4：佈建員工並授予呼叫者存取權（僅限委派） {#step-4-provision-the-employee-and-grant-caller-access-delegated-only}

如果您建立的是自主代理程式，請略過此步驟。

對於委派代理程式，已登入的員工必須符合兩件事：

1. **作用中的 LiteLLM 使用者：** 員工存在於 LiteLLM 中，其 `user_id`（或 `user_email`）與 `user_id_jwt_field`（或 `user_email_jwt_field`）中設定的宣告相符。如果員工尚不存在，請以 `"auto_create_key": false` 建立測試使用者，讓 LiteLLM 不會鑄造額外的 Virtual Key：

```bash
curl -X POST "http://localhost:4000/user/new" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<OKTA_USER_SUB>",
    "user_email": "alice@acme.com",
    "auto_create_key": false
  }'
```

2. **呼叫者授權：** 將 `agent_id` 直接授予員工，或授予他們已加入的團隊（如有需要，先透過 `POST /team/member_add` 或 Admin UI 將員工加入團隊）。若要透過團隊授予，請先取得團隊並檢查 `team_info.object_permission.agents`。如果它為 `null` 或空值，只傳入 `["<NEW_AGENT_ID>"]`；否則包含既有 ID，以免覆寫它們：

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

## 步驟 5：取得 Okta 權杖並傳送測試請求 {#step-5-get-an-okta-token-and-send-a-test-request}

### 取得權杖 {#get-a-token}

- **自主代理程式：** 使用步驟 1c 的 Client ID 與 Client secret 直接向 Okta 要求權杖：

```bash
curl -s -X POST "https://acme.okta.com/oauth2/default/v1/token" \
  -u "<OKTA_CLIENT_ID>:<OKTA_CLIENT_SECRET>" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&scope=litellm.invoke"
```

從回應中複製 `access_token` 值。如果 Okta 回傳 `The NHI Authentication Tokens SKU is not enabled`，您的 Okta 組織需要為 API Services 應用程式的 `client_credentials` 啟用該 SKU。

- **委派代理程式：** 請員工透過 Okta Authorization Code 流程登入您的應用程式（使用步驟 1c 的 redirect URI 並要求 `litellm.invoke`），並複製回傳的 Okta 存取權杖。

### 以 Okta 權杖呼叫 LiteLLM {#call-litellm-with-the-okta-token}

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer <OKTA_ACCESS_TOKEN>" \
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

- 在[子代理程式與 MCP](./subagents_and_mcp.md)中設定多代理程式鏈或 MCP 工具。
- 在[最佳做法與疑難排解](./best_practices.md)中檢閱正式環境安全性與錯誤修正方式。
