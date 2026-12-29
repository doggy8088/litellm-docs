---
title: Claude Code (CLI)
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 將 Claude Code 連接到 LiteLLM {#connect-claude-code-to-litellm}

[Claude Code](https://docs.anthropic.com/en/docs/claude-code) 會與 Anthropic Messages API 通訊。LiteLLM 在 `/v1/messages` 提供該格式，因此兩個環境變數可將 Claude Code 指向閘道，讓它能使用您設定中的任何模型，而不只限於 Anthropic 的模型。

:::tip 在本機執行、不使用 Docker 或 Postgres？

若要零設定的本機設定，自動探索您 shell 中的提供者金鑰與本機 Ollama 模型，請執行 `litellm --local` 與 `lite claude --local`。請參閱[本機快速開始](../local_quick_start.md)。

:::

## 快速參考 {#quick-reference}

| 設定 | 值 |
|---|---|
| `ANTHROPIC_BASE_URL` | `<LITELLM_PROXY_BASE_URL>`（例如 `http://localhost:4000`） |
| `ANTHROPIC_AUTH_TOKEN` | 您的 LiteLLM [虛擬金鑰](../virtual_keys.md) |
| `ANTHROPIC_MODEL` | 來自您設定的一個 `model_name` |
| MCP 端點 | `<LITELLM_PROXY_BASE_URL>/<server_name>/mcp` |
| MCP 驗證標頭 | `x-litellm-api-key: Bearer <virtual key>` |

## LLM 設定 {#llm-setup}

### 1. 將 Claude Code 指向閘道 {#1-point-claude-code-at-the-gateway}

<Tabs>
<TabItem value="lite" label="lite CLI" default>

安裝 [`lite` CLI](../management_cli.md)、儲存您的閘道 URL，再透過它啟動 Claude Code：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/install-cli.sh | sh
lite config set base_url http://localhost:4000   # or your company's gateway URL
export LITELLM_PROXY_API_KEY="sk-<your-virtual-key>"
lite claude
```

`lite claude` 會為此工作階段設定閘道 URL 與您的金鑰，再啟動 Claude Code。如果您的閘道使用 SSO，請改為執行 `lite login`，而不要匯出金鑰。

若要在每個終端機中都讓一般的 `claude` 保持連到閘道，請執行一次 `lite configure claude --api-key sk-<your-virtual-key> --model {{anthropic}}`。`lite unconfigure claude` 會還原您先前的設定。

</TabItem>
<TabItem value="env" label="環境變數">

匯出 base URL、您的虛擬金鑰和模型，然後啟動 Claude Code：

```bash
export LITELLM_API_KEY="sk-<your-virtual-key>"
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_API_KEY"
export ANTHROPIC_MODEL="{{anthropic}}"

claude
```

Claude Code 會將每個請求送到 LiteLLM 的 `/v1/messages` 端點，並使用您的虛擬金鑰作為 bearer token。若要永久生效，請將這些 export 加入您的 shell 設定檔（`~/.zshrc`、`~/.bashrc`）或 Claude Code 的 `settings.json` 的 `env` 區塊中。如果您的 shell 也設定了 `ANTHROPIC_API_KEY`，請在此工作階段中將其取消設定，以免 Claude Code 傳送它而不是虛擬金鑰。

</TabItem>
</Tabs>

### 2. 選擇模型 {#2-pick-a-model}

Claude Code 會送出所選取的任何模型 ID，因此該 ID 必須存在於您閘道上的一個 `model_name`。`ANTHROPIC_MODEL` 會將預設值固定為您的其中一個名稱。工作階段內的 `/model` 選擇器仍會列出 Anthropic 自己的 ID（例如 `claude-haiku-4-5-20251001`），因此選擇那些項目會導致 `Invalid model name passed in`，除非您的設定也定義了完全相同的名稱；您可以將那些名稱加入 `model_list`，或是持續透過 `ANTHROPIC_MODEL` 切換模型。[將 Claude Code 路由到非 Anthropic 模型](../../tutorials/claude_non_anthropic_models.md) 說明如何將 Sonnet、Opus 和 Haiku 層級對應到任何提供者。

您的 team 或 key 必須允許所選取的模型。如果存取受到限制，請將 `ANTHROPIC_MODEL` 設為允許的別名。

### 3. 驗證 {#3-verify}

傳送一個提示。在此，Claude Code 2.1 正透過本機閘道回應，並將 `ANTHROPIC_MODEL` 設為來自 `model_list` 的模型：

<Image img={require('../../../img/client_setup/claude_code_llm.png')} />

接著在 Admin UI 的 **Logs** 或 **Usage** 中確認流量，且其歸屬為您的虛擬金鑰與您選擇的模型。

## 不使用靜態金鑰登入 {#sign-in-without-a-static-key}

請參閱 [Claude Code 登入](../../tutorials/claude_code_gateway.md)，了解 Claude 應用程式閘道設定、Lite CLI 登入，以及透過 LiteLLM 使用 Claude 訂閱。

## 使用身分提供者 token {#use-an-identity-provider-token}

如果您的管理員已設定[身分與虛擬金鑰對應](../jwt_key_mapping.md)，Claude Code 可以直接傳送您身分提供者的 JWT。設定閘道 URL 與 bearer token，並清除任何衝突的 API 金鑰：

```bash
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="<identity-provider-jwt>"
unset ANTHROPIC_API_KEY
```

您的身分提供者整合必須取得並更新此 token。設定環境變數並不會啟動登入流程。若要使用提供用戶端憑證的瀏覽器登入，請使用 [CLI 登入](../cli_sso.md)。

## MCP 設定 {#mcp-setup}

使用 `claude mcp add` 在 Claude Code 中公開您的 LiteLLM [MCP 閘道](../../mcp.md) 工具。URL 為 `<LITELLM_PROXY_BASE_URL>/<server_name>/mcp`，其中 `<server_name>` 對應您閘道設定中 `mcp_servers:` 底下的一個金鑰，而虛擬金鑰則放在 `x-litellm-api-key` 標頭中：

```bash
claude mcp add --transport http litellm-tools \
  http://localhost:4000/my_mcp_server/mcp \
  --header "x-litellm-api-key: Bearer $LITELLM_API_KEY"
```

| 部分 | 含義 |
|---|---|
| `litellm-tools` | Claude Code 內此伺服器的名稱；可任意選擇 |
| `http://localhost:4000/my_mcp_server/mcp` | `<PROXY_URL>/<server_name>/mcp`；`my_mcp_server` 必須與閘道上 `mcp_servers:` 底下的金鑰相符 |
| `--header "x-litellm-api-key: Bearer $LITELLM_API_KEY"` | 您的虛擬金鑰，用於向閘道驗證您的身分 |

該金鑰需要可存取 `my_mcp_server`（請參閱[概覽](./overview.md#the-values-you-will-reuse-everywhere)）；否則閘道會以 `The key is not allowed to access the requested MCP servers` 拒絕連線。啟動 Claude Code 並執行 `/mcp`：伺服器會顯示為已連線，並列出其工具，且工具名稱以前綴伺服器名稱（`my_mcp_server-read_wiki_structure`）顯示。

<Image img={require('../../../img/client_setup/claude_code_mcp.png')} />

對於位於上游 OAuth 後方的伺服器（例如代管的 GitHub 或 Atlassian MCP），請將 LiteLLM 金鑰保留在 `x-litellm-api-key`，並讓 LiteLLM 執行 OAuth 流程；請參閱[MCP OAuth](../../mcp_oauth.md)。

## 下一步 {#next-steps}

透過預算、提示快取和備援來[降低 Claude Code 成本](../../tutorials/claude_code_cut_costs.md)，[使用您自己的 Anthropic 金鑰](../../tutorials/claude_code_byok.md)，[將 Claude Code 路由到非 Anthropic 模型](../../tutorials/claude_non_anthropic_models.md)，或查看[Claude Code 相容性矩陣](../../claude_code_compatibility.md)。
