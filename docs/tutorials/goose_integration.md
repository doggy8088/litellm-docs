---
title: Goose + LiteLLM 整合
description: 使用 Goose 內建的 LiteLLM 提供者，將 Goose CLI 或 Goose Desktop 連接到 LiteLLM Proxy，取得統一的模型存取、提示快取與支出追蹤。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Goose + LiteLLM 整合 {#goose--litellm-integration}

[Goose](https://github.com/aaif-goose/goose) 是 Linux Foundation 旗下 Agentic AI Foundation (AAIF) 的開源 AI 代理程式（CLI 與 Desktop），最初由 Block 打造。Goose 內建 `LiteLLM` 提供者，可直接連接 LiteLLM Proxy、從 `/model/info` 探索模型與上下文限制，並為支援的模型啟用自動提示快取。

透過 LiteLLM Proxy 路由 Goose，讓開發者能從單一端點存取 100 多家 LLM 提供者，同時讓管理員集中管理虛擬金鑰、預算、速率限制、防護欄與支出記錄。

```
Goose (CLI / Desktop) -> LiteLLM Proxy -> LLM Providers (Anthropic, OpenAI, Bedrock, Vertex AI, etc.)
```

## 前置條件 {#prerequisites}

| 需求 | 說明 |
| --- | --- |
| **Python {{python_min_version}}+** | 若您在本機執行 LiteLLM Proxy，則需要（`python --version`） |
| **LiteLLM Proxy** | 在本機執行（例如 `http://localhost:4000`）或使用託管的 URL |
| **上游 LLM API 金鑰** | 至少一組提供者金鑰（Anthropic、OpenAI、Gemini、Bedrock 等） |

## 步驟 1：啟動 LiteLLM Proxy {#step-1-start-litellm-proxy}

若您尚未有執行中的執行個體，請安裝 LiteLLM Proxy：

```bash
uv tool install 'litellm[proxy]'
```

建立 `litellm_config.yaml` 檔案，放入您想提供給 Goose 的模型：

```yaml title="litellm_config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: sk-your-key
```

匯出您的上游提供者金鑰並啟動 proxy：

```bash
export ANTHROPIC_API_KEY="<your-anthropic-key>"
export OPENAI_API_KEY="<your-openai-key>"
litellm --config litellm_config.yaml --port 4000
```

確認 proxy 與 `/model/info` 端點可連通（Goose 會呼叫 `/model/info` 來探索模型、上下文限制、視覺支援與提示快取中繼資料）：

```bash
curl http://localhost:4000/model/info \
  -H "Authorization: Bearer sk-your-key"
```

## 步驟 2：安裝 Goose {#step-2-install-goose}

安裝 Goose CLI 或 Goose Desktop，兩者擇一。

<Tabs>
<TabItem value="cli-unix" label="CLI (macOS / Linux)">

```bash
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash
```

若不想立即啟動互動式設定，請傳入 `CONFIGURE=false`：

```bash
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | CONFIGURE=false bash
```

在 macOS 上，您也可以用 Homebrew 安裝 CLI：

```bash
brew install block-goose-cli
```

</TabItem>
<TabItem value="desktop" label="Desktop (macOS / Linux / Windows)">

在 macOS 上，使用 Homebrew 安裝 Goose Desktop：

```bash
brew install --cask block-goose
```

macOS、Linux（`.deb` / `.rpm`）或 Windows 安裝程式，請從 [Goose 安裝指南](https://goose-docs.ai/docs/getting-started/installation/) 下載最新版本。

</TabItem>
<TabItem value="cli-windows" label="CLI (Windows PowerShell)">

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/aaif-goose/goose/main/download_cli.ps1" -OutFile "download_cli.ps1"
.\download_cli.ps1
```

</TabItem>
</Tabs>

## 步驟 3：將 Goose 連接到 LiteLLM {#step-3-connect-goose-to-litellm}

使用 CLI 精靈、Goose Desktop 或環境變數來設定 Goose。

<Tabs>
<TabItem value="cli" label="CLI (goose configure)">

執行互動式設定精靈：

```bash
goose configure
```

選取 **Configure Providers**，選擇 **LiteLLM**，並在提示時輸入您的閘道資訊：

1. **LITELLM_API_KEY**：您的 LiteLLM 虛擬金鑰或 `master_key`（例如 `sk-your-key`）。
2. **LITELLM_HOST**：您的 LiteLLM Proxy 根 URL，不含尾隨路徑（例如 `http://localhost:4000`）。
3. **Model**：從 proxy 的 `/model/info` 端點回傳的模型中選一個（例如 `{{anthropic}}`）。

</TabItem>
<TabItem value="desktop" label="Goose Desktop">

開啟 Goose Desktop，前往 **Settings** -> **Models**（或在歡迎畫面點擊 **Connect to a Provider**）。選取 **LiteLLM**，輸入您的 **Host URL**（`http://localhost:4000`）與 **API Key**（`sk-your-key`），並從您的 proxy 選一個模型。

</TabItem>
<TabItem value="env" label="環境變數（headless / CI）">

您可以使用環境變數，逐程序覆寫提供者與模型，無須執行互動式精靈：

```bash
export GOOSE_PROVIDER="litellm"
export GOOSE_MODEL="{{anthropic}}"
export LITELLM_HOST="http://localhost:4000"
export LITELLM_API_KEY="sk-your-key"
```

</TabItem>
</Tabs>

:::tip[使用 LiteLLM 虛擬金鑰]
團隊推廣時，請在 LiteLLM Admin UI 中產生一組有範圍限制的[虛擬金鑰](../proxy/virtual_keys.md)，設定每位使用者的預算、RPM/TPM 限制與允許的模型，不要共用 `master_key`。
:::

## 步驟 4：驗證整合 {#step-4-verify-the-integration}

從 CLI 執行一次性任務，確認請求會經 LiteLLM Proxy 路由：

```bash
goose run -t "Reply with OK and confirm you are working."
```

或啟動互動式程式設計工作階段：

```bash
goose session
```

您應該會在 LiteLLM Proxy 終端機輸出中看到該請求的記錄，並在 LiteLLM Admin UI 的 **Logs** 底下找到該筆記錄。

## 設定參考 {#configuration-reference}

Goose 內建的 `LiteLLM` 提供者會從 `goose configure`、您的祕密存放區或環境變數讀取下列參數：

| 參數 | 是否必要 | 預設值 | 說明 |
| --- | --- | --- | --- |
| `LITELLM_HOST` | 是 | `http://localhost:4000` | 您 LiteLLM Proxy 的基礎 URL（根 URL，不含尾隨路徑） |
| `LITELLM_API_KEY` | 否 | None | LiteLLM 虛擬金鑰或 master key，以 `Authorization: Bearer <key>` 傳送 |
| `LITELLM_BASE_PATH` | 否 | `v1/chat/completions` | 附加到 `LITELLM_HOST` 的 chat completions 路徑 |
| `LITELLM_CUSTOM_HEADERS` | 否 | None | 每個請求都會傳送的額外 HTTP 標頭（例如 `x-litellm-tags`） |
| `LITELLM_TIMEOUT` | 否 | `600` | 請求逾時時間（秒） |
| `LITELLM_SUPPORTS_STREAMING` | 否 | `true` | 啟用或停用串流回應 |

Goose 會將非祕密的提供者設定存放在 `~/.config/goose/config.yaml`（macOS/Linux）或 `%APPDATA%\Block\goose\config\config.yaml`（Windows）：

```yaml title="~/.config/goose/config.yaml (excerpt)"
active_provider: litellm
providers:
  litellm:
    enabled: true
    model: {{anthropic}}
    configured: true
```

### 模型探索、視覺與提示快取 {#model-discovery-vision-and-prompt-caching}

透過 `LiteLLM` 提供者連接時，Goose 會查詢 proxy 上的 `GET /model/info`（逾時 5 秒，失敗快取 60 秒），讀取下列資訊：

- `max_input_tokens`：模型的上下文限制。若自訂模型未回報 `max_input_tokens`，請用 `export GOOSE_CONTEXT_LIMIT=200000` 覆寫。
- `supports_vision`：是否支援圖片輸入。
- `supports_prompt_caching`：是否支援 Anthropic 風格的自動 `cache_control` 中斷點。若 `/model/info` 未回傳值，只要模型名稱包含 `claude`，Goose 仍會啟用提示快取。

Goose 在探索 `/model/info` 時，會略過包含 `/*` 的萬用字元模型項目。

### 轉送標籤或中繼資料標頭 {#forwarding-tags-or-metadata-headers}

透過 `LITELLM_CUSTOM_HEADERS` 傳遞 LiteLLM 追蹤標頭，將 Goose 支出歸屬到特定標籤或團隊：

```bash
export LITELLM_CUSTOM_HEADERS='x-litellm-tags="goose,team-eng"'
```

LiteLLM Proxy 辨識的所有標頭，請參閱[傳遞請求標頭](../proxy/request_headers.md)。

## 疑難排解 {#troubleshooting}

**`401 Unauthorized` 或 `No api key passed in`**

確認 `LITELLM_API_KEY` 已設定在您的環境中，或已透過 `goose configure` 儲存（Goose 會忽略直接放在 `config.yaml` 中的 API 金鑰）。確認該金鑰能對您的 proxy 正常運作：

```bash
curl http://localhost:4000/health/readiness \
  -H "Authorization: Bearer sk-your-key"
```

**請求出現 `404 Not Found`**

確認 `LITELLM_HOST` 指向 proxy 根目錄（例如 `http://localhost:4000`），不含 `/v1` 或 `/chat/completions`，並讓 `LITELLM_BASE_PATH` 維持預設值 `v1/chat/completions`。不要混用 `OPENAI_*` 與 `LITELLM_*` 提供者設定。

**`goose configure` 中缺少模型**

Goose 會從 `GET /model/info` 擷取可用模型，並略過萬用字元 `/*` 項目。確認您的模型已明確列在 `model_list` 中，且您的金鑰可讀取 `/model/info`；或者直接將 `GOOSE_MODEL` 設定為 `litellm_config.yaml` 中的某個 `model_name`。

**長時間代理程式回合期間請求逾時**

調高 Goose 中的 `LITELLM_TIMEOUT`（以秒為單位），並在 `litellm_config.yaml` 的 `litellm_settings` 底下設定相符的 `request_timeout`。

## 參考資料 {#references}

- [Goose 文件](https://goose-docs.ai/)
- [Goose 支援的 LLM 提供者](https://goose-docs.ai/docs/getting-started/providers/)
- [LiteLLM Proxy 設定](../proxy/configs.md)
- [LiteLLM 虛擬金鑰](../proxy/virtual_keys.md)
