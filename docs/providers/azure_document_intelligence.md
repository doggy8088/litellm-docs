---
title: "使用 LiteLLM 的 Azure Document Intelligence OCR"
sidebar_label: "Azure Document Intelligence OCR"
description: "透過 LiteLLM 使用 Azure Document Intelligence，從 PDF 與圖片中擷取文字。在 SDK 中呼叫 litellm.ocr()，或在 AI Gateway 上使用 /ocr，並追蹤成本。"
---

# Azure 文件智慧 OCR {#azure-document-intelligence-ocr}

## 總覽 {#overview}

| 屬性 | 詳細資訊 |
|-------|-------|
| 說明 | Azure Document Intelligence（前稱 Form Recognizer）提供進階文件分析功能，包括文字擷取、版面分析與結構辨識 |
| LiteLLM 上的提供者路由 | `azure_ai/doc-intelligence/` |
| 支援的操作 | `/ocr` |
| 提供者文件連結 | [Azure Document Intelligence ↗](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/)

使用 Azure Document Intelligence 強大的預建模型擷取文字並分析文件結構。

## 快速開始 {#quick-start}

### **LiteLLM SDK** {#litellm-sdk}

```python showLineNumbers title="SDK Usage"
import litellm
import os

# Set environment variables
os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

# OCR with PDF URL
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)

# Access extracted text
for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
```

### **LiteLLM PROXY** {#litellm-proxy}

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-doc-intel
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**啟動 Proxy**
```bash
litellm --config proxy_config.yaml
```

**透過 Proxy 呼叫 OCR**
```bash showLineNumbers title="cURL Request"
curl -X POST http://localhost:4000/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-api-key" \
  -d '{
    "model": "azure-doc-intel",
    "document": {
      "type": "document_url",
      "document_url": "https://arxiv.org/pdf/2201.04234"
    }
  }'
```

## 運作方式 {#how-it-works}

Azure Document Intelligence 使用非同步 API 模式。LiteLLM AI Gateway 會自動處理請求/回應轉換與輪詢。

### 完整流程圖 {#complete-flow-diagram}

```mermaid
sequenceDiagram
    participant Client
    box rgb(200, 220, 255) LiteLLM AI Gateway
        participant LiteLLM
    end
    participant Azure as Azure Document Intelligence

    Client->>LiteLLM: POST /ocr (Mistral format)
    Note over LiteLLM: 轉換為 Azure format
    
    LiteLLM->>Azure: POST :analyze
    Azure-->>LiteLLM: 202 Accepted + polling URL
    
    Note over LiteLLM: 自動輪詢
    loop Every 2-10 seconds
        LiteLLM->>Azure: GET polling URL
        Azure-->>LiteLLM: Status: running
    end
    
    LiteLLM->>Azure: GET polling URL
    Azure-->>LiteLLM: Status: succeeded + results
    
    Note over LiteLLM: 轉換為 Mistral format
    LiteLLM-->>Client: OCR 回應 (Mistral format)
```

### LiteLLM 為您完成的工作 {#what-litellm-does-for-you}

當您透過 SDK 呼叫 `litellm.ocr()` 或透過 Proxy 呼叫 `/ocr` 時：

1. **請求轉換**：將 Mistral OCR format 轉換 → Azure Document Intelligence format
2. **提交文件**：將轉換後的請求送至 Azure DI API
3. **處理 202 回應**：從回應標頭擷取 `Operation-Location` URL
4. **自動輪詢**： 
   - 依據 `retry-after` 標頭指定的間隔輪詢 operation URL（預設：2 秒）
   - 持續直到狀態為 `succeeded` 或 `failed`
   - 透過 `retry-after` 標頭遵守 Azure 的速率限制
5. **回應轉換**：將 Azure DI format 轉換 → Mistral OCR format
6. **返回結果**：將統一的 Mistral format 回應送回用戶端

**輪詢設定：**
- 預設逾時：120 秒
- 可透過 `AZURE_OPERATION_POLLING_TIMEOUT` 環境變數設定
- 依呼叫類型使用 sync（`time.sleep()`）或 async（`await asyncio.sleep()`）

:::info
**典型處理時間**：2-10 秒，視文件大小與複雜度而定
:::

## 支援的模型 {#supported-models}

