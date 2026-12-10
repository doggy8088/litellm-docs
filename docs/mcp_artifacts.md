import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts {#artifacts}

<SinceVersion v="1.115.0" />

LiteLLM Artifacts 讓代理程式將自包含的 HTML 頁面（報告、儀表板、圖表、原型）發佈到閘道，並取得一個可以原地更新與分享的連結。任何連接到閘道 MCP 端點的用戶端都會取得三個工具：`litellm_publish_artifact`、`litellm_list_artifacts` 與 `litellm_delete_artifact`。頁面在擁有者分享之前僅對擁有者私人可見，每次檢視都會對照閘道自己的使用者與團隊進行檢查。

只要工作階段使用閘道憑證而非 claude.ai 登入，Claude Code 就會關閉其內建 artifacts，因此透過 LiteLLM 路由 Claude Code 的團隊會失去該功能。閘道上的 Artifacts 將其找回，而且由於這些工具是一般的 MCP 工具，它們從 Cursor、Codex 或自訂代理程式使用時運作方式相同，可搭配任何模型。

:::info[相關文件]
- [MCP 總覽](./mcp.md)
- [搭配 MCP 使用 Claude Code](./tutorials/claude_mcp.md)
- [MCP 防護欄](./mcp_guardrail.md)
:::

## 快速開始 {#quick-start}

Artifacts 需要具備資料庫與儀表板的閘道。以一行設定將其開啟，然後連接用戶端。

```yaml title="1. config.yaml" showLineNumbers
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  artifacts_enabled: true
```

重新啟動 proxy。頁面預設儲存在閘道的 Postgres 資料庫中。當 `artifacts_enabled` 為 false 或省略時，閘道會隱藏這些工具，artifact 路由回傳 404。

在啟動您用戶端的 shell 中，將使用者擁有的 LiteLLM virtual key 匯出為 `LITELLM_API_KEY`。

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash title="2. Connect the client" showLineNumbers
claude mcp add --transport http litellm https://<your-gateway>/mcp \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash title="2. Connect the client" showLineNumbers
codex mcp add litellm --url https://<your-gateway>/mcp \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

此範例使用 Claude Code 的環境變數語法。對於其他用戶端，請使用其文件記載的在 HTTP 標頭中放置密鑰的語法。

```json title="2. Connect the client" showLineNumbers
{
  "mcpServers": {
    "litellm": {
      "type": "http",
      "url": "https://<your-gateway>/mcp",
      "headers": { "x-litellm-api-key": "Bearer ${LITELLM_API_KEY}" }
    }
  }
}
```

</TabItem>
</Tabs>

已經將閘道加入為 MCP 伺服器的使用者無需任何變更即可取得這些工具。金鑰必須屬於某位使用者，請參閱[哪些金鑰可以使用 artifacts](#which-keys-can-use-artifacts)。

```text title="3. Ask for an artifact"
> make an artifact of last quarter's revenue numbers

● litellm - litellm_publish_artifact (MCP)
  Published: https://<your-gateway>/ui/artifact?id=3f6f0c1e-...
```

該連結在閘道的儀表板中開啟頁面。沒有儀表板工作階段的檢視者會先被要求登入，然後返回該頁面。要求代理程式變更頁面會在同一個連結下重新發佈它。

<Image
  img={require('../img/mcp_artifacts_page.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

儀表板的 **Artifacts** 索引標籤列出使用者擁有或獲授存取權的每個頁面，附標題搜尋，以及每列的 Open、Copy link、Share 與 Delete。

<Image
  img={require('../img/mcp_artifacts_tab.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

## 工具 {#tools}

`litellm_publish_artifact` 儲存頁面並回傳其連結。`html` 與 `title` 為必要欄位。`artifact_id` 取代呼叫者擁有的 artifact 的頁面並保留其連結。`visibility` 與 `share_with` 設定誰可以開啟它，在更新時省略它們會保持目前的分享狀態不變。

`litellm_list_artifacts` 回傳呼叫者發佈的頁面，最新優先，一次 100 個，附 `has_more` 與用於下一頁的 `offset` 引數。其他人與呼叫者分享的頁面位於儀表板的 Artifacts 索引標籤上，並在此省略，讓他人撰寫的文字不會進入代理程式的上下文。

`litellm_delete_artifact` 刪除呼叫者擁有的頁面。其連結將停止運作。

直接呼叫工具的用戶端也必須在其引數中傳入 `"litellm_tool_target": "litellm_artifacts"`。MCP 用戶端會在工具結構描述中看到這個必要欄位。

一個頁面是一份 CSS 與 JavaScript 內嵌的 HTML 文件，最大 3 MB。它無法從其他網站載入指令碼、樣式、字型或圖片，無法呼叫後端，也無法連結到另一個網站。工具說明會告訴模型這一點，因此代理程式撰寫的頁面符合規範。

## 誰可以開啟頁面 {#who-can-open-a-page}

| 可見性 | 誰可以開啟 |
|---|---|
| `private`（預設） | 擁有者，以及擁有者邀請的人。 |
| `team` | 發佈它的金鑰所屬團隊的成員。 |
| `everyone` | 閘道的每個已登入使用者。儀表板稱此為「Everyone on this gateway」。 |
| `public` | 任何持有連結的人，無需登入。僅當管理員設定 `allow_public_links: true` 時。 |

邀請在任何可見性下都有效。在儀表板中，Share 對話框有一個人員選擇器，可依電子郵件或使用者 ID 搜尋閘道使用者。從代理程式，`share_with` 接受閘道使用者 ID 並取代目前清單。邀請綁定到被選取的帳號，因此日後將個人檔案電子郵件改為受邀地址的人不會獲得任何權限。

<Image
  img={require('../img/mcp_artifacts_share.png')}
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

只有擁有者或 proxy 管理員可以更新、分享或刪除 artifact。僅檢視的管理員角色無法從儀表板變更任何內容，包括自己的頁面，並透過工具管理那些頁面。對不存在的 artifact 的請求與檢視者不得開啟的 artifact 的請求會得到相同的 404，因此兩個答案都不會透露 ID 是否存在。儀表板清單使用與開啟頁面相同的檢查。

頁面屬於首次發佈它的金鑰的團隊，`team` 將其與該團隊分享。以沒有團隊的金鑰發佈的頁面無法與團隊分享，因此請邀請人員，或以團隊金鑰重新發佈它。

在開啟 `scope_user_search_to_org` 的閘道上，組織彼此隔離。在那裡，不提供與每個已登入使用者分享，先前以該方式分享的頁面僅對其擁有者、受邀人員與 proxy 管理員開啟，使用者只能邀請與他們共用組織的人。在設定開啟之前做出的邀請繼續有效，因為每個邀請都指名擁有者選取的帳號。關閉該設定會使與所有人分享的頁面再次開啟。

關閉 `allow_public_links` 會以相同方式關閉每個公開連結。頁面保留，當設定重新開啟時，它們再次對訪客開啟。

分享適用於 artifact，而非其頁面的某個版本。擁有者可以在分享後繼續更新頁面。

## 哪些金鑰可以使用 artifacts {#which-keys-can-use-artifacts}

artifact 工具會列給屬於閘道使用者的任何金鑰，除非該金鑰已選擇退出 MCP 伺服器（`no-mcp-servers`），或憑證是範圍限定於具名 MCP 伺服器的 OAuth 權杖。沒有使用者的金鑰，例如服務帳號金鑰，不會取得這些工具。這些工具位於閘道的主要 `/mcp` 端點上。要求特定伺服器的連線，無論是透過伺服器路徑、toolset 路徑，還是 `x-mcp-servers` 標頭，只會取得那些伺服器的工具。

金鑰即其使用者。使用者的一把金鑰都以該使用者身分發佈，並可以列出、更新與刪除該使用者的所有 artifacts，無論金鑰屬於哪個團隊。金鑰的團隊僅決定新發佈的頁面屬於哪個團隊。這與閘道其餘部分遵循的規則相同：金鑰以其使用者身分呼叫模型並花費預算。這也意味著，持有為某使用者發出的金鑰的人，例如建立它的團隊管理員，可以用它存取該使用者的 artifacts。

proxy 管理員的金鑰透過工具作用於管理員自己的 artifacts，與其他人相同，因此以管理員金鑰執行的代理程式無法取代或刪除他人的頁面。檢視與管理每個使用者的 artifacts 是從儀表板進行的。

## 頁面如何顯示 {#how-pages-are-shown}

頁面是模型撰寫的 HTML，因此閘道絕不會將其作為自己的文件提供給瀏覽器。連結開啟儀表板的一個頁面，該頁面在檢查存取權後以 JSON 擷取 artifact，顯示一則通知，指名發佈它的使用者並警告檢視者不要輸入密碼或 API 金鑰，然後將 artifact 放入兩個巢狀的沙箱框架中，附嚴格的內容政策。

在那些框架內，頁面無法以檢視者身分行事。它以不透明來源執行，因此無法讀取檢視者的閘道 cookie 或儲存空間，無法以檢視者的工作階段呼叫閘道 API，也無法讀取或導覽其周圍的儀表板頁面。它也無法從其他網站載入指令碼、樣式、圖片或字型，無法以 `fetch` 或 WebSockets 傳送請求，無法提交表單，也無法開啟彈出視窗。

沙箱不保證頁面永遠無法使瀏覽器聯絡另一個網站。Chrome 仍允許沙箱頁面啟動 WebRTC 連線檢查並遵循 `<link rel="prerender">` 提示，兩者都可以將少量資料帶到頁面指名的伺服器。請將 artifact 視為模型撰寫並由某人分享的任何其他內容：閱讀它，不要在其中輸入密鑰。

連結在設定 `PROXY_BASE_URL` 時由其建構，否則由用戶端用來抵達閘道的地址建構。當閘道位於終止 TLS 的 proxy 後方時，請設定 `PROXY_BASE_URL`。

如果您以 `allowed_routes` 限制金鑰，儀表板需要 `/artifact/list` 與 `/artifact/{artifact_id}`。公開連結的訪客抵達 `/public/artifact`，它僅在 `allow_public_links` 開啟時為公開頁面作答。

## 儲存空間 {#storage}

頁面預設儲存在 Postgres 中。對於較重的使用量，將 artifacts 指向儲存桶。資料庫隨後為每個 artifact 保留一列小資料，HTML 則存在儲存桶中。儲存桶保持私人：檢視者只能透過閘道抵達頁面，閘道在讀取物件之前檢查存取權。

<Tabs>
<TabItem value="s3" label="S3 and S3-compatible">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifacts_enabled: true
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: my-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts            # optional key prefix, defaults to "artifacts"
    # s3_endpoint_url: https://<account>.r2.cloudflarestorage.com   # MinIO, R2, and other S3-compatible stores
```

閘道使用 AWS SDK，因此憑證來自其通常的鏈：環境變數、設定檔、IRSA 或執行個體角色。閘道需要在前綴上具備 `s3:PutObject`、`s3:GetObject` 與 `s3:DeleteObject`。

如果儲存桶開啟了版本控制，請加入一條使前綴下非目前版本到期的生命週期規則。沒有該規則，每個被取代或刪除的頁面都會作為舊版本留在儲存桶中。

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifacts_enabled: true
  artifact_settings:
    storage_backend: azure_storage
```

帳號、容器與憑證從與 [Azure Blob Storage 記錄回呼](./proxy/logging.md#azure-blob-storage)相同的 `AZURE_STORAGE_*` 環境變數讀取。

</TabItem>
</Tabs>

已儲存在 Postgres 中的頁面在切換到儲存桶後仍可讀取，並在下次重新發佈時移至儲存桶。從儲存桶切換離開，或切換到不同的儲存桶，會使儲存在那裡的頁面無法讀取，直到您切換回來或它們被重新發佈。

閘道在頁面被取代或刪除時刪除物件。當該刪除失敗時，它記錄警告並留下物件。刪除使用者會從資料庫移除其 artifacts，並將那些頁面的物件留在儲存桶中。若要清理，請將前綴下的物件與 `LiteLLM_ArtifactTable` 的 `storage_url` 欄位進行比較。

## 限制 {#limits}

頁面最大 3 MB，標題 200 個字元，artifact 可以有 100 位受邀使用者。每位使用者最多可以保留 200 個 artifacts，`max_artifacts_per_user` 可變更此值。更新既有 artifact 不計入限制，同一時刻傳送的發佈會逐一計數，因此突發流量無法通過它。

## 防護欄、記錄與速率限制 {#guardrails-logs-and-rate-limits}

Artifact 工具呼叫經過與呼叫上游 MCP 工具相同的管線。`pre_mcp_call` 與 `during_mcp_call` 防護欄在頁面儲存之前看到它，並可以封鎖或改寫它，`post_mcp_call` 防護欄看到工具結果。每次呼叫寫入一筆支出記錄項目，模型為 `MCP: litellm_publish_artifact`、`MCP: litellm_list_artifacts` 或 `MCP: litellm_delete_artifact`，閘道拒絕的呼叫記錄為失敗。記錄保留頁面大小，而非 HTML。金鑰、團隊與使用者速率限制如對任何其他工具呼叫一樣適用。

開啟公開連結不計入任何金鑰，因為訪客沒有金鑰。如果您開啟公開連結，請在 `/public/artifact` 前方放置閘道通常的邊緣速率限制。

## 設定參考 {#settings-reference}

設定 `general_settings.artifacts_enabled: true` 以開啟 artifacts。使用選用的 `general_settings.artifact_settings` 對應表覆寫以下預設值。

| 設定 | 類型 | 預設值 | 說明 |
|---|---|---|---|
| `storage_backend` | string | `litellm_db` | 頁面儲存位置：`litellm_db`、`s3` 或 `azure_storage`。 |
| `s3_bucket_name` | string | 無 | `s3` 的儲存桶。使用 `s3` 時為必要。 |
| `s3_region_name` | string | 無 | `s3` 的區域。使用 `s3` 時為必要。 |
| `s3_endpoint_url` | string | 無 | S3 相容儲存的端點。 |
| `s3_path` | string | `artifacts` | 儲存桶內的金鑰前綴。 |
| `allow_public_links` | boolean | `false` | 頁面是否可以被任何持有其連結的人開啟。 |
| `max_artifacts_per_user` | integer | `200` | 一位使用者可以保留多少個 artifacts。 |

無法驗證的設定會使 artifacts 保持關閉，並在 proxy 記錄中顯示錯誤，因此打字錯誤永遠不會半開啟該功能。

## 當使用者與團隊被刪除時 {#when-users-and-teams-are-deleted}

刪除使用者會刪除他們擁有的 artifacts 以及對他們做出的邀請。資料庫透過外鍵在刪除使用者的同一個陳述式中完成這一點，因此日後以相同 ID 建立的使用者從零開始。刪除團隊會將其 artifacts 留給其擁有者。與該團隊分享的頁面不再為其前成員開啟，其擁有者可以以另一種方式再次分享它。

## 疑難排解 {#troubleshooting}

**工具未列出。** 檢查 `artifacts_enabled` 為 true 且 proxy 已重新啟動、金鑰屬於某位使用者、金鑰未選擇退出 MCP 伺服器，且用戶端連接到 `/mcp` 而非某個伺服器或 toolset 的路徑。因授予金鑰的每個 MCP 伺服器都無法抵達而失敗的工具清單，也不會列出 artifact 工具。

**「Artifacts need a key that belongs to a gateway user.」** 該金鑰指名的使用者 ID 在閘道上沒有使用者。建立該使用者，或使用既有使用者的金鑰。

**連結開啟登入頁面。** 非公開的頁面需要儀表板工作階段。登入後儀表板會返回該頁面。

**對於與其分享的人顯示「This artifact cannot be opened」。** 檢視者可能無法開啟該頁面。檢查 Share 對話框中頁面的可見性與邀請清單，對於 `team` 頁面，檢查檢視者是否在發佈它的金鑰的團隊中。

**頁面在連結或圖片應在之處顯示空白。** 頁面試圖載入或開啟另一個網站上的內容。頁面必須將所有內容內嵌攜帶。
