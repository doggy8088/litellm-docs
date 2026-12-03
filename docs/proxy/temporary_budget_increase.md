---
title: 暫時增加預算
description: 在到期時間前，以固定金額提高虛擬金鑰或團隊成員的預算，到期後恢復適用原有預算。
---

# 暫時增加預算 {#temporary-budget-increase}

<SinceVersion v="1.58.2" />

暫時增加預算會在到期時間前，為預算增加一筆固定金額（美元）。您需要同時傳送兩個欄位：`temp_budget_increase` 指定金額，`temp_budget_expiry` 指定停止時間。在到期前，LiteLLM 會以基礎 `max_budget` 加上增加金額作為上限來檢查支出；到期後，則恢復以基礎 `max_budget` 檢查。基礎預算本身不會被修改，因此事後不需要還原。

此功能適用於虛擬金鑰與團隊成員。

## 運作方式 {#how-it-works}

```mermaid
sequenceDiagram
  accTitle: 一把預算為 100 美元的金鑰上的暫時增加
  accDescr: 一把預算為 100 美元的金鑰在花費達到 100 美元後遭到封鎖。管理員新增一筆 50 美元的增加，於 2030 年 1 月 15 日到期，請求便能在 150 美元的上限下再次通過。到期後，LiteLLM 會再次以 100 美元的預算檢查，該金鑰遭到封鎖，且到期時不會執行任何工作。
  participant Admin as 管理員
  participant Proxy as LiteLLM
  participant App as 使用該金鑰的應用程式
  Note over Proxy: max_budget $100, 已花費 $100
  App->>Proxy: 請求
  Proxy-->>App: 已拒絕，超出預算
  Admin->>Proxy: /key/update<br/>temp_budget_increase 50<br/>temp_budget_expiry 2030-01-15
  App->>Proxy: 到期前發出的請求
  Proxy-->>App: 允許，上限為 150 美元
  Note over Proxy: 2030-01-15 00:00 UTC 已過
  App->>Proxy: 到期後發出的請求
  Proxy-->>App: 已拒絕，上限恢復為 100 美元
```

LiteLLM 會在每次收到請求時，比對到期時間與目前的 UTC 時間來算出上限。到期時不會執行任何工作，兩個欄位也不會被清除；它們會留在金鑰的 metadata 或成員的預算列上，但不再計入上限。在增加期間產生的支出在到期後仍會計入，因此一把在 150 美元上限下花了 130 美元的金鑰，在增加結束後就超過了 100 美元的預算，並會持續遭到封鎖，直到下次重置，或有人提高 `max_budget` 為止。

## 適用時機 {#when-to-use-it}

當有人在一段已知且短暫的期間內需要更多額度時，就適合使用此功能：例如一次性的回填或評估執行、為期一週的示範，或團隊成員在每月額度重置前幾天就用完了額度。預算會自行恢復原值，因此沒有人需要記得再把它調低。

若要永久變更，請使用 `/key/update` 為金鑰設定新的 `max_budget`，或使用 `/team/member_update` 為成員設定 `max_budget_in_team`。團隊、內部使用者、組織、專案與舊版客戶沒有暫時增加功能，因此請先提高它們的 `max_budget`，之後再調低。若希望每次都把未用完的預算帶入下一個期間，請參閱[預算結轉](./budget_rollover.md)。

## 支援的範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個 Proxy | 否 | - |
| 組織 | 否 | `/organization/new` 與 `/organization/update` 接受這兩個欄位，但組織預算檢查會忽略它們。請改為變更 `max_budget` |
| 團隊 | 否 | 使用 `/team/update` 變更團隊的 `max_budget` |
| 團隊成員 | 是 | 在 `/team/member_update` 上傳送 `temp_budget_increase` 與 `temp_budget_expiry`，或在 Admin UI 中開啟團隊的 **Members** 分頁並點選 **Edit member**。會加到成員自己的預算上；若成員使用團隊預設值，則加到團隊預設值上 |
| 專案 | 否 | `/project/new` 與 `/project/update` 接受這兩個欄位，但專案預算檢查會忽略它們 |
| 虛擬金鑰 | 是 | 在 `/key/update` 上傳送 `temp_budget_increase` 與 `temp_budget_expiry`。僅適用於已有 `max_budget` 的金鑰 |
| 內部使用者 | 否 | 使用 `/user/update` 變更使用者的 `max_budget` |
| 客戶 | 否 | 舊版客戶預算沒有暫時增加功能。在[客戶管理](./customer_management/api_reference.md)中，成員或團隊的 `budget_override` 搭配 `budget_override_expires_at` 會在該時間前取代其預算 |
| 標籤 | 否 | - |
| 模型存取群組 | 否 | - |
| AI 工具 | 否 | - |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

以下範例使用的 Proxy 位於 `http://0.0.0.0:4000`，管理員金鑰則放在 `LITELLM_MASTER_KEY` 中。

### 虛擬金鑰 {#virtual-key}

