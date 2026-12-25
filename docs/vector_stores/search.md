import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /vector_stores/search - 搜尋向量儲存 {#vector_storessearch---search-vector-store}

依據查詢與檔案屬性篩選條件搜尋向量儲存中相關的區塊。這對檢索增強生成（RAG）使用案例很有幫助。

## 概覽 {#overview}

| 功能 | 支援 | 備註 |
|---------|-----------|-------|
| 成本追蹤 | ✅ | 依每次搜尋作業追蹤 |
| 記錄 | ✅ | 可跨所有整合使用 |
| 終端使用者追蹤 | ✅ | |
| 支援 LLM 提供者 | **OpenAI, Azure OpenAI, Bedrock, Vertex RAG Engine, Azure AI, Milvus, Valkey, Amazon OpenSearch, Gemini** | 跨提供者完整支援 vector stores API |

如需透過 HTTP 進行 **retrieve、list、update 與 delete**（包含 `custom_llm_provider` / `model` 路由），請參閱[建立向量儲存](./create.md#vector-store-management-and-routing-on-the-proxy)。

## 用法 {#usage}

### LiteLLM Python SDK {#litellm-python-sdk}

<Tabs>
<TabItem value="basic" label="基本用法">

#### 非串流範例 {#non-streaming-example}
```python showLineNumbers title="Search Vector Store - Basic"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?"
)
print(response)
```

#### 同步範例 {#synchronous-example}
```python showLineNumbers title="Search Vector Store - Sync"
import litellm

response = litellm.vector_stores.search(
    vector_store_id="vs_abc123",
    query="What is the capital of France?"
)
print(response)
```

</TabItem>

<TabItem value="advanced" label="進階設定">

#### 使用篩選與排序選項 {#with-filters-and-ranking-options}
```python showLineNumbers title="Search Vector Store - Advanced"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    filters={
        "file_ids": ["file-abc123", "file-def456"]
    },
    max_num_results=5,
    ranking_options={
        "score_threshold": 0.7
    },
    rewrite_query=True
)
print(response)
```

</TabItem>

<TabItem value="multiple-queries" label="多重查詢">

#### 使用多個查詢進行搜尋 {#searching-with-multiple-queries}
```python showLineNumbers title="Search Vector Store - Multiple Queries"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query=[
        "What is the capital of France?",
        "What is the population of Paris?"
    ],
    max_num_results=10
)
print(response)
```

</TabItem>

<TabItem value="openai-provider" label="OpenAI 提供者">

#### 明確使用 OpenAI 提供者 {#using-openai-provider-explicitly}
```python showLineNumbers title="Search Vector Store - OpenAI Provider"
import litellm
import os

# Set API key
os.environ["OPENAI_API_KEY"] = "your-openai-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    custom_llm_provider="openai"
)
print(response)
```

</TabItem>

<TabItem value="azure-ai-provider" label="Azure AI 提供者">

#### 使用 Azure AI Search {#using-azure-ai-search}
```python showLineNumbers title="Search Vector Store - Azure AI Provider"
import litellm
import os

# Set credentials
os.environ["AZURE_SEARCH_API_KEY"] = "your-search-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="my-vector-index",
    query="What is the capital of France?",
    custom_llm_provider="azure_ai",
    azure_search_service_name="your-search-service",
    litellm_embedding_model="azure/text-embedding-3-large",
    litellm_embedding_config={
        "api_base": "your-embedding-endpoint",
        "api_key": "your-embedding-api-key",
    },
    api_key=os.getenv("AZURE_SEARCH_API_KEY"),
)
print(response)
```

[請參閱完整的 Azure AI 向量儲存文件](../providers/azure_ai_vector_stores.md)

</TabItem>

<TabItem value="milvus-provider" label="Milvus 提供者">

#### 使用 Milvus {#using-milvus}
```python showLineNumbers title="Search Vector Store - Milvus Provider"
import litellm
import os

# Set credentials
os.environ["MILVUS_API_KEY"] = "your-milvus-api-key"
os.environ["MILVUS_API_BASE"] = "https://your-milvus-instance.milvus.io"

response = await litellm.vector_stores.asearch(
    vector_store_id="my-collection-name",
    query="What is the capital of France?",
    custom_llm_provider="milvus",
    litellm_embedding_model="azure/text-embedding-3-large",
    litellm_embedding_config={
        "api_base": "your-embedding-endpoint",
        "api_key": "your-embedding-api-key",
    },
    milvus_text_field="book_intro",
    api_key=os.getenv("MILVUS_API_KEY"),
)
print(response)
```

[請參閱完整的 Milvus 向量儲存文件](../providers/milvus_vector_stores.md)

</TabItem>

<TabItem value="mongodb-provider" label="MongoDB Provider (BETA)">

#### 使用 MongoDB（BETA） {#using-mongodb-beta}

搜尋 Atlas 上既有的 MongoDB Vector Search 索引，或自我管理的部署。安裝 `litellm[mongodb]`，接著設定 `MONGODB_CONNECTION_STRING` 以及您的 embedding 提供者憑證。請以您的索引、集合欄位，以及用來為文件建立 embedding 的模型取代預留位置。

```python showLineNumbers title="Search Vector Store - MongoDB Provider (BETA)"
import os

import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="<index-name>",  # Exact MongoDB Vector Search index name
    query="<question-about-your-documents>",
    custom_llm_provider="mongodb",
    mongodb_connection_string=os.environ["MONGODB_CONNECTION_STRING"],
    mongodb_database="<database-name>",
    mongodb_collection="<collection-name>",
    mongodb_text_field="<text-field>",
    mongodb_embedding_field="<vector-field>",
    litellm_embedding_model="<provider>/<embedding-model>",
    max_num_results=3,
)
print(response)
```

embedding 模型必須與儲存向量所使用的模型相符。此 BETA 整合僅支援搜尋；不支援索引建立、資料擷取、篩選條件、排序選項與查詢改寫。

[MongoDB 設定與參考](../providers/mongodb_vector_stores.md) · [範例文件範例](../tutorials/mongodb_vector_search.md)

</TabItem>

<TabItem value="valkey-provider" label="Valkey Provider">

#### 使用 Valkey {#using-valkey}
```python showLineNumbers title="Search Vector Store - Valkey Provider"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="my-search-index",  # name of the FT index in Valkey
    query="What is the capital of France?",
    custom_llm_provider="valkey",
    valkey_host="my-valkey.example.com",
    valkey_port=6379,
    litellm_embedding_model="openai/text-embedding-3-small",
    max_num_results=3,
)
print(response)
```

[查看完整的 Valkey vector store 文件](../providers/valkey_vector_stores.md)

</TabItem>

<TabItem value="opensearch-provider" label="Amazon OpenSearch 提供者">

#### 使用 Amazon OpenSearch {#using-amazon-opensearch}
```python showLineNumbers title="Search Vector Store - Amazon OpenSearch Provider"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="support-docs",  # name of the k-NN index in OpenSearch
    query="What is the capital of France?",
    custom_llm_provider="opensearch",
    api_base="https://abc123.us-east-1.aoss.amazonaws.com",
    litellm_embedding_model="openai/text-embedding-3-small",
    max_num_results=3,
)
print(response)
```

LiteLLM 會使用 AWS SigV4 簽署請求，採用 `aws_*` 參數或預設 AWS 憑證鏈。

[請參閱完整的 Amazon OpenSearch vector store 文件](../providers/opensearch_vector_stores.md)

</TabItem>

<TabItem value="gemini-provider" label="Gemini 提供者">

#### 使用 Gemini File Search {#using-gemini-file-search}
```python showLineNumbers title="Search Vector Store - Gemini Provider"
import litellm
import os

# Set credentials
os.environ["GEMINI_API_KEY"] = "your-gemini-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="fileSearchStores/your-store-id",
    query="What is the capital of France?",
    custom_llm_provider="gemini",
    max_num_results=5
)
print(response)
```

**搭配中繼資料篩選：**
```python showLineNumbers title="Search with Metadata Filter"
response = await litellm.vector_stores.asearch(
    vector_store_id="fileSearchStores/your-store-id",
    query="What is LiteLLM?",
    custom_llm_provider="gemini",
    filters={"author": "John Doe", "category": "documentation"},
    max_num_results=5
)
print(response)
```

[請參閱完整的 Gemini File Search 文件](../providers/gemini_file_search.md)

</TabItem>
</Tabs>

### LiteLLM Proxy Server {#litellm-proxy-server}

<Tabs>
<TabItem value="proxy-setup" label="設定與用法">

1. 設定 config.yaml

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  # Vector store settings can be added here if needed
```

2. 啟動 proxy

```bash
litellm --config /path/to/config.yaml
```

3. 使用 OpenAI SDK 測試它！

```python showLineNumbers title="OpenAI SDK via LiteLLM Proxy"
from openai import OpenAI

# Point OpenAI SDK to LiteLLM proxy
client = OpenAI(
    base_url="http://0.0.0.0:4000",
    api_key="sk-<your-litellm-api-key>",  # Your LiteLLM API key
)

search_results = client.beta.vector_stores.search(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    max_num_results=5
)
print(search_results)
```

</TabItem>

<TabItem value="curl-proxy" label="curl">

```bash showLineNumbers title="Search Vector Store via curl"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/vs_abc123/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "What is the capital of France?",
  "filters": {
    "file_ids": ["file-abc123", "file-def456"]
  },
  "max_num_results": 5,
  "ranking_options": {
    "score_threshold": 0.7
  },
  "rewrite_query": true
}'
```

</TabItem>

<TabItem value="vertex-search-proxy" label="Vertex AI Search">

使用提供者 `vertex_ai/search_api` 將資料儲存或搜尋應用程式註冊為 [受管理的 vector store](./managed_vector_stores.md)。原生 Discovery Engine 搜尋欄位放在 `extra_body` 中。

傳送到 Google 的搜尋預設使用 HTTP/2 <SinceVersion v="1.109.0" />。若要讓它們維持 HTTP/1.1，請在 `litellm_settings` 下設定 `http2: false`。請參閱 [Vertex AI Search vector stores](../proxy/server_tuning.md#vertex-ai-search-vector-stores)。

使用基於版面配置分塊的資料儲存預設會回傳整份文件的片段。請要求回傳 chunk 結果，讓每個命中都帶有對應段落：

```bash showLineNumbers title="Search a chunked data store"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/my-datastore_1234567890/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "annual pass refund window",
  "max_num_results": 5,
  "extra_body": {
    "contentSearchSpec": {"searchResultMode": "CHUNKS"}
  }
}'
```

每個結果的 `content[0].text` 是 chunk 文字，`file_id` 和 `filename` 是來源文件的 URI 與標題，而當儲存區提供時，`attributes` 會帶有 `document_id`、`chunk_id`、`pageSpan`，以及該文件的 `structData`。

Enterprise 等級的搜尋應用程式也可以回傳擷取式片段或答案。它們在 `content[0].text` 中優先於片段（先片段，後答案）：

```bash showLineNumbers title="Search with extractive content"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/my-search-app/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "how does billing work",
  "extra_body": {
    "contentSearchSpec": {
      "extractiveContentSpec": {"maxExtractiveSegmentCount": 1, "maxExtractiveAnswerCount": 1}
    }
  }
}'
```

結構化資料儲存會將每筆記錄回傳於 `attributes.structData` 之下。

</TabItem>
</Tabs>

## 以圖片搜尋 {#search-by-image}

<SinceVersion v="1.111.0" />

傳送 `query_image` 取代 `query`，即可用圖片搜尋儲存區。只有 Bedrock Knowledge Bases 支援此功能。在 1.108.x LTS 線上，它包含在 `v1.108.7` 與後續修補版本中。AWS 的[多模態知識庫指南](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-multimodal-test-and-query.html)僅在 Amazon Nova Multimodal Embeddings 上支援圖片查詢，而使用純文字嵌入模型的知識庫會回應 400。

`query_image` 是帶有三個欄位的 base64 圖片。

| 欄位 | 值 |
|-------|-------|
| `type` | `"base64"` |
| `media_type` | `"image/jpeg"`、`"image/png"`、`"image/gif"` 或 `"image/webp"`，須與圖片位元組相符，因為 LiteLLM 會將它作為圖片格式傳送給 Bedrock |
| `data` | base64 編碼的圖片（不含 `data:image/...;base64,` 前綴）。Bedrock 接受的圖片至多 5 MiB（編碼前 5,242,880 位元組）。 |

請省略 `query`，或將它傳送為空字串。若請求的 `query` 中有文字且帶有 `query_image`，會回傳 400，因為 Bedrock 以文字或圖片其中之一搜尋，絕不會同時以兩者搜尋。

<Tabs>
<TabItem value="image-curl" label="curl">

在 `config.yaml` 中註冊知識庫。

```yaml
vector_store_registry:
  - vector_store_name: product-photos
    litellm_params:
      vector_store_id: YOUR_KNOWLEDGE_BASE_ID
      custom_llm_provider: bedrock
      aws_region_name: us-east-1