Azure Document Intelligence 提供多種針對不同使用情境最佳化的預建模型：

### prebuilt-layout（建議） {#prebuilt-layout-recommended}

最適合需要保留結構的一般文件 OCR。

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Layout Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy 設定">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-layout
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**用法：**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-layout", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**功能：**
- 文字擷取，當您提出要求時可提供 Markdown 輸出（請參閱 [Markdown 輸出](#markdown-output)）
- 表格偵測與擷取
- 文件結構分析
- 段落與章節辨識

**價格：** 每 1,000 頁 $10

### prebuilt-read {#prebuilt-read}

針對從文件讀取文字進行最佳化——速度最快且成本效益最高。

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Read Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-read",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy 設定">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-read
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-read
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**用法：**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-read", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**功能：**
- 快速文字擷取
- 針對重度閱讀型文件最佳化
- 基本結構辨識

**價格：** 每 1,000 頁 $1.50

### prebuilt-document {#prebuilt-document}

具有鍵值組的一般用途文件分析。

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Document Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-document",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy 設定">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-document
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-document
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**用法：**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-document", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**價格：** 每 1,000 頁 $10

## 文件類型 {#document-types}

Azure Document Intelligence 支援各種文件格式。

### PDF 文件 {#pdf-documents}

```python showLineNumbers title="PDF OCR"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

### 圖片文件 {#image-documents}

```python showLineNumbers title="Image OCR"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "image_url",
        "image_url": "https://example.com/image.png"
    }
)
```

**支援的圖片格式：** JPEG、PNG、BMP、TIFF

### Base64 編碼文件 {#base64-encoded-documents}

```python showLineNumbers title="Base64 PDF"
import base64

# Read and encode PDF
with open("document.pdf", "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": f"data:application/pdf;base64,{pdf_base64}"
    }
)
```

## 回應格式 {#response-format}

```python showLineNumbers title="Response Structure"
# Response has the following structure
response.pages          # List of pages with extracted text
response.model          # Model used
response.object         # "ocr"
response.usage_info     # Token usage information

# Access page content
for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
    
    # Page dimensions (in pixels)
    if page.dimensions:
        print(f"Width: {page.dimensions.width}px")
        print(f"Height: {page.dimensions.height}px")
```

## Markdown 輸出 {#markdown-output}

<SinceVersion v="1.109.0" />

設定 `outputContentFormat` 即可取得 Azure 的 Markdown 輸出，而非純文字。它可接受 `text` 或 `markdown`，且值不區分大小寫。snake_case 寫法 `output_content_format` 的作用相同。若省略此設定，回應會與先前相同，為文字輸出。

Markdown 來自 Azure 的 `prebuilt-layout` 模型。Azure 在其他模型上會忽略此設定並回傳文字。

在 LiteLLM 預設回應格式中，`content` 是 Azure 的 Markdown，而每個 `pages[].markdown` 是該頁在 `content` 中的片段。依序串接所有頁面即可還原 `content`。

在預設格式中要求 Markdown 時，回應還會帶有 `"stringIndexType": "unicodeCodePoint"`。這表示 `tables` 與 `keyValuePairs` 中的 span 偏移量是以 Unicode 字碼點計算，也就是 Python 字串索引所使用的方式，而非 Azure 預設的文字元素。

使用 `"req_format": "native"` 時，Proxy 會回傳 Azure 的原始分析主體。其 `analyzeResult.contentFormat` 為 `markdown`，且其偏移量保留 Azure 的預設單位。

任何其他值都會回傳 400 錯誤，訊息為 `invalid OCR outputContentFormat, expected text or markdown`。若在請求中、部署的 `litellm_params` 上，或以 `litellm.drop_params = True` 設定了 `drop_params`，該值會被捨棄，您會取得文字輸出。

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Markdown Output - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    },
    outputContentFormat="markdown",
)

print(response.content)

for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
```

</TabItem>
<TabItem value="proxy" label="Proxy">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-layout
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

```bash showLineNumbers title="cURL Request"
curl -X POST http://localhost:4000/v1/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-api-key" \
  -d '{
    "model": "azure-layout",
    "document": {
      "type": "document_url",
      "document_url": "https://example.com/document.pdf"
    },
    "outputContentFormat": "markdown"
  }'
```