1. 建立一把附帶預算的金鑰，或使用現有且已有 `max_budget` 的金鑰。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"max_budget": 10}'
```

```json
{
  "key": "sk-your-new-key",
  "max_budget": 10.0
}
```

2. 使用 `/key/update` 加入增加金額。兩個欄位皆為必填，只傳送其中一個會傳回驗證錯誤。

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key": "sk-your-new-key",
    "temp_budget_increase": 25,
    "temp_budget_expiry": "2030-01-15T00:00:00Z"
  }'
```

3. 使用該金鑰傳送請求，並讀取回應標頭 `x-litellm-key-max-budget`。它會顯示該請求當下生效的上限，也就是增加生效期間的基礎 `max_budget` 加上增加金額。

```bash
curl -i -X POST 'http://0.0.0.0:4000/chat/completions' \
  -H 'Authorization: Bearer sk-your-new-key' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello, world!"}]
  }'
```

```text
x-litellm-key-max-budget: 35.0
```

`/key/info` 仍會傳回基礎 `max_budget`（10），增加金額與到期時間則位於 `metadata.temp_budget_increase` 與 `metadata.temp_budget_expiry` 之下。Admin UI 的金鑰編輯表單沒有暫時增加的欄位，因此請透過 API 設定。

### 團隊成員 {#team-member}

<SinceVersion v="1.103.0" />

Proxy 管理員、該團隊的管理員，或該團隊所屬組織的組織管理員，都可以呼叫 `/team/member_update`。請以 `user_id` 或 `user_email` 識別成員。

```bash
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "team-research",
    "user_id": "alice",
    "temp_budget_increase": 25,
    "temp_budget_expiry": "2030-11-01T00:00:00Z"
  }'
```

在 Admin UI 中，開啟團隊的 **Members** 分頁，點選該成員列上的 **Edit member**，填寫 **Temporary Budget Increase (USD)** 與 **Temporary Budget Expiry (UTC)**，再點選 **Save Changes**。

當成員有自己的 `max_budget_in_team` 時，增加金額會加到該預算上。使用團隊預設額度 `team_member_budget` 的成員，若預設值沒有結轉上限，會繼續使用該預設值，而增加金額會加到請求當下的預設值上，因此之後變更預設值仍會反映到該成員身上。增加金額也會疊加在成員已有的任何[結轉額度](./budget_rollover.md#carry-unused-budget-forward-for-team-members)之上。其餘成員設定請參閱[更新團隊成員的預算](./team_member_budgets.md#update-a-team-members-budget)。

### 到期時間格式 {#expiry-formats}

`temp_budget_expiry` 是一個時間點，而不是一段持續時間，因此像 `30d` 這類值會遭到拒絕。它接受 ISO 8601 日期或日期時間，或以秒為單位的 Unix 時間戳記。沒有 UTC 偏移量的值會視為 UTC。單獨的日期代表該日開始時的 UTC 午夜，因此 `2030-01-15` 會在 1 月 15 日開始時結束增加，而不是在該日結束時。

| 值 | 增加停止時間 |
| --- | --- |
| `2030-01-15` | 2030-01-15 00:00 UTC |
| `2030-01-15T18:00:00Z` | 2030-01-15 18:00 UTC |
| `2030-01-15T10:00:00-08:00` | 2030-01-15 18:00 UTC |
| `1894665600` | 2030-01-15 00:00 UTC |

### 提前變更或結束增加 {#change-or-end-an-increase-early}

再次傳送這兩個欄位會取代先前的增加金額與到期時間。多次增加不會累加。

若要在到期前結束金鑰的增加，請傳送 `temp_budget_increase: 0` 並搭配任意到期時間，或傳送一個已經過去的到期時間。在 `/key/update` 上將兩個欄位都傳送為 `null`，會保留已儲存的增加金額。若要結束團隊成員的增加，請在 `/team/member_update` 上將兩個欄位都傳送為 `null`，或在 Admin UI 中清除這兩個欄位。

## 限制 {#limits}

增加金額只會提高 `max_budget`。金鑰在 `budget_limits` 中的[多個預算時段](./budget_windows.md)、[各模型預算](./per_model_budgets.md)，以及其上層的每個預算（例如團隊、團隊成員、內部使用者與組織預算）都各自保有上限，且最嚴格的上限仍然優先。沒有 `max_budget` 的金鑰，或是既無自己的預算也無團隊預設值的團隊成員，本來就沒有上限可以提高，因此增加不會產生任何效果。

到期時間與 `budget_duration` 無關。持續時間超過一次重置的增加也會適用於下一個期間，因此若只希望涵蓋目前期間，請將到期時間設為下次重置日期。

即使團隊管理員擁有 `member_key_budgets` 權限，仍無法為其他成員擁有的金鑰增加預算，因為該權限僅涵蓋 `max_budget`、`budget_duration`、`soft_budget` 與 `budget_limits`。這類金鑰請使用 Proxy 管理員金鑰，或改為給予該成員團隊成員增加。

## 相關內容 {#related}

如需了解每個預算範圍，請參閱[預算與支出上限](./budgets.md)；如需了解誰可以編輯金鑰預算，請參閱[自助變更預算](./self_serve_budgets.md)；如需了解成員額度，請參閱[團隊成員預算](./team_member_budgets.md)。
