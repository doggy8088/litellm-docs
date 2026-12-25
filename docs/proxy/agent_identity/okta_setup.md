---
title: Okta 設定
sidebar_label: Okta 設定
description: 逐步點擊指南，將 Okta 代理程式連接到 LiteLLM，用於自主與委派工作流程。
---

# Okta 設定 {#okta-setup}

<SinceVersion v="1.114.0" />

使用本指南將 Okta 應用程式連接到 LiteLLM 代理程式，並驗證模型請求。如果您管理 Okta，請完成步驟 1，並將發行者 URI、對象與用戶端 ID 分享給管理 LiteLLM 的人。如果您管理 LiteLLM，請在步驟 2–5 中使用這些值。任何用戶端密鑰都應透過您的密鑰管理工具分享，不要與設定值放在一起。

LiteLLM 不會從 Okta 匯入或同步代理程式。在步驟 3 中，註冊新代理程式，或[將應用程式綁定到既有代理程式](#bind-an-okta-app-to-an-existing-agent)。本指南涵蓋直接的 Okta 存取權杖。如需權杖交換，請參閱 [Okta Cross App Access](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only)。

{/* TODO: Add a Loom walkthrough of the Okta console and LiteLLM setup. */}

## 開始之前 {#before-you-begin}

請確認您具備：

- 支援 Okta Agent Identity 且具備 PostgreSQL 的 LiteLLM Enterprise 閘道。支援的版本請參閱 [Agent Identity](./overview.md)。
- 存取 **Okta Admin Console** 的權限，可建立應用程式並編輯自訂授權伺服器。
- `curl`、您的閘道 URL 與 LiteLLM master key。請從您的密鑰管理工具在 shell 中設定 `LITELLM_MASTER_KEY`。如有需要，將命令中的 `http://localhost:4000` 換成您的閘道 URL。
- LiteLLM 中已設定一個模型。將每個範例中的 `my-allowed-model` 換成它的模型別名。

選擇一條路徑，並在整份指南中貫徹使用：

| 如果代理程式執行方式為… | 選擇此模式 | 在 Okta 中設定 | 註冊後繼續 |
| --- | --- | --- | --- |
| 在背景執行，沒有已登入的員工 | `autonomous` | 使用 Client Credentials 的 API Services 應用程式 | 跳到[步驟 5](#step-5-get-an-okta-token-and-send-a-test-request)。 |
| 代表已登入的員工 | `delegated` | 使用 Authorization Code 的 OpenID Connect 應用程式 | 完成[步驟 4](#step-4-provision-the-employee-and-grant-caller-access-delegated-only)，然後進行步驟 5。 |

## 步驟 1：在 Okta 中設定您的授權伺服器與應用程式 {#step-1-set-up-your-authorization-server-and-app-in-okta}

### 1a. 複製您的授權伺服器詳細資訊 {#1a-copy-your-authorization-server-details}

1. 登入 **Okta Admin Console**。
2. 開啟 **Security > API > Authorization Servers**。
3. 按一下您的自訂授權伺服器（例如 **default**）。
4. 從 **Settings** 索引標籤複製兩個值：
   - **Issuer URI**（例如 `https://acme.okta.com/oauth2/default`）
   - **Audience**（例如 `api://litellm-gateway`）

:::tip 直接權杖需要自訂授權伺服器
直接 Okta 存取權杖需要附 `/oauth2/<server-id>` 的自訂授權伺服器 URL（例如 `https://acme.okta.com/oauth2/default`）。沒有 `/oauth2/<server-id>` 的組織 URL（即 `https://acme.okta.com`）僅適用於[傳入 Okta Cross App Access（ID-JAG）](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only)。LiteLLM 會以 400 拒絕在組織 URL 上建立 `autonomous` 模式的 Okta 代理程式，或將代理程式切換為該設定 <SinceVersion v="1.117.0" />。您需要使用自訂授權伺服器發行者，或將 `execution_mode` 設為 `delegated` 或 `both`。
:::

### 1b. 為 LiteLLM 加入範圍 {#1b-add-a-scope-for-litellm}

1. 在同一個 Authorization Server 內，開啟 **Scopes** 索引標籤。
2. 按一下 **Add Scope**。
3. 將 **Name** 設為 `litellm.invoke`，然後按一下 **Create**。
4. 在 **Access Policies** 索引標籤上，開啟適用於您應用程式的規則。確認該規則允許您選擇的授權類型，並在 **Scopes requested** 下包含 `litellm.invoke`。設為 **Any scopes** 的規則也允許 `litellm.invoke`。

### 1c. 為您的代理程式建立 Okta 應用程式 {#1c-create-an-okta-app-for-your-agent}

開啟 **Applications > Applications > Create App Integration**：

- **自主：** 選取 **API Services**，為應用程式命名，然後選取 **Save**。複製 **Client ID**，並將 **Client secret** 存放在您的密鑰管理工具中。
- **委派：** 選取 **OIDC - OpenID Connect**，並依您的應用程式選擇 **Web Application** 或 **Native Application**。啟用 **Authorization Code**，輸入您應用程式的 **Sign-in redirect URI**，並指派可登入的員工或群組。選取 **Save** 並複製 **Client ID**。

## 步驟 2：將 LiteLLM 連接到您的 Okta 伺服器 {#step-2-connect-litellm-to-your-okta-server}

在 `config.yaml` 中啟用 JSON Web Token（JWT）驗證，並將 Okta 發行者加入既有的 `issuers` 清單。保留任何已設定的其他發行者：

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

其中：

- `issuer`：步驟 1a 的 **Issuer URI**。
- `jwks_url`：您的 Issuer URI 加上結尾的 `/v1/keys`。LiteLLM 使用此 URL 檢查 Okta 權杖簽章。
- `audience`：步驟 1a 的 **Audience**。請勿停用對象驗證；如果您在 Okta 代理程式發行者上關閉它，LiteLLM 會拒絕啟動。
- `agent_identity_provider: okta`：告訴 LiteLLM，來自此伺服器的 Okta 權杖可以驗證已註冊的代理程式。
- `okta_org`：您的 Okta 網域，不含空格或斜線（例如 `acme.okta.com`）。
- `user_id_jwt_field`：對於委派呼叫，這是存放員工 LiteLLM `user_id` 的權杖欄位名稱，例如 `sub`。若要以電子郵件比對，請使用 `user_email_jwt_field`，並填入存放電子郵件地址的欄位名稱。

### 驗證步驟 2 {#verify-step-2}

重新啟動 LiteLLM，然後詢問 LiteLLM 哪些 Okta 發行者處於作用中：

```bash
curl --fail-with-body "http://localhost:4000/v1/agents/identity/providers/okta" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY"
```

其中 `LITELLM_MASTER_KEY` 是您閘道的 master key。

預期會得到包含您確切發行者 URI 的清單。例如：

```json
["https://acme.okta.com/oauth2/default"]
```

如果缺少發行者，請檢查 `litellm_jwtauth` 是否位於 `general_settings` 之下。驗證 `enable_jwt_auth: true`、`audience`、`agent_identity_provider: okta` 與 `okta_org`，然後重新啟動 LiteLLM。

## 步驟 3：在 LiteLLM 中註冊或更新您的代理程式 {#step-3-register-or-update-your-agent-in-litellm}

對於新代理程式，背景代理程式選擇**選項 A**，面向員工的助理選擇**選項 B**。如果代理程式已存在於 LiteLLM 中，請跳到[將 Okta 應用程式綁定到既有代理程式](#bind-an-okta-app-to-an-existing-agent)。

### 選項 A：自主代理程式（無人參與） {#option-a-autonomous-agent-no-human}

```bash
curl --fail-with-body "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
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

其中：

- `LITELLM_MASTER_KEY` 是您閘道的 master key。
- `https://acme.okta.com/oauth2/default` 是步驟 1a 的發行者 URI。
- `OKTA_CLIENT_ID` 是步驟 1c 中 API Services 應用程式的用戶端 ID。
- `my-allowed-model` 是要允許代理程式使用的 LiteLLM 模型別名。

預期回應會包含 `agent_id`。複製它，並繼續進行[在傳送請求前檢查代理程式](#check-the-agent-before-sending-a-request)。

### 選項 B：委派代理程式（代表員工行事） {#option-b-delegated-agent-acting-for-an-employee}

```bash
curl --fail-with-body "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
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

其中：

- `LITELLM_MASTER_KEY` 是您閘道的 master key。
- `https://acme.okta.com/oauth2/default` 是步驟 1a 的發行者 URI。
- `OKTA_CLIENT_ID` 是步驟 1c 中 OpenID Connect 應用程式的用戶端 ID。
- `my-allowed-model` 是要允許代理程式使用的 LiteLLM 模型別名。員工也需要存取此別名的權限。

預期回應會包含 `agent_id`。複製它，並繼續進行[在傳送請求前檢查代理程式](#check-the-agent-before-sending-a-request)。

### 將 Okta 應用程式綁定到既有代理程式 {#bind-an-okta-app-to-an-existing-agent}

保留代理程式既有的 ID，並以 `PATCH /v1/agents/{agent_id}` 附上 Okta 應用程式。綁定應用程式不會變更代理程式的啟用狀態。本範例對面向員工的助理使用委派模式。背景代理程式請使用 `autonomous`。

```bash
curl --fail-with-body --request PATCH "http://localhost:4000/v1/agents/<AGENT_ID>" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header "Content-Type: application/json" \
  --data '{
    "execution_mode": "delegated",
    "identity": {
      "provider": "okta",
      "issuer": "<OKTA_ISSUER>",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    }
  }'
```

其中：

- `AGENT_ID` 是既有的 LiteLLM 代理程式 ID。從 Admin UI 中該代理程式的詳細資訊，或從 `GET /v1/agents` 複製它。
- `LITELLM_MASTER_KEY` 是存放您 LiteLLM master key 的環境變數。
- `OKTA_ISSUER` 是步驟 1a 的 Issuer URI，例如 `https://acme.okta.com/oauth2/default`。
- `OKTA_CLIENT_ID` 是步驟 1c 中 Okta 應用程式的 Client ID。

在 **Identity Provider** 下提供 **Okta** 選項的 Admin UI 版本中，開啟 **Agentic > Agents** 並選取您的代理程式。開啟 **Settings > Edit Settings**。在 **Agent Identity** 下選取 **Okta**，選擇受信任的發行者，並輸入用戶端 ID 與必要範圍。將執行模式設為與 Okta 授權相符，然後選取 **Save Changes**。如果 UI 缺少 Okta 選項，請使用 API 請求。

### 在傳送請求前檢查代理程式 {#check-the-agent-before-sending-a-request}

使用註冊時取得的代理程式 ID，或既有代理程式的 ID：

```bash
curl --fail-with-body "http://localhost:4000/v1/agents/<AGENT_ID>/identity" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY"
```

其中：

- `AGENT_ID` 是 LiteLLM 代理程式 ID。
- `LITELLM_MASTER_KEY` 是存放您 LiteLLM master key 的環境變數。

對於已準備好接受呼叫的代理程式，預期回應會包含這些欄位：

```json
{
  "enabled": true,
  "execution_mode": "delegated",
  "identity": {
    "active": true,
    "provider": "okta",
    "issuer": "https://acme.okta.com/oauth2/default",
    "client_id": "<OKTA_CLIENT_ID>"
  }
}
```

其中：

- `delegated` 是所選的模式。背景代理程式應預期 `autonomous`。
- `https://acme.okta.com/oauth2/default` 是步驟 1a 的發行者 URI。
- `OKTA_CLIENT_ID` 是步驟 1c 中 Okta 應用程式的用戶端 ID。

如果 LiteLLM 拒絕發行者，請重複[驗證步驟 2](#verify-step-2)，並使用閘道回傳的確切 URI。如果 `identity.active` 為 `false`，或綁定與您的應用程式不相符，請以正確的發行者與用戶端 ID 重複綁定步驟。

如果 `enabled` 為 `false`，請在啟用代理程式前檢閱其模型與工具授權。若要啟用代理程式，請重複 PATCH 請求，請求主體只放 `{"enabled": true}`。再次執行身分檢查，並確認 `enabled` 為 `true`。

委派代理程式請繼續進行[步驟 4](#step-4-provision-the-employee-and-grant-caller-access-delegated-only)；自主代理程式請跳到[步驟 5](#step-5-get-an-okta-token-and-send-a-test-request)。

## 步驟 4：佈建員工並授予呼叫者存取權（僅限委派） {#step-4-provision-the-employee-and-grant-caller-access-delegated-only}

如果您建立的是自主代理程式，請略過此步驟。

員工需要 LiteLLM 使用者記錄、呼叫代理程式的權限，以及存取模型別名的權限。代理程式本身的模型授權不會給予員工模型存取權。

### 將 Okta 員工與 LiteLLM 使用者配對 {#match-the-okta-employee-to-a-litellm-user}

如果您以 ID 比對使用者，請確認員工的 LiteLLM `user_id` 等於所設定 Okta 權杖宣告的值。如果您需要存取權杖來檢查宣告，請依委派路徑遵循[取得權杖](#get-a-token)，然後在傳送模型請求前回到這裡。

如果使用者尚不存在，請建立測試使用者。本範例使用 `sub`，且不建立虛擬金鑰：

```bash
curl --fail-with-body "http://localhost:4000/user/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<OKTA_USER_SUB>",
    "user_email": "alice@acme.com",
    "auto_create_key": false
  }'
```

其中：

- `LITELLM_MASTER_KEY` 是您閘道的 master key。
- `OKTA_USER_SUB` 是員工 Okta 存取權杖中 `sub` 的值。如果您設定了不同的 ID 宣告，請使用該宣告的值。
- `alice@acme.com` 是員工的電子郵件地址。如果您以電子郵件比對使用者，請改為檢查儲存的 `user_email` 是否等於所設定的電子郵件宣告。

預期回應會包含員工的 `user_id`。如果使用者已存在，請檢查其記錄，而不是建立重複的使用者。

### 授予團隊呼叫代理程式的權限 {#grant-a-team-permission-to-invoke-the-agent}

您可以直接將代理程式授予員工，或透過他們所屬的某個團隊授予。本範例透過團隊授予存取權。使用測試員工已加入的團隊。先取得它目前的代理程式授權：

```bash
curl --fail-with-body "http://localhost:4000/team/info?team_id=<TEAM_ID>" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

其中 `TEAM_ID` 是員工的 LiteLLM 團隊 ID，`LITELLM_MASTER_KEY` 是您閘道的 master key。

在回應中找到 `team_info.object_permission.agents`。在下方更新中包含任何既有的代理程式 ID，讓它們維持允許狀態。如果清單為空或缺少，請只包含新的代理程式 ID：

```bash
curl --fail-with-body "http://localhost:4000/team/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<TEAM_ID>",
    "object_permission": {
      "agents": ["<AGENT_ID>"]
    }
  }'
```

其中：

- `LITELLM_MASTER_KEY` 是您閘道的 master key。
- `TEAM_ID` 是您剛查詢的同一個團隊 ID。
- `AGENT_ID` 是步驟 3 的 LiteLLM 代理程式 ID。

再次執行團隊查詢。確認 `team_info.object_permission.agents` 包含該代理程式 ID 與所有先前的項目。在以員工身分登入前，確認員工可以使用步驟 3 選取的模型別名。

## 步驟 5：取得 Okta 權杖並傳送測試請求 {#step-5-get-an-okta-token-and-send-a-test-request}

### 取得權杖 {#get-a-token}

**自主代理程式：** 使用步驟 1c 的用戶端 ID 與用戶端密鑰，直接向 Okta 要求權杖：

```bash
curl --fail-with-body "<OKTA_ISSUER>/v1/token" \
  --user "<OKTA_CLIENT_ID>:$OKTA_CLIENT_SECRET" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&scope=litellm.invoke"
```

其中：

- `OKTA_ISSUER` 是步驟 1a 的發行者 URI。
- `OKTA_CLIENT_ID` 是步驟 1c 中 API Services 應用程式的用戶端 ID。
- `OKTA_CLIENT_SECRET` 是應用程式的用戶端密鑰。請從您的密鑰管理工具在 shell 中設定它。

預期回應中會有 `access_token`。如果 Okta 回傳 `The NHI Authentication Tokens SKU is not enabled`，您的 Okta 組織需要該功能，才能將 Client Credentials 與 API Services 應用程式搭配使用。

**委派代理程式：** 以測試員工身分登入您的應用程式。應用程式必須使用步驟 1c 的 redirect URI 進行 Authorization Code，並要求 `litellm.invoke`。使用回傳的存取權杖，而不是 ID 權杖。如果登入失敗，請檢查應用程式指派，並確認請求使用已註冊的 redirect URI。

### 以 Okta 權杖呼叫 LiteLLM {#call-litellm-with-the-okta-token}

在 shell 中將 `OKTA_ACCESS_TOKEN` 設為您剛取得的存取權杖。此請求請使用 Okta 權杖，而不是 master key：

```bash
curl --include --fail-with-body "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

其中 `OKTA_ACCESS_TOKEN` 是來自 Okta 的存取權杖，`my-allowed-model` 是步驟 3 的模型別名。

預期 HTTP `200`，且回應主體包含非空的 `choices` 陣列。複製 `x-litellm-call-id` 回應標頭，以找到相符的花費記錄。如果請求失敗，請使用[疑難排解指南](./best_practices.md)，並檢查所選模式的權限。

### 驗證步驟 5 {#verify-step-5}

再次執行[代理程式狀態檢查](#check-the-agent-before-sending-a-request)。確認 `last_authenticated_at` 反映您的測試呼叫。然後[以呼叫 ID 開啟花費記錄](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs)。確認 `metadata.actor_agent_id` 與代理程式相符。對於委派呼叫，也請確認 `metadata.verified_human_user_id` 與員工的 LiteLLM 使用者 ID 相符。

## 後續步驟 {#whats-next}

- [追蹤客戶的代理程式花費](./spend_tracking_customers.md)。
- [追蹤內部使用者的代理程式花費](./spend_tracking_internal_users.md)。
- [設定子代理程式與 MCP 工具](./subagents_and_mcp.md)。
