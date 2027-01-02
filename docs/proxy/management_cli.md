---
keywords: [cli, lite, lite cli, litellm cli, 命令列, 終端機, lite claude, lite codex, lite opencode, lite login, 程式碼代理程式 CLI]
description: 使用 lite CLI 管理 LiteLLM 閘道上的模型、金鑰、團隊、使用者與憑證，並透過它執行 Claude Code、Codex 或 OpenCode。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# lite CLI {#lite-cli}

`lite` CLI 是一個命令列工具，用於管理您的 LiteLLM proxy
伺服器，並透過它執行程式碼代理程式。它可管理模型、憑證、
API 金鑰、團隊與使用者，執行對 proxy 的 chat 和 HTTP 請求，
將靜態儲存的憑證加密進行遷移，並啟動程式碼代理程式（Claude Code、
Codex、OpenCode），讓其 LLM 流量經由 proxy 路由。

| 功能 | 您可以做什麼 | 試試看 |
|---|---|---|
| [程式碼代理程式](#run-coding-agents-through-the-proxy) | 透過 proxy 執行 Claude Code、Codex、OpenCode 或 Copilot CLI | `lite claude` |
| [登入](#authentication-using-cli) | 使用 SSO 登入，或使用虛擬金鑰 | `lite login` |
| [模型管理](#models-management) | 列出、新增、更新與刪除模型 | `lite models list` |
| [憑證管理](#credentials-management) | 管理提供者憑證 | `lite credentials list` |
| [金鑰管理](#keys-management) | 產生、列出、刪除與匯入 API 金鑰 | `lite keys list` |
| [團隊管理](#teams-management) | 列出團隊、列出可加入的團隊、將您的金鑰指派給團隊 | `lite teams available` |
| [使用者管理](#user-management) | 建立、列出與刪除使用者 | `lite users list` |
| [聊天補全](#chat-completions) | 執行聊天補全 | `lite chat <model>` |
| [HTTP Requests](#general-http-requests) | 對 proxy 伺服器發出自訂 HTTP 請求 | `lite http request` |
| [Encryption Migration](#encryption-migration) | 將靜態儲存的憑證重新加密為 AES-256-GCM | `lite encryption migrate --check` |

`lite` 會連到已經在執行的閘道。它不會啟動閘道。若要啟動閘道，請參閱 [快速入門（Docker）](./docker_quick_start) 或 [快速入門（litellm CLI）](./quick_start)。

## 快速開始 {#quick-start}

1. **安裝 CLI**

`lite` 用戶端是一個輕量的筆電安裝：它會連到 LiteLLM proxy，並透過它執行您的程式碼代理程式，不會帶入 proxy 伺服器執行時環境。單行安裝程式只需要 `curl`；若找不到 [uv](https://github.com/astral-sh/uv) 會先建立，並讓 uv 為您提供相容的 Python：

```shell
   curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/install-cli.sh | sh
   ```

   已經有 uv，而且想自行操作嗎？直接安裝套件：

   ```shell
   uv tool install 'litellm[cli]'
   ```

  任何這些都會提供 `lite` 指令。從 `litellm[proxy]` 安裝的 proxy 伺服器也會一併提供，但該額外套件不包含 `keyring`，因此其憑證會保留在檔案中，而不是您的作業系統金鑰圈中。請先在終端機中輸入：

```shell
   lite
   ```

2. **連到您的閘道**

   <Tabs>
   <TabItem value="self" label="我自己執行閘道" default>

   ```bash
   export LITELLM_PROXY_URL=http://localhost:4000
   export LITELLM_PROXY_API_KEY=sk-<your-litellm-api-key>   # your master key or a virtual key
   ```

   還沒有閘道？請用 [Docker 快速入門](./docker_quick_start)啟動一個。

   </TabItem>
   <TabItem value="company" label="我的公司執行閘道">

   ```bash
   lite config set base_url https://litellm.example.com
   lite login        # sign in with SSO
   ```

   沒有 SSO？請改用 `export LITELLM_PROXY_API_KEY=sk-your-key`，而不是 `lite login`。

   </TabItem>
   </Tabs>

3. **發出第一個請求（列出模型）**

```bash
   lite models list
   ```

   您會看到您可以使用的模型。

4. **疑難排解**

- **在 `localhost:4000` 上連線被拒：**您的本機閘道沒有執行，或您使用公司閘道但沒有儲存其 URL。
- **錯誤的閘道回應了：**您 shell 中的 `LITELLM_PROXY_URL` 會覆寫已儲存的 URL。請取消設定它。
- **SSO 登入失敗：**您的管理員需要開啟 CLI 登入。請參閱[使用 CLI 進行驗證](#authentication-using-cli)。

## 使用 CLI 進行驗證 {#authentication-using-cli}

您可以使用 CLI 來驗證到 LiteLLM Gateway。若您想為大量開發人員提供自助式存取 LiteLLM Gateway，這很有幫助。

:::info

如需深入指南，請參閱 [CLI 登入](./cli_sso)。

:::

### 先決條件 {#prerequisites}

:::warning[Beta 功能 - 必要環境變數]

CLI 登入目前仍在 beta 階段。您必須在**啟動 LiteLLM Proxy 時**設定此環境變數：

```bash
export EXPERIMENTAL_UI_LOGIN="True"
litellm --config config.yaml
```

或者將它加入您的 proxy 啟動指令：

```bash
EXPERIMENTAL_UI_LOGIN="True" litellm --config config.yaml
```

:::

### 步驟 {#steps}

1. **設定 proxy URL**

```bash
   export LITELLM_PROXY_URL=http://localhost:4000
   ```

   *(請替換為您的實際 proxy URL)*

2. **登入**

```bash
   lite login
   ```

   這會開啟瀏覽器視窗進行驗證。如果您已將 LiteLLM Proxy 連接到您的 SSO 提供者，您可以使用 SSO 憑證登入。登入後，您可以使用 CLI 向 LiteLLM Gateway 發出請求。

  若要改用 OAuth authorization code 與 PKCE 透過系統瀏覽器登入，請執行 `lite login --pkce`。該憑證會使用 refresh token 自動更新，而 `lite auth print-token` 會將其交給 Claude Code、OpenCode，或任何相容 OpenAI 的用戶端。請參閱 [使用 PKCE 透過瀏覽器登入](./cli_sso#browser-sign-in-with-pkce)

3. **測試您的驗證**

```bash
   lite models list
   ```

   這會列出您可用的所有模型。

## 透過 proxy 執行程式碼代理程式 {#run-coding-agents-through-the-proxy}

啟動程式碼代理程式，讓其所有 LLM 流量都經由您的 LiteLLM proxy 路由。每個支援的代理程式都有自己的指令，因此除了代理程式名稱之外不需要記住其他內容：

```bash
lite claude
lite codex
lite opencode
lite copilot
```

代理程式名稱之後的任何內容都會原封不動地傳遞給代理程式，因此它自己的旗標仍可正常運作：

```bash
lite claude --resume
lite codex exec "summarize the repo"
```

每個指令都會解析您的 LiteLLM 金鑰（若未儲存且您在終端機中，則透過 SSO 登入；否則會讀取 `LITELLM_PROXY_API_KEY` 或 `--api-key`），先向 proxy 檢查金鑰，讓錯誤憑證立即失敗，而不是等到代理程式內部才出錯，接著匯出代理程式會讀取的環境變數，最後以代理程式程序取代自身。

這些變數會依代理程式而定。Claude Code 會取得 `ANTHROPIC_BASE_URL`（proxy 根位址，因此會附加 `/v1/messages`）與 `ANTHROPIC_AUTH_TOKEN`，並清除任何殘留的 `ANTHROPIC_API_KEY`，讓 proxy 權杖優先。Codex 和 OpenCode 會取得 `OPENAI_BASE_URL`（proxy 加上 `/v1`）與 `OPENAI_API_KEY`。Codex 不會理會 `OPENAI_BASE_URL`，因此還會透過傳入 `-c` 設定覆寫的自訂提供者，另外指向 proxy（HTTP/SSE Responses 傳輸，因為 proxy 不支援 Responses WebSocket 協定）。

GitHub Copilot CLI 會取得 proxy 作為其自訂模型提供者，因此不需要任何 GitHub 登入。啟動前，`lite copilot` 會擷取您的金鑰在 `/v1/models` 上能看到的聊天模型，並將其中最多 50 個連同清單給出的上下文視窗與輸出上限，寫入 Copilot CLI 主目錄（`~/.copilot`，或 `COPILOT_HOME`）中的 `litellm-providers-<hash>.json` 檔案，然後將 `COPILOT_PROVIDERS_CONFIG` 指向它。`/model` 選擇器接著會將它們列為 `litellm/<model>`，因此您可以在工作階段內切換模型。該檔案在 50 個模型處截止，因為 Copilot CLI 會在每個請求中重複整個清單；當您的金鑰能看到更多時，`lite copilot` 會如此告知，而 `--model` 仍可在其中任一個上啟動。超過 50 個上限的模型，會在已儲存的 Copilot CLI 工作階段以其中一個模型執行時加入，讓 `/resume` 仍能運作；當自訂代理程式（位於 Copilot CLI 主目錄，或您 repo 中的 `.github/agents` 或 `.claude/agents`）或 Copilot CLI 的 `settings.json` 以 `litellm/<model>` 指名其中一個時，也會加入。另一個終端機在您啟動之後以這類模型啟動的工作階段，需要重新啟動後才能繼續（resume）。輸出上限只是告訴 Copilot CLI 何時該摘要長工作階段，不會以 `max_tokens` 送出。該檔案不持有金鑰（Copilot CLI 透過 `printenv COPILOT_PROVIDER_API_KEY` 讀取它，包裝器僅為該工作階段匯出它），且超過一週的產生檔案會在下次啟動時移除。請求會前往 proxy 的 `/v1/chat/completions`。

Copilot CLI 在沒有模型的情況下無法以自訂提供者啟動，因此除非您傳入 `--model my-proxy-model` 或匯出 `COPILOT_MODEL`，否則 `lite copilot` 會在列出的第一個聊天模型上啟動。您可以寫 proxy 自身的模型名稱；包裝器會將它轉成 `litellm/my-proxy-model`，並在清單缺少它時將它加入檔案，例如通配符路由背後的模型。`--model auto` 或 `COPILOT_MODEL=auto` 會在列出的第一個聊天模型上啟動，除非 proxy 列出一個名為 `auto` 的模型。當 proxy 未列出 `auto` 時，`lite copilot` 會告知它忽略了 `auto`；如果 proxy 提供一個它未列出的 `auto`，例如隱藏別名，請以 `--model litellm/auto` 在它上面啟動。在下方所述的環境提供者上，Copilot CLI 拒絕以 `auto` 作為模型名稱，因此名為 `auto` 的 proxy 模型在那裡需要另一個名稱。

一旦指定了提供者檔案，Copilot CLI 會忽略每個 `COPILOT_PROVIDER_*` 變數。因此，當您自行匯出其中一個（`COPILOT_PROVIDER_API_KEY_COMMAND` 除外）時，例如匯出 `COPILOT_PROVIDER_TYPE=anthropic` 以在 `/v1/messages` 上執行，或匯出 `COPILOT_PROVIDER_WIRE_API=responses` 以使用 `/v1/responses`，`lite copilot` 就不會寫入檔案，並讓 Copilot CLI 維持在環境提供者上：它會匯出 `COPILOT_PROVIDER_BASE_URL`、`COPILOT_PROVIDER_TYPE`，以及您的金鑰同時作為 `COPILOT_PROVIDER_API_KEY` 與 `COPILOT_PROVIDER_BEARER_TOKEN`，`/model` 選擇器不會列出 proxy 模型，且 `COPILOT_MODEL` 與 `--model` 會原樣接受 proxy 的模型名稱。在 Windows 上、在舊於 1.0.113 的 Copilot CLI 上，或在其 `copilot --version` 無法讀取的版本上啟動，也會維持在環境提供者上。您環境中已有的 `COPILOT_PROVIDER_API_KEY_COMMAND` 或 `COPILOT_PROVIDERS_CONFIG` 會在啟動時被捨棄，因為 Copilot CLI 會用其中任一者取代 proxy。當模型清單無法擷取時，或使用 `--skip-verify` 時，請自行設定 `COPILOT_MODEL` 或傳入 `--model`。

`--skip-verify` 會略過啟動前的金鑰檢查，這在離線或使用非標準驗證時很有幫助。它屬於 wrapper，因此請把它放在代理程式自己的旗標之前：

```bash
lite claude --skip-verify --resume
```

若要固定模型，請傳入代理程式自己的模型旗標（`lite claude --model my-proxy-model`、`lite codex -m my-proxy-model` 或 `lite copilot --model my-proxy-model`），或匯出代理程式會讀取的變數（Claude Code 為 `ANTHROPIC_MODEL` / `ANTHROPIC_SMALL_FAST_MODEL`，Copilot CLI 為 `COPILOT_MODEL`）；wrapper 會保留您已設定的任何內容。代理程式所要求的模型必須存在於 proxy 上，因為請求會送到 proxy 的 `/v1/messages`（Anthropic）或 `/v1/chat/completions` 與 `/v1/responses`（OpenAI）端點。

若要對零設定、不使用 Docker 或資料庫的本機 proxy 執行，請把 `--local`（以及選填的 `--local-port <port>`）傳給 `lite claude`、`lite codex`、`lite opencode`、`lite copilot` 或 `lite up`。`lite` 會附加到已在執行的 `litellm --local` 執行個體，或在安裝了 `litellm[proxy]` 時自動啟動一個，並在未傳入 `--model` 時開啟互動式模型選擇器。請參閱[本機快速開始](./local_quick_start.md)。

### 連接 Claude 訂閱 {#connect-a-claude-subscription}

<SinceVersion v="1.117.0" />

proxy 管理員可以用一個指令，把 Claude 訂閱作為模型加入 proxy。執行它的電腦上必須安裝 Claude Code。

```bash
lite claude connect
```

它會執行官方的 `claude setup-token`，透過您的瀏覽器讓您登入，把 token 以名為 `claude-subscription` 的 `claude_subscription` 憑證儲存在 proxy 上，並在其上加入三個模型：`claude-subscription-haiku`、`claude-subscription-sonnet` 與 `claude-subscription-opus`。當它無法讀取 token 時，會請您貼上它。傳入 `--paste` 可略過登入，改貼上在另一台電腦上以 `claude setup-token` 製作的 token。

`connect` 與 `reconnect` 需要 `https://` proxy URL，因為 token 的作用如同密碼。純 `http://` 只適用於同一台電腦上的 proxy。

```bash
lite claude connect work --model claude-sonnet-5-6   # choose the name, and add a model under its own name instead
lite claude status                                   # list subscriptions, their models and expiry
lite claude reconnect work                           # replace the token, keep the models
lite claude disconnect work                          # remove the credential and its models
```

`--model NAME` 會把名為 NAME 的 Claude 模型以該名稱加入，取代三個預設模型，而 `--model NAME=CLAUDE_MODEL` 會在 NAME 之下加入另一個 Claude 模型，例如 `--model fast=claude-haiku-5-5`。重複此旗標可加入多個模型。以另一個名稱連接第二個帳戶以共用相同的模型名稱，router 會像其他部署一樣在它們之間負載平衡。

自 `v1.117.0` 起，Anthropic 部署可以指定訂閱憑證，同時帶有自己的 API 金鑰。LiteLLM 會先使用訂閱。當 Anthropic 對訂閱回傳 429 時，請求會以部署的 API 金鑰再送出一次，訂閱會被略過，直到 429 的 `retry-after` 或 `anthropic-ratelimit-unified-reset` 標頭中的時間為止；兩者都不存在時略過 60 秒。一個萬用字元部署即可在兩者上涵蓋每個 Claude 模型。

```yaml title="config.yaml"
model_list:
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY
      litellm_credential_name: claude-subscription
```

只有 Anthropic 的 429 會把請求移到 API 金鑰；訂閱上的 401 或 5xx 會原樣回傳。暫停狀態保存在記憶體中，因此每個 proxy worker 會各自得知 429。

token 有效期為一年，因此請在 `status` 顯示的到期日前執行 `reconnect`。`disconnect` 不會在 Anthropic 撤銷 token。請在您的 Claude 帳戶中撤銷它。

把用戶端指向其中一個模型，例如 `lite claude --model claude-subscription-sonnet`。若要把這些詞之一作為提示詞傳給 Claude Code，請先放 `--`，例如 `lite claude -- status`。若要在不把 token 儲存在 proxy 上的情況下，以您自己的訂閱執行 Claude Code，請參閱[透過閘道的 Claude 訂閱](../tutorials/claude_code_gateway.md#claude-subscription)。

### `lite login` 憑證 {#the-lite-login-credential}

由 `lite login` 發行的權杖是一個短效、每個工作階段各自獨立的代理程式憑證，而不是受管理的虛擬金鑰。它的範圍限定於您驗證時使用的使用者與團隊，會繼承該使用者與團隊的模型和預算，並且在 proxy 上的強制方式與同一團隊上的虛擬金鑰完全相同（防護欄、路由、記錄、支出）。支出會計入共用的團隊與使用者預算，因此執行多個代理程式（或多次登入）不會讓每個工作階段都有自己的預算；它們都會從同一份團隊與使用者額度中扣除，而且沒有獨立的每工作階段上限。

此憑證刻意設計為短效（預設 24 小時，可透過 `LITELLM_CLI_JWT_EXPIRATION_HOURS` 設定），您需要再次執行 `lite login` 來重新整理它。使用者或團隊設定的變更會反映在憑證中，無需重新登入 <SinceVersion v="1.103.0" />。它不會出現在 Keys UI 中，也無法在工作階段中途輪替（管理員會依[以管理員身分結束使用者的工作階段](./cli_sso#end-a-users-session-as-an-admin)來結束它）。`lite claude`、`lite codex`、`lite opencode` 與 `lite copilot` 全都可在預設部署上與它搭配使用。若您確實需要一個會顯示在 Keys UI 中、可輪替且長效的金鑰，則應在儀表板中建立專用的虛擬金鑰，並改用 `--api-key` 或 `LITELLM_PROXY_API_KEY` 傳入。

`lite login` 會將憑證保存在您的作業系統金鑰圈中（macOS Keychain、Windows Credential Manager，或 Linux Secret Service），其服務為 `litellm-cli`，帳戶為 `credential`。只有非機密部分會寫入 `~/.litellm/token.json`：gateway URL、您的 user id、電子郵件與角色、auth 標頭名稱，以及登入時間戳記。該檔案會在 `0600` 內的 `0700` 目錄中建立。存取 keychain 需要 `keyring` 套件，而它隨 `cli` 額外安裝包一同提供，因此若您想使用 keychain 儲存，請以 `pip install 'litellm[cli]'` 安裝，而不要只用單純的 `pip install litellm` 或 `pip install 'litellm[proxy]'`。透過 `litellm.get_litellm_gateway_api_key()` 讀回憑證的程式碼也需要 `keyring`，原因相同：沒有它，呼叫將無法看到 keychain 項目並會回傳 `None`，即使 `lite login` 已儲存了一份

沒有 keychain 的機器，例如無頭 Linux 主機，則會把憑證保存在同一個僅限擁有者的檔案中；缺少 `keyring` 的安裝，以及將 `LITELLM_CLI_DISABLE_KEYRING` 設為 `1`、`true`、`yes` 或 `on` 的 shell 也會如此，這會完全關閉 keychain 儲存。`lite login` 會在任一情況下印出憑證的存放位置。較舊的 `lite` 以純文字寫入 `token.json` 的憑證仍可通過驗證：下一個讀取它的指令會將其移入 keychain，並從檔案中移除

來自 `lite login --pkce` 的憑證也會附帶 refresh token：CLI 會在下次使用時更新金鑰，`lite auth print-token` 會將目前的金鑰交給其他工具，而 `lite logout` 會在 proxy 上撤銷 refresh token。每個更新後的金鑰都會像前一個一樣存入 keychain，購得它的 refresh token 也一樣。請參閱 [使用 PKCE 透過瀏覽器登入](./cli_sso#browser-sign-in-with-pkce)

當您在登入時向某個團隊進行驗證，或之後想把已儲存的金鑰移到其他團隊時，請使用 `lite teams assign-key`（請參閱 [團隊管理](#teams-management)）。使用下列方式檢視或清除已儲存的憑證：

```bash
lite whoami             # show the authenticated user and the token age
lite auth print-token   # print the current key, renewing a --pkce credential first when needed
lite logout             # clear the keychain entry and the token file, and revoke a --pkce refresh token
```

`lite logout` 會清除兩個儲存區。當 keychain 拒絕釋出該項目，或無法連線進行檢查時，它會向您發出警告並告訴您該怎麼做，而不是回報已乾淨登出

## 主要指令 {#main-commands}

### 模型管理 {#models-management}

- 列出、新增、更新、取得與刪除 proxy 上的模型。
- 範例：

  ```bash
  lite models list
  lite models add {{openai_large}} --param model=openai/{{openai_large}} --param api_key=sk-your-key --param max_tokens=2048
  lite models update <model-id> -p rpm=100 -p tags='["prod"]' -i id=<model-id>
  lite models delete <model-id>
  ```

- `lite models add` 需要 `-p model=<provider>/<model>`，即該名稱路由到的上游模型，沒有它會以錯誤結束 <SinceVersion v="1.118.0" />。
- 在 `add` 與 `update` 上，讀起來像數字、`true` 或 `false`，或 JSON 清單或物件的 `-p` 值會以該類型儲存，因此 `-p max_tokens=2048` 會儲存數字，`-p tags='["prod"]'` 會儲存清單。接受文字的參數（例如 `user`）會保留您輸入的文字。若要為任何其他參數傳送看起來像數字的文字，請將值以雙引號包住，例如 `-p guardrailVersion='"1"'`。只接受 `true` 或 `false` 的聊天參數（例如 `store`）也接受環境參照，因此 `-p store=os.environ/MY_STORE` 會儲存該文字，proxy 在載入模型時會讀取該變數 <SinceVersion v="1.118.0" />。裸 `null` 會被拒絕。

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/model~20management)

### 憑證管理 {#credentials-management}

- 列出、建立、取得與刪除 LLM 提供者的憑證。名稱無法變更，因此 `update` 僅能設定或清除顯示名稱
- 範例：

  ```bash
  lite credentials list
  lite credentials create azure-prod \
    --info='{"custom_llm_provider": "azure"}' \
    --values='{"api_key": "sk-123", "api_base": "https://prod.azure.openai.com"}' \
    --display-name="Azure (prod)"
  lite credentials update azure-prod --display-name="Azure EU (prod)"
  lite credentials update azure-prod --clear-display-name
  lite credentials get azure-cred
  lite credentials delete azure-cred
  ```

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/credential~20management)

### 金鑰管理 {#keys-management}

- 列出、產生、刪除並匯入 API 金鑰。若要查找單一金鑰，請依 `--key-alias` 或 `--key-hash` 篩選 `lite keys list`。
- 範例：

```bash
  lite keys list
  lite keys generate \
    --models={{openai_large}} \
    --spend=100 \
    --duration=24h \
    --key-alias=my-key
  lite keys list --key-alias my-key
  lite keys delete --keys sk-key1,sk-key2 --key-aliases alias1,alias2
  ```

  `lite keys import` 會將其他 LiteLLM 執行個體中的金鑰複製到此執行個體。加入 `--dry-run` 可在不寫入的情況下預覽，加入 `--created-since`（`YYYY-MM-DD` 或 `YYYY-MM-DD_HH:MM`）可依建立日期限制匯入範圍：

```bash
  lite keys import \
    --source-base-url https://old-proxy.example.com \
    --source-api-key sk-source-admin \
    --created-since 2026-01-01
  ```

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/key~20management)

### 使用者管理 {#user-management}

- 列出、建立、取得資訊與刪除使用者。
- 範例：

  ```bash
  lite users list
  lite users create \
    --email=user@example.com \
    --role=internal_user \
    --alias="Alice" \
    --team=team1 \
    --max-budget=100.0
  lite users get --id <user-id>
  lite users delete <user-id>
  ```

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management)

### 團隊管理 {#teams-management}

- 列出您所屬的團隊、列出可加入的團隊，並將您目前的 CLI 金鑰指派給團隊。
- 範例：

  ```bash
  lite teams list
  lite teams available
  lite teams assign-key --team-id team123
  ```

  不使用 `lite teams assign-key` 執行 `--team-id` 時，系統會提示您以互動方式選取團隊。

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/team~20management)

### 聊天完成 {#chat-completions}

- 在 proxy 伺服器上以模型開始互動式串流聊天工作階段。省略模型即可互動式選取。
- `lite chat` 會傳送 temperature 0.7，除非您傳入 `--temperature`；只接受 1 的推理模型會拒絕這個值，因此範例會傳入 `--temperature 1`。
- 範例：

```bash
  lite chat {{openai_large}} --temperature 1
  lite chat {{openai_large}} --temperature 1 --system "You are a helpful coding assistant"
  ```

  [使用的 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/chat~2Fcompletions)

### 一般 HTTP 請求 {#general-http-requests}

- 直接向 proxy 伺服器發出 HTTP 請求。
- 範例：

  ```bash
  lite http request \
    POST /chat/completions \
    --json '{"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}'
  ```

  [所有 API（OpenAPI）](https://docs.litellm.ai/api-reference/#tag/)

### 加密遷移 {#encryption-migration}

- 將靜態儲存的憑證重新加密為 AES-256-GCM (`v2:gcm:`) 格式。這是一項管理作業；請先以 `general_settings.encryption_algorithm: aes-256-gcm` 啟動 proxy。此遷移具有冪等性且可續跑，因此即使中途中斷，重新執行也很安全。
- 範例：

  ```bash
  lite encryption migrate --check    # read-only residual scan, no writes
  lite encryption migrate --dry-run  # run the walkers without writing changes
  lite encryption migrate            # perform the migration
  ```

  `--check` 會回報仍有多少舊版值；殘留值為 `0` 代表所有內容都已轉換為新格式。

## 環境變數 {#environment-variables}

- `LITELLM_PROXY_URL`: proxy 伺服器的基礎 URL
- `LITELLM_PROXY_API_KEY`: 用於驗證的 API 金鑰

## 範例 {#examples}

1. **列出所有模型：**

```bash
   lite models list
   ```

2. **新增模型：**

```bash
   lite models add {{openai_large}} --param model=openai/{{openai_large}} --param api_key=sk-123
   ```

3. **建立憑證：**

```bash
   lite credentials create azure-prod \
     --info='{"custom_llm_provider": "azure"}' \
     --values='{"api_key": "sk-123", "api_base": "https://prod.azure.openai.com"}'
   ```

4. **產生 API 金鑰：**

   ```bash
   lite keys generate \
     --models={{openai_large}} \
     --spend=100 \
     --duration=24h \
     --key-alias=my-key
   ```

5. **互動式聊天：**

```bash
   lite chat {{openai_large}} \
     --temperature 1 \
     --system "You are a helpful coding assistant"
   ```

6. **自訂 HTTP 請求：**

```bash
   lite http request \
     POST /chat/completions \
     --json '{"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}'
   ```

## 錯誤處理 {#error-handling}

CLI 會顯示以下情況的錯誤訊息：

- 伺服器無法存取
- 驗證失敗
- 參數或 JSON 無效
- 模型／憑證不存在
- 任何其他作業失敗

請使用 `--debug` 旗標取得詳細除錯輸出。

如需完整的命令參考與進階用法，請參閱 [CLI README](https://github.com/BerriAI/litellm/blob/main/litellm/proxy/client/cli/README.md)。
