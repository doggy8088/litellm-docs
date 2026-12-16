# Azure 直通 {#azure-passthrough}

`/azure` 的直通端點

## 總覽 {#overview}

| 功能 | 支援 | 備註 |
|-------|-------|-------|
| 成本追蹤 | ✅ | 僅限 v1 API 路徑：`/v1/chat/completions`、`/v1/embeddings`、`/v1/images/generations`、`/v1/images/edits`、`/v1/responses`。類似 deployments 的路徑（`/openai/deployments/...`）會被記錄，但不計算成本 |
| 記錄 | ✅ | 可在所有整合中運作 |
| 串流 | ✅ | 完整支援 |

### 什麼時候使用這個？ {#when-to-use-this}

- 對於大多數使用情境，您應該使用 [原生 LiteLLM Azure OpenAI 整合](/docs/providers/azure) (`/chat/completions`, `/embeddings`, `/completions`, `/images`, 等等)
- 使用此 passthrough 來呼叫 LiteLLM 尚未完整支援的較新或較少見的 Azure OpenAI 端點，例如 `/vector_stores`
- Azure OpenAI 已淘汰 Assistants API，LiteLLM 也已移除自己的 `/assistants` 與 `/threads` 路由。請改用 [Responses API](/docs/response_api) 或 [Azure AI Foundry Agents](/docs/providers/azure_ai_agents)

只要將您的 Azure 端點（例如 `https://<your-resource-name>.openai.azure.com`）替換為 `LITELLM_PROXY_BASE_URL/azure` 即可

## 使用範例 {#usage-examples}

### Vector Stores API {#vector-stores-api}

#### 建立 Azure OpenAI 用戶端 {#create-azure-openai-client}

請確保您執行以下操作：
- 將 `azure_endpoint` 指向您的 `LITELLM_PROXY_BASE_URL/azure`
- 將您的 `LITELLM_API_KEY` 作為 `api_key` 使用

```python
import openai

client = openai.AzureOpenAI(
    azure_endpoint="http://0.0.0.0:4000/azure",  # <your-proxy-url>/azure
    api_key="sk-anything",  # <your-proxy-api-key>
    api_version="2024-05-01-preview"  # required Azure API version
)
```

#### 建立 Vector Store {#create-a-vector-store}

```python
vector_store = client.vector_stores.create(name="Support FAQ")
```

#### 列出 Vector Stores {#list-vector-stores}

```python
vector_stores = client.vector_stores.list()
```

#### 刪除 Vector Store {#delete-the-vector-store}

```python
client.vector_stores.delete(vector_store.id)
```
