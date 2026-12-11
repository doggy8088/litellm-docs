---
title: 多個預算時間窗
description: 為一把金鑰、一個團隊、一位內部使用者或一位客戶設定多個花費上限，例如每天 $10 與每月 $100，每個時間窗各自追蹤並依自己的排程重設。
---

# 多個預算時間窗 {#multiple-budget-windows}

<SinceVersion v="1.83.10" />

`budget_limits` 可同時為一個物件設定多個花費上限，每個上限有自己的期間，例如每天 $10 與每月 $100。只要任何時間窗已滿，LiteLLM 就會拒絕下一個請求，而每個時間窗會依自己的排程重設。

## 運作方式 {#how-it-works}

每個時間窗保留自己的花費，與物件單純的 `max_budget` 與 `budget_duration` 並存，後者仍是獨立的上限。在 LiteLLM 呼叫提供者之前，它會讀取金鑰上的每個時間窗、金鑰團隊上的每個時間窗，以及在使用者個人預算適用之處使用者身上的每個時間窗；若其中任何一個已達到其 `max_budget`，就以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md) 拒絕請求。時間窗的期間遵循 [期間格式](./budget_reset_and_tz.md#duration-formats) 中的曆法規則，因此 `24h` 在午夜結束，`7d` 在星期一結束，`30d` 在每月 1 日結束，時區為 `litellm_settings.timezone`。每個時間窗儲存自己的 `reset_at` 與 `window_start`。當重設工作發現時間窗已超過其 `reset_at` 時，它會將該時間窗推進至下一個期間，並讓其他時間窗保持不變。新期間從零花費開始，或在 [`budget_rollover`](./budget_rollover.md) 開啟時帶入結轉的超額。

`budget_limits` 是 `{budget_duration, max_budget}` 物件的清單，每個期間至多出現一次。重複的期間、負的上限或 LiteLLM 無法剖析的期間會回傳 422。更新時，新清單會取代儲存的清單。期間仍在新清單中的時間窗會保留其 `reset_at` 與花費，因此調高上限不會重新開始其期間，而 `[]` 會移除每個時間窗。`/key/info`、`/team/info` 與 `/user/info` 會回傳 `budget_limits_usage`，其中包含每個時間窗的 `current_spend`，並以其期間為鍵。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"budget_limits": [{"budget_duration": "24h", "max_budget": 10}, {"budget_duration": "30d", "max_budget": 100}]}'
```

## 支援的範圍 {#supported-scopes}

| 範圍 | 設定 `budget_limits` 的位置 |
| --- | --- |
| 虛擬金鑰 | `/key/generate` 或 `/key/update`，或 Admin UI 金鑰表單中 **Optional Settings**、**Budget Settings**、**Advanced Budget Settings** 下的 **Budget Windows**，它提供每小時、每天、每週與每月的時間窗 |
| 團隊 | `/team/new` 或 `/team/update` |
| 內部使用者 <SinceVersion v="1.111.0" /> | `/user/new`、`/user/update` 或 `/user/bulk_update`。只在使用者 [個人預算](./internal_user_budgets.md) 適用之處檢查 |
| 客戶 <SinceVersion v="1.111.0" /> | Customer Management 組織、團隊、成員覆寫與範本的 [預算物件](./customer_management/api_reference.md#budget-object) |

組織、專案、團隊成員、標籤、模型存取群組與以 `/customer/new` 建立的客戶有一個 `budget_duration` 而沒有時間窗，而持有時間窗的 `/budget/new` 資料列只能支援 Customer Management。

## 限制 {#limits}

LiteLLM 不會將時間窗彼此比較，也不會將它們與 `max_budget` 比較，因此請讓每個較短時間窗的上限低於較長的時間窗。已滿的金鑰、團隊或使用者時間窗，會在 `reset_at` 後的第一次 [重設工作](./budget_reset_and_tz.md#reset-job) 執行時推進；在預設設定下，最多約晚 10 分鐘。當 `budget_rollover` 開啟時，結轉至新期間的超額可能再次填滿它，因此時間窗可能再維持已滿一個期間。

在期間中途加入的時間窗，開始時可能已包含花費，因為 LiteLLM 會計算該物件自該期間開始以來的已記錄花費。

即使 `throttle_on_budget_exceeded` 已開啟，已滿的時間窗仍會拒絕金鑰，而且時間窗檢查不會傳送 [預算警示](./budget_alerts.md)。`POST /key/{key}/reset_spend` 也會清除金鑰上的每個時間窗，並從該時刻重新開始每個時間窗。
