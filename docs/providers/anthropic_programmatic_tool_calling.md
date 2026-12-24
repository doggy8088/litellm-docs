---
title: "在 LiteLLM 中使用 Anthropic 程式化工具呼叫"
sidebar_label: "Anthropic 程式化工具呼叫"
description: "透過 LiteLLM 使用 Anthropic 程式化工具呼叫，讓 Claude 在容器中從程式碼呼叫您的工具，並搭配 allowed_callers 與 caller 欄位。"
---

# Anthropic 程式化工具呼叫 {#anthropic-programmatic-tool-calling}

程式化工具呼叫可讓 Claude 撰寫程式碼，在程式執行容器內以程式化方式呼叫您的工具，而不是在每次工具呼叫時都必須透過模型往返。這可降低多工具工作流程的延遲，並透過讓 Claude 在資料進入模型的 context window 之前先進行篩選或處理，來減少 token 消耗。

:::info
程式化工具呼叫需要 Anthropic 的程式執行工具（`code_execution_20260120`，不需要 beta 標頭）。Anthropic 要求程式化工具呼叫使用 `code_execution_20260120` 或更新版本。它可在 Anthropic API，以及託管於 Anthropic 基礎設施上的 Microsoft Foundry 部署上運作。請參閱[提供者支援](#provider-support)。
:::

## 模型相容性 {#model-compatibility}

程式化工具呼叫可用於 Anthropic 在其[程式化工具呼叫文件](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling)中列出的 Claude 模型。本頁範例使用 `{{anthropic}}` 搭配 `code_execution_20260120`。

## 快速開始 {#quick-start}

以下是一個簡單範例，Claude 會以程式化方式多次查詢資料庫並彙總結果：

```python
import litellm

response = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[
        {
            "role": "user",
            "content": "Query sales data for the West, East, and Central regions, then tell me which region had the highest revenue"
        }
    ],
    tools=[
        {
            "type": "code_execution_20260120",
            "name": "code_execution"
        },
        {
            "type": "function",
            "function": {
                "name": "query_database",
                "description": "Execute a SQL query against the sales database. Returns a list of rows as JSON objects.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "sql": {
                            "type": "string",
                            "description": "SQL query to execute"
                        }
                    },
                    "required": ["sql"]
                }
            },
            "allowed_callers": ["code_execution_20260120"]
        }
    ]
)

print(response)
```

## 運作方式 {#how-it-works}

當您將工具設定為可從程式執行中呼叫，而 Claude 決定使用該工具時：

1. Claude 會撰寫 Python 程式碼，將工具作為函式呼叫，可能包含多個工具呼叫以及前後處理邏輯
2. Claude 透過程式執行在沙箱容器中執行此程式碼
3. 當工具函式被呼叫時，程式執行會暫停，LiteLLM 會回傳包含 `caller` 欄位的工具呼叫
4. 您提供工具結果後，程式執行會繼續（中間結果不會載入 Claude 的 context window）
5. 當所有程式執行完成後，Claude 會接收最終輸出並繼續執行任務

這種方式特別適合：

- **大量資料處理**：在結果進入 Claude 的 context 之前先篩選或彙總工具結果
- **多步驟工作流程**：以串聯或迴圈方式呼叫工具，而不在工具呼叫之間重新取樣 Claude，以節省 token 與延遲
- **條件式邏輯**：根據中間工具結果做出決策

## `allowed_callers` 欄位 {#the-allowed_callers-field}

`allowed_callers` 欄位指定哪些 context 可以呼叫工具：

```python
{
    "type": "function",
    "function": {
        "name": "query_database",
        "description": "Execute a SQL query against the database",
        "parameters": {...}
    },
    "allowed_callers": ["code_execution_20260120"]
}
```

**可能的值：**

- `["direct"]` - 只有 Claude 可以直接呼叫此工具（若省略則為預設值）
- `["code_execution_20260120"]` - 僅能從程式執行內部呼叫
- `["direct", "code_execution_20260120"]` - 可直接呼叫，也可從程式執行中呼叫

:::tip
我們建議每個工具選擇 `["direct"]` 或 `["code_execution_20260120"]` 其一，而不是同時啟用兩者，因為這能讓 Claude 更清楚地知道如何最佳使用該工具。
:::

## 回應中的 `caller` 欄位 {#the-caller-field-in-responses}

`message.tool_calls` 中的每個項目都包含一個 `caller` 欄位，用來指出其呼叫方式：

**直接呼叫（傳統工具使用）：**

```python
{
    "id": "toolu_abc123",
    "type": "function",
    "function": {"name": "query_database", "arguments": "{\"sql\": \"<sql>\"}"},
    "caller": {"type": "direct"}
}
```

**程式化呼叫：**

```python
{
    "id": "toolu_xyz789",
    "type": "function",
    "function": {"name": "query_database", "arguments": "{\"sql\": \"<sql>\"}"},
    "caller": {
        "type": "code_execution_20260120",
        "tool_id": "srvtoolu_abc123"
    }
}
```

`tool_id` 參照發出該程式化呼叫的程式執行呼叫。該呼叫位於 `message.provider_specific_fields["server_tool_calls"]`。

## 容器生命週期 {#container-lifecycle}

程式化工具呼叫使用程式執行容器：

- **容器建立**：除非您重複使用現有容器，否則每個工作階段都會建立新的容器
- **到期**：容器會在建立後 30 天到期。約 5 分鐘沒有活動後，Anthropic 會為容器建立檢查點，而帶有其 ID 的請求會將它還原。
- **容器 ID**：傳遞 `container` 參數以重複使用現有容器
- **重用**：傳遞容器 ID 以在多次請求之間維持狀態

```python
# First request - creates a new container
response1 = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[{"role": "user", "content": "Query the database"}],
    tools=[...]
)

# Get the container ID from the response
container = (response1.choices[0].message.provider_specific_fields or {}).get("container") or {}
container_id = container.get("id")

# Second request - reuse the same container
response2 = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[...],
    tools=[...],
    container=container_id  # Reuse container
)
```

:::warning
當 Claude 的程式碼呼叫您的工具時，該呼叫會在程式碼本身內於約 4 分鐘後逾時（計時器自程式碼發出呼叫時開始），Claude 可能會重試。您需要在該 4 分鐘逾時前傳送工具結果。暫停回應上的 `expires_at` 時間戳會在該逾時之後，因此它不是您的期限。
:::

## 範例工作流程 {#example-workflow}

### 步驟 1：初始請求 {#step-1-initial-request}

```python
import json

import litellm

tools = [
    {
        "type": "code_execution_20260120",
        "name": "code_execution"
    },
    {
        "type": "function",
        "function": {
            "name": "query_database",
            "description": "Run a SQLite query against the sales database. The purchases table has customer_id, amount, and purchased_at (YYYY-MM-DD). Returns a list of rows as JSON objects.",
            "parameters": {
                "type": "object",
                "properties": {
                    "sql": {"type": "string", "description": "SQL query to execute"}
                },
                "required": ["sql"]
            }
        },
        "allowed_callers": ["code_execution_20260120"]
    }
]
messages = [{
    "role": "user",
    "content": "Query customer purchase history from the last quarter and identify our top 5 customers by revenue"
}]

response = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=messages,
    tools=tools
)
```

### 步驟 2：含工具呼叫的 API 回應 {#step-2-api-response-with-tool-call}

Claude 會撰寫呼叫您工具的程式碼。LiteLLM 接著會在 `message.tool_calls` 中回傳對您工具的呼叫，其中 `caller` 指向發出該呼叫的程式執行呼叫。Claude 自己的程式執行呼叫是由 Anthropic 執行的伺服器呼叫，因此不在 `tool_calls` 中。它位於 `message.provider_specific_fields["server_tool_calls"]`，與執行程式碼的 `container` 並列：

```python
{
    "role": "assistant",
    "content": None,
    "tool_calls": [
        {
            "id": "toolu_def456",
            "type": "function",
            "function": {
                "name": "query_database",
                "arguments": "{\"sql\": \"<sql>\"}"
            },
            "caller": {
                "type": "code_execution_20260120",
                "tool_id": "srvtoolu_abc123"
            }
        }
    ],
    "provider_specific_fields": {
        "server_tool_calls": [
            {
                "id": "srvtoolu_abc123",
                "type": "function",
                "function": {
                    "name": "code_execution",
                    "arguments": "{\"code\": \"results = await query_database({\\\"sql\\\": \\\"<sql>\\\"})\\n...\"}"
                },
                "caller": {"type": "direct"}
            }
        ],
        "container": {
            "id": "container_abc123",
            "expires_at": "2026-01-01T00:04:30Z"
        }
    }
}
```

當 Claude 的程式碼仍在等待您的工具時，`finish_reason` 為 `"tool_calls"`。

### 步驟 3：提供工具結果 {#step-3-provide-tool-result}

將助理訊息依 LiteLLM 回傳的原樣附加，接著為每個工具呼叫附加一則 `tool` 訊息，並帶著容器 ID 傳送下一個請求。LiteLLM 會從該訊息將 Claude 的程式執行呼叫傳回 Anthropic，因此不要從 `content` 與 `tool_calls` 重建助理訊息。重複此流程，直到 Claude 停止呼叫您的工具：

```python
import sqlite3

# Sample data so the example runs. Replace run_query with a call to your database.
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE purchases (customer_id TEXT, amount REAL, purchased_at TEXT);
INSERT INTO purchases VALUES
    ('C1', 30000, date('now', '-10 days')),
    ('C1', 15000, date('now', '-50 days')),
    ('C2', 38000, date('now', '-40 days')),
    ('C3', 32000, date('now', '-70 days')),
    ('C4', 28500, date('now', '-20 days')),
    ('C5', 24000, date('now', '-85 days')),
    ('C6', 18000, date('now', '-30 days')),
    ('C7', 60000, date('now', '-200 days'));
""")


def run_query(sql):
    try:
        cursor = db.execute(sql)
    except sqlite3.Error as error:
        return json.dumps({"error": str(error)})
    columns = [column[0] for column in cursor.description or []]
    return json.dumps([dict(zip(columns, row)) for row in cursor.fetchall()])


while response.choices[0].finish_reason == "tool_calls":
    message = response.choices[0].message
    messages.append(message)
    for tool_call in message.tool_calls:
        sql = json.loads(tool_call.function.arguments)["sql"]
        messages.append({
            "role": "tool",
            "tool_call_id": tool_call.id,
            "content": run_query(sql)
        })

    container = (message.provider_specific_fields or {}).get("container") or {}
    response = litellm.completion(
        model="anthropic/{{anthropic}}",
        messages=messages,
        tools=tools,
        container=container.get("id")
    )
```

Anthropic 在 Claude 的程式碼等待您的工具期間需要容器 ID。若您未提供 `container`，LiteLLM 會傳送您附加訊息中的那一個。容器只能在建立它的帳戶上運作，因此若您有一個將 Claude 分散到多個帳戶的 proxy 模型群組，您需要使用[工作階段親和性](../routing#session-affinity-sticky-sessions)讓每段對話保持在單一部署上，並在該對話的每個請求中傳送相同的 `x-litellm-session-id` 標頭。

<SinceVersion v="1.117.0" /> 較舊版本會使此迴圈失敗。自 1.110.0 起，迴圈中的第二次後續請求會回傳 400，指出 `code_execution tool use with id srvtoolu_... was found without a corresponding code_execution_tool_result block`。在 1.110.0 之前，Claude 的程式執行呼叫也在 `message.tool_calls` 中，因此迴圈會將其程式碼讀作查詢，並在第一次迭代時失敗。

### 步驟 4：最終回應 {#step-4-final-response}

程式執行完成後，Claude 會提供最終回應。文字位於 `message.content`。每個回覆的 `message.provider_specific_fields["tool_results"]` 會包含自上次請求以來已完成的程式執行輸出。若要查看 Claude 的程式碼印出的所有內容，您需要收集迴圈中每個回覆的 `tool_results`：

```python
{
    "role": "assistant",
    "content": "I've analyzed the purchase history from last quarter. Your top 5 customers generated $167,500 in total revenue...",
    "tool_calls": None,
    "provider_specific_fields": {
        "tool_results": [
            {
                "type": "code_execution_tool_result",
                "tool_use_id": "srvtoolu_abc123",
                "content": {
                    "type": "code_execution_result",
                    "stdout": "Top 5 customers by revenue:\n1. Customer C1: $45,000\n...",
                    "stderr": "",
                    "return_code": 0
                }
            }
        ],
        "container": {
            "id": "container_abc123",
            "expires_at": "2026-01-01T00:09:30Z"
        }
    }
}
```

若要提出後續問題，請將此訊息依 LiteLLM 回傳的原樣附加（接著附加您的新 `user` 訊息）。LiteLLM 會將程式執行輸出隨之傳回，因此 Claude 仍能看到其程式碼印出的內容。

### 伺服器呼叫的位置 {#where-server-calls-live}

在 `/v1/chat/completions` 與 `litellm.completion` 上，程式執行呼叫位於 `message.provider_specific_fields["server_tool_calls"]`，輸出位於 `message.provider_specific_fields["tool_results"]`，容器位於 `message.provider_specific_fields["container"]`。只有對您自己工具的呼叫位於 `message.tool_calls`。<SinceVersion v="1.110.0" /> 在 1.110.0 之前，程式執行呼叫也在 `message.tool_calls` 中。

在 `/v1/responses` 與 `litellm.responses` 上，LiteLLM 完全不會回傳 Claude 的程式執行呼叫，且 `function_call` 項目沒有 `caller`。在支援此功能之前，程式化工具呼叫應使用 `/v1/chat/completions`。

### 使用 LiteLLM Proxy {#using-the-litellm-proxy}

相同的迴圈可透過 proxy 的 `/v1/chat/completions` 運作。使用以下設定：

```yaml
model_list:
  - model_name: claude
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
```

依步驟 1 定義 `tools` 與 `messages`，並依步驟 3 定義 `db` 與 `run_query`（不包含步驟 1 的 `litellm` 匯入與 `litellm.completion` 呼叫）。接著使用 OpenAI SDK（它沒有 `container` 引數），並在 `extra_body` 中傳遞容器 ID：

```python
import json
import os

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000", api_key=os.environ["LITELLM_API_KEY"])

response = client.chat.completions.create(model="claude", messages=messages, tools=tools)
while response.choices[0].finish_reason == "tool_calls":
    message = response.choices[0].message
    messages.append(message)
    for tool_call in message.tool_calls:
        sql = json.loads(tool_call.function.arguments)["sql"]
        messages.append({
            "role": "tool",
            "tool_call_id": tool_call.id,
            "content": run_query(sql)
        })

    container = (getattr(message, "provider_specific_fields", None) or {}).get("container") or {}
    response = client.chat.completions.create(
        model="claude",
        messages=messages,
        tools=tools,
        extra_body={"container": container.get("id")}
    )
```

附加 SDK 回傳的訊息物件（如步驟 3），讓 proxy 能取回 Claude 的程式執行呼叫。

## 進階模式 {#advanced-patterns}

### 透過迴圈進行批次處理 {#batch-processing-with-loops}

Claude 可以撰寫程式碼高效率處理多個項目：

```python
# Claude writes code like this:
regions = ["West", "East", "Central", "North", "South"]
results = {}
for region in regions:
    data = await query_database(f"SELECT SUM(revenue) FROM sales WHERE region='{region}'")
    results[region] = data[0]["total"]

top_region = max(results.items(), key=lambda x: x[1])
print(f"Top region: {top_region[0]} with ${top_region[1]:,}")
```

此模式：
- 將模型往返次數從 N 次（每個區域一次）降為 1 次
- 在將大型結果集回傳給 Claude 之前，以程式化方式處理
- 只回傳彙總結論以節省 token

### 提早終止 {#early-termination}

Claude 可以在達成成功條件後立即停止處理：

```python
endpoints = ["us-east", "eu-west", "apac"]
for endpoint in endpoints:
    status = await check_health(endpoint)
    if status == "healthy":
        print(f"Found healthy endpoint: {endpoint}")
        break  # Stop early
```

### 資料篩選 {#data-filtering}

```python
logs = await fetch_logs(server_id)
errors = [log for log in logs if "ERROR" in log]
print(f"Found {len(errors)} errors")
for error in errors[-10:]:  # Only return last 10 errors
    print(error)
```

## 最佳做法 {#best-practices}

### 工具設計 {#tool-design}

- **提供詳細的輸出說明**：由於 Claude 會在程式中反序列化工具結果，請清楚說明格式（JSON 結構、欄位型別等）
- **回傳結構化資料**：JSON 或其他易於解析的格式最適合用於程式化處理
- **保持回應簡潔**：只回傳必要資料，以將處理負擔降到最低

### 何時使用程式化呼叫 {#when-to-use-programmatic-calling}

**適合的使用案例：**

- 處理大型資料集且只需要彙總或摘要
- 具有 3 次以上相依工具呼叫的多步驟工作流程
- 需要對工具結果進行篩選、排序或轉換的操作
- 中間資料不應影響 Claude 推理的任務
- 跨多個項目的平行操作（例如檢查 50 個端點）

**較不理想的使用案例：**

- 只有單次工具呼叫且回應簡單
- 需要立即使用者回饋的工具
- 非常快速的操作，若加入程式執行額外負擔，效益將被抵銷

## Token 效率 {#token-efficiency}

程式化工具呼叫可大幅降低 token 消耗：

- **來自程式化呼叫的工具結果不會加入 Claude 的 context** - 只有最終程式輸出會加入
- **中間處理由程式完成** - 篩選、彙總等不會消耗模型 token
- **在一次程式執行中進行多次工具呼叫** - 與分開的模型回合相比可降低負擔

例如，直接呼叫 10 個工具所使用的 token，約為以程式化方式呼叫並回傳摘要的 10 倍。

## 提供者支援 {#provider-support}

LiteLLM 支援以下與 Anthropic 相容的提供者上的程式化工具呼叫：

- **標準 Anthropic API** (`anthropic/{{anthropic}}`) ✅
- **Microsoft Foundry** (`azure_ai/{{anthropic}}`) ✅，部署須託管於 Anthropic 基礎設施上（模型版本 1）。託管於 Azure 的部署會回傳 `code_execution not supported in your workspace.`
- **Amazon Bedrock** (`bedrock/invoke/anthropic.{{anthropic}}`) ❌ 不支援，因為 Bedrock 會拒絕程式執行工具
- **Google Cloud Vertex AI** (`vertex_ai/{{anthropic}}`) ❌ 不支援

## 限制 {#limitations}

### 功能不相容 {#feature-incompatibilities}

- **結構化輸出**：具有 `strict: true` 的工具不支援程式化呼叫
- **工具選擇**：您無法透過 `tool_choice` 強制對特定工具進行程式化呼叫
- **平行工具使用**：`disable_parallel_tool_use: true` 不支援程式化呼叫

### 工具限制 {#tool-restrictions}

目前下列工具無法以程式化方式呼叫：

- 網頁搜尋
- 網頁擷取
- MCP 連接器提供的工具

## 疑難排解 {#troubleshooting}

### 常見問題 {#common-issues}

**「Tool not allowed」錯誤**

- 確認您的工具定義包含 `"allowed_callers": ["code_execution_20260120"]`
- 檢查您的模型是否支援程式化工具呼叫（請參閱[模型相容性](#model-compatibility)）

**工具呼叫逾時**

- 在 Claude 的程式碼呼叫工具後約 4 分鐘內傳送您的工具結果
- 考慮實作更快的工具執行

**回覆在 Claude 回答前結束**

- 當 Claude 的程式碼執行時間很長時，Anthropic 可以暫停該回合。LiteLLM 會回傳 `finish_reason` `"length"`，並將 `message.provider_specific_fields["stop_reason"]` 設為 `"pause_turn"`，因此步驟 3 的迴圈會在暫停的回覆處結束。
- 若要讓 Claude 完成，請附加被暫停的訊息，並以相同的 `tools` 與 `container` 重新傳送請求，且其後不要附加 user 訊息。LiteLLM 會讓該請求結束於 Claude 未完成的程式執行，因此 Anthropic 會從中斷處繼續。

**Microsoft Foundry 上的 `code_execution not supported in your workspace.`**

- 該部署託管於 Azure，而 Azure 不提供程式執行
- 以模型版本 1 重新部署模型，託管於 Anthropic 基礎設施上，並將 `azure_ai/` 指向該部署

## 相關功能 {#related-features}

- [Anthropic 工具搜尋](./anthropic_tool_search.md) - 依需求動態探索並載入工具
- [Anthropic 提供者](./anthropic.md) - Anthropic 提供者一般文件
