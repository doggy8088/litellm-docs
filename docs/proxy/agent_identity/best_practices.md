---
title: 最佳做法與疑難排解
sidebar_label: 最佳做法與疑難排解
description: Okta 與 Microsoft Entra Agent Identity 的正式環境安全性做法、封鎖受管理代理程式的新呼叫、已退役身分保護，以及確切的錯誤修正方式。
---

# 最佳做法與疑難排解 {#best-practices-and-troubleshooting}

Microsoft Entra <SinceVersion v="1.105.0" /> · Okta <SinceVersion v="1.114.0" />

本指南涵蓋正式環境安全性設定、如何封鎖受管理代理程式的呼叫、常見設定陷阱，以及 Okta 與 Microsoft Entra Agent Identity 錯誤的確切修正方式。

## 正式環境檢查清單 {#production-checklist}

在正式環境執行 Agent Identity 之前，請遵循以下五項做法：

1. **每個代理程式建立一個 IdP 應用程式。** 為每個代理程式角色賦予自己的 Okta 應用程式或 Microsoft Entra 應用程式註冊。共用 client ID 會混淆稽核軌跡，並迫使不相關的代理程式共用同一組權限。
2. **鎖定 `execution_mode`。** 背景工作者設定 `autonomous`，面向使用者的助理設定 `delegated`。僅當一個代理程式以兩種方式執行時才使用 `both`。
3. **保持對象驗證啟用，並要求明確的範圍或角色。** 對象驗證會拒絕為其他 API 鑄造的權杖。`required_scopes`（Okta 與委派 Entra）與 `required_roles`（自主 Entra）進一步限制代理程式權杖在 LiteLLM 上必須攜帶的權限。
4. **保持 `object_permission` 範圍狹窄。** 只給每個代理程式其工作流程所需的模型與 MCP 工具。委派呼叫絕不會以員工的管理員權限擴大代理程式的允許清單。
5. **在 `/team/update` 時保留既有清單。** 呼叫 `POST /team/update` 之前，先取得團隊目前的 `team_info.object_permission`，以免覆寫既有的 `agents` 或 `mcp_access_groups`。

## 封鎖受管理代理程式的新呼叫 {#block-new-calls-from-a-managed-agent}

LiteLLM 使用快取的 JWKS 金鑰在本機驗證 JWT 簽章。如果您只在 Okta 或 Microsoft Entra 中停用應用程式，已經在傳輸中的權杖在到期前仍保持有效。

若要立即封鎖受管理代理程式後續的呼叫，請在 LiteLLM 中停用該代理程式：

```bash
curl -X PATCH "http://localhost:4000/v1/agents/<AGENT_ID>" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"enabled": false}'
```

其中：

- `<AGENT_ID>` 是您註冊代理程式時回傳的代理程式 ID。
- `<LITELLM_MASTER_KEY>` 是您的 LiteLLM proxy master key。

### 停用與解除綁定的差異 {#disabling-vs-unbinding}

選擇**停用**可暫時暫停代理程式，選擇**解除綁定**則可永久卸除其身分：

- **停用（`{"enabled": false}`）：** LiteLLM 會在下一次呼叫時拒絕以該受管理代理程式驗證的後續請求。這涵蓋直接 Okta 權杖、Entra 權杖與已戳記的 ID-JAG 權杖。綁定保留其目前的 `revision`，因此日後設定 `{"enabled": true}` 可讓未到期的已戳記 ID-JAG 權杖再次運作。
- **解除綁定（`{"identity": null}`）：** LiteLLM 將綁定標記為非作用中、輪替其 `revision`，並停用代理程式。解除綁定期間，已戳記的 ID-JAG 權杖會以 `Agent execution is disabled` 失敗。一旦您綁定新身分並重新啟用代理程式，較舊的已戳記權杖會以 `Agent binding changed; redeem a new assertion` 失敗。重新綁定並啟用後，請在 `POST /token` 兌換新的斷言。
- **已退役身分保護（`retired_identities`）：** 一旦 `client_id` 或 Okta `workload_principal_id` 綁定到某個代理程式，LiteLLM 會將其記錄在該組織或租用戶的 `retired_identities` 中。將同一個 ID 綁定到不同代理程式會回傳 `409 Conflict`，防止舊權杖或記錄跨代理程式混用。

停用與解除綁定都不會取消已被 LiteLLM 接受的請求，也都不會撤銷原始 IdP 權杖在其他服務上的效力。

## 常見陷阱 {#common-pitfalls}

### Okta：來自 `https://<org>.okta.com` 的直接權杖無法綁定到代理程式 {#okta-direct-tokens-from-httpsorgoktacom-do-not-bind-to-an-agent}

LiteLLM 僅從自訂授權伺服器（`https://<org>.okta.com/oauth2/<server-id>`）解析直接 Okta 存取權杖。組織授權伺服器（`https://<org>.okta.com`）僅適用於 `POST /token` 的[傳入 ID-JAG](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only)。

### Entra：新的 API 應用程式除非將 manifest 版本設為 2，否則發出 v1 權杖 {#entra-new-api-apps-emit-v1-tokens-unless-manifest-version-is-set-to-2}

新的 Microsoft Entra API 應用程式預設使用 v1 存取權杖，即使您呼叫 `/v2.0/token` 端點也一樣。開啟 API 應用程式的 **Manifest**，將 `api.requestedAccessTokenVersion` 設為 `2`，並將 `config.yaml` 中的 `audience` 設為 API 應用程式的 **Application (client) ID**（GUID），而非 `api://<LITELLM_API_APP_ID>`。

### Entra：自主模式拒絕 App Registration Object ID {#entra-autonomous-mode-rejects-the-app-registration-object-id}