</TabItem>
</Tabs>

## 非同步支援 {#async-support}

```python showLineNumbers title="Async Usage"
import litellm
import asyncio

async def process_document():
    response = await litellm.aocr(
        model="azure_ai/doc-intelligence/prebuilt-layout",
        document={
            "type": "document_url",
            "document_url": "https://example.com/document.pdf"
        }
    )
    return response

# Run async function
response = asyncio.run(process_document())
```

## 成本追蹤 {#cost-tracking}

LiteLLM 會自動追蹤 Azure Document Intelligence OCR 的成本：

| 模型 | 每 1,000 頁成本 |
|-------|---------------------|
| prebuilt-read | $1.50 |
| prebuilt-layout | $10.00 |
| prebuilt-document | $10.00 |

```python showLineNumbers title="View Cost"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={"type": "document_url", "document_url": "https://..."}
)

# Access cost information
print(f"Cost: ${response._hidden_params.get('response_cost', 0)}")
```

<SinceVersion v="1.118.0" /> Azure 也會為付費附加功能（`ocrHighResolution`、`formulas` 與 `styleFont`）收費，每項功能每 1,000 頁 $6.00，Query Fields（`queryFields`）則為每 1,000 頁 $10.00。LiteLLM 會將這些加入記錄的成本。每項付費附加功能會依每個已分析頁面計算一次（無論它被列出多少次）。Query Fields 需要在 `features` 中有 `queryFields`，Azure 會對未附上它就傳送的 `queryFields` 欄位清單回應 400。在 `prebuilt-layout` 上，LiteLLM 會將每個已分析頁面都算作 Query Fields 頁面。在其他每個模型上（包括自訂模型），LiteLLM 會依 Azure 擷取的每份文件計算一個 Query Fields 頁面，且僅在請求也包含 `queryFields` 清單時。`prebuilt-contract` 不計算任何頁面，因為 Azure 不會在其上執行 Query Fields。`barcodes`、`languages` 與 `keyValuePairs` 都是免費的。回應的 `usage_info` 會以 `pages_processed_add_on`（即頁數 × 付費附加功能數，因此 2 頁、三項附加功能的呼叫會顯示 6）與 `pages_processed_query_fields` 顯示計數。proxy 的 JSON 回應會省略為零的計數，SDK 會將其讀為 `None`。

成本對照表在 `prebuilt-read` 與 `prebuilt-layout` 上為附加功能定價，並在 `prebuilt-layout` 上為 Query Fields 定價。若要為不同模型定價或使用您自己的費率，請在部署上設定它們。在成本對照表沒有頁面價格的模型上（例如 `prebuilt-invoice`），您還需要設定 `ocr_cost_per_page`。否則其頁面會以 $0 記錄。部署自身的費率會逐鍵取代成本對照表費率，因此您需要將 `ocr_add_on_cost_per_page` 與 `ocr_query_fields_cost_per_page` 設為 `0`，才能停止附加功能與 Query Fields 的計費。

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: azure-di-invoice
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-invoice
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      ocr_cost_per_page: 0.01
      ocr_add_on_cost_per_page: 0.006
      ocr_query_fields_cost_per_page: 0.01
    model_info:
      mode: ocr
```

對 `azure-di-invoice` 的請求若帶有 `"features": ["ocrHighResolution", "queryFields"]` 與 `"queryFields": ["Total"]`，在一份 2 頁發票上會記錄約 $0.042（2 頁 @ $0.01、2 頁高解析度 @ $0.006，以及找到的一份發票的 1 個 Query Fields 頁面）。預設回應會省略 Azure 的 `documents`，因此 `Total` 答案只會在 `"req_format": "native"` 時回來。該回應是 Azure 的原始主體，沒有 `usage_info`。成本標頭與 spend log 仍有該成本。

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Layout Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy Config">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-layout
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**Usage:**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-layout", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

## 其他資源 {#additional-resources}

- [Azure Document Intelligence 文件](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/)
- [價格詳情](https://azure.microsoft.com/en-us/pricing/details/ai-document-intelligence/)
- [支援的檔案格式](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept-model-overview)
- [LiteLLM OCR 文件](https://docs.litellm.ai/docs/ocr)
