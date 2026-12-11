---
title: 預算超額錯誤
description: 當 LiteLLM 預算用完時，呼叫者收到的 HTTP 422 budget_exceeded 錯誤、它在 Anthropic 路由上的形式，以及如何變更其狀態碼。
---

# 預算超額錯誤 {#budget-exceeded-errors}

<SinceVersion v="1.104.0" />

當受預算控管的請求遇到已用完的預算時，LiteLLM 會在呼叫提供者之前拒絕它，預設回傳 HTTP 422 與錯誤類型 `budget_exceeded`。Proxy 管理員可以在 `config.yaml` 中變更狀態碼。有些請求會略過預算檢查，例如呼叫 [定價為 $0 的模型](./free_model_budgets.md)、MCP 工具清單與影片狀態檢查，而 [受節流的金鑰](./budget_throttling.md) 超過自己的上限後仍會以降低的限制繼續服務。

## 運作方式 {#how-it-works}

LiteLLM 在驗證請求時，會檢查適用於該請求的每一項預算。接著，它會 [預留請求的預估成本](./budget_reservation.md) 並計入會保留額度的預算；這是第一次檢查的子集，可能拒絕因並行請求而被推過上限的請求。第一項已用完的預算會拒絕請求，而且不會呼叫任何提供者，因此拒絕本身不產生費用。訊息會指出該範圍及其花費與上限，例如 `Key=<key_alias> (sk-...abcd)`、`Team=<team_id>`、`User=<user_id> in Team=<team_id>` 或 `Organization=<organization_id>`。[預算時間窗](./budget_windows.md) 則會指出該時間窗，例如 `ExceededBudget: Team=<team_id> over 1d budget.`。

在 OpenAI 形式的路由上，例如 `/v1/chat/completions`、`/v1/responses` 與 `/v1/embeddings`，主體是通常的 `error` 物件，其中 `type` 設為 `budget_exceeded`，`code` 則以字串形式保存狀態碼。Anthropic Messages 路由（`/v1/messages`、`/v1/messages/count_tokens`、`/claude_code_gateway` 下的同樣兩條路由，以及 `/anthropic/` 下的每一條路由）會以 Anthropic 的錯誤形式回應 <SinceVersion v="1.110.0" />。在那裡，`error.type` 是 Anthropic 對該狀態碼的類型，422 時為 `invalid_request_error`，429 時為 `rate_limit_error`，而 `error.litellm_error_type` 保存 `budget_exceeded`。[Anthropic Messages 路由上的錯誤](./error_reference.md#errors-on-the-anthropic-messages-routes) 展示了該主體。

預設為 422，是因為 OpenAI 與 Anthropic SDK 會自行重試 429，而在預算重設或有人調高預算之前，任何重試都不可能成功。v1.104.0 之前的版本回傳 429。

用戶端可藉由 `error.type`，或在 Anthropic Messages 路由上藉由 `error.litellm_error_type`，區分預算拒絕與提供者錯誤。`budget_exceeded` 表示 LiteLLM 本身拒絕了請求。只看狀態碼並不足夠，因為提供者也可能回傳 422，而且當狀態碼設為 429 時，預算拒絕會與速率限制共用同一個狀態碼。預算拒絕的訊息也不會指出 `OpenAIException` 之類的提供者例外，而且它沒有 `retry-after` 標頭，而 LiteLLM 自己的速率限制會傳送該標頭。OpenAI Python SDK 會為它引發 `UnprocessableEntityError`，其 `type` 設為 `budget_exceeded`。其他閘道錯誤請參閱 [是閘道還是提供者？](./error_reference.md#is-it-the-gateway-or-the-provider)。

## 支援的範圍 {#supported-scopes}

除了兩個例外，每個預算範圍都會以此錯誤拒絕請求。超過 `max_budget_per_session` 的 [代理程式工作階段](../a2a_iteration_budgets.md) 會收到類型為 `throttling_error` 的 429。由路由器控管的預算（在 [預算路由](./provider_budget_routing.md) 中說明，並包含 `litellm_settings.tag_budget_config` 中的標籤）會以 429 失敗，其訊息以 `No deployments available - crossed budget` 開頭。兩者都不遵循 `budget_exceeded_status_code`。

[節流](./budget_throttling.md) 與 [預算備援](./budget_fallbacks.md) 會服務某些超額請求，而非拒絕它們。[封閉式強制執行](./fail_closed_budgets.md) 在無法驗證花費時回傳 503。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `budget_exceeded_status_code` | `config.yaml` 中的 `litellm_settings` | 設定每個 `budget_exceeded` 錯誤的 HTTP 狀態，預設為 422。`error.code` 會隨之變更，`error.type` 則維持 `budget_exceeded`。對於依舊版本建置的用戶端，請使用 429 |

## 範例 {#example}

一把 $0.05 預算已花完的金鑰傳送請求。

```bash
curl "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer <virtual-key>" \
  -H "Content-Type: application/json" \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "hello"}]}'
```

回應的狀態為 422，主體如下。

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
