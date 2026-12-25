---
keywords: [Codex 訂閱, 透過 LiteLLM 使用 Codex 訂閱]
title: 搭配 Codex 使用您的 ChatGPT 訂閱
sidebar_label: ChatGPT 訂閱
description: 使用您的 ChatGPT 訂閱將 Codex 連接到 LiteLLM。設定模型、建立虛擬金鑰，並開始使用 CLI 或桌面應用程式。
---

# 搭配 Codex 使用您的 ChatGPT 訂閱 {#use-your-chatgpt-subscription-with-codex}

透過您自己的 ChatGPT 登入，將 Codex 請求經由 LiteLLM 傳送。LiteLLM 控制模型存取並記錄 token 用量；Codex 保留您的登入並負責更新。

## 前置條件 {#prerequisites}

- 已安裝 Codex CLI 或桌面應用程式，且 ChatGPT 帳戶可使用您選擇的模型。
- 一個運行中的 [LiteLLM proxy](../proxy/docker_quick_start.md) <SinceVersion v="1.109.0" />，並搭配 PostgreSQL 以支援虛擬金鑰與記錄。

## 步驟 1：設定 proxy {#step-1-configure-the-proxy}

將兩個項目都加入 proxy 的 `model_list`，然後重新啟動 proxy。如果您的管理員已設定好，可以跳過此步驟。

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
    model_info:
      mode: responses

  - model_name: "codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      mode: responses
```

`gpt-*` 會透過 ChatGPT 路由 GPT 模型，包括 Codex 圖片生成工具用的 `gpt-image-2`。`codex-*` 也會路由 Codex 請求，例如執行核准檢查的 `codex-auto-review`。您不需要為每個模型各設一個項目，也不需要在 proxy 上放 OpenAI API 金鑰或 ChatGPT 驗證檔案。您的訂閱決定了您可以使用的模型。

如果 proxy 有自己的 ChatGPT 登入（例如透過 [ChatGPT 提供者指南](../providers/chatgpt.md) 設定的登入），那麼沒有 ChatGPT 登入的 ChatGPT 模型 `/v1` 請求就會使用它。任何被允許使用 ChatGPT 模型的金鑰（透過 [`chatgpt-native` 存取群組](#restrict-a-key-with-an-access-group) 等方式），接著就能只憑其 LiteLLM 金鑰使用該共用帳戶。因此，如果您的使用者有自己的訂閱，請不要設定 proxy 的 ChatGPT 登入。

## 步驟 2：建立並儲存虛擬金鑰 {#step-2-create-and-save-a-virtual-key}

在 proxy 儀表板中，開啟 **Virtual Keys → + Create New Key**。輸入名稱，在 **Models** 下同時選取 `gpt-*` 與 `codex-*`，然後建立金鑰。如果您已有金鑰，請先允許這兩個模式再於下方使用。

將金鑰儲存在 `~/.codex/.env`。應用程式與 CLI 都會讀取這個檔案。如有需要請建立它；如果金鑰已存在，請將其取代。

```dotenv title="~/.codex/.env"
LITELLM_API_KEY=sk-<your-litellm-virtual-key>
```

將預留位置換成您的金鑰。執行 `chmod 600 ~/.codex/.env` 以保持檔案私密。

## 步驟 3：連接 Codex {#step-3-connect-codex}

開啟 `~/.codex/config.toml`，或在應用程式中使用 **Settings → Configuration → Open config.toml**。保留您的模型與推理設定。在任何 `[table]` 標題上方更新 `model_provider`，然後加入這個提供者：

```toml title="~/.codex/config.toml"
model_provider = "litellm_subscription"

[model_providers.litellm_subscription]
name = "LiteLLM subscription"
base_url = "http://localhost:4000/v1"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = true
env_http_headers = { "x-litellm-api-key" = "LITELLM_API_KEY" }
```

將 `http://localhost:4000` 換成您的 proxy URL。讓 `env_key` 保持未設定，讓 Codex 使用您的 ChatGPT 登入。

儲存檔案並**重新啟動 Codex**。如有需要，請以 ChatGPT 登入，然後開始新的聊天並選擇您的模型。

### 或使用 `lite` 啟動 CLI {#lite-cli}

