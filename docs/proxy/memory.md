import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 記憶體管理 {#memory-management}

儲存使用者偏好與回饋，讓您的 LLM 能在不同工作階段之間記住它們。依使用者與團隊進行範圍劃分，並內建存取控制。

## 依內容搜尋記憶體（beta） {#search-memories-by-content-beta}

儲存一次事實，之後就能在後續工作階段中找到它，無須知道其金鑰。預設情況下，使用者儲存個人事實，經驗證的代理程式儲存自己的事實。您也可以與團隊或組織共用事實。

使用包含 [LiteLLM #60050](https://github.com/BerriAI/litellm/pull/60050) 的閘道建置版本。啟用 beta 版前，請先套用[記憶體遷移](https://github.com/BerriAI/litellm/pull/59860)。該遷移會在既有的 PostgreSQL 記憶體資料表中新增欄位與索引。既有的鍵值項目會保持分開，並維持其目前的 API。

### 啟用記憶體內容搜尋 {#enable-memory-content-search}

將此設定加入 `config.yaml`，並重新啟動閘道 worker。PostgreSQL 無須嵌入模型或 AWS 帳戶即可處理關鍵字搜尋。

```yaml
litellm_settings:
  beta_memory_features_enabled: true
```

使用與閘道使用者綁定的虛擬金鑰，或使用您的閘道對應到該使用者的 JWT。將 `LITELLM_PROXY_API_BASE` 設為閘道根 URL，並將 `LITELLM_API_KEY` 設為該認證。

```shell
curl -fsS "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content":"We release the mobile app on Fridays."}'

curl -fsSG "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  --data-urlencode 'query=mobile release'
```

在 `memories[0].value` 中查看已儲存的文字。使用回傳的 `key`，對 `/v1/memory/{key}` 執行 `GET`、`PUT` 或 `DELETE`。若要編輯文字，請以 `PUT` 送出 `{"content":"We release on Mondays."}`。使用 `query` 搜尋已儲存的文字。即使旗標關閉，既有的 `search` 參數仍會比對金鑰前綴與確切的記憶體 ID。

若要共用事實，請呼叫 `GET /v1/memory?query=`，並從 `spaces` 中挑選目的地。將其 `scope`（`team` 或 `org`）與 `scope_id` 包含在 POST body 中。搜尋會檢查目前的成員身分。只有作者或範圍管理員可以編輯或刪除共用的事實。

### 使用 MCP {#use-mcp}

閘道提供四個工具。在每次呼叫中包含 `"litellm_tool_target":"litellm_memory"`。使用搜尋結果中 `entries` 裡的 `id` 來編輯或刪除事實。

| 工具 | 引數 |
| --- | --- |
| `save_knowledge` | `content`，選擇性加上 `scope` 與 `scope_id` |
| `search_knowledge` | `query`，選擇性加上 `scope` 與 `scope_id` |
| `update_knowledge` | `id` 與 `content` |
| `delete_knowledge` | `id` |

### 讓代理程式擁有自己的記憶體 {#give-an-agent-its-own-memory}

註冊代理程式，並授權可管理其筆記的使用者或團隊存取。所有能存取同一代理程式的人，都能跨團隊讀取、編輯與刪除這些筆記。僅供團隊使用的資訊，請以 `"scope":"team"` 儲存。

使用使用者 JWT 時，LiteLLM 會檢查使用者與作用中團隊的授權。JWT 不需要代理程式宣告。使用與使用者綁定的虛擬金鑰時，LiteLLM 會檢查金鑰及其團隊上明確的代理程式授權。預設可叫用代理程式的權限，並不會授權存取其筆記。

呼叫 `GET /v1/memory?scope=agent`，並從 `spaces` 中挑選一個代理程式。在兩個請求中，將 `<agent_id>` 取代為其 `scope_id`。

```shell
curl -fsS "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scope":"agent","scope_id":"<agent_id>","content":"Run the release checklist on Fridays."}'

curl -fsSG "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  --data-urlencode 'scope=agent' \
  --data-urlencode 'scope_id=<agent_id>' \
  --data-urlencode 'query=release'
```

將相同的 `scope` 與 `scope_id` 用於 `save_knowledge` 與 `search_knowledge`。使用者的一般搜尋會排除代理程式筆記。

當您[以代理程式身分驗證](./jwt_auth_reference.md#bind-jwts-to-registered-agents)時，您可以省略範圍，以儲存該代理程式的筆記。搜尋也會包含來自作用中團隊及其組織的共用事實（如果您同時屬於兩者）。搜尋會排除個人筆記。

[受管理代理程式](./agent_identity/overview.md)仍需要其綁定的身分。請授權代理程式存取 `litellm_memory` MCP 伺服器。委派呼叫也需要使用者的 MCP 授權。

### 檢查閘道版本 {#check-the-gateway-version}

以管理員身分開啟 **Memory**。較舊的建置版本只會顯示鍵值資料表（上方）。啟用 beta 版後，**Memory settings** 會出現在資料表上方（下方）。

![啟用記憶體內容搜尋前後的 Memory 頁面](/img/memory-settings-upgrade.png)

### 新增語意搜尋（選擇性） {#add-semantic-search-optional}

將 `memory-embeddings` 取代為您閘道上某個嵌入模型的名稱。此設定會將嵌入儲存在 PostgreSQL 中。

```yaml
litellm_settings:
  beta_memory_features_enabled: true
  memory_embedding_model: memory-embeddings
```

重新啟動閘道。以管理員身分開啟 **Memory → Memory settings**，檢查模型與儲存後端。

![具有語意搜尋與 PostgreSQL 向量儲存的 Memory settings](/img/memory-settings-beta.png)

LiteLLM 會將每個新增或編輯過的事實嵌入一次。搜尋只會嵌入查詢，並結合關鍵字與向量排名。如果嵌入無法使用，關鍵字搜尋仍可運作。啟用嵌入或切換索引不會回填既有的事實。儲存一次編輯即可重新為事實建立索引。

即使呼叫端已達到其金鑰預算，記憶體嵌入呼叫仍可能產生費用。若要使用關鍵字搜尋且不產生嵌入費用，請不要設定 `memory_embedding_model`。

### 將向量儲存在 Amazon S3 Vectors（選擇性） {#store-vectors-in-amazon-s3-vectors-optional}

預設情況下，PostgreSQL 也會儲存向量。若要將向量搜尋移至 AWS，請選擇支援的 AWS 區域，並讓閘道與 AWS CLI 使用相同區域。建立專用的 **vector bucket** 與 cosine 索引。取代範例 bucket 名稱，並將維度設為與您的嵌入模型相符。

```shell
export BUCKET="example-memory-vectors"
export DIMENSIONS=1536
aws s3vectors create-vector-bucket --vector-bucket-name "$BUCKET"
aws s3vectors create-index --vector-bucket-name "$BUCKET" --index-name facts \
  --data-type float32 --dimension "$DIMENSIONS" --distance-metric cosine
```

授予閘道角色對該索引的 `s3vectors:PutVectors`、`s3vectors:QueryVectors`、`s3vectors:GetVectors` 與 `s3vectors:DeleteVectors` 權限。保持 `space` 中繼資料欄位可篩選。將 `memory_s3_vector_index` 設為 `bucket:index`（使用您的 vector bucket 與索引名稱）。使用與上方相同的閘道模型名稱，並重新啟動 worker。

```yaml
litellm_settings:
  beta_memory_features_enabled: true
  memory_embedding_model: memory-embeddings
  memory_s3_vector_index: "example-memory-vectors:facts"
```

儲存一項新事實。具備 `s3vectors:ListVectors` 權限時，請確認索引包含向量。

```shell
aws s3vectors list-vectors --vector-bucket-name "$BUCKET" --index-name facts --query 'length(vectors)'
```

PostgreSQL 仍會儲存文字、檢查權限並執行關鍵字搜尋。如果寫入期間索引無法使用，該事實仍可透過關鍵字搜尋找到。

## 鍵值記憶體 {#key-value-memory}

<SinceVersion v="1.83.10" />

**需要：** 已連接 PostgreSQL。無需變更設定。

### 建立 {#create}

<Tabs>
<TabItem value="curl" label="curl">

```shell
curl -X POST "http://localhost:4000/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "user:preferences",
    "value": "Prefers concise responses. Timezone: PST.",
    "metadata": {"version": 1}
  }'
```

</TabItem>
<TabItem value="python" label="Python">

```python
import httpx

client = httpx.Client(
    base_url="http://localhost:4000",
    headers={"Authorization": "Bearer sk-<your-litellm-api-key>"},
)

client.post("/v1/memory", json={
    "key": "user:preferences",
    "value": "Prefers concise responses. Timezone: PST.",
    "metadata": {"version": 1},
})
```

</TabItem>
</Tabs>

### 讀取 {#read}

```shell
curl "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

### 更新 {#update}

```shell
curl -X PUT "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"value": "Prefers concise responses. Timezone: EST."}'
```

### 列出 {#list}

```shell
# All entries
curl "http://localhost:4000/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

# By prefix
curl "http://localhost:4000/v1/memory?key_prefix=user:" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

### 刪除 {#delete}

```shell
curl -X DELETE "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

## 存取控制 {#access-control}

範圍劃分會根據 API 金鑰自動進行。

| 角色 | 讀取 | 寫入 |
|------|-------|--------|
| 使用者 | 自己 + 團隊項目 | 僅自己的項目 |
| 團隊管理員 | 自己 + 團隊項目 | 自己 + 團隊項目 |
| Proxy 管理員 | 全部 | 全部 |

## 金鑰命名 {#key-naming}

金鑰在全域範圍內必須唯一。使用前綴來建立命名空間並進行查詢：

```
user:preferences           → per-user settings
team:playbook:onboarding   → shared team resources
agent:memory:scratchpad    → agent working memory
```

## 範例：Slack 機器人中的每位使用者記憶體 {#example-per-user-memory-in-a-slack-bot}

依 Slack 工作區與使用者分割記憶體，讓每個人的偏好彼此隔離。

**金鑰格式：** `slack:{team_id}:{user_id}`

```python
import httpx

LITELLM_BASE = "http://localhost:4000"
LITELLM_KEY = "sk-<your-litellm-api-key>"

def memory_key(team_id: str, user_id: str) -> str:
    return f"slack:{team_id}:{user_id}"

async def get_preferences(team_id: str, user_id: str) -> str:
    """Read saved preferences. Returns "" if none exist."""
    key = memory_key(team_id, user_id)
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{LITELLM_BASE}/v1/memory/{key}",
            headers={"Authorization": f"Bearer {LITELLM_KEY}"},
        )
    if r.status_code == 404:
        return ""
    return r.json().get("value", "")

async def save_preference(team_id: str, user_id: str, note: str):
    """Append a preference. PUT upserts — creates or updates."""
    key = memory_key(team_id, user_id)
    existing = await get_preferences(team_id, user_id)

    # Store as bullet list
    bullets = [b for b in existing.split("\n") if b.strip()]
    bullets.append(f"- {note}")
    
    async with httpx.AsyncClient() as client:
        await client.put(
            f"{LITELLM_BASE}/v1/memory/{key}",
            headers={"Authorization": f"Bearer {LITELLM_KEY}"},
            json={"value": "\n".join(bullets)},
        )
```

**每一輪都注入到您的系統提示中：**

```python
prefs = await get_preferences(team_id, user_id)

messages = [
    {"role": "system", "content": f"""You are a helpful assistant.

SAVED USER PREFERENCES:
{prefs}

Follow these unless the current message contradicts them."""},
    {"role": "user", "content": user_message},
]
```

**查詢某工作區的所有偏好：**

```shell
curl "http://localhost:4000/v1/memory?key_prefix=slack:T024BE7LD:" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

## 中繼資料 {#metadata}

將任何 JSON 附加到項目：

```json
{
  "key": "agent:findings",
  "value": "Q1 API usage up 15%...",
  "metadata": {"tags": ["research"], "confidence": 0.92}
}
```

## API 參考 {#api-reference}

完整的請求/回應結構、參數與錯誤代碼：[/memory 端點參考](/docs/memory_management)。
