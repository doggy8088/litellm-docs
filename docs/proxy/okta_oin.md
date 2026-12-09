---
title: 以 Okta 設定 LiteLLM 閘道
sidebar_label: Okta OIN 設定
description: 設定 LiteLLM 閘道的 Okta 目錄整合，以支援 OIDC SSO、Just-In-Time 佈建，以及 Cross App Access 資源權限。
---

{/* keep-version-note: This guide combines existing SSO, JIT, and XAA features rather than introducing one feature release. */}

# 以 Okta 設定 LiteLLM 閘道 {#configure-litellm-gateway-with-okta}

為您組織的 LiteLLM Admin UI，設定來自 Okta Integration Network（OIN）的 LiteLLM 閘道整合。每個部署都使用其專屬的 Okta 應用程式執行個體與用戶端憑證。

:::info 目錄可用性

下方的目錄設定適用於 **LiteLLM Gateway** 已出現在您的 Okta 應用程式目錄中的情況。如果尚未出現，請使用[自訂 Okta OIDC 應用程式設定](./admin_ui_sso.md#step-1-create-an-oidc-application-in-okta)。持有已產生測試執行個體的 OIN 審查人員，可以使用該執行個體的憑證，繼續進行[設定 LiteLLM SSO](#2-configure-litellm-sso)。

:::

## 先決條件 {#prerequisites}

您需要一位能新增應用程式並指派使用者的 Okta 管理員，以及一位能更新閘道設定並重新啟動部署的 LiteLLM 管理員。LiteLLM 必須已搭配資料庫、master key 與位於穩定 HTTPS URL 的 Admin UI 執行。超過五位使用者的 SSO 需要 LiteLLM Enterprise 授權；XAA 資源存取也需要 Enterprise 授權。

請使用一位已填寫名字、姓氏與電子郵件地址的 Okta 測試使用者。該使用者的電子郵件網域與角色，必須符合 LiteLLM 中設定的任何登入限制。在測試設定期間，請保留一種管理員復原方式。

範例使用 `https://litellm.example.com` 代表 LiteLLM 部署，並使用 `https://your-org.okta.com` 代表 Okta 組織。請將這些換成您自己的值。請使用 Okta 登入網域，而不是含有 `-admin` 的 Admin Console 網域。

## 支援的功能 {#supported-features}

| 功能 | 行為 |
| --- | --- |
| SP 起始的 OIDC SSO | 使用者從 LiteLLM Admin UI 開始登入。 |
| IdP 起始的 OIDC SSO | 使用者在 Okta 儀表板上選取 LiteLLM Gateway 磚；LiteLLM 會啟動 OIDC 授權流程。 |
| Just-In-Time 佈建 | 第一次成功以 SSO 登入時，若使用者的 LiteLLM 帳戶尚不存在，會建立該帳戶。 |
| XAA 資源存取 | 已核准的應用程式可以代表使用者，請求存取 LiteLLM LLM 或 MCP API。請使用下方連結的資源應用程式指南，另外設定此功能。 |

此整合使用授權碼流程與 Okta 的組織授權伺服器。它不包含 SCIM 佈建、群組推送或 Single Logout。移除 Okta 指派會阻止後續的 SSO 登入；它不會刪除 LiteLLM 使用者，也不會撤銷現有的 LiteLLM 工作階段與憑證。請將這些項目納入您的離職流程，在 LiteLLM 中管理。

## 1. 在 Okta 中新增 LiteLLM Gateway {#1-add-litellm-gateway-in-okta}

1. 在 Okta Admin Console 中，開啟 **Applications and Resources > Applications**（或 **Applications > Applications**），然後選取 **Browse App Catalog**。
2. 搜尋 **LiteLLM Gateway**，開啟該整合，然後選取 **Add Integration**。
3. 在 **LiteLLM hostname (without https:// or trailing slash)** 中，只輸入您的部署主機名稱，例如 `litellm.example.com`。請勿輸入配置（scheme）、`/ui` 之類的路徑，或結尾斜線。
4. 完成應用程式建立流程。在該應用程式的 **Sign On** 索引標籤上，將其 **Client ID** 與 **Client secret** 複製到您的部署密鑰管理員。這些憑證屬於這位客戶的 Okta 應用程式執行個體。
5. 開啟 **Assignments**，並指派可登入 LiteLLM 的使用者或群組。對於需要 IdP 起始登入的使用者，請保持應用程式磚可見。

主機名稱決定以下 SSO URL：

| 用途 | 範例 |
| --- | --- |
| 登入回呼 | `https://litellm.example.com/sso/callback` |
| 從 Okta 起始登入 | `https://litellm.example.com/sso/key/generate` |
| LiteLLM Admin UI | `https://litellm.example.com/ui` |

請在設定 XAA 之前選定最終主機名稱。其資源授權伺服器的發行者（issuer）必須與已部署的閘道 URL 完全相符。

## 2. 設定 LiteLLM SSO {#2-configure-litellm-sso}

在 LiteLLM 部署中設定以下環境變數。請從您的密鑰管理員注入用戶端密鑰；範例僅包含預留位置。請使用上方建立的 **LiteLLM Gateway** 應用程式執行個體的憑證。

```dotenv
PROXY_BASE_URL="https://litellm.example.com"
GENERIC_CLIENT_ID="<client-id-from-the-LiteLLM-Gateway-Okta-app>"
GENERIC_CLIENT_SECRET="<client-secret-from-the-same-Okta-app>"
GENERIC_AUTHORIZATION_ENDPOINT="https://your-org.okta.com/oauth2/v1/authorize"
GENERIC_TOKEN_ENDPOINT="https://your-org.okta.com/oauth2/v1/token"
GENERIC_USERINFO_ENDPOINT="https://your-org.okta.com/oauth2/v1/userinfo"
GENERIC_SCOPE="openid profile email"
GENERIC_INCLUDE_CLIENT_ID="false"
GENERIC_CLIENT_USE_PKCE="true"
GENERIC_USER_ID_ATTRIBUTE="sub"
GENERIC_USER_EMAIL_ATTRIBUTE="email"
GENERIC_USER_DISPLAY_NAME_ATTRIBUTE="name"
GENERIC_USER_FIRST_NAME_ATTRIBUTE="given_name"
GENERIC_USER_LAST_NAME_ATTRIBUTE="family_name"
```

請勿設定 `GENERIC_CLIENT_STATE`，讓 LiteLLM 為每次登入產生新的 state。更新設定後，請使用您平常的部署程序重新啟動閘道。如果 SSO 設定已透過 Admin UI 儲存，請將其與部署設定核對一致，讓 LiteLLM 使用相同的用戶端與相同的端點。

對於此目錄整合，請使用上方顯示的組織端點。`/oauth2/default` 端點屬於自訂授權伺服器，不用於 OIN SSO。請勿將 `offline_access` 或 XAA API 範圍加入 `GENERIC_SCOPE`。

宣告（claim）對應如下：

| Okta 宣告 | LiteLLM 用途 |
| --- | --- |
| `sub` | LiteLLM 使用者的穩定身分識別。 |
| `email` | 使用者電子郵件地址。 |
| `name` | 顯示名稱，儲存為使用者的別名。 |
| `given_name`、`family_name` | 登入時收到的名字與姓氏；當缺少合適的顯示名稱時，LiteLLM 可將兩者組合為別名。 |

LiteLLM 將使用者的組合顯示名稱儲存在 `user_alias` 中；本指南不要求另外的名字與姓氏資料庫欄位。請保持以 `sub` 作為身分識別對應，讓個人電子郵件或姓名的變更不會改變已設定的身分識別鍵。對於現有部署，請在變更此設定之前，先檢視現有的使用者對應。

請使用 [SSO 權限](./access_management/sso_permissions.md)設定 LiteLLM 角色、團隊成員資格，以及模型或 MCP 權限。僅成功登入並不會授予 proxy 管理員權限，也不會授予每個模型與工具的存取權。

## 3. 測試 SP 起始的 SSO {#3-test-sp-initiated-sso}

1. 在新的瀏覽器工作階段中開啟 `https://litellm.example.com/ui`，並選取 **SSO**。
2. 使用已指派的使用者，在您的 Okta 登入頁面上完成驗證，包括您組織政策要求的驗證方法。
3. 確認您以預期的使用者身分返回 LiteLLM Admin UI。檢查顯示的身分與電子郵件。

直接登入的進入點是 `https://litellm.example.com/sso/key/generate`。

## 4. 測試 IdP 起始的 SSO {#4-test-idp-initiated-sso}

1. 在新的瀏覽器工作階段中，以已指派的使用者登入您的 Okta End-User Dashboard。
2. 選取 **LiteLLM Gateway** 應用程式磚。
3. 確認 LiteLLM Admin UI 以該使用者身分開啟，並顯示預期的身分與電子郵件。

## 5. 驗證 Just-In-Time 佈建 {#5-verify-just-in-time-provisioning}

1. 選擇一位已指派、但尚無 LiteLLM 帳戶的 Okta 使用者。確認該使用者的名字、姓氏與電子郵件已在 Okta 中填寫，且 LiteLLM 的登入限制允許該使用者。
2. 完成上方任一登入流程。您不需要預先建立該使用者的 LiteLLM 帳戶。
3. 以 LiteLLM 管理員身分開啟 **Internal Users**，並確認存在一筆新的使用者記錄，帶有預期的電子郵件與組合顯示名稱。採用上方對應時，新使用者的身分識別來自 Okta 的 `sub` 宣告。
4. 登出，並為同一位使用者重複登入。確認使用的是現有帳戶，且其權限適當。

JIT 會在互動式 SSO 期間建立 LiteLLM 使用者。對於 XAA 資源存取，該使用者必須已存在於 LiteLLM 中，並具備所請求操作所需的模型或 MCP 權限。

## 設定 XAA 資源存取 {#configure-xaa-resource-access}

若要讓另一個應用程式代表使用者呼叫 LiteLLM，請遵循 [LiteLLM 作為資源應用程式：Okta 設定](https://docs.litellm.ai/docs/proxy/id_jag/resource_app?idp=okta#okta)。這是與 Admin UI 登入分開的設定，需要 JWT 驗證、資料庫、用於斷言重放保護的共用 Redis，以及在 LiteLLM 中已允許的請求應用程式註冊。

資源發行者與 ID-JAG 受眾（audience）是閘道的裸 HTTPS 來源（origin），例如 `https://litellm.example.com`。LiteLLM 在 `/token` 公開其 token 端點，並在 `/.well-known/oauth-authorization-server` 公開授權伺服器中繼資料。

| XAA 範圍 | API 存取 |
| --- | --- |
| `litellm:llm` | LLM API 路由，受使用者的 LiteLLM 權限約束。 |
| `litellm:mcp` | MCP 閘道路由，受使用者的 LiteLLM 權限約束。 |
| `litellm:llm litellm:mcp` | 兩組路由。 |

在 LiteLLM 資源應用程式上啟用 Cross App Access，將呼叫端的 AI 代理程式連接到它，並選取該代理程式需要的範圍。該連線的用戶端 ID 必須識別請求應用程式在 LiteLLM 的註冊。該資源註冊的用戶端憑證，與上方使用的 LiteLLM Gateway OIDC SSO 憑證不同；完整的註冊與交換順序請遵循資源指南。

當應用程式需要 LLM 與 MCP 兩種存取權時，請請求兩個範圍。請使用裸閘道來源作為該組合存取的資源識別碼；以 `/mcp` 結尾的僅 MCP 資源識別碼，會將存取限制在 MCP 路由。

## 疑難排解 {#troubleshooting}

| 症狀 | 檢查項目 |
| --- | --- |
| Okta 回報無效的重新導向 URI | Okta 應用程式中的主機名稱與 `PROXY_BASE_URL` 必須指向相同部署。回呼確切為 `https://<hostname>/sso/callback`。 |
| 登入傳回 `invalid_client` 或 `invalid_client_secret` | 從同一個 LiteLLM Gateway Okta 應用程式執行個體複製用戶端 ID 與作用中的密鑰。檢查是否有過時的密鑰，或相互衝突的已儲存 SSO 設定。 |
| 使用者無法開啟應用程式，或應用程式磚不存在 | 檢查使用者的 Okta 應用程式指派、磚的可見性，以及適用的 Okta 政策。 |
| Okta 驗證成功，但 LiteLLM 拒絕存取 | 檢查 LiteLLM 電子郵件網域限制、UI 存取模式、使用者角色、資料庫連線與授權。 |
| 未建立新使用者 | 檢查閘道記錄、資料庫可用性，以及該使用者是否已存在。確認已指派的使用者受 LiteLLM 登入限制允許。 |
| 缺少姓名或電子郵件 | 請求 `openid profile email`、填寫 Okta 個人檔案，並使用上方的明確宣告對應。現有手動設定的別名可保持不變。 |
| XAA 拒絕受眾或資源 | 檢查為 LiteLLM 資源應用程式註冊的發行者、閘道的 `PROXY_BASE_URL`，以及 ID-JAG 受眾。全程使用相同的穩定來源。 |
| XAA 只授權一類 API | 確認資源連線與 token 請求包含預期的範圍。組合 LLM 與 MCP 存取需要兩個範圍，以及裸來源資源識別碼。 |

如需更多登入疑難排解，請參閱 [LiteLLM OIDC SSO 指南](./admin_ui_sso.md#troubleshooting)。如需部署專屬協助，請聯絡您的 LiteLLM 管理員，或您現有的 LiteLLM Enterprise 支援聯絡窗口。請附上 LiteLLM 版本、受影響的流程與錯誤訊息；請省略用戶端密鑰、token 與密碼。
