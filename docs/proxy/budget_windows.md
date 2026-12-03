---
title: 多個預算期間
description: 在一把金鑰、團隊、內部使用者或客戶上設定多個花費上限，例如每天 10 美元與每月 100 美元，每個上限各有自己的追蹤與重設時程。
---

import Image from '@theme/IdealImage';

# 多個預算期間 {#multiple-budget-windows}

<SinceVersion v="1.83.10" />

`budget_limits` 可同時在一個物件上設定多個花費上限，每個上限各有自己的期間。每天 `24h` 上限 10 美元、每月 `30d` 上限 100 美元的金鑰，一天至多花費 10 美元，一個月至多花費 100 美元，而 LiteLLM 會在任一期間用完時立即拒絕下一個請求。每個期間會各自保留花費並依各自時程重設，因此每日期間會在午夜再次開啟，而每月期間會繼續計數。

期間適用於虛擬金鑰與團隊，以及內部使用者與客戶管理預算 <SinceVersion v="1.111.0" />。它們位於同一物件上單純的 `max_budget` 與 `budget_duration` 旁邊，後者仍是會一併檢查的獨立上限。LiteLLM 會在 `LiteLLM_BudgetWindowSpend` 資料表中，為每個物件與期間各自保留花費。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 每日上限已滿時阻擋金鑰，而每月上限仍有餘額
  accDescr: 一把金鑰有每日 10 美元的期間與每月 100 美元的期間。在 2030 年 1 月 14 日，每日上限已滿，而每月上限已用 43 美元，因此下一個請求遭到拒絕。午夜時只有每日期間重設，因此在 1 月 15 日請求再次獲得允許，而每月期間仍顯示 43 美元。
  JAN14["2030 年 1 月 14 日 16:00<br/>每日：10 美元中的 10 美元<br/>每月：100 美元中的 43 美元"] -->|"下一個請求"| REJ["已拒絕<br/>每日期間已滿"]
  JAN14 -->|"午夜：只有<br/>每日期間重設"| JAN15["2030 年 1 月 15 日 00:00<br/>每日：10 美元中的 0 美元<br/>每月：100 美元中的 43 美元"]
  JAN15 -->|"下一個請求"| OK["已允許<br/>兩個期間都有餘額"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

在呼叫提供者之前，LiteLLM 會讀取金鑰、其團隊，以及在個人預算適用的情況下其使用者身上每個期間的目前花費，若其中任一者已達到其 `max_budget`，就會以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md) 拒絕請求。期間的長度遵循與 `budget_duration` 相同的行事曆規則，說明於 [預算重設時間與時區](./budget_reset_and_tz.md)，因此 `24h` 在午夜結束，`7d` 在星期一結束，`30d` 或 `1mo` 在每月 1 日結束，皆以 `litellm_settings.timezone` 為準。當重設工作發現某個期間的 `reset_at` 已過，它會將該期間歸零並把其 `reset_at` 移至下一個邊界，而其他期間不受影響。

## 適用時機 {#when-to-use-it}

當單一期間太過粗略時，就適合使用期間。單獨的每月上限會讓失控的代理程式迴圈或外洩的金鑰在一個下午燒掉整個月的額度，而 `30d` 上限之下的 `24h` 期間可在當天就阻止它，同時仍給正常月份留出空間。推出程式撰寫工具時也是如此，每位開發者的金鑰在每月上限之下設有每日防護欄。以爆量方式執行的批次工作負載，可在每週上限之上為其團隊加上每小時期間。對於您自有產品的客戶，客戶管理範本可同時給每位成員每月額度與每年上限。

若一個期間已足夠，請改用 `max_budget` 搭配 `budget_duration`。若要限制單一模型而非全部花費，請使用 [依模型預算](./per_model_budgets.md)，它會為每個模型採用各自的期間。團隊成員無法擁有期間，因此請以 [團隊成員預算](./team_member_budgets.md) 限制成員，並在需要多個期間時把期間放在成員的金鑰上。