[`lite` CLI](../proxy/management_cli.md) 可以在每次啟動 Codex CLI 時設定這個提供者 <SinceVersion v="1.109.0" />，因此您可以跳過上方的 `~/.codex/.env` 與 `config.toml` 編輯。使用步驟 2 的虛擬金鑰：

```bash
export LITELLM_PROXY_URL=http://localhost:4000
export LITELLM_PROXY_API_KEY=sk-<your-litellm-virtual-key>
lite codex --subscription -m gpt-<model>
```

`lite` 會印出 `(keeping your ChatGPT login)` 並啟動 Codex；Codex 會保留您的 ChatGPT 登入，並在 `x-litellm-api-key` 標頭中傳送您的 LiteLLM 金鑰。

若要將此設為預設，請執行 `lite config set codex_subscription true`。若只要在單一工作階段將 LiteLLM 金鑰作為 Codex 的 API 金鑰傳送，請傳入 `--no-subscription`。

## 步驟 4：驗證請求 {#step-4-verify-a-request}

傳送：**Reply with exactly Hello. Do not use tools.**

您應該會收到 `Hello`。在 LiteLLM 儀表板中，開啟 **Logs**，找到帶有您的模型、虛擬金鑰以及輸入/輸出 token 數的成功請求。

若要讓 LiteLLM 為每個回合挑選 ChatGPT 模型，請參閱 [搭配 Codex 與您的 ChatGPT 訂閱使用 Auto Router](./codex_chatgpt_auto_router.md)。

## 步驟 5：新增付費備援（選用） {#step-5-add-a-paid-fallback-optional}

若要在訂閱達到上限時繼續工作，請加入以 API 為後盾的部署作為備援。**API 用量會另外計費。** 備援也可能在其他請求失敗時觸發，不僅限於配額錯誤。

兩個部署都使用相同的 `gpt-*` 萬用字元。`order: 1` 先嘗試 ChatGPT；`order: 2` 透過 OpenAI API 使用相同模型。將此合併到 proxy 的 `config.yaml` 中，並保留您的其他模型與設定：

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
      order: 1
    model_info:
      mode: responses

  - model_name: "gpt-*"
    litellm_params:
      model: "openai/gpt-*"
      api_key: os.environ/OPENAI_API_KEY
      order: 2
    model_info:
      mode: responses

  - model_name: "codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      mode: responses
```

在 **proxy 的環境**中設定 `OPENAI_API_KEY`，然後重新啟動 proxy。您的 Codex 設定、`codex-*` 部署，以及虛擬金鑰對兩個模式的存取權保持不變。

Luna 會備援到 API Luna；Astra 會備援到 API Astra。模型必須同時可供您的訂閱與 API 帳戶使用。查看 **Logs** 以確認哪個部署處理了請求及其 API 成本。更多選項請參閱[部署排序](../proxy/load_balancing.md#deployment-ordering-priority)。

## 在 Codex 中挑選其他 LiteLLM 模型（選用） {#native-mixed-models}

在 LiteLLM 原生 Codex 路由上，Codex CLI 的 `/model` 挑選器會在 ChatGPT 模型旁，列出您的金鑰可使用的其他 LiteLLM 模型 <SinceVersion v="1.110.0" />。在步驟 3 的 `[model_providers.litellm_subscription]` 區塊中，將 `base_url` 改為原生路由，該區塊的其餘部分保持不變。`lite codex --subscription` 一律讓 Codex 指向 `/v1`，因此請使用這個 `config.toml` 區塊，並如[步驟 2](#step-2-create-and-save-a-virtual-key) 將您的金鑰放在 `~/.codex/.env` 中，以取得挑選器：

```toml title="~/.codex/config.toml"
model_provider = "litellm_subscription"

[model_providers.litellm_subscription]
name = "LiteLLM subscription"
base_url = "http://localhost:4000/backend-api/codex"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = true
env_http_headers = { "x-litellm-api-key" = "LITELLM_API_KEY" }
```

將其他每個模型以其確切名稱加入 proxy。將以下內容合併到您的 proxy 的 `config.yaml` 中，您所有其他模型與設定保持不變：

```yaml title="config.yaml"
model_list:
  - model_name: "{{anthropic}}"
    litellm_params:
      model: "anthropic/{{anthropic}}"
      api_key: os.environ/ANTHROPIC_API_KEY