```

接著用一張 JPEG 搜尋它。請求主體放在檔案中，因為相片的 base64 遠太長，無法在 curl 命令列上傳遞。

```bash showLineNumbers title="Search by image via curl"
{
  printf '{"query_image": {"type": "base64", "media_type": "image/jpeg", "data": "'
  base64 < red-circle.jpg | tr -d '\n'
  printf '"}, "max_num_results": 2}'
} > search.json

curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/YOUR_KNOWLEDGE_BASE_ID/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d @search.json
```

</TabItem>

<TabItem value="image-openai-sdk" label="OpenAI SDK">

OpenAI SDK 要求 `query`，因此請傳送空的 `query`，並在 `extra_body` 中傳遞 `query_image`。

```python showLineNumbers title="Search by image via the OpenAI SDK"
import base64
import os

from openai import OpenAI

client = OpenAI(base_url="http://0.0.0.0:4000/v1", api_key=os.environ["LITELLM_API_KEY"])

with open("red-circle.jpg", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

results = client.vector_stores.search(
    vector_store_id="YOUR_KNOWLEDGE_BASE_ID",
    query="",
    max_num_results=2,
    extra_body={"query_image": {"type": "base64", "media_type": "image/jpeg", "data": image_b64}},
)
for hit in results.data:
    print(hit.score, hit.filename, [item.type for item in hit.content])
```

</TabItem>

<TabItem value="image-sdk" label="LiteLLM Python SDK">

```python showLineNumbers title="Search by image via the LiteLLM SDK"
import base64

import litellm

with open("red-circle.jpg", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

response = litellm.vector_stores.search(
    vector_store_id="YOUR_KNOWLEDGE_BASE_ID",
    custom_llm_provider="bedrock",
    aws_region_name="us-east-1",
    query_image={"type": "base64", "media_type": "image/jpeg", "data": image_b64},
    max_num_results=2,
)
for hit in response["data"]:
    print(hit["score"], hit["filename"], [item["type"] for item in hit["content"]])
```

</TabItem>
</Tabs>

圖片搜尋會將它比對到的每張圖片回傳為 `image` 內容項目，並將 `search_query` 設定為空字串。比對到的文字區塊會以 `text` 項目回傳在同一份清單中。圖片命中的 `media_type` 是知識庫中檔案的類型（可能與您搜尋所用圖片的類型不同）。

```json title="Response (image data shortened, bucket names and ids replaced)"
{
  "object": "vector_store.search_results.page",
  "search_query": "",
  "data": [
    {
      "score": 0.9898688793182373,
      "content": [
        {
          "type": "image",
          "source": {"type": "base64", "media_type": "image/jpeg", "data": "/9j/4AAQSkZJRgABAQAAAQAB..."}
        }
      ],
      "file_id": "s3://your-bucket/red-circle.jpg",
      "filename": "red-circle.jpg",
      "attributes": {
        "x-amz-bedrock-kb-source-file-mime-type": "image/jpeg",
        "x-amz-bedrock-kb-source-file-modality": "IMAGE",
        "x-amz-bedrock-kb-chunk-id": "<chunk id>",
        "x-amz-bedrock-kb-byte-content-source": "s3://your-media-bucket/aws/bedrock/knowledge_bases/<knowledge base id>/<data source id>/<file id>.png",
        "x-amz-bedrock-kb-data-source-id": "<data source id>"
      }
    },
    {
      "score": 0.7539834380149841,
      "content": [
        {
          "type": "image",
          "source": {"type": "base64", "media_type": "image/jpeg", "data": "/9j/4AAQSkZJRgABAQAAAQAB..."}
        }
      ],
      "file_id": "s3://your-bucket/blue-square.jpg",
      "filename": "blue-square.jpg",
      "attributes": {
        "x-amz-bedrock-kb-source-file-mime-type": "image/jpeg",
        "x-amz-bedrock-kb-source-file-modality": "IMAGE",
        "x-amz-bedrock-kb-chunk-id": "<chunk id>",
        "x-amz-bedrock-kb-byte-content-source": "s3://your-media-bucket/aws/bedrock/knowledge_bases/<knowledge base id>/<data source id>/<file id>.png",
        "x-amz-bedrock-kb-data-source-id": "<data source id>"
      }
    }
  ]
}
```

每筆命中的 `file_id` 與 `filename` 會指出其來源檔案 <SinceVersion v="1.114.0" />，在 1.108.x LTS 線上則自 `v1.108.22` 起。較早的版本若命中的中繼資料沒有 `x-amz-bedrock-kb-source-uri`，反而可能將 `filename` 設定為 `bedrock-kb-document-<data source id>`，並將 `file_id` 設定為 `bedrock-kb-<chunk id>`。在那些版本上，上述範例可能為每張圖片印出相同的 `filename`。

對同一個知識庫進行文字搜尋只會回傳 `text`。Bedrock 仍會針對文字進行圖片排名，而 LiteLLM 會捨棄圖片，因此文字搜尋的結果可能少於 `max_num_results`。對於任一種搜尋，LiteLLM 只回傳 `text` 與 `image`，因此知識庫的音訊、影片與表格列命中都會以同樣的方式被捨棄。

### 錯誤與 `drop_params` {#errors-and-drop_params}

下表適用於 Bedrock 知識庫（第三列除外）。在任何其他儲存區上，帶有 `query_image` 的請求會先得到第三列的答案。[`drop_params`](../completion/drop_params.md) 會將其中兩個錯誤轉換為單純省略不支援部分的搜尋。請在 proxy 設定檔的 `litellm_settings` 下以 `drop_params: true` 開啟它、在 SDK 中以 `litellm.drop_params = True` 開啟，或在單一請求上以 `"drop_params": true` 開啟。

| 請求 | 預設 | 使用 `drop_params` 時 |
|---------|---------|--------------------|
| `query` 中有文字且帶有 `query_image` | 400 `Send either query or query_image, not both` | 同樣的 400 |
| 原始的 Bedrock `retrievalQuery` 或 `retrieval_query`，位於頂層或 `extra_body` 中 | 400 `bedrock vector stores do not take retrievalQuery` | LiteLLM 會捨棄它，並以 `query` 或 `query_image` 搜尋 |
| 在不是 Bedrock 知識庫的儲存區上使用 `query_image` | 400 `<provider> vector stores do not support query_image` | LiteLLM 會捨棄圖片，並以 `query` 執行文字搜尋。若沒有 `query`，它會回應 400 |
| 超出上述四種的 `media_type`，或不是 base64 的 `data` | 400 `Invalid query_image` | 同樣的 400 |
| 與圖片位元組不相符的 `media_type` | Bedrock 的 400 `Invalid input or configuration provided` | 同樣的 400 |
| 超過 5 MiB 的圖片 | Bedrock 的 400 `Member must have length less than or equal to 5242880` | 同樣的 400 |
| 在使用純文字嵌入模型的知識庫上使用 `query_image` | Bedrock 的 400 `Image input is only supported for multimodal embedding models` | 同樣的 400 |
| 既沒有 `query` 也沒有 `query_image` | 400 | 同樣的 400 |

以 [`fallbacks`](#fallbacks) 註冊的知識庫目前不會執行 `retrievalQuery` 檢查（已知缺口）。LiteLLM 只會在那裡忽略原始的 `retrievalQuery` 或 `retrieval_query`，並以 `query` 或 `query_image` 繼續搜尋，彷彿 `retrievalQuery`／`retrieval_query` 不存在一樣。在那裡，JSON 主體中的 `extra_body` 金鑰會回應 400 `'extra_body' is owned by the vector store registration`（無論是否使用 `drop_params`），因此您應該在頂層傳送 `query_image`。OpenAI SDK 的 `extra_body=` 引數仍可運作，因為 SDK 確實會將那些欄位傳送在請求的頂層。

LiteLLM 會對它嘗試的每個儲存區進行圖片搜尋，因此對於會收到圖片搜尋的儲存區，只給它同樣接受圖片的備援。使用純文字嵌入模型的 Bedrock 備援會回應 Bedrock 的 400 `Image input is only supported for multimodal embedding models`，而其他提供者上的備援會回應 400 `<provider> vector stores do not support query_image`。

## 備援 {#fallbacks}

Proxy 支援針對 `POST /v1/vector_stores/{id}/search` 的 [YAML 設定的向量儲存庫備援](../completion/knowledgebase.md#define-vector-store-fallbacks)，具備冷卻時間與標示服務儲存庫的回應標頭。主要儲存庫與備援儲存庫都必須在設定檔中註冊；透過 API 或 UI 建立的資料庫儲存庫目前尚不支援備援路由。

## 設定向量儲存 {#setting-up-vector-stores}

若要搜尋已存在於某個提供者上的儲存區，請先透過 `config.yaml`、`POST /vector_store/new`，或 Admin UI 將其註冊至 LiteLLM；請參閱 [受管理的 Vector Stores](./managed_vector_stores.md)。關於提供者特定的設定，請參閱 [Vector Store 設定指南](../completion/knowledgebase.md)：

- 提供者特定設定（Bedrock、OpenAI、Azure、Vertex AI、PG Vector）
- Python SDK 與 Proxy 設定範例  
- 驗證與憑證管理

## 在 Chat Completions 中使用向量儲存 {#using-vector-stores-with-chat-completions}

在 chat completion 請求中傳入 `vector_store_ids`，即可自動擷取相關脈絡。請參閱[在 Chat Completions 中使用向量儲存](../completion/knowledgebase.md#2-make-a-request-with-vector_store_ids-parameter)以了解實作細節。
