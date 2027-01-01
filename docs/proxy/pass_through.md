import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 建立直通端點  {#create-pass-through-endpoints}

將請求從您的 LiteLLM proxy 路由到任何外部 API。非常適合自訂模型、圖像生成 API，或任何您想透過 LiteLLM 代理的服務。

**主要優點：**
- 導入像 Bria API 和 Mistral OCR 這類第三方端點
- 為每個請求設定自訂定價，或讓一個會分流到多個模型的目標 [回報其自身成本與用量](./pass_through_cost_tracking.md)
- Proxy 管理員不需要提供開發者上游 LLM 提供者（如 Bria、Mistral OCR 等）的 API 金鑰
- 維持集中式驗證、支出追蹤、預算控管

## 使用 UI 快速開始（建議） {#quick-start-with-ui-recommended}

建立直通端點最簡單的方式是透過 LiteLLM UI。在此範例中，我們將上線 [Bria API](https://docs.bria.ai/image-generation/endpoints/text-to-image-base) 並設定每次請求的成本。

### 步驟 1：建立路由對應 {#step-1-create-route-mappings}

若要建立直通端點：

1. 前往 LiteLLM Proxy UI
2. 前往 `Models + Endpoints` 分頁
3. 點擊 `Pass Through Endpoints`
4. 點擊「Add Pass Through Endpoint」
5. 輸入以下詳細資訊：

**必要欄位：**
- `Path Prefix`：用戶端在呼叫 LiteLLM Proxy 時使用的路由（例如：`/bria`、`/mistral-ocr`）
- `Target URL`：請求將被轉送至的 URL

<Image 
  img={require('../../img/pt_1.png')}
  style={{width: '60%', display: 'block', margin: '2rem auto'}}
/>

**路由對應範例：**

上述設定會建立以下路由對應：

| LiteLLM Proxy 路由 | 目標 URL |
|-------------------|------------|
| `/bria` | `https://engine.prod.bria-api.com` |
| `/bria/v1/text-to-image/base/model` | `https://engine.prod.bria-api.com/v1/text-to-image/base/model` |
| `/bria/v1/enhance_image` | `https://engine.prod.bria-api.com/v1/enhance_image` |
| `/bria/<any-sub-path>` | `https://engine.prod.bria-api.com/<any-sub-path>` |

:::info
所有路由都會以您的 LiteLLM proxy 基礎 URL 作為前綴：`https://<litellm-proxy-base-url>`
:::

### 步驟 2：設定標頭與定價 {#step-2-configure-headers-and-pricing}

設定所需的驗證與定價：

**驗證設定：**
- Bria API 需要 `api_token` 標頭
- 輸入您的 Bria API 金鑰作為 `api_token` 標頭的值

**預設查詢參數（選用）：**
- 新增將隨每個請求自動送出的查詢參數
- 非常適合 API 版本控管、格式規格或預設設定
- 用戶端可透過提供自己的值來覆寫這些參數
- 範例：`version=v1`、`format=json`、`timeout=30`

<Image 
  img={require('../../img/passthrough_query_default.png')}
  style={{width: '60%', display: 'block', margin: '2rem auto'}}
/>

**定價設定：**
- 為每個請求設定成本（例如，此範例中為 $12.00）
- 這可為您的使用者啟用成本追蹤與計費
- 每個請求固定成本適合價格不會變動的目標。如果目標在內部呼叫多個模型且知道自己的總計，請改為回報它們，請參閱 [Pass-Through 成本與用量追蹤](./pass_through_cost_tracking.md)

<Image 
  img={require('../../img/pt_2.png')}
  style={{width: '60%', display: 'block', margin: '2rem auto'}}
/>

### 步驟 3：儲存您的端點  {#step-3-save-your-endpoint}

完成設定後：
1. 檢視您的設定
2. 點擊「Add Pass Through Endpoint」
3. 您的端點將被建立並立即可用

### 步驟 4：測試您的端點 {#step-4-test-your-endpoint}

透過您的 LiteLLM Proxy 對 Bria API 發送測試請求，以驗證您的設定：

```shell
curl -i -X POST \
  'http://localhost:4000/bria/v1/text-to-image/base/2.3' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <your-litellm-api-key>' \
  -d '{
    "prompt": "a book",
    "num_results": 2,
    "sync": true
  }'
```

**預期回應：**
如果一切都設定正確，您應該會收到來自 Bria API 的回應，其中包含生成的圖像資料。

---

## Config.yaml 設定 {#configyaml-setup}

您也可以使用 `config.yaml` 檔案建立直通端點。以下說明如何新增一個將請求轉送至 Cohere API 的 `/special/rerank` 路由：

### 設定範例 {#example-configuration}

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  pass_through_endpoints:
    - path: "/special/rerank"                             # Route on LiteLLM Proxy
      target: "https://api.cohere.com/v1/rerank"          # Target endpoint
      headers:                                            # Headers to forward
        Authorization: "bearer os.environ/COHERE_API_KEY"
        content-type: application/json
        accept: application/json
      forward_headers: true                               # Forward all incoming headers
      default_query_params:                               # Optional: Default query parameters
        version: "v1"                                     # Always send version=v1
        format: "json"                                    # Default format (can be overridden)
```

### 選擇路徑 {#choose-a-path}

請選擇 LiteLLM 尚未提供的路徑。當內建路由以相同路徑與方法回應時，例如 `POST /v1/rerank`，該路由會保留流量，直通項目永遠不會轉送。從 v1.118.0 起，位於該確切路徑的項目的 `auth` 與 `litellm_user_api_key` 設定對內建路由也沒有作用，proxy 會記錄 `Pass through endpoint /v1/rerank with methods [...] never serves, since a built-in route already answers it` <SinceVersion v="1.118.0" />。透過 API 建立這類項目仍會回傳 200，因此請檢查記錄。

### 啟動與測試 {#start-and-test}

1. **啟動 proxy：**
   ```shell
   litellm --config config.yaml --detailed_debug
   ```

2. **發送測試請求：**
   ```shell
   curl --request POST \
     --url http://localhost:4000/special/rerank \
     --header 'accept: application/json' \
     --header 'content-type: application/json' \
     --data '{
       "model": "rerank-english-v3.0",
       "query": "What is the capital of the United States?",
       "top_n": 3,
       "documents": ["Carson City is the capital city of the American state of Nevada."]
     }'
   ```

### 預期回應 {#expected-response}
```json
{
  "id": "37103a5b-8cfb-48d3-87c7-da288bedd429",
  "results": [
    {
      "index": 2,
      "relevance_score": 0.999071
    }
  ],
  "meta": {
    "api_version": {"version": "1"},
    "billed_units": {"search_units": 1}
  }
}
```

---

## 設定參考 {#configuration-reference}

### 完整規格 {#complete-specification}

```yaml
general_settings:
  pass_through_request_timeout: 600   # Optional: upstream timeout (seconds) for all pass-through routes. Default: 600
  pass_through_endpoints:
    - path: string                    # Route on LiteLLM Proxy Server
      target: string                  # Target URL for forwarding
      auth: boolean                   # Enable LiteLLM authentication (Enterprise)
      forward_headers: boolean        # Forward all incoming headers
      include_subpath: boolean        # If true, forwards requests to sub-paths (default: false)
      strip_litellm_params: boolean   # If false, forwards body keys named like LiteLLM params as sent (default: true)
      timeout: float                  # Optional: per-endpoint upstream timeout (seconds). Overrides pass_through_request_timeout
      methods: list[string]           # Optional: HTTP methods (e.g., ["GET", "POST"]). If not specified, all methods are supported.
      default_query_params:           # Optional: Default query parameters sent with every request
        <param-name>: string          # Key-value pairs (e.g., version: "v1", format: "json")
      headers:                        # Custom headers to add
        Authorization: string         # Auth header for target API
        content-type: string         # Request content type
        accept: string               # Expected response format
        LANGFUSE_PUBLIC_KEY: string  # For Langfuse endpoints
        LANGFUSE_SECRET_KEY: string  # For Langfuse endpoints
        <custom-header>: string      # Any custom header
```

### 請求逾時 {#request-timeouts}

pass-through 路由預設的上游逾時時間為 **600 秒**。設定 `general_settings.pass_through_request_timeout` 可做為全域覆寫，或在自訂端點上設定 `timeout`（以每個端點設定為準）

原生提供者 passthrough 路由（Bedrock `/converse`、`/v1/messages`，以及原生 `/v1/responses` stream）會透過路由器解析其逾時時間，且依序採用第一個設定值：請求的 `timeout`、部署在 `litellm_params` 下的 `timeout`、`router_settings.timeout`、您設定時的 `litellm_settings.request_timeout`（或 `REQUEST_TIMEOUT` 環境變數）、`general_settings.pass_through_request_timeout`，最後是 600 秒。串流請求會在上述每個層級檢查 `stream_timeout`，然後才進入 `timeout`。因此，您設定的 `litellm_settings.request_timeout` 會優先於這些路由上的 `pass_through_request_timeout`，而在串流中，它會限制等待下一個 chunk 的每次等待，因此卡住的上游會以錯誤結束串流，而不是一直掛住

### 上游回報的用量與模型標籤 {#upstream-reported-usage-and-model-labels}

自訂 pass-through 上游可以在回應標頭中回報其 HTTP 請求的成本與 token 數量。它也可以指出產生該用量的模型或功能名稱。

```http title="Upstream response headers"
HTTP/1.1 200 OK
x-litellm-response-cost: 0.0123
x-litellm-total-tokens: 4210
x-litellm-upstream-model: support-summarizer
```

`x-litellm-response-cost` 回報該請求的成本（以美元計），`x-litellm-total-tokens` 則回報其 token 總數。`x-litellm-upstream-model` 設定支出記錄與用量報告中的模型標籤，即使請求主體沒有 `model` 也一樣。上游模型標籤在成功與失敗記錄上，都優先於主體中的 `model`。

LiteLLM 會修剪模型標籤前後的空白，並忽略空值或只含空白的值。當標頭重複出現或包含以逗號分隔的值時，只會採用第一個值。標籤長度上限為 256 個字元。

模型標頭只是一個標籤。它不會設定或重新計算成本、不會為該名稱查詢價格，也不會取代已設定的 `cost_per_request`。只傳送模型標頭，並不會讓請求變成依上游價格計費。請參閱[支出追蹤](./cost_tracking.md) 以檢視已記錄的用量。

### 標頭選項 {#header-options}
- **Authorization**：目標 API 的驗證
- **content-type**：請求主體格式規格
- **accept**：預期的回應格式
- **LANGFUSE_PUBLIC_KEY/SECRET_KEY**：用於 Langfuse 整合
- **自訂標頭**：任何額外的鍵值配對

### 預設查詢參數 {#default-query-parameters}
- **參數優先順序**：用戶端參數 > URL 參數 > 預設參數
- **使用情境**：API 版本控管、驗證權杖、格式控制、功能旗標
- **覆寫能力**：用戶端可覆寫任何預設參數
- **範例**：`version: "v1"`、`format: "json"`、`timeout: "30"`

### 子路徑路由 {#sub-path-routing}

預設情況下，直通端點只會比對指定的**完全相同路徑**。若要將請求轉送至子路徑，請設定 `include_subpath: true`：

```yaml
general_settings:
  pass_through_endpoints:
    - path: "/custom-api"                    # Any path prefix you choose
      target: "https://api.example.com"
      include_subpath: true  # Forward /custom-api/*, not just /custom-api
```

| 設定 | 行為 |
|---------|----------|
| `include_subpath: false`（預設） | 只會轉送 `/custom-api` |
| `include_subpath: true` | `/custom-api`、`/custom-api/v1/chat`、`/custom-api/anything` 都會被轉送 |

### LiteLLM 會讀取的請求主體鍵 {#request-body-keys-litellm-reads}

在自訂直通端點上，LiteLLM 會在轉送請求之前，先讀取 JSON 請求主體的頂層鍵。

| 主體鍵 | LiteLLM 會如何處理 |
|----------|---------------------------|
| `metadata`、`litellm_metadata` | 將這些項目加入 LiteLLM 傳給記錄回呼的中繼資料。兩者都必須是 JSON 物件 |
| `model_list` | 拒絕請求，即使 `general_settings.allow_client_side_credentials` 為 `true` 也一樣 |
| [`all_litellm_params`](https://github.com/BerriAI/litellm/blob/main/litellm/types/utils.py) 中的任何其他名稱（例如 `tags`、`id`、`order` 或 `fallbacks`） | 將它讀作該請求的 LiteLLM 設定 |
| 憑證、端點、定價與記錄整合鍵（例如 `api_base`、`client_id`、`vertex_project`、`input_cost_per_token`、`pricing_currency` 或 `langfuse_secret_key`）。在 `metadata` 內，相同的鍵會被拒絕（Vertex AI 專案與位置鍵，以及 Azure Entra ID 鍵（例如 `client_id`、`client_secret` 與 `tenant_id`）除外）。`extra_body` 或 `litellm_embedding_config` 內的相同鍵也會被拒絕。 | 除非 `general_settings.allow_client_side_credentials` 為 `true`，否則以 401 拒絕請求 |
| `custom_body` | 將它的值作為請求主體傳送至上游 |
| `query_params` | 將它的項目作為查詢參數傳送至上游，並在轉送的主體中保留該鍵 |
| `stream` | 為 `true` 時串流回傳上游回應，並在轉送的主體中保留該鍵 |

預設情況下，LiteLLM 會從它傳遞的主體中移除 `all_litellm_params` 列出的每個鍵，以及 `pricing_currency`。那是 400 多個鍵，因此如果您的上游在自己的 API 中使用其中一個鍵（例如 JSON-RPC 的 `id` 或 `order` 物件），請求傳到上游時這些鍵就會被移除。不在清單上的任何鍵（例如 `user`）都會原封不動地通過。

若要檢查某個鍵是否在清單上，只要用您的 proxy 正在執行的 LiteLLM 版本把它印出來即可。

```bash
python -c "from litellm.types.utils import all_litellm_params; print('\n'.join(sorted(all_litellm_params)))"
```

#### 原樣轉送主體 {#forward-the-body-as-sent}

<SinceVersion v="1.116.0" />

在端點上設定 `strip_litellm_params: false`，即可依用戶端傳送的原樣轉送這些鍵。

```yaml
general_settings:
  pass_through_endpoints:
    - path: "/orders"
      target: "https://orders.example.com/v1/orders"
      strip_litellm_params: false
```

```bash
curl -X POST http://localhost:4000/orders \
  -H "Authorization: Bearer <your-litellm-api-key>" \
  -H "Content-Type: application/json" \
  -d '{"id": 7, "metadata": {"source": "checkout"}, "order": {"sku": "a-1"}, "params": {"q": "hi"}}'
```

上游會收到 `{"id": 7, "metadata": {"source": "checkout"}, "order": {"sku": "a-1"}, "params": {"q": "hi"}}`。沒有這項設定時，它只會收到 `{"params": {"q": "hi"}}`。

LiteLLM 會在轉送之前解析 JSON 主體並重新編碼（無論有沒有這項設定）。上游看到的是相同的鍵與值，只是並非用戶端的確切位元組。因此像 `1e2` 這樣的值會變成 `100.0`，而對原始主體的簽章將不再相符。

在指向 LLM 提供者的任何端點上，請保留預設值。Anthropic 等提供者會以 400 拒絕未知的主體鍵（例如 `tags`）。

LiteLLM 仍會依上表從它自己的主體副本讀取那些鍵。[端點上的防護欄](./pass_through_guardrails.md)也會檢查轉送的鍵（包括 `metadata`）。如果防護欄或呼叫前 hook 改變了用戶端傳送的值（例如遮蔽 `metadata` 中的電子郵件，或在用戶端的 `metadata.tags` 中加入標籤），上游就會看到改變後的值，而在該 hook 之後執行的任何防護欄也會看到改變後的值。LiteLLM 或 hook 加入 `metadata` 的鍵，以及 LiteLLM 從 `x-litellm-tags` 標頭合併進來的標籤，會留在 LiteLLM 內部，不會被轉送。如果 LiteLLM 在 hook 執行之前就取代了用戶端的值（例如它用標頭標籤換掉的 `metadata.tags` 字串或 `metadata: null`），上游就會看到用戶端原本傳送的值。

`strip_litellm_params: false` 不會解除憑證、端點、定價與記錄整合鍵的 401，因為該檢查發生在請求到達端點之前。

當允許用戶端憑證，且金鑰或團隊的中繼資料中有 `allow_client_pricing_override: true` 時，使用預設值的端點會對 `pricing_currency` 回傳 400，因為 LiteLLM 只在 `/v1/chat/completions` 上做貨幣換算。使用 `strip_litellm_params: false` 時，該端點只會像其他鍵一樣將它原樣通過。

這項設定也適用於透過 `POST /config/pass_through_endpoint` 建立的端點。省略 `strip_litellm_params` 的更新只會保留該端點目前的值。如果 API 收到一個它無法讀作 `true` 或 `false` 的值（例如 `flase`），它會回傳 422。設定檔會為該端點保留預設值，並為每個工作程序記錄一則指出相關路徑的錯誤，因此 proxy 的其他端點仍會啟動。在該值修正之前，該端點會繼續提供請求服務，但不會出現在 `GET /config/pass_through_endpoint`、Admin UI 的端點清單與公開的 Model Hub 中，即使設定了 `show_in_model_hub: true` 也一樣。

### 將金鑰與團隊限制於特定路由 {#restricting-keys-and-teams-to-routes}

設定了 `auth: true` 的端點會以 403 拒絕非管理員金鑰，除非該金鑰或其團隊在 `allowed_passthrough_routes` 中列出了該路由。`/fal_ai` 透傳路由對非管理員金鑰也會執行相同的 `allowed_passthrough_routes` 檢查 <SinceVersion v="1.114.0" />。金鑰有自己的清單時，使用金鑰的清單；否則套用團隊的清單。若要從範圍較廣的授權中再排除某條路由，請將它加入 `denied_passthrough_routes`。金鑰或其團隊上的拒絕永遠優先於允許，因此團隊可以授權 `/custom-api`，同時封鎖某把金鑰或整個團隊存取 `/custom-api/admin`

```bash
curl -X POST http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "allowed_passthrough_routes": ["/custom-api"],
    "denied_passthrough_routes": ["/custom-api/admin"]
  }'
