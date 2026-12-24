---
title: 子代理程式與 MCP
sidebar_label: 子代理程式與 MCP
description: 設定使用 Okta 權杖交換的多代理程式委派、上游 MCP 伺服器憑證，以及受管理代理程式的傳入 Okta Cross App Access（ID-JAG）。
---

# 子代理程式與 MCP {#subagents-and-mcp}

Microsoft Entra 每位使用者 MCP OAuth <SinceVersion v="1.105.0" /> · Okta 代理程式鏈與 ID-JAG <SinceVersion v="1.114.0" />

本指南適用於已在 LiteLLM 中擁有可運作的 Okta 或 Microsoft Entra 代理程式的平台管理員。使用下表查看哪些章節適用於您的身分提供者：

| 模式 | Okta | Microsoft Entra |
| --- | --- | --- |
| [以每位使用者 OAuth 連接外部 MCP 伺服器](#connect-an-external-mcp-server-with-per-user-oauth-okta-and-microsoft-entra) | 支援 | 支援 |
| [以 Okta `act` 鏈將工作委派給子代理程式](#delegate-work-to-subagents-with-okta-act-chains-okta-only) | 支援 | 不支援 |
| [以 Okta ID-JAG 連接內部 MCP 伺服器](#connect-an-internal-mcp-server-with-okta-id-jag-okta-only) | 支援 | 不支援 |
| [以傳入 Okta Cross App Access（ID-JAG）呼叫 LiteLLM](#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only) | 支援 | 不支援 |

如果您尚未註冊第一個代理程式，請先完成 [Okta 設定](./okta_setup.md) 或 [Microsoft Entra 設定](./entra_setup.md)。

## 開始之前 {#before-you-begin}

請確認您具備：

- 可運作的 LiteLLM Enterprise proxy，具備 PostgreSQL 且已啟用 Agent Identity。
- 您的 LiteLLM master key（`<LITELLM_MASTER_KEY>`）。
- 至少一個已從 [Okta 設定](./okta_setup.md) 或 [Microsoft Entra 設定](./entra_setup.md) 註冊的代理程式。

## 以 Okta `act` 鏈將工作委派給子代理程式（僅限 Okta） {#delegate-work-to-subagents-with-okta-act-chains-okta-only}

當聊天應用程式呼叫助理、助理再呼叫研究子代理程式時，每一跳都會使用 RFC 8693 權杖交換與 Okta 交換父權杖。Okta 將原始員工保留在權杖上，並將每個呼叫代理程式的 client ID 堆疊在巢狀的 `act` 宣告內。

![多代理程式委派鏈：Chat App 交換至 Assistant，Assistant 交換至 Research Subagent，LiteLLM 強制執行已綁定子代理程式自身的權限，同時在 agent_actor_chain 中記錄多達 5 個權杖 actor ID。](./subagent-chain.svg)

### LiteLLM 如何檢查已綁定的子代理程式鏈 {#how-litellm-checks-a-bound-subagent-chain}

當 LiteLLM 收到帶有 `act` 鏈的權杖時，會執行以下檢查：

1. **已綁定 actor 的擁有權：** 當最外層 `act.sub` 與已綁定的 Okta 代理程式相符時，該子代理程式擁有權限，且權杖的 `cid` 必須與其相符。如果最外層 `act.sub` 沒有綁定，LiteLLM 可以退回使用符合資格的 `cid` 綁定。
2. **委派模式：** 子代理程式必須使用 `execution_mode: "delegated"` 或 `"both"`。
3. **呼叫者存取權：** 已登入的員工必須具備叫用該子代理程式的權限，無論是直接在其使用者帳號上，還是透過其團隊。
4. **稽核鏈記錄：** LiteLLM 在 Spend Logs 的 `metadata.agent_actor_chain` 下記錄權杖 `act` 宣告中多達 5 個呼叫者 ID。LiteLLM 將此欄位儲存為逗號分隔字串，例如 `"0oa1research,0oa1assistant,0oa1chatapp"`。

### 註冊助理與子代理程式配對 {#register-an-assistant-and-subagent-pair}

若要設定兩跳的助理與子代理程式流程，請遵循以下步驟：

1. 以助理自己的 Okta `client_id`（`0oa1assistant`）、`execution_mode: "delegated"` 與其自己的 `object_permission` 註冊助理。
2. 以子代理程式自己的 Okta `client_id`（`0oa1research`）、`execution_mode: "delegated"` 與較狹窄的 `object_permission` 註冊子代理程式。
3. 將兩個 `agent_id` 值直接授予員工，或將兩個 ID 加入員工所屬團隊的 `object_permission.agents`。

### 驗證子代理程式 Spend Logs {#verify-subagent-spend-logs}

透過助理傳送一個請求，再透過子代理程式傳送第二個請求，然後檢查 LiteLLM Spend Logs：

- 助理呼叫記錄的 `metadata.actor_agent_id` 設定為助理的 `agent_id`。
- 子代理程式呼叫記錄的 `metadata.actor_agent_id` 設定為子代理程式的 `agent_id`、相同的 `metadata.verified_human_user_id`，以及多達 5 跳的逗號分隔字串 `metadata.agent_actor_chain`。

## 將代理程式連接到 MCP 伺服器 {#connect-agents-to-mcp-servers}

在以下兩種憑證模式中，LiteLLM 先檢查 MCP 權限，然後為 MCP 伺服器取得個別的上游憑證。上游 MCP 伺服器收到的是該取得的資源權杖，而非代理程式的閘道權杖。

本指南涵蓋每位使用者 OAuth 與 Okta `oauth2_id_jag`。其他 MCP 驗證模式可以使用明確提供給上游使用的憑證。

![LiteLLM 處每位使用者 OAuth 與 Okta ID-JAG 的 MCP 憑證邊界：LiteLLM 檢查代理程式與使用者的 MCP 權限，取得個別的上游憑證（每位使用者 OAuth 或 Okta ID-JAG 資源權杖），並將該取得的權杖傳送給 MCP 伺服器。](./mcp-credential-boundary.svg)

### 以每位使用者 OAuth 連接外部 MCP 伺服器（Okta 與 Microsoft Entra） {#connect-an-external-mcp-server-with-per-user-oauth-okta-and-microsoft-entra}

當每位員工在外部工具（例如 Linear 或 GitHub）上授權自己的帳號時，請使用每位使用者 OAuth。

1. 遵循 [MCP 每位使用者驗證](../../mcp_per_user_auth.md) 設定 MCP 伺服器，並請員工連接其外部帳號。
2. 將 MCP 伺服器或其 `mcp_access_groups` 授予代理程式的 `object_permission`。
3. 將同一個 MCP 伺服器或 `mcp_access_groups` 直接授予員工，或透過其團隊授予。委派的 MCP 工具呼叫要求代理程式與已驗證的員工都具備存取權。
4. 透過委派代理程式傳送工具呼叫。LiteLLM 驗證兩項授權，並將員工儲存的 OAuth 權杖傳送給 MCP 伺服器。

### 以 Okta ID-JAG 連接內部 MCP 伺服器（僅限 Okta） {#connect-an-internal-mcp-server-with-okta-id-jag-okta-only}

當 LiteLLM 在內部 MCP 伺服器的 Okta 授權伺服器處，將使用者身分斷言交換為上游權杖時，請使用 Okta Cross App Access（`oauth2_id_jag`）。

1. 使用 `oauth2_id_jag` 與 `private_key_jwt` 驗證將 MCP 伺服器加入 `config.yaml`。Okta 要求 ID-JAG 交換使用已簽署的用戶端斷言，而非靜態 `client_secret`：

```yaml
mcp_servers:
  spend_service:
    url: "https://spend-mcp.internal.example.com/mcp"
    transport: "http"
    auth_type: "oauth2_id_jag"
    token_exchange_endpoint: "https://acme.okta.com/oauth2/v1/token"
    id_jag_resource_token_endpoint: "https://acme.okta.com/oauth2/<resource-auth-server-id>/v1/token"
    audience: "https://acme.okta.com/oauth2/<resource-auth-server-id>"
    client_id: "0oa1litellmrequestor"
    client_private_key: os.environ/XAA_PRIVATE_KEY
    client_private_key_id: "<jwks_kid>"
    client_assertion_signing_alg: RS256
    scopes: ["spend:read"]
```

其中：

- `token_exchange_endpoint` 是您的 Okta 組織授權伺服器權杖端點，用於第 1 段。
- `id_jag_resource_token_endpoint` 是 MCP 伺服器的資源授權伺服器權杖端點，用於第 2 段。
- `audience` 是資源授權伺服器識別碼。
- `client_private_key` 與 `client_private_key_id` 是 LiteLLM 請求應用程式的 PEM 私密金鑰與金鑰 ID。

2. 確保第 1 段與 Okta 的權杖交換有可用的使用者身分斷言，無論是在員工透過 SSO 登入時擷取，還是明確提供給傳出交換使用。

請注意 IdP 權杖交換與 MCP 伺服器呼叫之間的邊界：

- 在 `oauth2_id_jag` 工具路徑上，LiteLLM 的解析器可以在檢查 SSO 斷言儲存區之前，將傳入的 bearer 權杖擷取為交換主體。
- 代理程式的閘道存取權杖不是 Okta 第 1 段預期的使用者 ID 權杖，因此請勿依賴它作為主體斷言。
- 在沒有可用主體斷言的單一伺服器 MCP 請求上，LiteLLM 回傳 `412 Precondition Failed`。

完整的 Okta 請求應用程式設定，請參閱 [LiteLLM 作為請求應用程式](../id_jag/requesting_app.md) 與 [MCP ID-JAG](../../mcp_id_jag.md)。

## 以傳入 Okta Cross App Access（ID-JAG）呼叫 LiteLLM（僅限 Okta） {#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only}

Okta 代理程式不必在每個請求上傳送自訂授權伺服器存取權杖，而是可以在 LiteLLM `POST /token` 兌換 ID-JAG 斷言。組織 JWKS URL 與用戶端驗證設定，請參閱 [LiteLLM 作為資源應用程式](../id_jag/resource_app.md)。

### 傳入 ID-JAG 的先決條件 {#prerequisites-for-inbound-id-jag}

在 `POST /token` 兌換斷言之前，請驗證以下所有項目：

- **已設定 Okta 組織發行者：** 在 `general_settings.litellm_jwtauth.issuers` 下加入您的 Okta 組織發行者（`https://acme.okta.com`），附 `agent_identity_provider: okta`、`okta_org` 與已驗證的 `audience`。此組織發行者與用於直接 Okta 存取權杖的自訂授權伺服器（`https://acme.okta.com/oauth2/default`）是分開的。省略 `okta_org` 或 `audience` 會使發行者設定驗證失敗。
- **請求應用程式已列入允許清單：** 在 `general_settings.litellm_jwtauth.id_jag_requesting_apps` 下列出請求的 Okta 應用程式。
- **已設定閘道 URL 與 Redis：** 在 LiteLLM 上設定 `PROXY_BASE_URL` 與共用 Redis。
- **無 JWT 對 Virtual Key 對應：** 在部署上停用 JWT 對 Virtual Key 對應。將 IdP JWT 對應到 Virtual Key 的部署無法使用此授權。
- **相符的資源與範圍：** 僅來自直接 Okta 綁定的 `litellm.invoke` 範圍無法通過聊天呼叫的傳入兌換。請在斷言中要求裸 `PROXY_BASE_URL` 資源，並在任何綁定要求的範圍之外加入 `litellm:llm`，或註冊具有相符範圍預期的個別綁定。

### LiteLLM 如何戳記並驗證已兌換的權杖 {#how-litellm-stamps-and-validates-redeemed-tokens}

當傳入的 ID-JAG 斷言與已註冊的委派代理程式綁定相符時，LiteLLM 執行以下步驟：

1. LiteLLM 驗證斷言、檢查 `required_scopes`，並檢查已驗證員工的呼叫者存取權。
2. LiteLLM 以 `agent_id` 與綁定的目前 `revision` 戳記發出的 LiteLLM 存取權杖。
3. 在之後每個使用該已戳記權杖的請求上，LiteLLM 檢查代理程式已啟用，且 `binding.revision` 仍然相符。

### 傳入 ID-JAG 的停用與解除綁定差異 {#disabling-vs-unbinding-for-inbound-id-jag}

停用代理程式與解除綁定其身分對已戳記的 ID-JAG 權杖有不同影響：

| 動作 | API 承載 | 對綁定 `revision` 的影響 | 下一次呼叫的錯誤 | 如何恢復存取權 |
| --- | --- | --- | --- | --- |
| **停用** | `{"enabled": false}` | 保留目前的 `revision` | `Agent execution is disabled` | 設定 `{"enabled": true}`。既有未到期的已戳記權杖再次運作。 |
| **解除綁定** | `{"identity": null}` | 將綁定標記為非作用中、停用代理程式，並輪替 `revision` | 解除綁定期間為 `Agent execution is disabled`；重新綁定後為 `Agent binding changed; redeem a new assertion` | 綁定新身分、設定 `{"enabled": true}`，並在 `POST /token` 兌換新的 ID-JAG 斷言。 |

這兩個動作都不會取消已被 LiteLLM 接受的請求，也不會撤銷原始 IdP 權杖在其他服務上的效力。

## 後續步驟 {#whats-next}

- 在[最佳做法與疑難排解](./best_practices.md)中檢閱正式環境安全性與錯誤修正方式。
- 在 [LiteLLM 作為資源應用程式](../id_jag/resource_app.md) 與 [LiteLLM 作為請求應用程式](../id_jag/requesting_app.md) 中設定完整的 Okta Cross App Access。
