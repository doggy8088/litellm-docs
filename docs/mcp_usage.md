---
keywords: [mcp tool calls, use mcp tools, call mcp tools]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# 使用您的 MCP {#using-your-mcp}

本文說明如何將 LiteLLM 作為 MCP 閘道使用。您可以了解如何搭配 Responses API、Cursor IDE 和 OpenAI SDK 使用它。若要在端點、傳輸與驗證模式之間進行選擇，請參閱 [MCP 組態參考](./mcp_config_reference)

### 透過 `/mcp` 一次連接 {#connect-once-with-mcp}

您不需要為每個 MCP 伺服器各設一個用戶端項目。只要讓任何 MCP 用戶端以 LiteLLM 金鑰指向 `/mcp`，就能取得該金鑰可存取之所有伺服器的工具，每個工具名稱都會加上其伺服器名稱作為前綴（例如 `github_mcp-search_issues`）。若您的用戶端連線到單一伺服器且需要原始名稱，請參閱[從工具名稱中移除伺服器名稱](./mcp_config_reference#remove-the-server-name-from-tool-names)。

```json title="One entry for every MCP server the key can access" showLineNumbers
{
  "mcpServers": {
    "LiteLLM": {
      "url": "http://localhost:4000/mcp",
      "headers": {
        "x-litellm-api-key": "Bearer sk-<your-litellm-api-key>"
      }
    }
  }
}
```

金鑰能看到哪些伺服器與工具，是由 proxy 端依據該金鑰、團隊與組織的 MCP 權限決定（請參閱 [MCP 權限管理](./mcp_control)）。當您授予金鑰另一個伺服器，或將伺服器加入金鑰已擁有的存取群組時，用戶端會在下一次工具清單中自動取得它，無需變更用戶端設定。像 `/github_mcp/mcp` 這類個別伺服器 URL 或 `x-mcp-servers` 標頭只會縮小該集合，絕不會授予金鑰原本沒有的存取權。

### 在 LiteLLM UI 上使用  {#use-on-litellm-ui}

請依照此逐步示範，將您的 MCP 用於 LiteLLM UI

<iframe width="840" height="500" src="https://www.loom.com/embed/57e0763267254bc79dbe6658d0b8758c" frameBorder="0" allowFullScreen></iframe>

### 搭配 Responses API 使用 {#use-with-responses-api}

將 `http://localhost:4000` 替換為您的 LiteLLM Proxy base URL。

使用 LiteLLM Proxy 搭配 Responses API 的示範影片：[點此觀看示範影片](https://www.loom.com/share/34587e618c5c47c0b0d67b4e4d02718f?sid=2caf3d45-ead4-4490-bcc1-8d6dd6041c02)

<Tabs>
<TabItem value="curl" label="cURL">

```bash title="cURL Example" showLineNumbers
curl --location 'http://localhost:4000/v1/responses' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--data '{
    "model": "{{openai_large}}",
    "input": [
    {
      "role": "user",
      "content": "give me TLDR of what BerriAI/litellm repo is about",
      "type": "message"
    }
  ],
    "tools": [
        {
            "type": "mcp",
            "server_label": "litellm",
            "server_url": "litellm_proxy",
            "require_approval": "never"
        }
    ],
    "stream": true,
    "tool_choice": "required"
}'
```

</TabItem>
<TabItem value="python" label="Python SDK">

```python title="Python SDK Example" showLineNumbers
"""
Use LiteLLM Proxy MCP Gateway to call MCP tools.

When using LiteLLM Proxy, you can use the same MCP tools across all your LLM providers.
"""
import openai

client = openai.OpenAI(
    api_key="sk-<your-litellm-api-key>", # paste your litellm proxy api key here
    base_url="http://localhost:4000" # paste your litellm proxy base url here
)
print("Making API request to Responses API with MCP tools")

response = client.responses.create(
    model="{{openai_large}}",
    input=[
        {
            "role": "user",
            "content": "give me TLDR of what BerriAI/litellm repo is about",
            "type": "message"
        }
    ],
    tools=[
        {
            "type": "mcp",
            "server_label": "litellm",
            "server_url": "litellm_proxy",
            "require_approval": "never"
        }
    ],
    stream=True,
    tool_choice="required"
)

for chunk in response:
    print("response chunk: ", chunk)
```

</TabItem>
</Tabs>

#### 指定 MCP 工具 {#specifying-mcp-tools}

您可以使用 `allowed_tools` 參數來指定可用的 MCP 工具。這可讓您限制對 MCP 伺服器中特定工具的存取。

若要在使用 LiteLLM MCP 閘道時取得允許的工具清單，您可以前往 LiteLLM UI 中的 MCP Servers > MCP Tools > 點選該 Tool > Copy Tool Name。

<Tabs>
<TabItem value="curl" label="cURL">

```bash title="cURL Example with allowed_tools" showLineNumbers
curl --location 'http://localhost:4000/v1/responses' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--data '{
    "model": "{{openai_large}}",
    "input": [
    {
      "role": "user",
      "content": "give me TLDR of what BerriAI/litellm repo is about",
      "type": "message"
    }
  ],
    "tools": [
        {
            "type": "mcp",
            "server_label": "litellm",
            "server_url": "litellm_proxy",
            "require_approval": "never",
            "allowed_tools": ["GitMCP-fetch_litellm_documentation"]
        }
    ],
    "stream": true,
    "tool_choice": "required"
}'
```

</TabItem>
<TabItem value="python" label="Python SDK">

```python title="Python SDK Example with allowed_tools" showLineNumbers
import openai

client = openai.OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://localhost:4000"
)

response = client.responses.create(
    model="{{openai_large}}",
    input=[
        {
            "role": "user",
            "content": "give me TLDR of what BerriAI/litellm repo is about",
            "type": "message"
        }
    ],
    tools=[
        {
            "type": "mcp",
            "server_label": "litellm",
            "server_url": "litellm_proxy",
            "require_approval": "never",
            "allowed_tools": ["GitMCP-fetch_litellm_documentation"]
        }
    ],
    stream=True,
    tool_choice="required"
)

print(response)
```

</TabItem>
</Tabs>

### 搭配 Cursor IDE 使用 {#use-with-cursor-ide}

直接從 Cursor IDE 搭配 LiteLLM MCP 使用工具：

**設定說明：**

1. **開啟 Cursor Settings**：使用 `⇧+⌘+J`（Mac）或 `Ctrl+Shift+J`（Windows/Linux）
2. **前往 MCP Tools**：進入「MCP Tools」分頁，然後點選「New MCP Server」
3. **新增設定**：複製並貼上以下 JSON 設定，接著使用 `Cmd+S` 或 `Ctrl+S` 儲存

```json title="Basic Cursor MCP Configuration" showLineNumbers
{
  "mcpServers": {
    "LiteLLM": {
      "url": "http://localhost:4000/mcp",
      "headers": {
        "x-litellm-api-key": "Bearer sk-<your-litellm-api-key>"
      }
    }
  }
}
```

#### server_url="litellm_proxy" 時的運作方式 {#how-it-works-when-server_urllitellm_proxy}

當 server_url="litellm_proxy" 時，LiteLLM 會將非 MCP 提供者橋接到您的 MCP 工具。

- 工具探索：LiteLLM 會取得 MCP 工具，並將其轉換為與 OpenAI 相容的定義
- LLM 呼叫：工具會隨著您的輸入傳送給 LLM；LLM 會選擇要呼叫哪些工具
- 工具執行：LiteLLM 會自動解析引數、將請求路由到 MCP 伺服器、執行工具，並擷取結果
- 回應整合：工具結果會傳回 LLM，以產生最終回應
- 輸出：結合 LLM 推理與工具執行結果的完整回應

這可讓任何 LiteLLM 支援的提供者都能使用 MCP 工具，不受原生 MCP 支援與否限制。

如果工具呼叫在回應中缺失或失敗，請參閱疑難排解手冊中的 [Responses 與 Chat Completions 失敗](./mcp_troubleshoot.md#responsescompletions-with-embedded-mcp-calls)。

#### require_approval: "never" 的自動執行 {#auto-execution-for-require_approval-never}

設定 require_approval: "never" 會觸發自動工具執行，並在單一 API 請求中傳回最終回應，不需額外使用者互動。

在 `/v1/messages` 上，LiteLLM 只執行對其自身 MCP 工具的呼叫 <SinceVersion v="1.118.0" />。當模型在同一輪也呼叫屬於用戶端的工具（例如 Claude Code 的 `Read` 或 `Bash`）時，LiteLLM 會將該輪交回用戶端並附上該 `tool_use` 區塊，並將已執行的 MCP 呼叫以 `mcp_tool_use` 與 `mcp_tool_result` 區塊加入，其 id 以 `litellm_mcp_` 開頭：

```json
[
  {"type": "mcp_tool_use", "id": "litellm_mcp_0_toolu_add", "name": "add", "server_name": "math", "input": {"a": 2, "b": 3}},
  {"type": "mcp_tool_result", "tool_use_id": "litellm_mcp_0_toolu_add", "is_error": false, "content": [{"type": "text", "text": "5"}]}
]
```

請將這些區塊原封不動地放回對話歷史中傳送。LiteLLM 會在模型看到之前將它們還原為一般的工具呼叫與結果，讓模型知道哪些已經執行。較舊的 LiteLLM 版本，或直接呼叫 Anthropic，會拒絕含有這些區塊的歷史，因此在回滾後請開始新對話。