```

`/team/new`、`/team/update` 與 `/key/update` 接受相同的兩個欄位，兩者都儲存在金鑰或團隊的 `metadata` 中。使用上述金鑰時：

| 請求 | 結果 |
|---------|--------|
| `/custom-api/v1/chat` | 已轉送 |
| `/custom-api/admin`、`/custom-api/admin/users` | 403，並指出相符的 `denied_passthrough_routes` 項目 |
| `/custom-api/administrator` | 已轉送，因為項目只會比對完整的路徑區段 |
| `/custom-api/public/../admin/users`、`/custom-api//admin/users` | 403，路徑會以將被轉送的形式檢查 |

項目會比對其完全相同路徑以及其下的所有內容，項目結尾的 `/` 會被忽略，結尾的 `*` 則會比對任何以其前方文字開頭的路由（`/custom-api/adm*`）。更具體的允許項目無法重新開啟被拒絕前綴之下的路由。團隊端點清單也會隱藏團隊拒絕的已驗證端點

拒絕清單會針對 LiteLLM 轉送的路徑進行檢查（在 `..`、`//` 與百分比編碼都解析之後），並精確比對該路徑。LiteLLM 原樣轉送的變體（例如 `/custom-api/ADMIN`、`/custom-api/admin;x=1`、結尾的 `%20` 或反斜線）不會被拒絕。如果您的上游將這些視為相同路徑，請改用 `allowed_passthrough_routes` 只授權金鑰需要的路由，而不要依賴拒絕項目

