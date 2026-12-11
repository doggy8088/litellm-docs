---
title: 預算與花費上限
description: 依金鑰、使用者、團隊、組織、專案、客戶或標籤，以美元限制 LiteLLM proxy 的花費，並瞭解哪些預算功能適用於每個範圍。
keywords: [預算, 花費上限, 設定花費上限, 花費上限額]
---

# 預算與花費上限 {#budgets-and-spend-limits}

{/* keep-version-note */}

預算會在下列範圍之一，以美元限制呼叫者透過 LiteLLM proxy 可以花費的金額。預算需要資料庫（`DATABASE_URL`），因為 LiteLLM 從資料庫讀取花費。在呼叫提供者之前，LiteLLM 會檢查適用於受預算控管請求的每一項預算，而超過其中任何一項的請求會被拒絕，預設回傳 HTTP 422 `budget_exceeded`。呼叫 [定價為 $0 的模型](./free_model_budgets.md) 會略過這些檢查，而 [受節流的金鑰](./budget_throttling.md) 超過自己的上限後仍會以降低的限制繼續服務。回應與其他例外請參閱 [預算超額錯誤](./budget_exceeded_errors.md)。

每項預算各自檢查，因此最嚴格的現行上限勝出。[預算優先順序](./access_management/inheritance.md#budgets) 列出了適用於每種請求的預算，而 [身分與多租戶](./multi_tenant_architecture.md#identities) 說明了各範圍之間的關係。

預算與 [速率限制](./rate_limits.md) 不同，後者限制每分鐘的 token 與請求。[預算路由](./provider_budget_routing.md) 在路由器內限制提供者、部署項目與設定標籤，當它可使用的部署項目都沒有剩餘預算時，會以 429 拒絕請求。花費來自 LiteLLM 的 [成本追蹤](./cost_tracking.md)。

## 選擇預算範圍 {#choose-a-budget-scope}

| 範圍 | 限制誰的花費 | 設定方式 |
| --- | --- | --- |
| [整個 proxy](./proxy_budget.md) | 透過 proxy 的每個請求 | `litellm_settings.max_budget` |
| [組織](./organization_budgets.md)（Enterprise） | 組織中的每個團隊、專案與金鑰 | `/organization/new`、`/organization/update` |
| [團隊](./team_budgets.md) | 團隊的每把金鑰、每個專案與每位成員 | `/team/new`、`/team/update` |
| [團隊成員](./team_member_budgets.md) | 一個團隊中的一位使用者 | 團隊上的 `team_member_budget`、一位成員的 `max_budget_in_team` |
| [專案](./project_management.md)（Enterprise） | 一個專案中的金鑰，它們也計入其團隊 | `/project/new`、`/project/update` |
| [虛擬金鑰](./key_budgets.md) | 一把 API 金鑰 | `/key/generate`、`/key/update` |
| [內部使用者](./internal_user_budgets.md) | 一位使用者的個人金鑰，以及當 `apply_user_budget_to_team_keys` 開啟時的團隊金鑰 | `/user/new`、`/user/update` |
| [客戶](./customers.md) | 您應用程式的一位終端使用者，以 `user` 欄位或客戶標頭傳送 | Customer Management，或用於 [舊版終端使用者](./legacy_end_users.md) 的 `/customer/new` |
| [標籤](./tag_budgets.md) | 帶有該標籤的每個請求 | `/tag/new`、`/tag/update` |
| [模型存取群組](./model_access_group_budgets.md) | 獲授該群組名稱的呼叫者對群組模型的請求 | `PUT /access_group/{access_group}/budget` |
| [代理程式工作階段](../a2a_iteration_budgets.md) | 代理程式的一個工作階段 | 代理程式 `litellm_params` 中的 `max_budget_per_session` |

## 設定您的第一項預算 {#set-your-first-budget}

這會建立一把每個曆月可花費 $100 的金鑰。Proxy 在 `$LITELLM_BASE_URL` 上執行，而 `$LITELLM_MASTER_KEY` 保存管理員金鑰。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"max_budget": 100, "budget_duration": "1mo"}'
```

回應包含新的 `key` 與其 `token_id`，也就是金鑰的雜湊。若要看到預算運作，請以新金鑰傳送模型請求，然後以同一把金鑰讀取金鑰的花費。當您未傳入任何金鑰時，`/key/info` 會查詢 `Authorization` 標頭中的金鑰。

```bash
curl "$LITELLM_BASE_URL/key/info" \
  -H "Authorization: Bearer <new-key>"