## 支援範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 否 | `litellm_settings` 只接受一個 `max_budget` 與一個 `budget_duration`。 |
| 組織 | 否 | LiteLLM 會拒絕組織上的 `budget_limits`，以及預算列帶有期間的 `budget_id`。 |
| 團隊 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `budget_limits`。沒有管理介面欄位。 |
| 團隊成員 | 否 | 成員預算只接受一個 `budget_duration`。請改在成員的金鑰上設定期間。 |
| 專案 | 否 | 專案預算只接受一個 `budget_duration`。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `budget_limits`，或在金鑰表單中使用 **Budget Windows**。 |
| 內部使用者 | 是 | 在 `/user/new`、`/user/update` 或 `/user/bulk_update` 上設定 `budget_limits` <SinceVersion v="1.111.0" />。僅在使用者的個人預算適用的地方檢查。 |
| 客戶 | 是 | 僅限客戶管理，透過客戶組織、團隊、成員與預算範本上的 `budget.budget_limits` 設定 <SinceVersion v="1.111.0" />。以 `/customer/new` 建立的客戶無法擁有期間。 |
| 標籤 | 否 | 標籤預算只接受一個 `budget_duration`。 |
| 模型存取群組 | 否 | 模型存取群組的預算列無法存放期間。 |
| AI 工具 | 否 | 每個工具預算只有一個 `1d`、`7d` 或 `30d` 的 `budget_duration`。 |
| 代理程式工作階段 | 否 | `max_budget_per_session` 是每個工作階段一個上限，且沒有 `budget_duration`。 |

## 使用方式 {#how-to-use-it}

### 為金鑰加上期間 {#add-windows-to-a-key}

將 `budget_limits` 傳為 `{budget_duration, max_budget}` 物件的清單。`budget_duration` 可接受 LiteLLM 針對預算接受的任何期間，列於 [選擇期間](./budget_reset_and_tz.md#duration-formats)，而 `max_budget` 是 0 或以上的美元上限。每個期間在清單中只能出現一次。LiteLLM 會以 422 拒絕重複的期間、負數上限或無法解析的期間。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key_alias": "coding-assistant",
    "budget_limits": [
      {"budget_duration": "24h", "max_budget": 10},
      {"budget_duration": "30d", "max_budget": 100}
    ]
  }'
```

LiteLLM 會為每個期間儲存兩個自有欄位：`reset_at` 表示目前期間結束的時間，`window_start` 表示其開始的時間。將相同清單傳送至 `/key/update`，可為現有金鑰加上期間。建立金鑰的非管理員，無法讓某個期間的 `max_budget` 高於自己的上限，而金鑰擁有者只有在 [自助預算變更](./self_serve_budgets.md) 允許時，才能自行變更其期間。

### 在管理介面中加上期間 {#add-windows-in-the-admin-ui}

開啟 **Virtual Keys**，選取 **Create New Key**，展開 **Optional Settings** 並找到 **Budget Windows**。

<Image img={require('../../img/key_budget_window_1.png')} dark={require('../../img/key_budget_window_1_dark.png')} alt="金鑰表單中的預算期間區段" />

選取 **+ Add Budget Window** 以新增一列，從下拉式選單選擇期間並輸入花費上限。

<Image img={require('../../img/key_budget_window_2.png')} dark={require('../../img/key_budget_window_2_dark.png')} alt="帶有期間與花費上限的預算期間列" />

再新增一列並使用不同的期間，例如在每日 10 美元上限之上加上每月 100 美元上限。

<Image img={require('../../img/key_budget_window_3.png')} dark={require('../../img/key_budget_window_3_dark.png')} alt="兩個不同期間的預算期間" />

每列都會顯示其期間何時重設。

<Image img={require('../../img/key_budget_window_4.png')} dark={require('../../img/key_budget_window_4_dark.png')} alt="每個預算期間下方顯示的重設時程" />

下拉式選單提供每小時（`1h`）、每日（`24h`）、每週（`7d`）與每月（`30d`）。若要使用任何其他期間，請使用 API。若要變更現有金鑰的期間，請開啟該金鑰並編輯其設定，其中會出現相同的 **Budget Windows** 區段。

### 為團隊或內部使用者加上期間 {#add-windows-to-a-team-or-an-internal-user}

團隊與內部使用者可透過 API 接受相同的 `budget_limits` 清單。團隊的期間會限制所有以該團隊為範圍的請求花費。

```bash
curl -X POST 'http://0.0.0.0:4000/team/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "research",
    "budget_limits": [
      {"budget_duration": "1h", "max_budget": 20},
      {"budget_duration": "7d", "max_budget": 500}
    ]
  }'
```

團隊管理員無法變更團隊的期間，因為 `budget_limits` 不是 `team_admin_editable_team_fields` 可授權的欄位之一。請參閱 [選擇團隊管理員可編輯的內容](./access_control.md#choosing-what-team-admins-can-edit)。

```bash
curl -X POST 'http://0.0.0.0:4000/user/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "user_id": "alice",
    "budget_limits": [
      {"budget_duration": "1h", "max_budget": 1},
      {"budget_duration": "1mo", "max_budget": 100}
    ]
  }'
