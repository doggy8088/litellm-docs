# IBM watsonx.ai {#ibm-watsonxai}

IBM watsonx.ai 的直通端點——以原生格式呼叫提供者專屬端點（不進行轉換）。

| 功能 | 支援 | 備註 |
|-------|-------|-------|
| 記錄 | ✅ | 可在所有整合中運作 |
| 串流 | ✅ | 在請求主體中傳送 `"stream": true` |
| 部署選擇 | ✅ | 依模型、`project_id` 與 `space_id` |
| 金鑰與團隊模型存取 | ✅ | 依所選部署檢查 |

只要將您的 watsonx.ai URL（例如 `https://us-south.ml.cloud.ibm.com`）換成 `LITELLM_PROXY_BASE_URL/watsonx` 即可。LiteLLM 會加入 IBM 憑證與 `version` 查詢參數（`2024-03-13`，除非請求傳送自己的值）。

## 快速開始 {#quick-start}

### 1. 新增用於直通的 watsonx 部署 {#1-add-a-watsonx-deployment-for-pass-through}

在每個 `/watsonx` 請求可能使用的 watsonx 部署上設定 `use_in_pass_through: true`。

```yaml title="config.yaml"
model_list:
  - model_name: granite-prod
    litellm_params:
      model: watsonx/ibm/granite-3-8b-instruct
      api_base: https://us-south.ml.cloud.ibm.com
      api_key: os.environ/WATSONX_APIKEY
      project_id: os.environ/WATSONX_PROJECT_ID
      use_in_pass_through: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 2. 啟動 proxy {#2-start-the-proxy}

```bash
litellm --config config.yaml
```

### 3. 建立可呼叫該路由的金鑰 {#3-create-a-key-that-can-call-the-route}

虛擬金鑰需要在 `allowed_passthrough_routes` 中有 `/watsonx` 路由，並能存取部署的 `model_name`。主金鑰兩者都不需要。

```bash
curl http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "models": ["granite-prod"],
    "metadata": {"allowed_passthrough_routes": ["/watsonx"]}
  }'
```

### 4. 透過 proxy 呼叫 watsonx.ai {#4-call-watsonxai-through-the-proxy}

原樣傳送 IBM 請求主體。

```bash
curl http://localhost:4000/watsonx/ml/v1/text/generation \
  -H "Authorization: Bearer sk-your-key" \
  -H "Content-Type: application/json" \
  -d '{
    "model_id": "ibm/granite-3-8b-instruct",
    "project_id": "your-project-id",
    "input": "Hello"
  }'
```

## LiteLLM 如何選擇部署 {#how-litellm-picks-the-deployment}

<SinceVersion v="1.118.0" />

僅考慮設定了 `use_in_pass_through: true` 且模型為 `watsonx/` 的部署。團隊範圍的部署（在 `model_info` 中有 `team_id` 的部署）永遠不會被使用。

LiteLLM 會從 JSON 主體與查詢字串讀取這些欄位：

| 請求欄位 | 與何者比較 |
|-------|-------|
| `model_id`、`model` 或 `base_model_id` | 部署的模型（不含 `watsonx/` 前置詞）。`watsonx/*` 這類萬用字元會相符任何模型 |
| `project_id` | 部署的 `project_id`（或 `watsonx_project`） |
| `space_id` | 部署的 `space_id` |

對於呼叫 `/watsonx/ml/v1/deployments/<id>/...`，模型是 `deployment/<id>`。

既沒有 `project_id` 也沒有 `space_id` 的部署會接受任何專案或空間。設定了其中之一的部署，當請求傳送不同的值時會被略過。當多個部署相符時，專案或空間與請求相等的部署會優先於沒有範圍的部署，確切模型會優先於萬用字元。沒有模型的請求，例如 `GET /watsonx/ml/v1/foundation_model_specs`，可能同等程度地符合多個部署。LiteLLM 接著會依設定順序，使用其中第一個金鑰與其團隊都能存取的部署。若兩者都無法存取任何一個，則維持選取第一個相符的部署，請求會收到 403。

請求接著會前往所選部署的 `api_base`，並帶有其 `api_key`、`token` 或 `zen_api_key`。

## 存取檢查 {#access-checks}

<SinceVersion v="1.118.0" />

金鑰及其團隊必須能存取所選部署的 `model_name`，方式與 `/chat/completions` 上相同。如果金鑰或團隊使用[依標籤路由](../proxy/tag_routing.md)，且其標籤不允許所選部署，請求會被拒絕。

每個模型的預算也會在所選部署的 `model_name` 上檢查，因此沒有模型的請求會計入為它服務的部署。

| 狀態 | 時機 |
|-------|-------|
| 400 | 沒有已標記的部署與請求中的模型、專案與空間相符 |
| 400 | 查詢字串與主體為同一欄位傳送不同的值、欄位為空或不是字串，或請求指名多個模型 |
| 400 | 主體或查詢字串包含 `custom_body` 或 `query_params` |
| 400 | 路徑包含 `.`、`..` 或空區段 |
| 403 | 金鑰未在 `allowed_passthrough_routes` 中獲得該路由授權 |
| 403 | 金鑰或團隊無法存取所選部署的 `model_name`，或其標籤不允許它 |

## 沒有已標記的部署時 {#without-a-flagged-deployment}

當沒有 watsonx 部署設定 `use_in_pass_through: true` 時，LiteLLM 改用 watsonx 環境變數：以 `WATSONX_URL`（或 `WATSONX_API_BASE`）作為基礎 URL，並以 `WATSONX_APIKEY`、`WATSONX_TOKEN` 或 `WATSONX_ZENAPIKEY` 作為憑證。

:::info

一旦任何 watsonx 部署設定了 `use_in_pass_through: true`，與其中任何一個都不相符的請求會得到 400，且不會備援到環境變數。在加入第一個已標記的部署之前，請檢查您的用戶端呼叫的每個專案與空間都有一個已標記的部署。

:::
