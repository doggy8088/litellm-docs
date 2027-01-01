import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# GitHub Copilot / VS Code {#github-copilot--vs-code}

本教學示範兩種從 VS Code 的聊天中使用 LiteLLM Proxy 的方式。[LiteLLM 擴充功能](#option-1-litellm-extension-for-vs-code) 會將您的閘道加入為語言模型提供者，因此聊天模型選擇器會列出您的金鑰可存取的模型，並顯示每個模型的價格與推理努力控制。[Copilot proxy override](#option-2-route-github-copilot-through-litellm) 則是將 GitHub Copilot 本身的流量指向該 proxy。

:::info

proxy override 章節是根據 [Sergio Pino 的指南](https://dev.to/spino327/calling-github-copilot-models-from-openhands-using-litellm-proxy-1hl4)，說明如何透過 LiteLLM Proxy 呼叫 GitHub Copilot 模型。

:::

## 使用 VS Code 聊天搭配 LiteLLM 的優點 {#benefits-of-using-vs-code-chat-with-litellm}

當您使用 VS Code 聊天搭配 LiteLLM 時，可獲得以下優點：

**開發者優點：**
- 通用模型存取：從 VS Code 聊天模型選擇器使用任何 LiteLLM 支援的模型（Anthropic、OpenAI、Vertex AI、Bedrock 等）。
- 更高的速率限制與可靠性：在多個模型與提供者之間進行負載平衡，以避免碰到單一提供者限制，並透過備援確保即使某個提供者失敗時仍能取得回應。

**Proxy 管理員優點：**
- 集中管理：透過單一 LiteLLM proxy 實例控制所有模型的存取，不必把各個提供者的 API 金鑰交給您的開發者。
- 預算控制：設定支出上限並追蹤所有 VS Code 使用情況的成本。

## 先決條件 {#prerequisites}

開始之前，請確認您已具備：
- 一個正在執行的 LiteLLM Proxy 實例
- 一個 LiteLLM Proxy API 金鑰，或是一個使用者[透過 SSO 登入](#sign-in-with-sso-instead-of-a-virtual-key)的 gateway
- VS Code 1.115 或更新版本，並安裝 GitHub Copilot Chat 擴充功能（聊天檢視與模型選擇器即來自此擴充功能）

## 選項 1：適用 VS Code 的 LiteLLM 擴充功能 {#option-1-litellm-extension-for-vs-code}

此擴充功能位於 LiteLLM 儲存庫中的 [`vscode-extension/`](https://github.com/BerriAI/litellm/tree/main/litellm/vscode-extension)。它會讀取您所使用 SSO 登入或金鑰的 gateway `GET /model_group/info`，因此選擇器會顯示該金鑰可使用的確切聊天模型，每個模型都會顯示其每 100 萬 token 的輸入與輸出價格。gateway 項目列出 `supported_reasoning_efforts` 的模型，會在模型選擇器中提供 Reasoning Effort 選項，而您選擇的 effort 會在對該模型的每次請求中以 `reasoning_effort` 傳送。請求會以串流聊天完成傳送至 `POST /v1/chat/completions`，並透過工具與圖片，因此路由、備援、防護欄與支出追蹤都會如常套用。

### 步驟 1：建置並安裝擴充功能 {#step-1-build-and-install-the-extension}

```bash
git clone https://github.com/BerriAI/litellm.git
cd litellm/litellm/vscode-extension
npm ci
npm run package
code --install-extension litellm-vscode-*.vsix
```

每次推送到 `main` 且有觸及此擴充功能時，也會在 [VS Code 擴充功能工作流程](https://github.com/BerriAI/litellm/actions/workflows/test-vscode-extension.yml) 上建置一個 `litellm-vscode` 成品，您可以用相同方式下載並安裝。

### 步驟 2：連線到您的 gateway {#step-2-connect-to-your-gateway}

擴充功能 2.0.0 版會從 VS Code 登入 gateway。從命令面板執行 `LiteLLM: Sign In`，或按一下安裝後開啟的 Get started 頁面上的 **Sign in**。當 VS Code 要求時輸入 gateway URL（例如 `https://litellm.example.com`），然後完成登入。

這些使用者設定控制登入行為。它們是全機範圍，因此工作區無法變更它們。

| 設定 | 預設值 | 說明 |
| --- | --- | --- |
| `litellm.gatewayUrl` | 空白 | gateway 的位址。當它為空白時，`LiteLLM: Sign In` 會要求輸入 |
| `litellm.signIn` | `sso` | `sso` 會透過瀏覽器登入。`key` 會要求輸入 LiteLLM 虛擬金鑰 |
| `litellm.connectCopilotSeat` | `true` | 登入後，當 gateway 有在 GitHub Copilot 席位上執行的模型時，會提議連線您的 GitHub Copilot 席位 |

狀態列接著會顯示最先用完的預算。按一下它可查看預算詳細資料、重新整理模型，或登出。`LiteLLM: Sign Out` 也會撤銷 gateway 上的 SSO 登入。

若要新增第二個 gateway 或第二把金鑰，請執行 `Chat: Manage Language Models`，按一下 **Add Models**，選取 **LiteLLM**，並輸入名稱、gateway URL 與虛擬金鑰。該金鑰會儲存在 VS Code 的秘密儲存中。如果找不到 **LiteLLM**，請在 Extensions 檢視中檢查擴充功能是否已安裝並在目前的設定檔中啟用，然後執行 `Developer: Reload Window`。

### 改用 SSO 登入，而非虛擬金鑰 {#sign-in-with-sso-instead-of-a-virtual-key}

當 `litellm.signIn` 設定為 `sso` 時，`LiteLLM: Sign In` 會在您的瀏覽器中開啟 gateway 的登入頁面，您在身分識別提供者處登入，並選擇要將請求歸屬到的團隊。擴充功能會將登入資訊儲存在 VS Code 的秘密儲存中，並在背景更新它，因此開發者不必貼上任何金鑰。選擇器會列出該使用者與團隊可存取的聊天模型，而支出則會記錄到已登入的使用者。

SSO 登入需要 gateway 在 `https` URL 上提供 `/.well-known/litellm-cli-auth`（LiteLLM v1.99.0 或更新版本）。純 `http` 僅適用於 `localhost` 上的 gateway。在較舊的 gateway 上，擴充功能會改為要求輸入虛擬金鑰。在瀏覽器中的 VS Code（例如 Codespaces）裡，SSO 登入無法完成，因此請在該處將 `litellm.signIn` 設定為 `key`。若要以管理員身分切斷開發者的存取，請參閱[以管理員身分結束使用者的工作階段](../proxy/cli_sso#end-a-users-session-as-an-admin)。

### 連線 GitHub Copilot 席位 {#connect-a-github-copilot-seat}

在每位開發者自己的 [GitHub Copilot](../providers/github_copilot.md) 席位上執行的模型，需要將該席位連線到 gateway。執行 `LiteLLM: Connect GitHub Copilot Seat`。擴充功能會複製一組代碼並開啟 GitHub 的裝置頁面，您在該處貼上代碼並授權。gateway 必須執行 LiteLLM <SinceVersion v="1.107.0" /> 或更新版本。

當席位尚未連線，且 gateway 以備援模型回應時，擴充功能會顯示警告。請在 proxy 的 `general_settings` 中設定 `expose_fallback_errors_to_caller: true`，讓警告能給出確切原因。

### 為每位開發者設定 gateway {#set-the-gateway-for-every-developer}

平台管理員可以使用 MDM 工具推送一份 JSON 政策，讓開發者永遠不必輸入 URL。政策值會優先於使用者自己的設定。

| 作業系統 | 位置 |
| --- | --- |
| macOS | 檔案 `/Library/Application Support/LiteLLM/vscode-policy.json` |
| Windows | `HKLM\SOFTWARE\Policies\LiteLLM\VSCode` 之下的登錄值 `Policy`（REG_SZ），保存相同的 JSON |
| Linux | 檔案 `/etc/litellm/vscode-policy.json` |

```json title="vscode-policy.json"
{
  "litellm.gatewayUrl": "https://litellm.example.com",
  "litellm.signIn": "sso",
  "litellm.lockConnection": true,
  "litellm.connectCopilotSeat": true,
  "litellm.organization": "Platform Engineering"
}
```

`litellm.lockConnection` 會將擴充功能限制為該 gateway，並關閉開發者手動新增的提供者群組。它需要 `litellm.gatewayUrl`。`litellm.organization` 是擴充功能顯示為 gateway 設定來源的名稱。不是有效 JSON 的政策，或其中某個鍵有不良值的政策，會阻止擴充功能傳送任何請求，直到管理員修正它為止。在 Remote-SSH、WSL 與 dev container 視窗中，擴充功能會在遠端機器上執行，因此也請將政策放在該處。VS Code 內建的模型仍會留在選擇器中，因此請透過您的 GitHub Copilot 組織政策將它們隱藏。

### 步驟 3：選擇模型及其推理努力 {#step-3-pick-a-model-and-its-reasoning-effort}

開啟聊天檢視並按一下工具列中的模型名稱。gateway 的模型會列出其每 100 萬 token 的價格，而將游標懸停在某個模型上會顯示其上下文限制以及它支援的推理努力。選擇支援推理努力的模型後，模型選擇器會顯示一個 Reasoning Effort 選項，其選項為 gateway 對該模型回報的努力，加上 `Gateway default`，後者不會傳送 `reasoning_effort`，並讓 proxy 自身的預設值生效。

### 保持清單為最新 {#keeping-the-list-current}

當 gateway 的模型清單或定價變更後，請執行 `LiteLLM: Refresh Models`。若要輪替您手動新增的連線的金鑰，請在 Language Models 編輯器中使用其列上的齒輪，然後選取 `Update API Key`；`Delete` 會移除該連線，而 `Open in Language Models (JSON)` 會開啟項目以變更其 URL。如果儲存的金鑰遺失，編輯器會在該連線上顯示一列 `missing its API key`，直到您更新金鑰為止。

## 選項 2：透過 LiteLLM 路由 GitHub Copilot {#option-2-route-github-copilot-through-litellm}

此路由會保留 GitHub Copilot 自己的模型選擇器，並改將 Copilot 的流量經由 proxy 傳送。除了上述必要條件外，還需要 GitHub Copilot 訂閱（Individual、Business 或 Enterprise）。

### 步驟 1：安裝 LiteLLM {#step-1-install-litellm}

安裝具備 proxy 支援的 LiteLLM：

```bash
uv tool install litellm[proxy]
```

### 步驟 2：設定 LiteLLM Proxy {#step-2-configure-litellm-proxy}

建立一個 `config.yaml` 檔案，內容為您的模型設定：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 步驟 3：啟動 LiteLLM Proxy {#step-3-start-litellm-proxy}

啟動 proxy 伺服器：

```bash
litellm --config config.yaml --port 4000
```

### 步驟 4：設定 GitHub Copilot {#step-4-configure-github-copilot}

將 GitHub Copilot 設定為使用您的 LiteLLM proxy。將以下內容加入您的 VS Code `settings.json`：

```json
{
  "github.copilot.advanced": {
    "debug.overrideProxyUrl": "http://localhost:4000",
    "debug.testOverrideProxyUrl": "http://localhost:4000"
  }
}
```

### 步驟 5：測試整合 {#step-5-test-the-integration}

重新啟動 VS Code 並測試 GitHub Copilot。您的請求現在將透過 LiteLLM Proxy 路由，讓您使用 LiteLLM 的功能，例如：
- 請求/回應記錄
- 速率限制
- 成本追蹤
- 模型路由與備援

## 進階 {#advanced}

### 從 VS Code 使用 Anthropic、OpenAI、Bedrock 等模型 {#use-anthropic-openai-bedrock-etc-models-from-vs-code}

這兩個選項都會路由到 proxy 組態所列的內容，因此您可以透過在 LiteLLM Proxy 組態中設定不同模型來存取任何提供者：

<Tabs>
<TabItem value="anthropic" label="Anthropic">

將請求路由至 Claude Sonnet：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="openai" label="OpenAI">

將請求路由至 `{{openai_large}}`：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="bedrock" label="Bedrock">

將請求路由至 Bedrock 上的 Claude：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
      aws_region_name: us-east-1

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
<TabItem value="multi-provider" label="多提供者負載平衡">

所有具有相同 model_name 的部署都會進行負載平衡。在此範例中，我們在 OpenAI 與 Anthropic 之間進行負載平衡：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: {{openai_large}}  # Same model name for load balancing
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
</Tabs>

在此設定下，VS Code 聊天請求會透過 LiteLLM 路由到您設定的提供者，並具備負載平衡與備援。

## 疑難排解 {#troubleshooting}

如果您遇到問題：

1. **選擇器中沒有 LiteLLM 模型**：選擇器只會列出模式為 `chat` 且已設定金鑰可存取的模型群組；請用該金鑰檢查 `GET /model_group/info`，然後執行 `LiteLLM: Refresh Models`。Restricted Mode 中的視窗會顯示「Models unavailable」，直到您信任工作區為止
2. **Language Models 編輯器中的 `missing its API key` 列**：儲存的金鑰已遺失；請使用連線列上的齒輪並選取 `Update API Key`
3. **GitHub Copilot 未使用 proxy**：請確認已在 VS Code 設定中正確設定 proxy URL，且 LiteLLM proxy 正在執行
4. **驗證錯誤**：請確認您的主金鑰有效，且提供者的 API 金鑰已正確設定
5. **連線錯誤**：請檢查您的 LiteLLM Proxy 是否可透過 `http://localhost:4000` 存取

## 致謝 {#credits}

proxy override 路由是基於 [Sergio Pino](https://dev.to/spino327) 的原始文章：[透過 LiteLLM Proxy 從 OpenHands 呼叫 GitHub Copilot 模型](https://dev.to/spino327/calling-github-copilot-models-from-openhands-using-litellm-proxy-1hl4)。感謝這項基礎工作！
