---
title: "Lens MCP 伺服器"
description: "將程式碼代理程式連接至唯讀的 Lens MCP 端點，以列出 trace、開啟附有步驟與費用的執行，並讀取其回合。"
slug: "/proxy/lens/mcp"
---

# Lens MCP 伺服器 {#lens-mcp-server}

{/* keep-version-note: The MCP endpoint ships with the Lens server, independent of a LiteLLM release. */}

Lens 在 `/lens/mcp` 提供一個唯讀的 [MCP](https://modelcontextprotocol.io) 端點，讓程式碼代理程式可以查詢自己的執行：列出 trace、開啟附有步驟與費用的執行，並讀取其回合。它是 Lens 伺服器的一部分，因此不需要安裝任何東西，而且永遠與您的 Lens 版本一致。

## 連接您的程式碼代理程式 {#connect-your-coding-agent}

開啟 **Connectors > Set up Lens MCP**。選擇用戶端應用程式、為連線命名，並選擇到期日。檢視者角色需要管理員建立連線

獨立 Lens 只會顯示一次專用的唯讀權杖。請將它儲存在您的 secret 存放處。透過已連接的閘道時，請使用屬於您已登入使用者的 LiteLLM 金鑰。追蹤金鑰無法讀取追蹤

請設定 **Setup** 中顯示的環境變數，然後複製產生的用戶端設定。例如，獨立 Codex 連線使用：

```sh
export LENS_MCP_TOKEN='<your saved MCP token>'
codex mcp add lens --url 'https://lens.example.com/lens/mcp/<connection-id>' \
  --bearer-token-env-var LENS_MCP_TOKEN
```

請將位址與連線 ID 換成 Setup 中顯示的值。您的程式碼代理程式啟動時，必須能讀取該權杖環境變數

請將入門提示詞複製到您的程式碼代理程式中。Lens 在所選時間範圍內記錄到一次成功的工具呼叫後，就會顯示 **Connected**。空白結果仍可能是成功的連線：請傳送一筆追蹤，或放寬代理程式與時間篩選條件

![Lens MCP 簡介，顯示三個設定步驟與設定指南連結](/img/lens/connectors-demo.png)

*示範模式會說明設定方式。請關閉 Demo data 以建立真正的連線*

## 檢查存取權與用量 {#check-access-and-usage}

**Access** 會列出連線擁有者、範圍、到期日與撤銷狀態。**Usage** 會顯示所選時間範圍內的工具呼叫、錯誤與上次使用時間。它只會記錄中繼資料，不會記錄工具引數、結果、提示詞或憑證

獨立權杖可以讀取所有追蹤，且僅限用於 MCP。閘道連線會強制執行目前呼叫者的使用者與團隊權限。其他使用者的金鑰無法使用您具名的連線

撤銷具名的閘道連線，並不會撤銷底層的 LiteLLM 金鑰或其其他存取權。若要完全移除，請在 LiteLLM 中管理該金鑰

## 現有用戶端 {#existing-clients}

原始的 `/lens/mcp` 端點仍接受獨立管理員權杖與閘道金鑰。為了到期日、撤銷與獨立的用量記錄，請優先使用 Setup 中的具名連線。驗證詳細資訊請參閱[存取參考文件](./api.md#access)

## 工具 {#tools}

| 工具 | 傳回的內容 |
| --- | --- |
| `list_agents` | 傳送 trace 的代理程式，附有執行與失敗次數 |
| `list_traces` | 最新的 trace，最新者優先，附有輸入預覽、狀態、模型、token 數量與費用。使用 `agent` 篩選，以 `hours` 擴大時間範圍（預設為 24），並以 `cursor` 分頁 |
| `get_trace` | 一個 trace：附有總費用的摘要、其代理程式，以及依序排列的 span。使用 `cursor` 與 `page_size` 分頁 |
| `get_trace_conversation` | trace 所屬工作階段的較早回合：每次先前的使用者輸入及其代理程式的回答，最舊者優先。trace 本身的輸入與輸出位於 `get_trace` 與 `get_span` |
| `get_span` | 一個 span，附有其完整的輸入、輸出與屬性。其費用位於 `get_trace` 中的該 span 上 |

費用是 `spend` 欄位，以美元計。當呼叫透過 LiteLLM 閘道時才會填入，因為價格是在該處得知。

每個工具都是唯讀的。端點會以一個 JSON 回應回答每個請求，或每批最多 16 個請求。它不會在請求之間保留工作階段，也不會開啟事件串流，因此 `GET /lens/mcp` 會傳回 `405`。