```

`info.spend` 是金鑰在目前期間已花費的金額，`info.budget_reset_at` 則是該期間結束的時間。讀取另一把金鑰的管理員會傳入其雜湊，例如 `/key/info?key=<token_id>`，這可讓原始金鑰不進入 URL 與存取記錄。一旦 `info.spend` 達到 $100，金鑰受預算控管的請求就會被拒絕，直到預算重設或您以 `/key/update` 調高 `max_budget` 為止。

## 預算功能 {#budget-features}

| 功能 | 作用 | 適用對象 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 以 `budget_id` 將一列 `/budget/new` 資料附加至許多物件，每個物件計算自己的花費 | 組織、專案、金鑰、客戶、標籤、模型存取群組 |
| [預設預算](./default_budgets.md) | 當建立物件的請求未設定預算時，給予新物件預算 | 團隊、團隊成員、金鑰、內部使用者、客戶 |
| [個別模型預算](./per_model_budgets.md)（Enterprise） | 在範圍的整體預算之下，限制一個模型的花費 | 金鑰、內部使用者、團隊、團隊成員、舊版客戶，以及組織、專案與標籤 <SinceVersion v="1.114.0-rc.1" /> |
| [多個預算時間窗](./budget_windows.md) | 為一個物件設定多個各自重設的上限，例如每天 $10 與每月 $100 | 金鑰、團隊、內部使用者、Customer Management 客戶 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 依您的時區設定 `budget_duration` 重設花費的時間 | 除了代理程式工作階段之外的每個範圍 |
| [預算結轉](./budget_rollover.md) | 將超支或未使用的預算結轉至下一個期間 | 除了代理程式工作階段之外的每個範圍適用超支，內部使用者與團隊成員適用未使用的預算 |
| [軟性預算與預算警示](./budget_alerts.md) | 在達到上限之前或之時傳送 Slack、webhook 與電子郵件警示 | 除了舊版客戶與代理程式工作階段之外的每個範圍。標籤與模型存取群組 <SinceVersion v="1.114.0-rc.1" /> |
| [預算超額錯誤](./budget_exceeded_errors.md) | 說明呼叫者收到的 422 以及如何變更其狀態碼 | 除了代理程式工作階段與路由器控管的預算之外的每個範圍，後者回傳 429 |
| [節流超額金鑰](./budget_throttling.md) | 以降低的 TPM 與 RPM 服務超額金鑰，而非拒絕它 | 金鑰 |
| [預算備援](./budget_fallbacks.md) | 當個別模型預算用完時，重新路由至另一個模型 | 金鑰，以及透過路由器 `fallbacks` 的團隊成員 |
| [暫時調高預算](./temporary_budget_increase.md) | 將預算調高固定金額，直到到期時間為止 | 金鑰、團隊成員 |
| [預算預留](./budget_reservation.md) | 保留可定價請求的預估成本，減少並行超支，但不使上限成為硬性上限 | 除了整個 proxy、個別模型預算、Customer Management `max_budget` 與代理程式工作階段之外的每個範圍 |
| [封閉式預算強制執行](./fail_closed_budgets.md) | 當無法讀取花費時，以 503 拒絕受預算控管的請求 | 金鑰、團隊、團隊成員、內部使用者、組織、專案 |
| [免費模型與預算](./free_model_budgets.md) | 在預算用完後，讓對 $0 模型的請求通過 | 除了 Customer Management 客戶、路由器控管的預算與代理程式工作階段之外的每個範圍 |
| [自助預算變更](./self_serve_budgets.md) | 讓金鑰擁有者在管理員設定的限制內變更自己的金鑰預算 | 金鑰 |