```

在 **proxy 的環境**中設定 `ANTHROPIC_API_KEY` 並重新啟動 proxy。然後在您的虛擬金鑰上，於 `gpt-*` 與 `codex-*` 旁允許 `{{anthropic}}`。

重新啟動 Codex CLI。`/model` 會先顯示 ChatGPT 模型，然後顯示您的金鑰可使用的其他 chat 模型（例如 `{{anthropic}}`）。ChatGPT 模型仍在您的訂閱上執行，但在這條路由上它會繞過路由器別名與備援，因此步驟 5 的付費備援不會對它發揮作用。LiteLLM 模型會以您的 LiteLLM 金鑰經由 LiteLLM 的 `/v1/responses`，因此金鑰的路由、預算、防護欄與記錄全都適用。Proxy 會在請求到達其他提供者之前，移除您的 ChatGPT 登入與帳戶標頭。

一個名稱只有在它正由非 ChatGPT 部署以該確切 `model_name` 提供服務，且您的 ChatGPT 帳戶未列出它時，才會前往 LiteLLM。指向這類部署的 `model_group_alias` 或團隊的公開模型名稱也符合資格。Codex 在其自家型錄中提供的名稱、在 LiteLLM 模型成本對照表中出現在 `chatgpt/` 之下的名稱、只會被 `gpt-*` 之類萬用字元比對到的名稱，以及 ChatGPT 已為您的帳戶列出的名稱，全都留在訂閱上，因此 OpenAI 之後新增的模型仍會使用您的訂閱。Proxy 會從 Codex 擷取的型錄（或透過您的登入從 OpenAI）拉取您帳戶的清單，每把金鑰每分鐘最多 5 次。除非 proxy 使用 Redis 快取，否則每個 proxy worker 會將這些讀取計入自己。如果它因 OpenAI 停機、用戶端不是 Codex，或金鑰已用完其 5 次讀取而無法取得清單，請求就會留在訂閱上。Proxy 會記住失敗的讀取 60 秒。

請將 [Auto Router](./codex_chatgpt_auto_router.md) 以及任何路由器備援為 ChatGPT 模型的 LiteLLM 模型留在 `/v1` 上。它們會出現在這條路由的 `/model` 中，但 LiteLLM 會在沒有您的 ChatGPT 登入的情況下為它們提供服務。ChatGPT 層級會以 400 失敗，表示您需要登入，而備援到 ChatGPT 模型的請求也會失敗（Codex 可能將其呈現為 429 重試上限錯誤）。如果 proxy 有自己的 ChatGPT 登入，兩者都會在該登入上執行。

只有可呼叫 `/v1/responses` 的金鑰才能存取 LiteLLM 模型。如果金鑰的 `allowed_routes` 只涵蓋原生路由（或 proxy 的 `general_settings.allowed_routes` 或 `admin_only_routes` 使金鑰無法使用 `/v1/responses`），Codex 就會看到未變更的 ChatGPT 型錄，每個請求都會使用訂閱。以 JWT 而非虛擬金鑰登入的呼叫者，也需要允許該模型使用 `/v1/responses` 的 JWT 權限。

當工作階段從 LiteLLM 模型移回 ChatGPT 模型時，proxy 只會丟棄 LiteLLM 模型產生的 reasoning 項目，然後將請求傳送給 OpenAI（OpenAI 會拒絕它們）。訊息與工具呼叫會保留。

如果您從 `/model` 挑選器選取型錄項目未指定 reasoning effort 等級的模型，Codex 實際上會傳送 `none` reasoning effort。只要 `litellm_settings` 之下（或該模型的每個部署上）有 `drop_params: true`，proxy 就會為不支援 `none` 的模型丟棄該 effort，接著由提供者套用其自家預設值。成本對照表項目或 `model_info` 指定 `supports_none_reasoning_effort: true` 的模型會保留它。沒有 `drop_params` 時，effort 會原封不動地傳給提供者，因此不支援 `none` 的提供者就會直接拒絕該請求。

Codex 也會在每個回合附上其 ChatGPT app 工具。在 LiteLLM 模型上，它們會增加該回合的提示 token，而有些提供者會拒絕它們或傳回空回應（例如 Fireworks 可能以 `Grammar verification failed` 錯誤失敗）。若要關閉它們，請將 `apps = false` 加入 `config.toml` 中的 `[features]` 資料表（或在您尚無該資料表時新增它）。這也會關閉 GPT 模型上的 ChatGPT apps：

```toml title="~/.codex/config.toml"
[features]
apps = false
```

當您變更您的金鑰可使用的 LiteLLM 模型時，Codex 可能需要約 5 分鐘才會反映該變更，因為其背景伺服器會將其儲存的清單保留那麼久，而單純結束並重新啟動 Codex 不會讓它更快。如果您想更早看到變更，只要等一分鐘讓 proxy 取得它，然後執行 `codex app-server daemon restart` 並重新啟動 Codex，或直接以 `codex --no-daemon` 啟動 Codex。

0.166.0-alpha.1 之前的 Codex 在模型型錄超過 1 MiB 時會丟棄整個型錄，因此 proxy 只會列出它能容納的模型，並記錄一則關於它必須排除多少模型的警告。較新的 Codex 版本有完整型錄 <SinceVersion v="1.111.0" />，而較舊的 proxy 會為每個 Codex 版本修剪它。

若要決定 Codex 先列出哪些 LiteLLM 模型，請在它們的部署上設定 `model_info.codex_priority` <SinceVersion v="1.117.0" />。這只會影響 LiteLLM 呈現給 Codex 的型錄中模型的順序。`/v1/models` 的所有其他用戶端看到的順序與先前相同。

```yaml title="config.yaml"
model_list:
  - model_name: claude-sonnet-4-5
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      api_key: os.environ/ANTHROPIC_API_KEY
    model_info:
      codex_priority: 1
