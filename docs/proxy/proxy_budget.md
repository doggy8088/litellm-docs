---
title: 整個 Proxy 預算
description: 以 litellm_settings.max_budget 限制通過 LiteLLM Proxy 的所有請求合計支出，並以 budget_duration 重設它。
---

# 整個 Proxy 預算 {#whole-proxy-budget}

{/* keep-version-note */}

`litellm_settings.max_budget` 會限制通過 Proxy 的所有請求合計支出，不論由哪把金鑰、團隊、使用者或客戶傳送。主金鑰與 Proxy 管理員金鑰也不例外。它位於所有其他範圍之上，組織、團隊、團隊成員、專案、金鑰與使用者預算在其下仍會適用。LiteLLM 會檢查請求所屬的每一項預算，任何一項超出上限時就會拒絕請求；因此一旦 Proxy 的支出超過 `max_budget`，所有推論請求都會失敗，直到預算重設或您提高它為止。

:::warning[預算需要資料庫]

Proxy、組織、團隊、團隊成員、金鑰與使用者預算，都是對照從資料庫讀取的支出來執行，因此在[沒有資料庫的部署](./docker_quick_start.md#running-without-a-database)上，這些預算都不會限制任何支出。`litellm_settings.max_budget` 在這種情況下會以放行方式失效，而非報錯：只有在存在資料庫用戶端時才會載入 Proxy 的支出；沒有總數可供比較時，檢查就會跳過，請求會繼續在超出上限的情況下提供服務。啟動時若設定了預算卻未連接資料庫，只會記錄一次警告，請求時不會有任何阻擋。金鑰、團隊與使用者預算也基於相同原因無法使用，因為沒有資料庫就無法解析虛擬金鑰（`No connected db.`）。若預算是您限制支出的方式之一，請使用資料庫執行。

:::

## 運作方式 {#how-it-works}

LiteLLM 會把 Proxy 的支出，記錄在一筆 ID 為 `litellm-proxy-budget` 的保留內部使用者記錄上。啟動時，在已連接資料庫的情況下，它會以您的 `max_budget` 與 `budget_duration` 建立或更新該筆記錄；只要 `max_budget` 大於 0，每項請求的成本都會加到它上面。背景重設工作會在每個 `budget_duration` 結束時，把它的支出設回 0，排程與其他預算相同。請參閱[預算重設時間與時區](./budget_reset_and_tz.md)。

這項檢查會在每次推論請求時執行，包括提供者直通路由。管理路由（例如 `/key/generate`）與模型列表路由（例如 `/v1/models`）不會檢查；零成本的請求（例如呼叫[定價為零的模型](./free_model_budgets.md)）會像其他預算一樣跳過檢查。

## 適用時機 {#when-to-use-it}

請把它用作一個部署總支出最後防線的上限，例如沙箱或概念驗證 Proxy，或生產環境 Proxy 中團隊預算之上的安全網。因為一位呼叫端就可能用完整個金額並封鎖其他所有人，請搭配[團隊預算](./team_budgets.md)或[金鑰預算](./key_budgets.md)，把支出分配給各群組。若要停止向已用完自身額度的提供者或部署傳送流量，而非拒絕呼叫端，請使用[預算路由](./provider_budget_routing.md)。

## 設定預算 {#set-a-budget}

**步驟 1：在 config.yaml 中設定預算**

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL

litellm_settings:
  max_budget: 100 # USD across all proxy spend. 0, the default, means no cap
  budget_duration: 30d # how often spend resets, such as "30s", "30m", "1h", "1d" or "1mo"
```

只要已連接資料庫，就必須設定 `budget_duration`。若設定了 `max_budget` 卻未設定它，Proxy 會無法啟動，並顯示 `budget_duration not set on Proxy. budget_duration is required to use max_budget.`。

**步驟 2：啟動 Proxy**

```bash
litellm --config /path/to/config.yaml
```

**步驟 3：傳送測試呼叫**

```bash
curl 'http://0.0.0.0:4000/chat/completions' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "what llm are you"}]
  }'
