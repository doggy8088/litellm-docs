---
title: "使用 LiteLLM 搭配 Seltz Search API：Python 與閘道"
sidebar_label: "Seltz Search"
description: "將 Seltz 網路搜尋加入 LiteLLM：在 Python SDK 中呼叫 search()，或在 AI 閘道上呼叫 /v1/search，並可使用範圍、層級與網域篩選條件。"
---

# Seltz Search {#seltz-search}

<SinceVersion v="1.114.0" />

[Seltz](https://seltz.ai?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace) 是專為 AI 代理程式設計的網路搜尋 API。它可透過 Python SDK 中的單一 `search()` 呼叫，以及 AI 閘道上的 `/v1/search` 端點使用。

**取得 API 金鑰：** [https://console.seltz.ai/api-keys?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace](https://console.seltz.ai/api-keys?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace)

LiteLLM 會傳送 `POST https://api.seltz.ai/v1/search`。請設定 `SELTZ_API_KEY` 或傳入 `api_key`。金鑰會放在 `x-api-key` 標頭中。請參閱 [Seltz Search API](https://docs.seltz.ai/api-reference/search?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace)。

預設主機為 `https://api.seltz.ai`。`api_base` 可在 SDK 呼叫或代理程式搜尋工具上設定，或設定 `SELTZ_API_BASE` 以使用不同的主機。`/v1/search` 只會附加一次。已以 `/v1` 或 `/v1/search` 結尾的基礎位址會走相同的路由。請搭配呼叫者自行選定的 `api_base` 傳入 `api_key`。`SELTZ_API_KEY` 中的金鑰不會傳送至該主機。當呼叫省略 `api_base` 時，會使用搭配 `SELTZ_API_BASE` 的 `SELTZ_API_KEY`。

## LiteLLM Python SDK {#litellm-python-sdk}

```python showLineNumbers title="Seltz Search"
import os
from litellm import search

os.environ["SELTZ_API_KEY"] = "..."

response = search(
    query="latest AI developments",
    search_provider="seltz",
    max_results=5
)
```

## LiteLLM AI 閘道 {#litellm-ai-gateway}

### 1. 設定 config.yaml {#1-setup-configyaml}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

search_tools:
  - search_tool_name: seltz-search
    litellm_params:
      search_provider: seltz
      api_key: os.environ/SELTZ_API_KEY
```

### 2. 啟動代理程式 {#2-start-the-proxy}

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. 測試搜尋端點 {#3-test-the-search-endpoint}

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/seltz-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "latest AI developments",
    "max_results": 5
  }'
```

## 參數 {#parameters}

| LiteLLM 參數 | Seltz 請求 |
| --- | --- |
| `query` | `query`。查詢清單會以空格連接 |
| `max_results` | `max_results` |
| `search_domain_filter` | `include_domains`。同一呼叫中的原生 `include_domains` 會取代它傳送 |
| `country` | Seltz 沒有國家篩選條件，因此呼叫會回傳 400。開啟 [`drop_params`](/docs/completion/drop_params) 時，`country` 會被捨棄 |
| `max_tokens_per_page` | `fields.content.max_characters_per_result`，以每個權杖 4 個字元計算，並維持在 Seltz 的 100 至 1,000,000 範圍內。未設定時為 1,024 個權杖。以文字寫成的整數（例如來自 `os.environ/` 的值）會讀取為該整數。任何其他非整數的值（例如 `true` 或 `512.5`）會回傳 400。若原生 `fields` 會回傳頁面文字，除非其 `content` 已自行設定 `max_characters_per_result`，否則仍會維持在此上限內。 |

`scope`、`tier`、`exclude_domains`、`from_date`、`to_date`、`fields` 與 `include_domains` 都會直接傳遞。`tier` 會原樣傳遞。Seltz 會比對該名稱（忽略大小寫與前後空白），並依該名稱選擇價格。請參閱 [Seltz 定價](https://docs.seltz.ai/pricing?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace)。

`scope` 會限制語料庫。值為 `web`（測試版）、`news`、`wikipedia`、`people`、`companies` 與 `financial-reports`。省略 `scope` 時，會搜尋 Seltz 的預設範圍。不存在的範圍，或金鑰無法存取的範圍，會回傳 404。`tier` 為 `base` 或 `pro`。省略 `tier` 時會選用 `pro`。`base` 會回傳第一階段排序，`pro` 會再增加一個排序階段。Seltz 會拒絕除此二者以外的任何層級名稱。`exclude_domains` 會排除來自這些網域的結果。`from_date` 與 `to_date` 會保留在該時間點當日或之後、以及當日或之前發佈的文件（日期、UTC 日期時間，或 `now-7d` 這類偏移值）。`fields` 會選取 `content`、`snippets` 與 `properties`。`content` 與 `snippets` 接受 `true`、`false` 或選項物件，`null` 表示未設定。`properties` 除非為 `false` 或空陣列，否則都會回傳。

```python showLineNumbers title="Seltz Search with Provider-specific Parameters"
import os
from litellm import search

os.environ["SELTZ_API_KEY"] = "..."

response = search(
    query=["latest", "AI developments"],
    search_provider="seltz",
    max_results=5,
    search_domain_filter=["example.com"],
    scope="news",
    tier="base",
    exclude_domains=["spam.example"],
    from_date="now-7d",
    to_date="2025-10-28",
    fields={"snippets": True}
)
```

該呼叫會將 `query` 轉為 `"latest AI developments"`，並將 `search_domain_filter` 轉為 `include_domains`。`tier` 仍為 `"base"`。

## 回應 {#response}

Seltz 文件沒有標題，因此 `title` 為頁面 URL。當 Seltz 回傳段落時，`snippet` 為包含換行符號的段落文字，且 `content` 仍保留在結果中。否則 `content` 會成為 `snippet`。頁面文字與段落不會重複傳送。`published_date` 會複製到 `date`，若 Seltz 沒有該頁面的日期，`date` 為 null。`properties` 若由 Seltz 回傳，會保留在結果中，`request_id` 會保留在回應中。其他文件與回應欄位都會保留。若承載中也包含這些鍵，`title`、`url`、`snippet`、`date`、`object` 與 `results` 會保留這些對映後的值。`last_updated` 為 null。

```json title="Seltz search response"
{
  "object": "search",
  "request_id": "req-1",
  "results": [
    {
      "title": "https://example.com/filing",
      "url": "https://example.com/filing",
      "snippet": "Revenue grew.",
      "date": "2025-10-28T00:00:00Z",
      "last_updated": null,
      "content": "Revenue grew 12% on strong demand for the new line.",
      "properties": {"company": {"name": "Example"}}
    }
  ]
}
```

### 結果大小 {#result-size}

若未設定 `max_tokens_per_page`，LiteLLM 最多會向 Seltz 要求每個結果 4,096 個字元的頁面文字（即[搜尋 API](/docs/search)文件所記載的預設值 1,024 個權杖），而該文字會成為 `snippet`。十個結果仍可能透過[網路搜尋攔截](/docs/integrations/websearch_interception)，為模型的上下文增加約 41,000 個字元。您仍可在搜尋工具上設定 `max_tokens_per_page`，以傳送較少或較多的文字（上限為 Seltz 的 1,000,000 字元限制）。回傳頁面文字的原生 `fields` 會遵守該上限，除非其 `content` 已自行設定 `max_characters_per_result`。

```yaml showLineNumbers title="config.yaml"
search_tools:
  - search_tool_name: seltz-search
    litellm_params:
      search_provider: seltz
      api_key: os.environ/SELTZ_API_KEY
      max_tokens_per_page: 512
```

設定 `max_tokens_per_page: 512` 後，每個結果最多有 2,048 個字元的頁面文字。`fields: {"snippets": true}` 只會回傳每個頁面中最佳的段落。

## 成本 {#cost}

LiteLLM 會依[模型成本對照表](/docs/proxy/model_cost_map)為每次 Seltz 搜尋計價。[Seltz 列出](https://docs.seltz.ai/pricing?utm_source=litellm&utm_medium=integration&utm_campaign=marketplace) Pro 每 1,000 次搜尋 5 美元，Base 每 1,000 次搜尋 3 美元。省略 `tier`（即為 Pro）時，該次搜尋為 0.005 美元。`tier` 為 `base` 時為 0.003 美元。

| `tier` | 成本對照表項目 | 每次搜尋價格 |
| --- | --- | --- |
| 已省略 | `seltz/search` | $0.005 |
| `pro` | `seltz/search-pro` | $0.005 |
| `base` | `seltz/search-base` | $0.003 |

`BASE` 與 ` Base ` 會使用 `seltz/search-base`。請求仍會原樣傳送層級字串。除 `base` 或 `pro` 以外的層級名稱會以 `seltz/search` 計價。Seltz 會拒絕該層級名稱。相同的計價方式適用於 SDK、代理程式上的每個 `/search` 路由，以及代理程式為[網路搜尋攔截](/docs/integrations/websearch_interception)執行的網路搜尋。

若要以您自己的費率計費，請依 [自訂每次查詢計價](/docs/search#custom-per-query-pricing)，在搜尋工具上設定 `input_cost_per_query`。您以 `litellm.register_model` 為 `seltz/search` 註冊的價格，會繼續適用於分層搜尋，直到您也註冊該層級的項目（例如 `seltz/search-base`）。