這兩個欄位都是 Enterprise 功能，只有 proxy 管理員可以設定或變更。非管理員的更新若會變更、清除或移除現有的拒絕清單（包括透過取代 `metadata`），會收到 403。Proxy 管理員金鑰不受任一清單限制。拒絕清單只適用於 `auth: true` 的自訂端點；`auth: false` 的端點與 LiteLLM 內建的提供者路由（例如 `/anthropic/*`）會忽略它

---

### 預設查詢參數 {#default-query-parameters-1}

直通端點支援預設查詢參數，這些參數會自動新增到每個請求中。這對 API 版本控管、格式規格、驗證權杖或任何預設設定都很有用。

#### 運作方式 {#how-it-works}

**參數優先順序（由高到低）：**
1. **用戶端提供的參數**（在請求 URL 中）
2. **URL 參數**（來自目標 URL）
3. **預設參數**（來自設定）

#### 設定範例 {#example-configuration-1}

```yaml
general_settings:
  pass_through_endpoints:
    - path: "/api/v1"
      target: "https://external-api.com/service?timeout=60"  # URL has timeout=60
      default_query_params:
        version: "v1"          # Always add version=v1
        format: "json"         # Default format=json (can be overridden)
        auth_level: "basic"    # Always add auth_level=basic
```