```

一旦 Proxy 的支出超過 `max_budget`，請求會以 `budget_exceeded` 錯誤失敗。除非您設定了 `budget_exceeded_status_code`，狀態碼為 `422`，說明請參閱[預算超限錯誤](./budget_exceeded_errors.md)。

```json
{
  "error": {
    "message": "Budget has been exceeded! Current cost: 100.0021, Max budget: 100.0",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

## 查看支出 {#check-spend}

請以 Proxy 管理員金鑰讀取 `litellm-proxy-budget` 記錄。回應中的 `user_info` 會包含目前期間的 `spend`、`max_budget`、`budget_duration` 與 `budget_reset_at`。

```bash
curl 'http://0.0.0.0:4000/user/info?user_id=litellm-proxy-budget' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

`/global/spend` 不是同一個數字。它加總的是過去 30 天的支出記錄，不遵循預算的重設期間。設定了[警示](./budget_alerts.md)後，當 Proxy 接近與跨越 `max_budget` 時，LiteLLM 也會傳送 Slack 與 webhook 警示。

## 變更或移除預算 {#change-or-remove-a-budget}

請在 `config.yaml` 中變更 `max_budget` 或 `budget_duration`，然後重新啟動 Proxy。目前期間已計入的支出會保留，因此調降上限後，請求可能立刻遭到封鎖。目前期間仍會在原本的 `budget_reset_at` 結束，新的 `budget_duration` 從該次重設起才適用。

若要移除上限，請刪除 `max_budget` 或將它設為 `0`，然後重新啟動。上限關閉期間，LiteLLM 會停止把支出加到 `litellm-proxy-budget` 記錄上。

## 預設預算 {#default-budget}

在您設定 `max_budget` 之前，Proxy 沒有上限；預設值 `0` 也表示沒有限制。這項設定是 Proxy 唯一的預算，因此沒有另外的預設值。請參閱[預設預算](./default_budgets.md#whole-proxy)。

## 預算功能 {#budget-features}

哪些預算功能適用於整個 Proxy 的預算。每項功能頁面都會列出它支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 否 | Proxy 預算是 `litellm_settings` 下的 `max_budget`。 |
| [預設預算](./default_budgets.md) | 否 | `litellm_settings.max_budget` 搭配 `budget_duration` 就是 Proxy 唯一的預算，因此沒有可供預設的內容。請參閱[整個 Proxy 預算](./proxy_budget.md)。 |
| [每模型預算](./per_model_budgets.md) | 否 | 沒有 Proxy 層級的每模型上限。[預算路由](./provider_budget_routing.md#model-budgets)會為每位呼叫端限制一個部署。 |
| [多重預算期間](./budget_windows.md) | 否 | `litellm_settings` 只接受一組 `max_budget` 與 `budget_duration`。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | `litellm_settings.budget_duration` 位於 `litellm_settings.max_budget` 旁邊。 |
| [預算遞轉](./budget_rollover.md)，超支帶入 | 是 | 超過 `litellm_settings.max_budget` 的支出會在 `budget_duration` 重設時帶入下一個期間。 |
| [預算遞轉](./budget_rollover.md)，未用完預算帶入 | 否 | - |
| [軟性預算與預算警示](./budget_alerts.md) | 是 | 請設定 `litellm_settings.max_budget`。在剩下 15% 與 5% 時，以及跨越上限時，會傳送 Slack 與 webhook 警示。沒有軟性預算或電子郵件。 |
| [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) | 否 | Proxy 預算改為傳送 Slack 與 webhook 警示。請參閱[軟性預算與預算警示](./budget_alerts.md)。 |
| [預算超限錯誤](./budget_exceeded_errors.md) | 是 | `Budget has been exceeded! Current cost: <spend>, Max budget: <cap>` |
| [節流超支金鑰](./budget_throttling.md) | 否 | Proxy 層級的 `max_budget` 一旦用完，仍會拒絕每項請求。 |
| [預算備援](./budget_fallbacks.md) | 否 | `config.yaml` 中的路由器 `fallbacks` 會處理提供者錯誤，而非預算。 |
| [臨時提高預算](./temporary_budget_increase.md) | 否 | - |
| [預算保留](./budget_reservation.md) | 否 | `litellm_settings.max_budget` 只會對照已記錄的支出檢查。 |
| [Fail-closed 預算執行](./fail_closed_budgets.md) | 否 | Proxy 層級的支出是從自己的資料庫記錄列讀取，走另一條路徑，該設定不會改變它。 |
| [免費模型與預算](./free_model_budgets.md) | 是 | 不檢查 `litellm_settings.max_budget`。 |
| [自助變更預算](./self_serve_budgets.md) | 否 | - |

## 限制 {#limits}

[Fail-closed 預算執行](./fail_closed_budgets.md)不涵蓋 Proxy 預算，因為它的支出是從自己的資料庫記錄走另一條路徑讀取。`/global/spend/reset` 會把金鑰與團隊的支出設為 0，但不會動到 Proxy 的支出，因此 Proxy 預算只會依其 `budget_duration` 重設。使用[自訂驗證](./custom_auth.md)時，預算檢查（包括這一項）只會在 `general_settings.custom_auth_run_common_checks` 為 `true` 時執行。

## 相關內容 {#related}

[預算](./budgets.md)涵蓋所有預算範圍，[預算優先順序](./access_management/inheritance.md#budgets)列出每一種請求適用的上限，[支出追蹤](./cost_tracking.md)說明 LiteLLM 如何為每項請求計價。