```

模型會依 `codex_priority` 由低到高列出；同值時維持它們在 `/v1/models` 中出現的順序，沒有 `codex_priority` 的模型則依同樣的順序排在後面。具有多個部署的模型名稱會使用那些部署中的最小值。該值必須是整數，LiteLLM 會記錄一則警告並直接忽略其他任何值。當型錄必須修剪以容納較舊的 Codex 時，會先保留帶有 `codex_priority` 的模型。

### 以存取群組限制金鑰 {#restrict-a-key-with-an-access-group}

具有模型允許清單的金鑰，會需要一條規則來涵蓋 OpenAI 隨時間新增的 ChatGPT 模型。請將訂閱萬用字元放在一個 [模型存取群組](../proxy/model_access_groups.md) 中，名稱使用 `chatgpt/`：

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "chatgpt/gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
    model_info:
      access_groups: ["chatgpt-native"]

  - model_name: "chatgpt/codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      access_groups: ["chatgpt-native"]
```

然後將 `chatgpt-native` 給予金鑰，放在它應可存取的其他模型旁（例如 `{{anthropic}}`）。只有在具有 [LiteLLM Enterprise](../enterprise.md) 授權的 proxy 上，金鑰才能持有萬用字元模型的存取群組，因此如果您沒有該授權，嘗試建立金鑰時會得到 403。沒有授權時，您可以將兩個 `chatgpt/` 萬用字元名稱給予金鑰，取代 `chatgpt-native`。如果金鑰屬於具有自家模型清單的團隊，請將相同的群組或萬用字元給予該團隊，如同給予金鑰一樣，因為原生路由也會以團隊檢查 `chatgpt/` 名稱。在原生路由上，只具有 `chatgpt/` 形式名稱的金鑰會以該形式檢查，因此如果金鑰可呼叫 `chatgpt/{{chatgpt}}`，對 `{{chatgpt}}` 的請求就會被允許。在 `/v1` 上，這些項目只比對針對 `chatgpt/` 名稱的請求，因此純 `gpt-` 或 `codex-` 請求仍會前往它之前前往的地方。步驟 3 的 `/v1` 路由上的 Codex 要求的是純名稱，因此那裡只有 `chatgpt-native` 的金鑰會得到 403，仍需要 `gpt-*` 與 `codex-*`。