#### 請求範例 {#request-examples}

**用戶端請求：** `GET /api/v1/users`
**實際後端呼叫：** `https://external-api.com/service?version=v1&format=json&auth_level=basic&timeout=60`

**用戶端請求：** `GET /api/v1/users?format=xml&custom=value`
**實際後端呼叫：** `https://external-api.com/service?version=v1&auth_level=basic&timeout=60&format=xml&custom=value`
- 用戶端 `format=xml` 會覆寫預設的 `format=json`
- 預設的 `version=v1` 與 `auth_level=basic` 會被保留
- URL `timeout=60` 會被保留
- 用戶端 `custom=value` 會被新增

#### 使用情境 {#use-cases}

- **API 版本控管**：一律傳送 `version=v2` 以維持相容性
- **驗證**：新增如 `api_key=default_key` 的驗證權杖
- **格式控制**：預設為 `format=json`，但允許用戶端覆寫
- **速率限制**：將 `rate_limit=standard` 設為預設
- **功能旗標**：預設啟用 `experimental=false`

---

您可以使用不同的 HTTP 方法，為相同路徑設定不同的目標 URL。當不同的後端處理不同操作時，這很有用：

<Image 
  img={require('../../img/passthrough_method_setup.png')}
  style={{width: '60%', display: 'block', margin: '2rem auto'}}
