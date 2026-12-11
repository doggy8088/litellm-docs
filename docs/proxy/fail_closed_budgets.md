---
title: Fail-closed 預算強制執行
description: 當已編列預算的請求無法向 Redis 或資料庫核對花費時，以 503 拒絕該請求，讓預算在服務中斷期間仍是硬性上限。
---

# Fail-closed 預算強制執行 {#fail-closed-budget-enforcement}

<SinceVersion v="1.90.0" />

`fail_closed_budget_enforcement` 會讓每個已編列預算的請求向 Redis 或資料庫核對其花費，兩者都無法回應時以 503 拒絕該請求，讓預算在 Redis 停機或資料過舊時仍是硬性上限。由 proxy 管理員在 `config.yaml` 中開啟，預設為關閉。

## 運作方式 {#how-it-works}

預算檢查從 Redis 中一個所有 worker 共用的計數器讀取花費，資料庫則在背景追上進度。Redis 從舊快照重新啟動時，計數器可能回到比已記錄花費還低的數值。預設情況下，LiteLLM 只在計數器不存在、計數器讀值低於 LiteLLM 已為該預算快取的花費，或檢查[預算視窗](./budget_windows.md)時，才讀取資料庫。若 Redis 無法連線，它會依所能讀到的任何花費放行請求，包括 worker 記憶體中的副本。

開啟此設定後，讀值仍低於上限的預算還會對照資料庫中記錄的花費檢查（每個 worker 快取 5 秒），並以兩者中較高者為準。超過上限的請求照常收到 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)。若 Redis 有回應、只有資料庫讀取失敗，請求會以 Redis 計數器與 worker 快取花費中較高者檢查。若 Redis 無法連線且資料庫讀取也失敗，即使 worker 仍持有快取的花費值，請求也會收到 503，除非該 worker 在過去 5 秒內曾從資料庫讀取同一個預算。

此設定也會讓[預算預留](./budget_reservation.md)變得嚴格。預估成本放不進剩餘預算的請求會在事前就被拒絕 <SinceVersion v="1.101.0" />，而預設做法是以較小的預留額放行，且訊息會加上 `Estimated request cost`。無法寫入的預留會回傳 503 <SinceVersion v="1.95.0" />，而預設做法是略過它。兩種 503 的訊息都帶有 `Budget enforcement unavailable`，用戶端可據此以退避（backoff）方式重試。

## 支援的範圍 {#supported-scopes}

此設定涵蓋金鑰、團隊、團隊成員、內部使用者、組織與專案，包括它們的預算視窗。若團隊設有預設成員預算，而使用者在該團隊沒有成員資格列，在團隊管理員以 `/team/member_add` 加入他們之前，該使用者會被以 403 拒絕 <SinceVersion v="1.111.0" />。標籤、模型存取群組與舊版終端使用者會連同其資料庫列一起讀取花費，因此對它們而言只有預留會變得嚴格。Customer Management 的預算視窗在無法讀取花費時，即使未開啟此設定也會回傳 503，訊息帶有 `Customer budget window spend is unavailable`。整個 proxy 的 `litellm_settings.max_budget`、[每個模型的預算](./per_model_budgets.md)與代理程式工作階段預算各自走自己的花費讀取路徑，此設定不會改變它們。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `fail_closed_budget_enforcement` | `config.yaml` 中的 `general_settings` | `true` 會為每個已編列預算的請求開啟上述檢查 |
| `disable_budget_reservation` | `config.yaml` 中的 `general_settings` | 請勿設定。關閉預留時，即使開啟此設定，並行請求仍可能通過只有部分請求放得進的預算 |

## 範例 {#example}

```yaml title="config.yaml"
general_settings:
  fail_closed_budget_enforcement: true
```

開啟後，一個已用掉 $10 預算中 $9.50 的團隊，會以 422 拒絕預估成本 $1 的請求，訊息類似 `Budget has been exceeded! Team=<team_id> Current cost: 9.5, Estimated request cost: 1.0, Max budget: 10.0`。

## 限制 {#limits}

此設定讓請求所屬的每個預算最多多一次資料庫讀取，每個 worker 對每個預算每 5 秒最多一次。沒有 Redis 時，每個 worker 都依賴這些讀取，因此資料庫無法連線期間，低於上限的請求會收到 503。嚴格預留以每個請求的[輸出上限](./budget_reservation.md#how-it-works)計價，因此接近預算上限時，即使請求的實際成本放得進，也可能被拒絕。
