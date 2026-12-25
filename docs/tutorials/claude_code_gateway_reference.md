---
title: Claude Code 閘道參考
sidebar_label: 閘道參考
displayed_sidebar: tutorialSidebar
---

import Image from '@theme/IdealImage';

# Claude Code 閘道參考 {#claude-code-gateway-reference}

請先從 [Claude Code SSO 設定](./claude_code_gateway.md) 開始，選擇並設定登入流程。

讓開發者透過您的 SSO 提供者（或他們的 LiteLLM 登入 <SinceVersion v="1.114.0" />）登入 Claude Code，不必使用 API 金鑰。LiteLLM 提供與 Anthropic 自行託管的 [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway) 相同的閘道通訊協定。Claude Code 的 `/login` 會開啟 **Cloud gateway** 畫面。開發者在瀏覽器中透過您的身分提供者（或 Admin UI 登入表單 <SinceVersion v="1.114.0" />）登入，之後的每個請求都帶有與該開發者的使用者和團隊綁定的 LiteLLM 權杖，因此支出、預算與記錄都按個人歸因，無需核發或輪替任何東西

<EnterpriseFeature feature="SSO">自 v1.76.0 起，SSO 對最多 5 位使用者免費。超過此數，需要企業授權。</EnterpriseFeature>

此流程可搭配 LiteLLM 支援的任何 SSO 提供者（Google、Microsoft Entra ID、Okta，或透過通用用戶端的任何 OIDC 提供者）。它與 [Claude Code 搭配 Okta SSO (JWT Auth)](./claude_code_okta_sso) 不同，後者由輔助腳本取得 IdP 權杖，Claude Code 再將該權杖作為其 API 金鑰傳送：在此流程中沒有要散布的腳本，登入是 Claude Code 本身的功能，且 proxy 可以將[受管理設定](#4-push-managed-settings-from-the-proxy)推送給每個已登入的用戶端。開發者的電腦需要 Claude Code v2.1.195 或更新版本

## 運作方式 {#how-it-works}

Claude Code 從受管理設定檔讀取閘道 URL，取得閘道的 OAuth 探索文件，並要求開發者信任該閘道一次。接著它啟動 [OAuth 裝置授權](https://www.rfc-editor.org/rfc/rfc8628)流程：終端機顯示一組短代碼，並在 LiteLLM 的登入頁面開啟瀏覽器。開發者透過其身分提供者或 Admin UI 登入表單 <SinceVersion v="1.114.0" /> 登入，若屬於多個團隊且未設定[預設團隊](#set-a-default-team-for-gateway-sign-in)，則選取一個團隊 <SinceVersion v="1.109.0" />，並確認代碼，而一直在輪詢權杖端點的 Claude Code 會收到 LiteLLM CLI 權杖與刷新權杖。CLI 權杖是 proxy 加密的 LiteLLM 憑證，範圍限定於開發者的使用者與團隊，預設有效 24 小時。它不含身分提供者的宣告，[自訂回呼會改從 proxy 填入的欄位讀取開發者](#identify-the-developer-in-a-custom-callback)。Claude Code 會在它過期前以刷新權杖更新它，因此持續使用 Claude Code 的開發者不會被送回瀏覽器（請參閱[工作階段存續時間與登出](#session-lifetime-and-sign-out)）。Claude Code 儲存這兩個權杖，以 CLI 權杖取得受管理設定，並將每個推論請求以它作為 bearer token 傳送到 `/claude_code_gateway/v1/messages`。在底層，閘道重複使用 proxy 既有的 [CLI SSO 裝置流程](../proxy/cli_sso)，因此適用於 `lite login` 的一切（SSO 提供者、團隊成員資格、模型存取權、預算）在此都適用

## 1. 開啟閘道 {#1-turn-the-gateway-on}

在 `general_settings` 中啟用閘道。`anthropic/*` 萬用字元很重要：Claude Code 會自行挑選它要求的模型名稱，因此 proxy 需要能解析它傳送的任何名稱，而在它旁邊放一個具名別名，可讓您有一個穩定的名稱可授權給團隊。[設定預設模型](#set-the-default-model)說明如何變更 Claude Code 預設使用的模型

```yaml
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_claude_code_gateway: true
```

瀏覽器這一端是 proxy 的 Admin UI 登入。若要使用您的 SSO 提供者，請依照 [SSO for Admin UI](../proxy/admin_ui_sso) 的說明設定它，並將 `<proxy base url>/sso/callback` 註冊為重新導向 URI。Google 需要兩個變數；Microsoft、Okta 與通用 OIDC 在該頁面上有各自的一組設定。

```bash
export GOOGLE_CLIENT_ID="<client id>"
export GOOGLE_CLIENT_SECRET="<client secret>"
export PROXY_BASE_URL="https://litellm.internal.example.com"
litellm --config config.yaml
```

沒有 SSO 提供者的 proxy 也能運作 <SinceVersion v="1.114.0" />。瀏覽器會經過 Admin UI 使用者名稱／密碼登入表單，然後回到代碼頁面。每位開發者都需要具有密碼的 LiteLLM 使用者（例如來自 [Admin UI 邀請連結](../proxy/ui#invite-other-users)）。仍需變更管理員所設密碼的使用者，會先變更密碼，然後回到同一次登入。以無角色建立的使用者也會登入，該角色即 proxy 在其他所有地方指派給該使用者的角色（`internal_user`，或在 `default_internal_user_params` 有設定時為 `internal_user_viewer`）。具有[自訂 UI SSO 處理常式](../proxy/custom_sso)的 proxy，會透過該處理常式讓瀏覽器登入，即使它同時具有 SSO 提供者也一樣 <SinceVersion v="1.114.0" />。登入表單需要 Admin UI，因此設定了 `DISABLE_ADMIN_UI`、沒有 SSO 提供者也沒有自訂 UI SSO 處理常式的 proxy，只會顯示「Admin UI is Disabled」頁面。

代碼頁面會指出瀏覽器以哪個帳戶登入 <SinceVersion v="1.114.0" />，master key 的管理員是 `default_user_id`。在沒有 SSO 的 proxy 上，瀏覽器已以其他身分登入儀表板的開發者，會先登出該儀表板，然後再次執行 `/login`。

`PROXY_BASE_URL` 是開發者連接的來源。閘道以它建立探索文件、權杖端點與瀏覽器驗證 URL，因此在負載平衡器或 TLS 終結器後面時，它必須指出對外公開的來源，而不是 pod。Claude Code 只會登入主機名稱解析到私人位址（RFC 1918、link-local、CGNAT `100.64.0.0/10`、IPv6 ULA `fc00::/7` 或 loopback）的閘道，因為受信任的閘道可以推送會在開發者電腦上執行指令的設定。請將 proxy 放在 TLS 後面的內部主機名稱上；CLI 會在首次連接時依主機名稱釘選 TLS 憑證。如下方螢幕截圖所示，loopback 上的純 `http://` 可用於本機測試

有兩個選填設定可調整此流程。`LITELLM_CLI_JWT_EXPIRATION_HOURS` 設定工作階段權杖在兩次更新之間的存續時間（預設 `24`）。Claude Code 會在工作階段權杖過期前以刷新權杖更新它，因此開發者可以保持登入超過該存續時間。工作階段會在 14 天沒有更新、更新遭到拒絕，或開發者執行 `/logout` 時結束（請參閱[工作階段存續時間與登出](#session-lifetime-and-sign-out)）。請將它保持在 `336` 或以下，因為存續時間比 14 天刷新權杖更長的工作階段權杖，會比用來更新它的權杖活得更久，而開發者在它過期時就得回到 `/login`。在 `general_settings` 下設定 `allow_cli_sso_verification_uri_complete: true` 會將 `verification_uri_complete` 加入裝置授權回應，它將代碼放在 URL 中，讓支援它的用戶端開啟瀏覽器頁面時代碼已經填好。它預設關閉，因為輸入代碼正是將瀏覽器頁面與啟動登入的終端機綁定的方式；請參閱[預先填入驗證碼](../proxy/cli_sso#pre-fill-the-verification-code)

若有多個 worker 或 replica，瀏覽器這一端與終端機的輪詢可能落在不同的處理程序上，而登入狀態存放在 proxy 的 CLI SSO 快取中。哪些刷新權杖已被使用或撤銷的記錄也存放在 proxy 的快取中，從未看過該記錄的處理程序會接受另一個處理程序已經輪替或撤銷的刷新權杖。請設定 Redis（環境中的 `REDIS_HOST`、`REDIS_PORT` 與 `REDIS_PASSWORD`，或 `general_settings.coordination_redis`）讓該快取共用，或只執行單一 worker。Redis 無法連接時，更新或登出會回應 `503 temporarily_unavailable` 而不是猜測，Claude Code 會繼續使用它持有的工作階段權杖，稍後再更新

### 為閘道登入設定預設團隊 {#set-a-default-team-for-gateway-sign-in}

<SinceVersion v="1.115.0" />

將 `general_settings.claude_code_gateway.default_team_id` 設定為既有 LiteLLM 團隊的 ID。下次透過閘道裝置代碼登入時，瀏覽器會顯示團隊名稱，而不是團隊下拉選單。使用者仍須確認驗證碼。LiteLLM 會將工作階段綁定到該團隊，並將支出歸因於它。省略 `default_team_id` 可保留既有的團隊選取行為

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway:
    default_team_id: "claude-desktop-dev"
    auto_enroll: false
```

使用 `auto_enroll: false`（預設值）時，既有成員不必選取團隊即可登入。非成員會收到 HTTP 403，且不會寫入任何資料庫內容。若設定的團隊不存在，登入會失敗

將 `auto_enroll: true` 可把透過您組織的 SSO 成功驗證的使用者加入預設團隊，包括沒有任何團隊的使用者。這會保留所有既有的團隊成員資格，且需要 `default_team_id`。若要防止使用者重新加入，請在您的身分提供者處撤銷他們對 SSO 應用程式的存取權。僅將他們從 LiteLLM 團隊移除，會讓他們在下次成功透過閘道登入時重新加入

請在 proxy YAML 檔中設定這個區塊。`/config/update` 會拒絕它。這個區塊僅適用於 Claude 閘道裝置代碼流程。它不會改變 LiteLLM UI、`lite login` 或[直接 OIDC bearer token 設定](./claude_code_okta_sso)的登入流程。自動註冊會改變使用者的 LiteLLM 團隊成員資格，因此其他 LiteLLM 用戶端可以看到該成員資格

## 2. 從命令列驗證 {#2-verify-from-the-command-line}

探索文件不需要驗證即可取得。`issuer` 是下一步要放入每位開發者的受管理設定檔的 URL

```bash
curl http://localhost:4000/claude_code_gateway/.well-known/oauth-authorization-server
```

```json
{
  "issuer": "http://localhost:4000/claude_code_gateway",
  "device_authorization_endpoint": "http://localhost:4000/claude_code_gateway/oauth/device_authorization",
  "token_endpoint": "http://localhost:4000/claude_code_gateway/oauth/token",
  "revocation_endpoint": "http://localhost:4000/claude_code_gateway/oauth/revoke",
  "grant_types_supported": ["urn:ietf:params:oauth:grant-type:device_code", "refresh_token"]
}
```

手動啟動一次裝置授權，可以看到 Claude Code 在 `/login` 看到的內容：給開發者的代碼、瀏覽器 URL、十分鐘的時限與五秒的輪詢間隔

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/device_authorization
```

```json
{
  "device_code": "cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm.mAVkxaITywoFfMB-_x87HqgyZ886Hz6luXiZw2qssVo",
  "user_code": "XPCA-X2K2",
  "verification_uri": "http://localhost:4000/sso/key/generate?source=litellm-cli&key=cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm",
  "expires_in": 600,
  "interval": 5
}
```

在瀏覽器登入完成前輪詢權杖端點會得到 `authorization_pending`，這正是 Claude Code 正在等待的回應

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/token \
  -d grant_type=urn:ietf:params:oauth:grant-type:device_code \
  -d device_code="cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm.mAVkxaITywoFfMB-_x87HqgyZ886Hz6luXiZw2qssVo"
```

```json
{"error": "authorization_pending"}
```

開發者在瀏覽器中核准代碼後（下一節會展示這一端），同樣的輪詢會回傳工作階段權杖，並在旁邊附上刷新權杖，以 `cache-control: no-store` 提供。`expires_in` 是以秒為單位的 `LITELLM_CLI_JWT_EXPIRATION_HOURS`，而 `user_id` 與 `team_id` 指出工作階段範圍所屬的使用者與團隊

```json
{
  "access_token": "litellm_login_<redacted>",
  "token_type": "Bearer",
  "expires_in": 86400,
  "refresh_token": "llm_srefresh_e<redacted>",
  "user_id": "<the signed-in user id>",
  "team_id": "<the team the session is issued for, or null when the user has none>"
}
```

更新是在同一個端點上使用 `refresh_token` 授權類型，不帶 `client_id`，這正是 Claude Code 傳送的方式。回應的形狀相同，帶有新的工作階段權杖與新的刷新權杖，而剛出示的刷新權杖就此用完

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/token \
  -d grant_type=refresh_token \
  -d refresh_token="$REFRESH_TOKEN"
```

第二次出示的刷新權杖、已被撤銷的刷新權杖，或從來不是刷新權杖的值，都會得到 `400 invalid_grant`

```json
{
  "error": "invalid_grant",
  "error_description": "the refresh token was already used"
}
```

登出是在 `revocation_endpoint` 上進行 [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009) 撤銷。`/logout` 將工作階段權杖與刷新權杖各以一個請求傳送到那裡。撤銷刷新權杖才是結束登入的動作；工作階段權杖是無狀態的，會自行過期，因此它的請求不會改變任何東西。此端點無論是否認識該權杖，都會以 `{}` 回應 `200`，因此呼叫兩次是安全的

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/revoke \
  -d token="$REFRESH_TOKEN" \
  -d token_type_hint=refresh_token
```

## 3. 將 Claude Code 指向 proxy {#3-point-claude-code-at-the-proxy}

Claude Code 只有在閘道 URL 來自受管理設定檔時，才會在閘道畫面上開啟 `/login`。這些鍵在開發者自己的 `~/.claude/settings.json` 中會被忽略，因此請透過您的裝置管理工具部署此檔案，或直接寫入：macOS 上是 `/Library/Application Support/ClaudeCode/managed-settings.json`，Linux 與 WSL 上是 `/etc/claude-code/managed-settings.json`，Windows 上是 `C:\Program Files\ClaudeCode\managed-settings.json`

```json
{
  "forceLoginMethod": "gateway",
  "forceLoginGatewayUrl": "https://litellm.internal.example.com/claude_code_gateway"
}
```

此 URL 是探索文件中的 `issuer`，帶有 `/claude_code_gateway` 路徑。若開發者的電腦透過公司 proxy 路由 HTTPS，請將 LiteLLM 主機加入 `NO_PROXY`，讓 CLI 直接連接它；若您的內部網路使用您擁有的公開 IPv4 空間編號，請將這些區塊列在 `gatewayInternalNetworks` 受管理設定中（Claude Code v2.1.268 或更新版本）；這兩點在 Anthropic 的[閘道前置條件](https://code.claude.com/docs/en/claude-apps-gateway#prerequisites)中都有說明

檔案就位後，執行 `claude`（或在執行中的工作階段執行 `/login`）。閘道畫面會顯示來自受管理設定的 URL

<Image img={require('../../img/claude_code_gateway/gateway_detected.png')} style={{ width: '800px', height: 'auto' }} />

首次連接時，Claude Code 會要求開發者信任該閘道，因為受信任的閘道可以將設定推送到電腦上。每個閘道主機只會詢問一次

<Image img={require('../../img/claude_code_gateway/trust_gateway.png')} style={{ width: '800px', height: 'auto' }} />

接著 Claude Code 會顯示驗證碼，並在 proxy 的登入頁面開啟瀏覽器。若瀏覽器沒有開啟，開發者可造訪顯示的 URL

<Image img={require('../../img/claude_code_gateway/device_code.png')} style={{ width: '800px', height: 'auto' }} />

瀏覽器會經過您的身分提供者（或在您沒有身分提供者的 proxy 上，經過 Admin UI 登入表單 <SinceVersion v="1.114.0" />；已經登入的瀏覽器會直接進入下一頁，不會出現提示），然後要求輸入終端機上的代碼。

<Image img={require('../../img/claude_code_gateway/browser_verification_code.png')} style={{ width: '800px', height: 'auto' }} />

在同一個頁面上，屬於多個團隊的開發者可選取工作階段的團隊 <SinceVersion v="1.109.0" />。**Attribute requests to team** 下拉選單一開始是 **Choose a team**，頁面在開發者選取之前不會送出。每個選項顯示團隊的別名，若團隊沒有別名則顯示團隊 id，當開發者的兩個團隊顯示相同名稱時，會在括號中加上團隊 id。工作階段權杖是為所選的團隊核發的，因此工作階段會取得該團隊的模型與預算，其支出歸入該團隊，且每次更新都保持不變。只屬於一個團隊的開發者會看到「Requests are attributed to team」以及該團隊的名稱，而不是下拉選單；不屬於任何團隊的開發者兩者都不會看到，並取得沒有團隊的工作階段

<Image img={require('../../img/claude_code_gateway/browser_team_choice.png')} style={{ width: '800px', height: 'auto' }} />

proxy 會將所選團隊與登入時為開發者讀取的團隊核對，一次在頁面送出時，一次在 Claude Code 收集權杖時。送出時指名不在其中的團隊（下拉選單永遠不會提供）會得到 `400 {"detail":"Choose one of the teams you belong to"}`。若所選團隊已不在其中，因為開發者已被移出該團隊、又在同一個連結上重新登入，會從權杖端點得到 `400 invalid_grant` 以及「The team picked at sign-in is no longer one of your teams; sign in again」，開發者需再次執行 `/login`

較舊的版本不顯示下拉選單，會為 proxy 最先讀到的開發者團隊核發工作階段，而那不一定是其使用者記錄上的第一個團隊。在滾動升級期間，由仍在較舊版本的 replica 啟動的登入，或由它提供頁面或 **Continue** 的登入，無論開發者選了什麼，都會得到同樣的團隊。只回應 Claude Code 權杖輪詢的較舊版本 replica 會保留所選團隊。工作階段在更新時會保持其團隊，因此在較舊版本登入的工作階段在升級後仍留在該團隊。Claude Code 不會顯示工作階段取得了哪個團隊，因此屬於多個團隊、且在升級前或升級期間登入的開發者，要在每個 replica 都到 1.109.0 或更新版本後，再執行一次 `/login`

按下 Continue 後，瀏覽器會確認登入，終端機在下一次輪詢時取得它

<Image img={require('../../img/claude_code_gateway/browser_login_complete.png')} style={{ width: '800px', height: 'auto' }} />

<Image img={require('../../img/claude_code_gateway/connected.png')} style={{ width: '800px', height: 'auto' }} />

從這裡開始，Claude Code 會繼續其慣常的首次執行提示（安全注意事項與工作區信任），然後進入提示畫面，在模型旁邊顯示 **Cloud gateway**。請求以開發者的權杖送到 proxy 上的 `POST /claude_code_gateway/v1/messages`，每一個都會出現在 proxy 的記錄與支出中，位於該開發者的使用者與團隊之下

<Image img={require('../../img/claude_code_gateway/signed_in_session.png')} style={{ width: '800px', height: 'auto' }} />

### 工作階段存續時間與登出 {#session-lifetime-and-sign-out}

Claude Code 將工作階段權杖與刷新權杖儲存在一起。在工作階段權杖過期前五分鐘（預設 24 小時），它會將刷新權杖傳送到權杖端點，並儲存回傳的新工作階段權杖與刷新權杖，因此持續使用 Claude Code 的開發者不會被送回瀏覽器。每個刷新權杖只能使用一次，存續 14 天，且每次更新都會核發新的，因此工作階段會在 14 天沒有更新後結束，Claude Code 會在它持有的工作階段權杖過期後要求 `/login`。同一台電腦上的兩個 Claude Code 終端機共用儲存的憑證，但各自更新，因此第二個更新的會出示第一個已經輪替過的刷新權杖，遭到拒絕（proxy 的存取記錄中在 `/claude_code_gateway/oauth/token` 上出現一或多個 `400`），並繼續使用第一個終端機儲存的憑證

每個請求與每次更新都會重新讀取開發者在 LiteLLM 中的使用者記錄與團隊成員資格。若您將他們移出工作階段核發所屬的團隊，他們下一個送到 `/claude_code_gateway/v1/messages` 的請求會得到 `403`。若您刪除該使用者，或透過 SCIM 停用內部使用者，則會得到 `401`。若您在 LiteLLM 中停用或刪除該使用者，或將他們移出該團隊，下一次更新會以 `400 invalid_grant` 遭到拒絕，Claude Code 會在目前的工作階段權杖於 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 內過期後要求 `/login`。關於沒有 Redis 進行協調的 proxy 上的快取延遲，以及什麼會讓工作階段恢復，請參閱[以管理員身分結束使用者的工作階段](../proxy/cli_sso#end-a-users-session-as-an-admin)。僅在身分提供者處取消開發者的佈建，不會結束進行中的工作階段，因為更新檢查的是 LiteLLM 自己的使用者與團隊狀態，而不是身分提供者，因此該工作階段會持續更新，直到 14 天沒有更新為止。若要更早結束，也請在 LiteLLM 中停用該使用者

`/logout` 將工作階段權杖與刷新權杖傳送到 `POST /claude_code_gateway/oauth/revoke`，也就是探索文件中的 `revocation_endpoint`，然後移除儲存的憑證。撤銷刷新權杖會結束該次登入，因為從它輪替出的每個刷新權杖，無論由誰持有，從那時起都會遭到拒絕。工作階段權杖本身是自足的，不會被撤銷；它會保持有效直到過期

更新與撤銷可運作 <SinceVersion v="1.106.0" />，最早出現在 `v1.106.0-rc.1`。較舊的版本不核發刷新權杖，對每次刷新都以 `401` 回應，因此 Claude Code 在每次過期時都會再次要求 `/login`；在滾動升級期間，由仍在前一版本的 replica 處理的更新，也會對該開發者發生一次同樣的情況

## 4. 從 proxy 推送受管理設定 {#4-push-managed-settings-from-the-proxy}

使用 `general_settings.claude_code_gateway_managed_settings` 提供單一全組織的 [Claude Code 受管理設定](https://code.claude.com/docs/en/managed-settings)文件。該文件可包含權限、hooks、環境變數與其他 Claude Code 設定。Claude Code 會在啟動時取得該文件，之後每小時再取得一次。被鎖定的設定優先於任何本機覆寫。此範例以 YAML 設定預設權限模式與遙測目的地。

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway_managed_settings:
    permissions:
      defaultMode: acceptEdits
    env:
      CLAUDE_CODE_ENABLE_TELEMETRY: "1"
      OTEL_METRICS_EXPORTER: otlp
      OTEL_LOGS_EXPORTER: otlp
      OTEL_EXPORTER_OTLP_PROTOCOL: http/protobuf
      OTEL_EXPORTER_OTLP_ENDPOINT: https://litellm.internal.example.com/claude_code_gateway
```

此端點是 `GET /claude_code_gateway/managed/settings`，以 CLI 權杖驗證（任何 LiteLLM 金鑰都可用來檢查它）。回應將您的區塊包裝在 Claude Code 預期的 `{uuid, checksum, settings}` 信封中，其中兩個 id 都是正規化 JSON 的 SHA-256，相同的值也會以 `ETag` 回傳。Claude Code 在每小時更新時將它以 `If-None-Match` 送回，在區塊變更前都會得到 `304 Not Modified`。當 `claude_code_gateway_managed_settings` 未設定時，端點會回應 `404`，CLI 將它解讀為「沒有受管理政策」

```bash
curl -s http://localhost:4000/claude_code_gateway/managed/settings \
  -H "Authorization: Bearer $LITELLM_KEY"
```

```json
{
  "uuid": "sha256:c74c6a3f7f6bfda0c71ded0a60e3f1669b61f86f5ef603291fd39be2fea600a5",
  "checksum": "sha256:c74c6a3f7f6bfda0c71ded0a60e3f1669b61f86f5ef603291fd39be2fea600a5",
  "settings": {
    "permissions": {"defaultMode": "acceptEdits"},
    "env": {
      "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
      "OTEL_METRICS_EXPORTER": "otlp",
      "OTEL_LOGS_EXPORTER": "otlp",
      "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
      "OTEL_EXPORTER_OTLP_ENDPOINT": "https://litellm.internal.example.com/claude_code_gateway"
    }
  }
}
```

有些設定在首次套用時需要開發者核准。遙測目的地是其中之一：Claude Code 會顯示遙測將送往何處，只有在開發者接受後才套用該區塊，因此請告訴您的開發者預期會看到這個畫面

<Image img={require('../../img/claude_code_gateway/managed_settings_approval.png')} style={{ width: '800px', height: 'auto' }} />

### 將全組織文件儲存在 PostgreSQL 中 {#store-the-organization-wide-document-in-postgresql}

在連接到 PostgreSQL 的 proxy 上，啟用 `general_settings.store_model_in_db`，並從 YAML 省略 `claude_code_gateway_managed_settings`，讓資料庫擁有該欄位。沒有 `store_model_in_db` 時，proxy 會在啟動時直接忽略儲存的文件，只有處理寫入的 worker 能看到它。接著 proxy 管理員可以透過設定 API 取代整個文件。Swagger 在 v1.113.5 與更早版本中未列出此端點。此範例使用 `$PROXY_BASE_URL` 作為 proxy 的來源，並使用 `$LITELLM_MASTER_KEY` 作為管理員憑證。請參閱[檔案與資料庫擁有權](../proxy/configs.md#configyaml-vs-database-settings)。

```bash
curl --fail-with-body -X POST "$PROXY_BASE_URL/config/field/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "config_type": "general_settings",
    "field_name": "claude_code_gateway_managed_settings",
    "field_value": {"permissions": {"defaultMode": "plan"}}
  }'
```

使用閘道工作階段權杖讀取 `GET /claude_code_gateway/managed/settings`，確認 `settings.permissions.defaultMode` 為 `plan`。所有團隊都會取得此文件。其他 worker 與 pod 會在下次設定重新載入時載入它（預設每 30 秒，`general_settings.proxy_config_reload_interval_seconds`）。

### 設定預設模型 {#set-the-default-model}

在閘道工作階段上，Claude Code 會自行選擇 **Default** 與 `opus` 別名背後的模型，而且它可能是比 Claude Code 搭配 Anthropic API 使用時更舊的 Opus。例如，Claude Code 2.1.341 在閘道工作階段上傳送 `claude-opus-4-7`。若要自行選擇模型，請將受管理 `env` 區塊中的 `ANTHROPIC_DEFAULT_OPUS_MODEL` 設定為 proxy 能解析的模型名稱

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway_managed_settings:
    env:
      ANTHROPIC_DEFAULT_OPUS_MODEL: {{anthropic_large}}
```

Claude Code 會在開發者下次登入或啟動工作階段時套用它，`/model` 接著會將 Default 與 Opus 顯示為該模型。Claude Code 的[模型設定](https://code.claude.com/docs/en/model-config)頁面列出了其他別名的對應變數

## 5. 遙測 {#5-telemetry}

在透過 `/login` 登入的工作階段中，Claude Code 會將其 OpenTelemetry 匯出（透過 HTTP 的 OTLP；閘道工作階段不支援 gRPC）傳送到閘道，而不是本機設定的 `OTEL_EXPORTER_OTLP_ENDPOINT`，除非受管理設定指名了另一個收集器。上方的 `env` 區塊開啟匯出器並將它們指向 proxy，proxy 提供 `POST /claude_code_gateway/v1/metrics`、`/v1/logs` 與 `/v1/traces`，以相同的權杖驗證，並回應 `200`。目前 proxy 接受這些匯出並將它們丟棄；每個請求的使用量、支出與記錄來自 proxy 在 `/claude_code_gateway/v1/messages` 上自己的記錄，而不是 OTLP 串流。若您已經在收集 Claude Code 遙測，請改在受管理設定中將 `OTEL_EXPORTER_OTLP_ENDPOINT` 設為您的收集器

## 在自訂回呼中識別開發者 {#identify-the-developer-in-a-custom-callback}

在每個閘道請求上，proxy 會將工作階段權杖轉換成虛擬金鑰會取得的同一個 `UserAPIKeyAuth` 物件。該 `UserAPIKeyAuth` 隨後會為登入的開發者填入資料。[自訂回呼](../observability/custom_callback.md) 會從該物件讀取開發者，`async_pre_call_hook` 等 proxy hooks 會以 `user_api_key_dict` 接收它。

| 欄位 | 閘道工作階段上的值 |
|---|---|
| `user_id` | 開發者的 LiteLLM 使用者 ID |
| `user_email` | 該使用者上的電子郵件，或 `None` |
| `user_role` | 該使用者目前的角色 |
| `team_id` | 工作階段核發所屬的團隊，或 `None` |
| `team_alias` | 該團隊的別名，或 `None` |
| `is_session_token` | `True` |
| `key_alias` | `cli-session-<user_id>` |
| `request_route` | `/claude_code_gateway/v1/messages` |
| `jwt_claims` | `None` |

`user_email` 與 `user_role` 會在每個請求上取自開發者的使用者記錄，因此電子郵件或角色的變更無需新的 `/login` 即可反映。單一 worker 的 proxy 會在下一個請求上看到變更。有多個 worker 或 pod 時，每個都會從自己快取的副本讀取使用者，該副本預設會在 60 秒內從資料庫重新載入（`general_settings.user_api_key_cache_ttl`）。如果 proxy 有協調 Redis（無論是設定在 `general_settings.coordination_redis`、取自 Redis 回應快取，或由 `REDIS_*` 環境變數建立），透過 `/user/update` 的變更會被所有 worker 在其下一個請求上看到 <SinceVersion v="1.108.0" />。`team_id` 與 `team_alias` 會在工作階段續期的整個期間保留在登入時選取的團隊上，對於不屬於任何團隊的開發者則為 `None`。

在使用者沒有電子郵件、1.112.0 之前版本的 proxy admin，以及 proxy 無法從資料庫讀取使用者（此時 `user_role` 也會保留其登入時的值）的情況下，`user_email` 為 `None`。`user_id` 一律會設定，因此請備援至它。`end_user_id` 不是開發者，因為在 Claude Code 請求上它會是 Claude Code 傳送的 `metadata.user_id`。

`is_session_token` 是回呼區分工作階段權杖（例如 Claude Code 工作階段的權杖）與 API 金鑰的方式。`False` 適用於虛擬金鑰、master key，以及來自 Admin UI playground 的請求。`lite login` 工作階段是同類憑證，也會讀為 `True`，proxy 為登入使用者鑄造的其他憑證亦然。因此單憑 `is_session_token` 無法告訴您請求是否經由閘道而來，請改檢查 `request_route`。工作階段不會記錄開發者如何登入（例如透過身分提供者或 Admin UI 登入表單）。

如果 `general_settings.user_header_mappings` 將某個標頭映射至 `internal_user`，帶有該標頭的請求會在 `user_id` 與記錄的 `user_api_key_user_id` 中帶有該標頭的使用者。`user_email`、`user_role`、`key_alias` 與團隊欄位仍會是登入開發者的。無論標頭怎麼說都需要該開發者的回呼，會讀取 `authenticated_user_id` <SinceVersion v="1.116.0" />（即該開發者的使用者 ID）。請以屬性方式讀取它，因為 `model_dump()` 會省略它。在 1.116.0 之前，對於 `is_session_token` 為 `True` 且 `key_alias` 讀為 `cli-session-<user_id>` 的請求，該使用者 ID 會是登入的開發者。

此回呼會列印登入工作階段上每個請求的傳送者。

```python title="gateway_identity.py"
from litellm.integrations.custom_logger import CustomLogger


class GatewayIdentity(CustomLogger):
    async def async_pre_call_hook(self, user_api_key_dict, cache, data, call_type):
        if user_api_key_dict.is_session_token:
            print(
                f"{user_api_key_dict.user_email} ({user_api_key_dict.user_id}) "
                f"on team {user_api_key_dict.team_alias} via {user_api_key_dict.request_route}"
            )
        return data


proxy_handler_instance = GatewayIdentity()
```

```yaml title="config.yaml"
litellm_settings:
  callbacks: gateway_identity.proxy_handler_instance
```

來自以 `ana@example.com` 登入 Claude Code、屬於 `platform-dev` 團隊的開發者的每個請求，都會列印這一行。單一提示詞實際上可以產生多個請求。有標頭映射時，括號中的 ID 是標頭的使用者。

```text
ana@example.com (dev-ana) on team platform-dev via /claude_code_gateway/v1/messages
```

`async_log_success_event` 等記錄回呼會在 `kwargs["standard_logging_object"]["metadata"]` 中以 `user_api_key_user_id`、`user_api_key_user_email`、`user_api_key_team_id`、`user_api_key_team_alias` 與 `user_api_key_request_route` 取得同一個開發者。該 metadata 沒有 `is_session_token` 欄位。`user_api_key_alias` 在工作階段上讀為 `cli-session-<user_id>`，但虛擬金鑰也可以被給予相同的別名，因此必須區分工作階段與金鑰的回呼，會在 `async_pre_call_hook` 等 proxy hook 中讀取 `is_session_token`。

## 部署拓撲 {#deployment-topologies}

**Claude Code 到 LiteLLM。** 本頁的設定：開發者透過 LiteLLM 登入，LiteLLM 持有提供者憑證，proxy 的[模型存取權](../proxy/virtual_keys)、[預算](../proxy/budgets)、[速率限制](../proxy/rate_limits)與[記錄](../proxy/logging)按使用者與團隊套用。當 LiteLLM 已經是您其他用戶端的閘道時，應選擇此拓撲

**Claude Code 到負載平衡器後面的 LiteLLM。** 相同的設定，但有多個 replica：`PROXY_BASE_URL` 指名平衡器的來源，讓探索文件與瀏覽器 URL 將開發者指向他們能連接的位址，TLS 在平衡器上以私人主機名稱終結，並設定 Redis，讓裝置流程能在任何 replica 上完成。不需要黏性工作階段

**Claude Code 到 Claude apps gateway 再到 LiteLLM。** Anthropic 不提供託管閘道；[Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway) 是您自行執行的軟體。若您已經在執行它（為了它的 IdP 群組政策，或因為 Claude Desktop 透過它連接），它可以作為 LiteLLM 前面的 `anthropic` 上游，其 `base_url` 是 proxy，`api_key` 是 LiteLLM 虛擬金鑰。在該上游設定 `forward_user_identity: true`，Claude apps gateway 就會在它轉送的每個請求中加入 `x-litellm-end-user-id`（開發者的電子郵件）；LiteLLM 會將該標頭讀作[舊版終端使用者 ID](../proxy/legacy_end_users.md)，無需任何額外設定，因此即使 proxy 只看到一把金鑰，支出仍按開發者追蹤。LiteLLM 對這類請求回傳的 `429` 會原封不動地回傳給開發者，而不是容錯移轉到另一個上游（Claude apps gateway v2.1.267 或更新版本），因此每位客戶的預算與速率限制得以維持。在此拓撲中，登入與受管理設定屬於 Claude apps gateway，而 LiteLLM 上的 `enable_claude_code_gateway` 保持關閉

```yaml
upstreams:
  - provider: anthropic
    base_url: https://litellm.internal.example.com
    auth:
      api_key: ${LITELLM_VIRTUAL_KEY}
    forward_user_identity: true
```

## 已知限制 {#known-limits}

撤銷只涵蓋刷新權杖。工作階段權杖是自足的，因此在 `/logout` 之後，開發者持有的工作階段權杖會持續運作直到過期，在 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 之內

被重放的刷新權杖本身會遭到拒絕，且不會結束其他任何東西，因此在真正的刷新權杖之前先更新的刷新權杖副本，會讓它的鏈保持存活。真正的 Claude Code 在遭到該拒絕時會丟棄它的刷新權杖，讓 `/logout` 沒有東西可撤銷，因此在 LiteLLM 中停用或刪除該使用者，或將他們移出團隊，才是結束該鏈的方法

刷新權杖以 MCP 閘道的工作階段簽署金鑰簽署，該金鑰由 `master_key` 衍生，除非有設定 `general_settings.mcp_session_token_signing`。在無法載入該區塊的 proxy 上，登入仍會成功，但不回傳刷新權杖，proxy 會記錄該錯誤，因此在修復之前，開發者在每次過期時都得重新登入

工作階段會留在它核發所屬的團隊，每次更新都保持該團隊。想要另一個團隊模型的開發者可再次執行 `/login`，並在登入頁面上選取它 <SinceVersion v="1.109.0" />。較舊的版本無法在 Claude Code 中選取另一個團隊，若開發者需要另一個團隊的權杖，`lite login` 提供團隊選取器

`HEAD /claude_code_gateway/api/hello` 未提供，會回應 `404`，登入、受管理設定與推論都不依賴它。`GET /claude_code_gateway/v1/models` 自 <SinceVersion v="1.109.0" /> 起提供，較早的版本在該處回應 `404`。透過 `/v1/models` 的模型探索在 Claude Code 中是關閉的，除非設定 `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1`；未設定時，`/model` 選取器會顯示 Claude Code 的內建清單，這就是 proxy 設定保留 `anthropic/*` 萬用字元的原因。團隊的模型清單仍然決定開發者可以使用其中哪些模型

Claude Code 在閘道工作階段停用伺服器端 WebSearch，並使用 5 分鐘的提示快取 TTL 而不是 1 小時的，因為它看不到閘道路由到哪個上游。這兩者都是 Claude Code 對任何閘道（包括 LiteLLM）的行為

## 相關文件 {#related-docs}

- [CLI SSO 驗證](../proxy/cli_sso)：閘道重複使用的裝置流程、權杖存續時間、此閘道重複使用其刷新權杖家族與撤銷的 PKCE 登入，以及原生用戶端契約
- [SSO for Admin UI](../proxy/admin_ui_sso)：在 proxy 上設定 Google、Microsoft、Okta 或通用 OIDC
- [Claude Code 搭配 Okta SSO (JWT Auth)](./claude_code_okta_sso)：`apiKeyHelper` 替代方案，由 Claude Code 自行傳送 IdP 權杖
- [Claude Code 快速入門](./claude_responses_api)：使用 API 金鑰的 Claude Code 與 LiteLLM 基本設定