/>

```yaml
general_settings:
  pass_through_endpoints:
    # GET requests to /azure/kb go to read API
    - path: "/azure/kb"
      target: "https://read-api.example.com/knowledge-base"
      methods: ["GET"]
      headers:
        Authorization: "bearer os.environ/READ_API_KEY"
    
    # POST requests to /azure/kb go to write API
    - path: "/azure/kb"
      target: "https://write-api.example.com/knowledge-base"
      methods: ["POST"]
      headers:
        Authorization: "bearer os.environ/WRITE_API_KEY"
    
    # PUT requests to /azure/kb go to update API
    - path: "/azure/kb"
      target: "https://update-api.example.com/knowledge-base"
      methods: ["PUT"]
      headers:
        Authorization: "bearer os.environ/UPDATE_API_KEY"
```

**重點：**
- 如果未指定 `methods`，該端點支援所有 HTTP 方法（GET、POST、PUT、DELETE、PATCH）
- 只要方法不同，多個端點可以共用相同路徑
- 您可以為單一端點指定多個方法：`methods: ["GET", "POST"]`
- 這讓您可以依據操作類型路由到不同的後端

---

## 進階：自訂 Adapter {#advanced-custom-adapters}

對於複雜整合（例如 Anthropic/Bedrock 用戶端），您可以建立自訂 adapter，在不同的 API schema 之間進行轉換。

