---
title: 預算超支錯誤
description: 說明呼叫端在 LiteLLM 預算用完時會收到什麼、如何變更狀態碼，以及用戶端如何區分預算拒絕與提供者錯誤。
---

# 預算超支錯誤 {#budget-exceeded-errors}

{/* keep-version-note */}

當請求遇到已經用完的預算時，LiteLLM 會在呼叫提供者之前拒絕它。錯誤的類型為 `budget_exceeded`，預設回傳 HTTP 422，其訊息會指明用完的範圍，並附上目前支出與上限。請求完全不會到達提供者，因此這次拒絕不花任何費用。

`litellm_settings.budget_exceeded_status_code` 可以變更狀態，例如改為 429，以配合針對舊版撰寫的用戶端。少數預算的失敗方式不同。代理程式工作階段預算會回傳 429 速率限制錯誤，在 `config.yaml` 中宣告的標籤預算會失敗為路由錯誤，而具有預算備援的逐模型預算則會重新路由請求，而非讓它失敗。

## 適用時機 {#when-to-use-it}

當您針對代理撰寫用戶端程式碼時，請閱讀本頁。預算拒絕在預算重設或有人提高預算之前，重試都不會成功，因此用戶端應該停下來，呈現訊息，並引導使用者去找擁有該預算的人；提供者的 5xx 或速率限制則值得重試。儀表板與警示可以依 `error.type` 把預算拒絕與其他失敗分開。

只有在現有用戶端依賴特定狀態碼時才變更狀態碼，例如針對回傳 429 的版本撰寫的程式碼。若要讓超支金鑰以降低的速度繼續運作，而非拒絕它，請使用[節流](./budget_throttling.md)。若要改為重新路由達到上限的模型，請使用[預算備援](./budget_fallbacks.md)。

## 支援的範圍 {#supported-scopes}

「支援」表示該範圍的拒絕是 `budget_exceeded` 錯誤，其狀態會遵循 `budget_exceeded_status_code`。最後一欄是錯誤訊息的開頭。

| 範圍 | 是否支援 | 如何設定 |
| --- | --- | --- |
| 整體代理 | 是 | `Budget has been exceeded! Current cost: <spend>, Max budget: <cap>` |
| 組織 | 是 | `Budget has been exceeded! Organization=<organization_id>` |
| 團隊 | 是 | `Budget has been exceeded! Team=<team_id>`，或 `ExceededBudget: Team=<team_id> over 1d budget.`（適用於 `budget_limits` 週期） |
| 團隊成員 | 是 | `Budget has been exceeded! User=<user_id> in Team=<team_id>`，或 `Budget has been exceeded! TeamMember=<user_id>:<team_id>` |
| 專案 | 是 | `Budget has been exceeded! Project=<project_id>` |
| 虛擬金鑰 | 是 | `Budget has been exceeded! Key=<key_alias> (sk-...abcd)`，或 `ExceededBudget: Key over 1d budget.`（適用於 `budget_limits` 週期） |
| 內部使用者 | 是 | `ExceededBudget: User=<user_id> over budget.`，或 `over 1d budget.`（適用於 `budget_limits` 週期） |
| 客戶 | 是 | `ExceededBudget: End User=<customer_id> over budget.`（適用於舊版終端使用者），以及 `ExceededBudget: customer_org=<id> over budget.`（搭配 `customer_team` 或 `customer_member`，適用於客戶管理） |
| 標籤 | 是 | `Budget has been exceeded! Tag=<tag>`（適用於以 `/tag/new` 建立的標籤）。`litellm_settings.tag_budget_config` 中的標籤會改為失敗為路由錯誤，說明如下 |
| 模型存取群組 | 是 | `Budget has been exceeded! Model access group=<group>` |
| AI 工具 | 是 | `Budget exceeded for AI tool <tool> for team`，或 `Budget exceeded for AI tool <tool>.`（適用於團隊成員的工具預算） |
| 代理程式工作階段 | 否 | 一律是 429 速率限制錯誤，類型為 `throttling_error`，說明如下 |

