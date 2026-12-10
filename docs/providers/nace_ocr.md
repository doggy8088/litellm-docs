---
title: "透過 LiteLLM 使用 Nace 文件解析（OCR）"
sidebar_label: "Nace OCR"
description: "透過 LiteLLM Python SDK 或 AI Gateway 的 /ocr 端點，使用 Nace NDI 將 PDF、圖片與 Office 檔案解析為逐頁 markdown。"
---

# Nace OCR {#nace-ocr}

<SinceVersion v="1.113.0" />

## 總覽 {#overview}

| 屬性 | 詳細資訊 |
|-------|-------|
| 說明 | Nace NDI Parse 將 PDF、圖片與 Office 檔案轉換為逐頁 markdown |
| LiteLLM 上的提供者路由 | `nace/` |
| 支援的操作 | `/ocr` |
| 提供者文件連結 | [Nace Parse ↗](https://console.nace.ai/docs/perception/parse) |

Nace NDI Parse 會將每份文件作為非同步 Nace 工作執行。當 Nace 的頁面標記允許時，LiteLLM 會將結果拆分為 `pages` 中每頁一筆，如[頁面與頁面範圍](#pages-and-page-ranges)所述。

## 模型與定價 {#models-and-pricing}

| 模型 | 解析模式 | 每頁價格 |
|-------|------------|----------------|
| `nace/parse-low` | `low` | $0.0035 |
| `nace/parse-medium` | `medium` | $0.005 |
| `nace/parse-high` | `high` | $0.007 |

模型後綴決定 Nace 的解析模式。任何其他 `nace/parse-*` 名稱都會在請求抵達 Nace 之前收到 400。

## 驗證 {#authentication}

設定 `NACE_API_KEY`，或將 `api_key` 傳入 `litellm.ocr()`。API 基底預設為 `https://console.nace.ai`；設定 `NACE_API_BASE` 或 `NACE_BASE_URL` 可使用其他部署。

## 快速開始 {#quick-start}

### LiteLLM SDK {#litellm-sdk}

```python showLineNumbers title="SDK Usage"
import os

import litellm

os.environ["NACE_API_KEY"] = "nace_sk_..."

response = litellm.ocr(
    model="nace/parse-low",
    document={
        "type": "document_url",
        "document_url": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    },
)

for page in response.pages:
    print(page.index, page.markdown)
print(response.usage_info.pages_processed)
```

### LiteLLM Proxy {#litellm-proxy}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: nace-parse-low
    litellm_params:
      model: nace/parse-low
      api_key: os.environ/NACE_API_KEY
    model_info:
      mode: ocr
```

以 `litellm --config config.yaml` 啟動 proxy，然後以 JSON 傳送公開文件連結：

```bash showLineNumbers title="cURL with a link"
curl http://localhost:4000/v1/ocr \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "nace-parse-low",
    "document": {
      "type": "document_url",
      "document_url": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
    }
  }'
```

以 multipart 表單資料傳送本機檔案：

```bash showLineNumbers title="cURL with a file"
curl http://localhost:4000/v1/ocr \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "model=nace-parse-low" \
  -F "file=@invoice.pdf"
```

## 文件 {#documents}

檔名以 Nace 可讀取的副檔名結尾（例如 `.pdf`、`.docx`、`.xlsx` 或 `.png`）的公開 `https` 連結，會以連結形式傳送給 Nace。沒有副檔名的連結可以在 `document_name` 中指明檔案。其他所有內容，包括 data URI 與本機檔案，LiteLLM 都會上傳，並在呼叫結束時刪除上傳的檔案。圖片使用 `image_url` 文件類型，搭配圖片 URL 或 `data:image/...` URI。本機檔案使用共用的 `file` 文件類型，詳見 [OCR 頁面](../ocr#using-local-files)。

## 選項 {#options}

| 選項 | 說明 |
|--------|-------------|
| `pages` | 要解析的頁面索引（從零起算）。LiteLLM 會將其以從一開始計算的 `page_ranges` 傳送給 Nace。 |
| `page_ranges` | 從一開始計算的含括範圍，例如 `[{"start": 1, "end": 3}]`。請勿與 `pages` 併用。 |
| `output` | Nace 輸出設定，例如 `formats` 與 `table_format`。LiteLLM 一律要求附頁面標記的 markdown。 |
| `password` | 受保護文件的密碼。請在最上層傳入，因為 LiteLLM 會拒絕放在 `extra_body` 內的密碼。記錄回呼收到的密碼會被遮罩。 |
| `figures`、`diagrams`、`ocr`、`spreadsheet`、`chunking`、`quality`、`name`、`project_id` | Nace Parse 選項，原封不動傳遞。 |

模型名稱決定解析模式，文件決定來源，因此 `extra_body` 內的 `parse_mode`、`parser`、`source` 與 `corpus_sources` 會收到 400，放在最上層時 LiteLLM 則會忽略。`output` 請放在最上層，不要放在 `extra_body` 中。`include_image_base64` 與 `output.include_images` 為 true 時會收到 400，因為 Nace 僅以需要 Nace API 金鑰的連結形式回傳圖片，且圖片會隨工作一併刪除。在 SDK 中設定 `litellm.drop_params = True`，或在 proxy 設定檔的 `litellm_settings` 下設定 `drop_params: true`，即可捨棄這些參數並在不含圖片的情況下解析文件。

## 頁面與頁面範圍 {#pages-and-page-ranges}

`pages` 接受從零起算的索引。LiteLLM 會將其排序並去重、合併連續頁面，然後以從一開始計算的含括 `page_ranges` 傳送給 Nace。`page_ranges` 直接接受這些範圍，因此 `pages=[0, 1]` 與 `page_ranges=[{"start": 1, "end": 2}]` 選取的是相同頁面。

當結果依 Nace 的 `--- Page N ---` 標記拆分時，回傳的頁面會保留文件的頁碼。在一份三頁 PDF 上，`pages=[0, 2]` 回傳索引 0 與 2 的頁面，且 `usage_info.pages_processed` 為 2。當標記無法乾淨拆分時，即使指定了頁面選取，整個結果也會以索引 0 的單一頁面回傳；沒有 markdown 也沒有區塊的結果，其 `pages` 清單為空。

## 成本追蹤 {#cost-tracking}

LiteLLM 以模型的每頁價格計費 `usage_info.pages_processed`，因此六頁的 `nace/parse-low` 呼叫費用為 $0.021。proxy 會在 `x-litellm-response-cost` 標頭中回報該金額。

在 proxy 請求上傳送 `x-req-format: native`，即可取得 Nace 工作作為回應主體，而非 LiteLLM OCR 格式。在 SDK 中，傳入 `req_format="native"` 並以 `response.get_provider_native_response()` 讀取工作。其 `cost.total_usd` 是 Nace 記錄的費用。

## 限制 {#limits}

一次解析是一個非同步 Nace 工作。建立呼叫最多等待 60 秒，或當請求逾時較短時等待其一半時間，之後 LiteLLM 最多輪詢 120 秒（`AZURE_OPERATION_POLLING_TIMEOUT`，單位為秒）。執行時間更長的工作會回傳逾時錯誤，LiteLLM 會刪除該工作以取消它。Nace 不會對已取消的工作計費。

LiteLLM 會在呼叫結束時刪除工作與任何上傳的檔案。此清理為盡力而為：當 DELETE 失敗時，執行中的工作會繼續執行且 Nace 會對其計費，上傳的檔案會留在工作區，工作的檔案連結也會持續有效。成功刪除後，native 回應中指向其他工作檔案（例如轉換後的 PDF 或逐字稿）的連結將停止運作。

零保留（zero-retention）的 Nace 帳號僅在工作於建立呼叫的等待時間內完成時才保留結果。當較長的工作成功但沒有儲存結果時，LiteLLM 會回傳 400，提示提高逾時或解析較少頁面。在輪詢期限時仍在執行的工作則會回傳逾時錯誤。