### 1. 建立 Adapter {#1-create-an-adapter}

```python
from litellm import adapter_completion
from litellm.integrations.custom_logger import CustomLogger
from litellm.types.llms.anthropic import AnthropicMessagesRequest, AnthropicResponse

class AnthropicAdapter(CustomLogger):
    def translate_completion_input_params(self, kwargs):
        """Translate Anthropic format to OpenAI format"""
        request_body = AnthropicMessagesRequest(**kwargs)
        return litellm.AnthropicConfig().translate_anthropic_to_openai(
            anthropic_message_request=request_body
        )

    def translate_completion_output_params(self, response):
        """Translate OpenAI response back to Anthropic format"""
        return litellm.AnthropicConfig().translate_openai_response_to_anthropic(
            response=response
        )

anthropic_adapter = AnthropicAdapter()
```

### 2. 設定端點 {#2-configure-the-endpoint}

```yaml
model_list:
  - model_name: my-claude-endpoint
    litellm_params:
      model: {{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  pass_through_endpoints:
    - path: "/v1/messages"
      target: custom_callbacks.anthropic_adapter
      headers:
        litellm_user_api_key: "x-api-key"
```

### 3. 測試自訂端點 {#3-test-custom-endpoint}

```bash
curl --location 'http://0.0.0.0:4000/v1/messages' \
  -H "x-api-key: $LITELLM_API_KEY" \
  -H 'anthropic-version: 2023-06-01' \
  -H 'content-type: application/json' \
  -d '{
    "model": "my-claude-endpoint",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Hello, world"}]
  }'
```