每則 `Budget has been exceeded!` 訊息接著都會寫上 `Current cost: <spend>, Max budget: <cap>`，每則 `ExceededBudget:` 訊息都會給出支出與上限，客戶管理的預算週期除外。客戶管理訊息的結尾會說明呼叫端接下來可以怎麼做：等待重設，或請求臨時提高額度。

## 使用方式 {#how-to-use-it}

### 讀取錯誤 {#read-the-error}

在 `/v1/chat/completions`、`/v1/responses`、`/v1/embeddings` 以及其他 OpenAI 格式的路由上，回應主體會有常見的頂層 `error` 物件：

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=analytics-team (sk-...W8TA) Current cost: 0.06, Max budget: 0.05",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

`error.type` 一律是 `budget_exceeded`，`error.code` 會以字串重複 HTTP 狀態。`budget_limits` 週期會指明週期名稱，並把金額格式化為美元：

```json
{
  "error": {
    "message": "ExceededBudget: Team=team-research over 1mo budget. Spend=$1000.4200, Limit=$1000.00",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

當數個並行請求競逐預算的最後剩餘額度時，落敗的請求會在 LiteLLM 為其保留費用期間遭到拒絕，其訊息會依類型與 ID 指明範圍，例如 `Budget has been exceeded! Team=team-research Current cost: 10.2, Max budget: 10.0`。開啟 [fail-closed 強制執行](./fail_closed_budgets.md) 時，預估費用不符剩餘預算的請求會以相同方式遭到拒絕，訊息中會加上 `Estimated request cost`。

### Anthropic Messages 路由 {#anthropic-messages-routes}

`/v1/messages` 與其他 Anthropic Messages 路由會回傳 Anthropic 的錯誤格式。`error.type` 存放 Anthropic 針對該狀態的類型，422 時為 `invalid_request_error`，LiteLLM 的類型則移至 `error.litellm_error_type`：

```json
{
  "type": "error",
  "error": {
    "type": "invalid_request_error",
    "message": "Budget has been exceeded! Key=zero-budget (sk-...PO3g) Current cost: 0.0, Max budget: 0.0",
    "litellm_error_type": "budget_exceeded"
  },
  "request_id": "req-docs-check-1"
}
```

由防護欄加到請求上的標籤預算會在稍後、於 Messages 處理常式內檢查，因此該次拒絕的 `error.type` 會設為 `api_error`，且沒有 `error.litellm_error_type`。請參閱[Anthropic Messages 路由上的錯誤](./error_reference.md#errors-on-the-anthropic-messages-routes)。

### 變更狀態碼 {#change-the-status-code}

預設狀態為 422，因為 OpenAI 與 Anthropic SDK 會自行重試 429，而預算用完後重試也無濟於事。較舊的版本會回傳 429。請在 `litellm_settings` 下設定 `budget_exceeded_status_code`，以回傳其他狀態，例如設定為 429 以保留舊行為。 <SinceVersion v="1.104.0" />

```yaml title="config.yaml"
litellm_settings:
  budget_exceeded_status_code: 429
```

此設定會變更每個 `budget_exceeded` 錯誤的狀態，包括逐模型預算拒絕與保留時的拒絕，`error.code` 也會跟著改變。`error.type` 仍維持 `budget_exceeded`。它不會變更代理程式工作階段預算，或在設定中宣告的標籤預算，它們各自有自己的 429。

### 區分預算錯誤與提供者錯誤 {#tell-a-budget-error-from-a-provider-error}

請在 OpenAI 格式的路由上讀取 `error.type`，在 Anthropic Messages 路由上讀取 `error.litellm_error_type`。`budget_exceeded` 表示 LiteLLM 自行拒絕了請求，且未呼叫任何提供者。只看狀態並不足夠，因為提供者也可能回傳 422；設定 `budget_exceeded_status_code: 429` 時，預算拒絕會與每個速率限制共用同一狀態。另外還有兩個跡象指向預算拒絕：其訊息不會指明任何提供者例外，例如 `OpenAIException`，且不會帶有 `retry-after` 標頭，而 LiteLLM 的 TPM 與 RPM 限制會傳送此標頭。請參閱[是閘道還是提供者的問題？](./error_reference.md#is-it-the-gateway-or-the-provider)。

使用 OpenAI Python SDK 時，錯誤物件會直接提供類型：

```python
import openai

