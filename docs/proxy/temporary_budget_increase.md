---
title: 暫時增加預算
description: 將虛擬金鑰或團隊成員的預算依固定美元金額提高，直到到期時間為止；到期後 LiteLLM 會再次檢查原始預算。
---

# 暫時增加預算 {#temporary-budget-increase}

<SinceVersion v="1.58.2" />

暫時增加預算會在到期時間之前，將固定美元金額加到虛擬金鑰或團隊成員的預算上。您需要同時傳送 `temp_budget_increase` 與 `temp_budget_expiry`，而 LiteLLM 永遠不會編輯基礎預算，因此事後不需要復原任何設定。

## 運作方式 {#how-it-works}

LiteLLM 會在每個請求上將到期時間與目前的 UTC 時間比較。到期之前，它會以基礎預算加上增加金額來檢查支出；從到期起，則再次以基礎預算檢查。到期時不會執行任何工作，這兩個欄位仍會保留儲存。增加期間的支出事後仍會計入，因此一把預算為 $100、增加了 $50 的金鑰若花費了 $130，增加結束後就會超出預算，直到下次重設或提高 `max_budget` 為止。金鑰請求的回應會在 `x-litellm-key-max-budget` 標頭中帶有目前生效的上限。

`temp_budget_expiry` 是一個時間點，因此 `30d` 這類持續時間會回傳 422。它接受 ISO 8601 日期或日期時間，例如 `2030-01-15` 或 `2030-01-15T18:00:00Z`，或以秒為單位的 Unix 時間戳記。沒有 UTC 偏移的值會視為 UTC，而只有日期時表示該日開始的 UTC 午夜，因此 `2030-01-15` 會在 1 月 15 日開始時結束增加。再次傳送這兩個欄位會取代先前的增加，因此增加金額不會累加。

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "temp_budget_increase": 25, "temp_budget_expiry": "2030-01-15T18:00:00Z"}'
```

## 支援的範圍 {#supported-scopes}

| 範圍 | 設定方式 | 提前結束方式 |
| --- | --- | --- |
| 虛擬金鑰 | `/key/update`。金鑰需要有 `max_budget`，可以是自己的，或來自其預算資料列。`/key/info` 仍會顯示基礎 `max_budget`，增加金額則位於 `metadata` 之下，而 Admin UI 金鑰表單沒有對應欄位 | `temp_budget_increase: 0` 搭配任意到期時間，或使用過去的到期時間。兩者都傳送 `null` 會保留已儲存的增加 |
| 團隊成員 <SinceVersion v="1.103.0" /> | `/team/member_update`，proxy 管理員、團隊管理員或該團隊所屬組織的組織管理員都可以呼叫；或在成員編輯表單中使用 **Temporary Budget Increase (USD)** 與 **Temporary Budget Expiry (UTC)** | 兩個欄位都設為 `null` |

團隊成員的增加會加到其自己的 `max_budget_in_team` 上；若成員使用團隊預設值，則加到團隊的 `team_member_budget` 上，並再加上任何[結轉額度](./budget_rollover.md)。使用團隊預設值且沒有結轉上限的成員會維持使用該預設值，因此日後對預設值的變更仍會套用到他們身上。團隊、內部使用者、組織、專案與客戶沒有暫時增加功能，而[客戶管理](./customer_management/api_reference.md#budget-increase-requests)有其自己的增加請求。

## 限制 {#limits}

增加只會提高 `max_budget`。金鑰的[預算期間](./budget_windows.md)與[各模型預算](./per_model_budgets.md)，以及涵蓋該請求的每個其他預算，都會保留各自的上限。

既沒有自己的預算、也沒有團隊預設值的團隊成員，會以增加金額作為到期前的全部上限，因此他們在團隊中已有的支出會計入其中。

到期時間會忽略 `budget_duration`，因此持續時間超過一次重設的增加，也會套用到下一個期間。

對於其他成員擁有的金鑰，團隊管理員設定這些欄位時會收到 403，即使有 `member_key_budgets` 也一樣。