---

## 疑難排解 {#troubleshooting}

### 常見問題 {#common-issues}

**驗證錯誤：**
- 確認 API 金鑰已正確設定在標頭中
- 確認目標 API 接受所提供的驗證方法

**路由問題：**
- 確認路徑前綴與您的請求 URL 相符
- 確認可存取目標 URL
- 檢查設定中是否有尾端斜線

**回應錯誤：**
- 使用 `--detailed_debug` 啟用詳細除錯
- 檢查 LiteLLM proxy 記錄中的錯誤詳細資訊
- 確認目標 API 預期的請求格式

### 允許 Team JWT 使用 pass-through 路由 {#allowing-team-jwts-to-use-pass-through-routes}

如果您使用 pass-through provider 路由（例如 `/anthropic/*`），並希望您的 JWT team token 可存取這些路由，請將 `mapped_pass_through_routes` 加入 `team_allowed_routes` 中的 `litellm_jwtauth`，或明確新增相關路由。

範例（`proxy_server_config.yaml`）：

```yaml
general_settings:
  enable_jwt_auth: True
  litellm_jwtauth:
    team_ids_jwt_field: "team_ids"
    team_allowed_routes: ["openai_routes","info_routes","mapped_pass_through_routes"]
```

針對您自己的 pass-through 端點，`mapped_pass_through_routes` 只涵蓋 LiteLLM 隨附的提供者前綴。如果您的端點共用自訂前綴，只要以結尾的 `*` 一次授權該前綴，之後您在其下註冊的每個端點都能直接允許，不需要再變更設定。

```yaml
general_settings:
  enable_jwt_auth: True
  litellm_jwtauth:
    team_ids_jwt_field: "team_ids"
    team_allowed_routes: ["openai_routes","info_routes","/internal-models/*"]
```

### 取得協助 {#getting-help}

[預約示範](https://calendly.com/d/4mp-gd3-k5k/berriai-1-1-onboarding-litellm-hosted-version)

[社群 Discord](https://discord.gg/wuPM9dRgDw)

我們的電子郵件 ishaan@berri.ai / krrish@berri.ai