client = openai.OpenAI(base_url="http://0.0.0.0:4000", api_key="sk-...")

try:
    client.chat.completions.create(
        model="{{openai_small}}",
        messages=[{"role": "user", "content": "hello"}],
    )
except openai.APIStatusError as e:
    if e.type == "budget_exceeded":
        print(f"Budget exhausted, not retrying: {e.message}")
    else:
        raise
```

`/key/info` 會回傳金鑰的 `spend`、`max_budget` 與 `budget_reset_at`，告訴呼叫端金鑰預算何時會重設。其他範圍請使用對應的資訊端點，例如 `/team/info` 或 `/user/info`。

### 在支出用完前監看 {#watch-spend-before-it-runs-out}

OpenAI 格式路由上的成功回應，在金鑰具有 `max_budget` 時會帶有 `x-litellm-key-max-budget`，以及包含本次回應在內的金鑰支出 `x-litellm-key-spend`，與本次回應的費用 `x-litellm-response-cost`。用戶端可以比較前兩者，在金鑰遭到拒絕前放慢速度或發出警告。若有多個 worker，`x-litellm-key-spend` 可能落後於其他 worker 剛記錄的支出，因此請以 `/key/info` 作為權威值。`budget_exceeded` 拒絕是在 LiteLLM 驗證請求時引發的，因此不會帶有這些標頭。請參閱[回應標頭](./response_headers.md)。

### 失敗方式不同的預算 {#budgets-that-fail-differently}

代理程式工作階段超過其 `max_budget_per_session` 時，會在呼叫前檢查中收到 429 速率限制錯誤。它不遵循 `budget_exceeded_status_code`，且不會帶有 `retry-after` 標頭：

```json
{
  "error": {
    "message": "Session budget exceeded for session sess-1234. Current spend: $5.0213, max_budget_per_session: $5.00.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

工作階段會維持封鎖，直到其支出計數器到期，預設為首次扣費後一小時。請參閱[代理程式迭代預算](../a2a_iteration_budgets.md)。

`litellm_settings.tag_budget_config` 中的標籤由路由器強制執行，標籤超支後會捨棄每個部署。請求會以 429 失敗，其 `error.type` 不是 `budget_exceeded`，訊息開頭為路由前綴並指明標籤：

```text
No deployments available - crossed budget: Exceeded budget for tag='batch-jobs', tag_spend=50.12, tag_budget_limit=50.0
```

具有[逐模型預算](./per_model_budgets.md)，且對達到上限的模型設有[預算備援](./budget_fallbacks.md)的金鑰，會把請求重新路由至第一個仍在預算內的備援模型，呼叫端會收到該模型的正常回應。沒有備援，或每個備援也都超支時，請求會以 `budget_exceeded` 失敗，訊息例如 `LiteLLM Virtual Key: <hashed key>, key_alias: <key_alias>, exceeded budget for model=<model>`。

開啟 [fail-closed 強制執行](./fail_closed_budgets.md) 時，支出無法驗證的請求會回傳 503，訊息中帶有 `Budget enforcement unavailable`。這表示 Redis 或資料庫發生中斷，而非預算已用完，因此請以退避方式重試。

## 相關內容 {#related}

請參閱[錯誤參考](./error_reference.md)，了解每種閘道錯誤類型與狀態；參閱[節流超支金鑰](./budget_throttling.md)，了解如何讓金鑰變慢而非拒絕它；參閱[預算與支出上限](./budgets.md)，了解如何設定預算本身。
