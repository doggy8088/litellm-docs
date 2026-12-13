---
description: 從您的 MCP 用戶端發佈私人 Markdown 報告或互動式 HTML 頁面，在 LiteLLM 中開啟它，並在不改變連結的情況下更新它。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts {#artifacts}

<SinceVersion v="1.115.0" />

請您的代理程式在您的 LiteLLM 閘道上發佈報告、指南或互動式儀表板。您會取得一個私人連結，可以分享並原地更新。

## 快速開始 {#quick-start}

Artifacts 預設關閉。在具備 Postgres 與儀表板的閘道上，proxy 管理員可以開啟 **Artifacts** 並選取 **Enable Artifacts**。管理員也可以[在 `config.yaml` 中啟用 Artifacts](./artifacts/setup.md#enable-artifacts)。

若您的代理程式已經使用您的個人 LiteLLM 金鑰連接到閘道的 `/mcp` 端點，請[發佈頁面](#publish-a-page)。

### 連接您的用戶端 {#connect-your-client}

使用屬於您閘道使用者的 [virtual key](./proxy/virtual_keys.md)。在啟動您用戶端的環境中設定 `LITELLM_API_KEY`。將 `LITELLM_BASE_URL` 設定為您的閘道 URL，包括任何路徑前綴，且不帶結尾斜線。

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash
claude mcp add --transport http litellm "$LITELLM_BASE_URL/mcp" \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash
codex mcp add litellm --url "$LITELLM_BASE_URL/mcp" \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

這個範例使用 Claude Code 的環境變數語法。對於其他用戶端，請使用該用戶端的密鑰參考語法。

```json
{
  "mcpServers": {
    "litellm": {
      "type": "http",
      "url": "${LITELLM_BASE_URL}/mcp",
      "headers": { "x-litellm-api-key": "Bearer ${LITELLM_API_KEY}" }
    }
  }
}
```

</TabItem>
</Tabs>

### 發佈頁面 {#publish-a-page}

在閘道已連接的情況下開始工作階段。用範例資料試試這個提示。

```text
Publish a private LiteLLM artifact
called "Support inbox". Chart the
daily tickets from Monday to Friday.

This week: 12, 19, 28, 21, 16
Last week: 14, 23, 11, 17, 9

Use HTML. Add a button to switch
weeks and show each week's total.
Give me the link.
```

開啟連結並登入儀表板。選取 **Last week**，確認總數變為 74 張工單。若要保留相同連結，請您的代理程式以下一週的數字更新 **Support inbox** artifact。

![選取 Last week 且顯示 74 張工單的 Support inbox 報告](/img/blog/litellm-artifacts/support-inbox.webp)

## 從自訂用戶端發佈 {#tools}

以標題、格式（`markdown` 或 `html`），以及 `content` 中的完整文件呼叫 `litellm_publish_artifact`。在每次 artifact 工具呼叫中都包含 `"litellm_tool_target": "litellm_artifacts"`。

```json
{
  "litellm_tool_target": "litellm_artifacts",
  "title": "Rollout notes",
  "format": "markdown",
  "content": "# Rollout notes\n\n## Next step\n\nReview the canary after the next traffic peak."
}
```

結果包含 `url` 與 `artifact_id`。若要更新頁面，請傳送相同的 `artifact_id`，以及新的標題、格式與完整內容。省略 `visibility` 與 `share_with` 可保留目前的受眾。

在 Markdown 中，使用 **Outline** 跳至標題。選取文字並選擇 **Link to selection**，與可以開啟文件的人分享一段內容。若文件變更，連結會開啟它並告訴讀者它已變更。

使用 `litellm_publish_files` [發佈本機檔案](./artifacts/files.md)，或從儀表板或您的代理程式[尋找與分享 artifacts](./artifacts/sharing.md)。若要刪除您擁有的頁面，請以其 `artifact_id` 呼叫 `litellm_delete_artifact`。它的連結將停止運作。

## 儲存空間 {#storage}

LiteLLM 預設將頁面儲存在 Postgres 中。proxy 管理員可以[設定 S3 或 Azure Blob Storage](./artifacts/setup.md#storage)、[設定分享限制](./artifacts/sharing-limits.md)，或[允許外部連結、圖片與即時資料](./artifacts/viewer.md)。

若發佈失敗，請查看[金鑰權限與閘道設定](./artifacts/setup.md#troubleshooting)。