## 限制 {#limits}

您的 ChatGPT 方案決定模型存取與配額。若要在達到上限後繼續使用，請設定[選用的付費備援](#step-5-add-a-paid-fallback-optional)。ChatGPT 請求在 LiteLLM 中記錄的成本為 $0；請使用請求或 token 速率限制來控管用量。

<details>
<summary>憑證的處理方式</summary>

您的 LiteLLM 金鑰授權閘道存取。您的 ChatGPT 登入授權 OpenAI 用量，且優先於已儲存的閘道登入。Codex 負責登入與更新；LiteLLM 為該請求轉送登入，並在記錄回呼中遮蔽憑證標頭。閘道金鑰與 cookie 會在轉送前移除。

明確的 ChatGPT 工作區選擇會被保留，供 OpenAI 驗證。閘道與 ChatGPT 身分會各自獨立驗證。託管部署請參閱 [OpenAI 的閘道指南](https://learn.chatgpt.com/docs/enterprise/sign-in-with-chatgpt-through-a-gateway)。

</details>

<details>
<summary>Pi 與原生 Codex 相容性</summary>

### Pi {#pi}

在 Pi 中，執行 `/login` 並選擇內建的 OpenAI Codex 提供者。在啟動 Pi 的終端機中匯出您的金鑰：

```bash
export LITELLM_API_KEY="sk-<your-litellm-virtual-key>"
```

將此覆寫加入 `~/.pi/agent/models.json`：

```json title="~/.pi/agent/models.json"
{
  "providers": {
    "openai-codex": {
      "baseUrl": "http://localhost:4000/backend-api/codex",
      "headers": {
        "x-litellm-api-key": "LITELLM_API_KEY"
      }
    }
  }
}
```

換成您的 proxy URL，從該終端機重新啟動 Pi，然後選擇您的訂閱與 LiteLLM 金鑰允許的模型。標頭值是環境變數的名稱；請保留 Pi 的內建訂閱登入。

Codex 也可使用這條原生路由。在該路由上，ChatGPT 模型保留其上游名稱，完全不需要 `model_list` 項目。它們也會略過路由器別名與備援。金鑰需要允許所請求的模型。若要在這條路由上於 Codex 中挑選其他 LiteLLM 模型，請參閱[在 Codex 中挑選其他 LiteLLM 模型](#native-mixed-models)。支援 HTTP/SSE。不支援原生 WebSockets。

</details>

## 疑難排解 {#troubleshooting}

| 問題 | 修復方式 |
|---|---|
| 閘道拒絕金鑰 | 檢查 `~/.codex/.env` 中的 `LITELLM_API_KEY`，並重新啟動 Codex。 |
| 模型存取被拒 | 在金鑰上允許 `gpt-*` 與 `codex-*`，並選擇您的訂閱支援的模型。 |
| OpenAI 拒絕登入或模型 | 重新以 ChatGPT 登入，並選擇您的方案支援的模型。 |
| LiteLLM 中沒有出現請求 | 檢查 `model_provider` 與 `base_url`，然後開始新的 Codex 聊天。 |
| Codex 表示 LiteLLM 模型「is not supported when using Codex with a ChatGPT account」 | Proxy 將它傳送給了 ChatGPT。請檢查金鑰是否允許 `/v1/responses`、proxy 是否以其確切名稱列出該模型，以及它是否不是 LiteLLM 在其成本對照表中放在 `chatgpt/` 之下的模型之一。然後在一分鐘後再試一次。 |
| LiteLLM 模型未出現在 `/model` 中 | 請確認 `base_url` 以 `/backend-api/codex` 結尾、金鑰允許該模型與 `/v1/responses`，且 proxy 以其確切名稱列出該模型。Codex 提供的名稱，或出現在 LiteLLM 模型成本對照表 `chatgpt/` 之下的名稱，會留在 ChatGPT 上，因此您需要給予該部署一個不同的名稱。在 0.166.0-alpha.1 之前的 Codex 上，您應該檢查 proxy 記錄中是否有型錄遺漏模型的警告。 |

對於閘道擁有的帳戶，請使用 [ChatGPT 提供者指南](../providers/chatgpt.md)。