```

使用者的期間會套用於其個人 `max_budget` 適用的任何地方，也就是沒有團隊的金鑰，以及在 `general_settings.apply_user_budget_to_team_keys` 開啟時的團隊金鑰。請參閱 [將使用者預算套用至團隊金鑰](./access_management/inheritance.md#apply-user-budget-to-team-keys)。

### 為客戶加上期間 {#add-windows-to-a-customer}

客戶管理預算會在其 `budget` 物件內接受 `budget_limits`，可設定於客戶組織、團隊或成員，或設定於多位成員共用的預算範本上。範本上的每位成員會在每個期間內各自擁有花費。[為每位成員設定獨立額度](./customer_management/track-customer-spend.md#a-separate-allowance-for-each-member) 會逐步說明一個帶有每月與每年期間的範本。

### 變更或移除期間 {#change-or-remove-windows}

更新時的 `budget_limits` 會取代整個清單。`budget_duration` 仍在新清單中的期間，會保留其目前的 `reset_at` 與已計入的花費，因此提高上限不會重新開始該期間。新的期間會從其目前期間開始，而您未列出的期間會被捨棄。傳送空清單 `"budget_limits": []` 可移除所有期間。物件的 `max_budget` 與 `budget_duration` 會維持原樣。

### 檢查期間花費 {#check-window-spend}

`/key/info`、`/team/info` 與 `/user/info` 會回傳已儲存的 `budget_limits`，以及一個以期間為鍵、包含每個期間目前花費的 `budget_limits_usage` 對應表。LiteLLM 會從強制執行時使用的同一個計數器讀取該花費。

```bash
curl 'http://0.0.0.0:4000/key/info?key=sk-...' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "info": {
    "budget_limits": [
      {"budget_duration": "24h", "max_budget": 10.0, "reset_at": "2030-01-15T00:00:00+00:00", "window_start": "2030-01-14T00:00:00+00:00"},
      {"budget_duration": "30d", "max_budget": 100.0, "reset_at": "2030-02-01T00:00:00+00:00", "window_start": "2030-01-01T00:00:00+00:00"}
    ],
    "budget_limits_usage": {
      "24h": {"current_spend": 10.0},
      "30d": {"current_spend": 43.0}
    }
  }
}
```

## 限制 {#limits}

期間與單純的 `max_budget` 是同一物件上各自獨立的上限，先用完的那一個會阻擋它。LiteLLM 不會拿期間彼此比較，也不會拿期間與 `max_budget` 比較，因此請讓每個較短期間的上限低於較長期間的上限。

已滿的金鑰、團隊或使用者期間，會在 `reset_at` 之後重設工作的第一次執行時再次開啟，使用預設設定時可能在邊界之後最多約 10 分鐘。客戶管理期間則會在邊界之後的第一次請求時遞轉。請參閱 [調整重設工作](./budget_reset_and_tz.md#reset-job)。

在期間中途加上的期間，可能一開始就已有花費，因為 LiteLLM 會計算該物件自該期間開始以來所記錄的花費，例如每日期間自午夜起算的花費。

`throttle_on_budget_exceeded` 只涵蓋金鑰自有的 `max_budget`，因此已滿的期間仍會拒絕受節流的金鑰。預算警示會遵循 `max_budget` 與 `soft_budget`，因此用完的金鑰、團隊或使用者期間不會發出警示。請參閱 [節流超支金鑰](./budget_throttling.md) 與 [預算警示](./budget_alerts.md)。

`/budget/new` 接受 `budget_limits`，但帶有期間的預算列只能支援客戶管理。LiteLLM 會拒絕將它連結至金鑰、組織、專案、標籤、團隊成員、模型存取群組或以 `/customer/new` 建立的客戶，或在 `max_end_user_budget_id` 中指定它。

`POST /key/{key}/reset_spend` 也會清除金鑰上的每個期間，並從該時刻起為每個期間重新開始一個完整期間。對於以整天、整週或整月計的期間，之後的重設會再次落在慣用的行事曆邊界上，而每小時或更短的期間則會從新的起點繼續計數。

管理介面金鑰表單中的重設提示假設為午夜 UTC。期間實際上會在 `litellm_settings.timezone` 中重設，每週與每月期間在 `budget_reset_time` 重設，而 `7d` 期間會在星期一重設，即使每週提示寫的是星期日。

## 相關內容 {#related}

[預算遞轉](./budget_rollover.md) 說明金鑰、團隊或使用者期間之上的超支如何帶入下一個期間，[預算重設時間與時區](./budget_reset_and_tz.md) 列出每個期間的重設時間，而 [預算與花費上限](./budgets.md#how-stacked-budgets-combine) 說明期間如何與請求所屬的其他預算組合。
