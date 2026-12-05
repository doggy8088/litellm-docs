---
title: "Lens MCP 伺服器"
description: "將 MCP 用戶端連接至 Lens，以檢查代理程式追蹤；具備管理員存取權時，還能讀取發現、追蹤訊號與報告。"
slug: "/proxy/lens/mcp"
---

# Lens MCP 伺服器 {#lens-mcp-server}

{/* keep-version-note: The MCP endpoint ships with the Lens server, independent of a LiteLLM release. */}

唯讀的 [Lens MCP 伺服器](https://modelcontextprotocol.io) 內建於 Lens。請使用它檢查代理程式執行、步驟、錯誤與已記錄的支出。Proxy 管理員與唯讀管理員檢視者在使用管理員憑證時，也能檢查發現、追蹤訊號與報告。

## 標準 MCP 設定 {#standard-mcp-setup}

請開啟 **Connectors > Set up Lens MCP**。選擇您的用戶端或 **Other**、為連線命名，並選擇到期日。建立完成後，請從 **Standard MCP setup** 複製 URL。請以 Streamable HTTP 設定用戶端，並加上 `Authorization: Bearer <credential>` 標頭。

| 部署方式 | URL | 憑證 |
| --- | --- | --- |
| Lens through LiteLLM | `https://gateway.example.com/lens/mcp/<connection-id>` | 請使用您的 LiteLLM 金鑰，或為同一使用者建立一把具備 Lens 讀取權限的金鑰。 |
| Standalone Lens | `https://lens.example.com/lens/mcp/<connection-id>` | 請使用建立時只顯示一次的專用 Lens MCP 權杖。請將它儲存在 secret 存放處。 |

請使用 Setup 中顯示的確切 URL。追蹤金鑰可以傳送追蹤，但無法讀取追蹤。檢視者角色無法自行建立具名連線。

## 用戶端專屬設定 {#client-specific-setup}

請展開 **Client-specific setup**，查看 Codex、Claude Code 或 Cursor 的操作說明。請在啟動用戶端前，先設定 Setup 中顯示的憑證環境變數，再複製產生的設定。例如，Codex 中的閘道連線使用：

```sh
codex mcp add lens --url 'https://gateway.example.com/lens/mcp/<connection-id>' \
  --bearer-token-env-var LITELLM_API_KEY
```

請試用 Setup 中的入門提示詞。Lens 在所選時間範圍內記錄到一次成功的工具呼叫後，就會顯示 **Connected**。如果呼叫成功卻找不到追蹤，請傳送一筆追蹤或放寬篩選條件。請關閉 Demo data 以建立真正的連線。

## 檢查存取權與用量 {#check-access-and-usage}

**Access** 會列出連線擁有者、範圍、到期日與撤銷狀態。**Usage** 會記錄工具名稱、錯誤與上次使用時間，不會儲存引數、結果、提示詞或憑證。

專用的獨立 MCP 權杖可透過其具名端點讀取工作區的所有追蹤。它不會授予發現、訊號、報告或其他 Lens API 的存取權。閘道連線會強制執行呼叫者目前的 LiteLLM 使用者、團隊與角色權限。屬於其他使用者的金鑰無法使用具名連線。撤銷連線並不會撤銷 LiteLLM 金鑰或其其他權限。

直接的 `/lens/mcp` 端點也接受透過已連接閘道的 LiteLLM 金鑰，以及 Lens 本身的獨立 Lens 管理員憑證。如果不需要具名連線，請使用該直接端點。在獨立部署中，請妥善保管管理員憑證；它在 MCP 之外也會授予管理員存取權。請參閱 [Lens 存取參考文件](./api.md#access)。

## 透過 LiteLLM MCP 閘道使用 Lens {#use-lens-through-the-litellm-mcp-gateway}

在具備內建 Lens MCP 整合的 LiteLLM 版本中，已連接的 Lens 執行個體會以 `lens` 伺服器的形式出現，無需手動註冊。請將 MCP 用戶端的 Streamable HTTP URL 設為 `https://gateway.example.com/mcp`，並以 bearer 憑證傳送您自己的 LiteLLM 金鑰。金鑰與團隊需要與其他伺服器相同的 MCP 伺服器授權。對於一般使用者，即使由團隊提供伺服器授權，也請以 `user_id` 將金鑰指派給該使用者。LiteLLM 會以已驗證呼叫者的身分，將請求轉送至 Lens，而 Lens 會套用該呼叫者的追蹤範圍與管理員角色。不需要共用的 MCP 憑證或具名 Lens 連線。

如果您已註冊過名為 `lens` 的伺服器，LiteLLM 會保留該註冊。若要使用內建伺服器，請重新命名現有項目並重新啟動閘道。

在較舊的 LiteLLM 版本中，您可以使用直接的 `/lens/mcp` 端點，或手動註冊[遠端 Streamable HTTP 伺服器](/docs/mcp)。若要手動註冊，上游請求需要 Lens 在該 URL 接受的憑證。您可以為每位使用者註冊一個獨立的具名 Lens URL，並使用該使用者的憑證。請勿為這些項目設定共用的管理員憑證；Lens 會評估它收到的憑證。

## 工具 {#tools}

請使用 `tools/list` 查看您的 Lens 版本與憑證支援哪些工具。如果您的 Lens 版本只提供五個追蹤工具，它們仍可透過內建閘道運作。請升級 Lens，以取得管理員用的分析工具。

| 工具 | 傳回的內容 | 所需存取權 |
| --- | --- | --- |
| `list_agents` | 傳送追蹤的代理程式，附有執行與失敗次數。 | 追蹤讀取 |
| `list_traces` | 最近的追蹤，附有狀態、模型、token、費用與輸入預覽。使用 `agent` 或 `hours` 篩選（預設為 24）；以 `cursor` 分頁。 | 追蹤讀取 |
| `get_trace` | 一次執行的摘要、代理程式與 span。使用 `cursor` 與 `page_size` 分頁。 | 追蹤讀取 |
| `get_trace_conversation` | 執行所屬工作階段中較早的使用者與代理程式回合，最舊者優先。 | 追蹤讀取 |
| `get_span` | 給定 `trace_id` 與 `span_id` 的 span，附有其完整的輸入、輸出與屬性。 | 追蹤讀取 |
| `list_findings` | 發現摘要，附有 ID、標題、優先順序與狀態。可選擇以 `investigation_id` 篩選。 | 管理員讀取 |
| `get_finding` | 給定 `investigation_id` 與 `finding_id` 的發現，附有證據。 | 管理員讀取 |
| `get_trace_signals` | 給定 `trace_id` 的已儲存訊號旗標與分類狀態。若 `list_traces` 有提供 `trace_ref`，請傳入它以讀取該次執行的分類。此工具不會執行訊號評估。 | 管理員讀取 |
| `list_reports` | 已儲存的 Lens 報告摘要，最新者優先。 | 管理員讀取 |
| `get_report` | 給定 `report_id` 的已儲存報告，附有其可用的結果與引用。 | 管理員讀取 |

**追蹤讀取**僅限於該憑證可讀取的追蹤。每當追蹤清單提供 `trace_ref` 時，請傳入它，讓後續工具讀取同一筆執行。當 LiteLLM 閘道為呼叫計價時，`spend` 欄位以美元計。

**管理員讀取**需要 proxy 管理員、唯讀管理員檢視者，或使用直接端點的獨立管理員。僅有追蹤存取權並不會授予發現、訊號或報告的存取權，即使它們引用了可讀取的追蹤。Lens 只會向符合資格的憑證公告分析工具，並拒絕未經授權的呼叫。

端點接受 JSON-RPC POST，包括最多 16 個請求的批次。它不會保留 MCP 工作階段，也不提供 OAuth 或伺服器事件串流。對 MCP URL 發出 GET 會傳回 HTTP 405。這些工具無法變更發現、觸發評估或產生報告。