`service_principal_id` 必須是 **Enterprise Application 的 Object ID**，而非 App Registration 的 Object ID。Entra 會將 Enterprise Application Object ID 放入存取權杖的 `oid` 宣告中。

### Entra：委派呼叫在設定 Microsoft SSO 且使用者登入之前會失敗 {#entra-delegated-calls-fail-until-microsoft-sso-is-configured-and-the-user-signs-in}

LiteLLM 需要 `MICROSOFT_TENANT`、`MICROSOFT_CLIENT_ID`、`MICROSOFT_CLIENT_SECRET`，以及在您的 SSO 應用程式上註冊 `<PROXY_BASE_URL>/sso/callback`。每位員工也必須先完成一次互動式 Microsoft SSO 登入 LiteLLM，委派的 Entra 代理程式才能代表他們呼叫 LiteLLM。

### 兩者皆然：管理員使用者透過委派代理程式仍收到 `403` {#both-admin-users-still-get-403-through-a-delegated-agent}

管理員自身的權限絕不會擴大委派代理程式的允許清單。請檢查以下三項：

1. 員工具備該代理程式的存取權，無論是直接授予，還是透過其團隊上的 `object_permission.agents`。
2. 代理程式自身的 `object_permission` 包含所請求的模型或 MCP 工具。
3. 對於委派的 MCP 工具呼叫，員工也具備該 MCP 伺服器的存取權。

## 錯誤參考 {#error-reference}

使用下表解決 LiteLLM 回傳的確切錯誤：

| 錯誤訊息 | 狀態 | 提供者 | 修正方式 |
| --- | --- | --- | --- |
| `Add this issuer to litellm_jwtauth.issuers with an audience and agent_identity_provider: okta first` | `400` | Okta | 在 `general_settings.litellm_jwtauth.issuers` 下加入 `agent_identity_provider: okta`、`okta_org` 與 `audience`，然後重新啟動 LiteLLM。 |
| `Configure trusted JWT issuer and audience validation for this Entra tenant first` | `400` | Entra | 在 `general_settings.litellm_jwtauth.issuers` 下加入附 `audience: "<LITELLM_API_APP_ID>"` 的 `https://login.microsoftonline.com/<TENANT_ID>/v2.0`，然後重新啟動 LiteLLM。 |
| `Autonomous mode requires the Enterprise application service-principal object ID` | `400` | Entra | 將 `identity.service_principal_id` 設為 Enterprise Application Object ID UUID。 |
| `Delegated agents require Microsoft SSO for the same trusted tenant` | `400` | Entra | 在 LiteLLM 上設定 `MICROSOFT_TENANT`（與 `tenant_id` 相符）、`MICROSOFT_CLIENT_ID` 與 `MICROSOFT_CLIENT_SECRET`，並註冊 `<PROXY_BASE_URL>/sso/callback`。 |
| `Bind an identity before enabling this managed agent` | `400` | 兩者皆然 | 重新啟用先前解除綁定的代理程式時，提供作用中的 `identity` 物件。 |
| `Okta application was already registered to another agent` / `Entra application was already registered to another agent` | `409` | 兩者皆然 | 該 `client_id` 或 `workload_principal_id` 已為另一個代理程式作用中或在其 `retired_identities` 中。請建立新的 IdP 應用程式。 |
| `Agent is disabled or no longer bound to an identity` | `403` | 兩者皆然 | 在代理程式上設定 `enabled: true` 或重新綁定作用中的身分。 |
| `Agent execution is disabled` | `403` | Okta | 已戳記的 ID-JAG 權杖呼叫了已停用或已解除綁定的代理程式。設定 `enabled: true`（或重新綁定並啟用，然後兌換新的斷言）。 |
| `Agent is not enabled for this execution mode` | `403` | Okta | 自主權杖呼叫了僅限 `delegated` 的代理程式，或委派／`act` 權杖呼叫了僅限 `autonomous` 的代理程式。 |
| `Delegated token contradicts the configured agent identity or mode` / `Application token contradicts the configured agent identity or mode` | `403` | Entra | 檢查 `execution_mode`、`service_principal_id` 與權杖 `oid` 的對應，以及權杖攜帶的是 `scp`（委派）還是 `roles`（自主）。 |
| `Token lacks the required scopes` / `Token lacks the required delegated scopes` / `Token lacks the required application roles` | `403` | 兩者皆然 | 在 Okta 或 Entra 中授予缺少的範圍或應用程式角色，或更新綁定上的 `required_scopes` / `required_roles`。 |
| `Token actor does not match its client` | `403` | Okta | 在 `act` 權杖上，`cid` 與綁定到最外層 `act.sub` 的代理程式不相符。 |
| `The delegated person has no LiteLLM user` / `The delegated person has been deactivated` | `403` | Okta | 佈建或重新啟用與 `user_id_jwt_field` 或 `user_email_jwt_field` 相符的 LiteLLM 使用者。 |
| `The delegated user must first sign in through trusted Microsoft SSO` | `403` | Entra | 請員工透過 Microsoft SSO 登入 LiteLLM 一次。 |
| `Native agent-user authentication is not supported by this binding` | `403` | Entra | 權杖攜帶的 `xms_sub_fct` 包含 `13`。請使用標準委派使用者權杖或自主應用程式權杖。 |
| `Agent binding changed; redeem a new assertion` | `403` | Okta | 已戳記的 ID-JAG 權杖在代理程式解除綁定並重新綁定後被使用。請在 `POST /token` 兌換新的 ID-JAG 斷言。 |
| `Agent authorization is temporarily unavailable` | `503` | 兩者皆然 | 資料庫或快取查詢失敗。LiteLLM 會採 fail-closed，直到儲存空間復原。 |
