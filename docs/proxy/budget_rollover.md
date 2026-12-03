---
title: 預算遞轉
description: 當 LiteLLM 重設預算時，將超支帶入下一個預算期間，或將未用完的預算以額度形式帶入下一個期間，最高不超過上限。
---

# 預算遞轉 {#budget-rollover}

<SinceVersion v="1.100.0" />

預設情況下，重設會讓下一個期間從零花費開始，因此超支會被免除，未用完的預算則會遺失。有兩個設定會改變帶入下一個期間的內容，而且它們可以各自使用或一起使用。

`litellm_settings.budget_rollover: true` 會帶入超支。重設時高於上限的花費會算入下一個期間，因此一個 100 美元預算若在期間結束時花了 110 美元，下一個期間開始時就已有 10 美元花費。這是整個代理程式共用的一個開關，涵蓋幾乎每個會重設的範圍。

`rollover_max_budget` <SinceVersion v="1.112.0" /> 會將未用完的預算以額度形式帶入下一個期間，最高不超過上限。請在內部使用者上設定它，或在團隊上設定 `team_member_rollover_max_budget` 作為其成員的上限。上限涵蓋基本預算加上帶入的額度，必須高於 `max_budget`，且需要一個重設期間。`max_budget: 100` 且 `rollover_max_budget: 150` 的使用者若花了 40 美元，下一個期間開始時會有 150 美元可用，因為 60 美元未用完，其中 50 美元符合上限。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 未用完的預算與超支跨越兩次重設帶入下一個期間
  accDescr: 一位內部使用者有每月 100 美元預算與 150 美元的遞轉上限，且 budget_rollover 已開啟。在 2030 年 1 月，他們花了 40 美元，因此在重設時 60 美元未用完，其中 50 美元會保留為額度。在 2 月，他們有 150 美元可用，而最後一個請求把花費推到 158 美元。在重設時，高於上限的 8 美元會以花費形式帶入 3 月，而額度會降至零，因此 3 月在 100 美元中剩下 92 美元。
  JAN["2030 年 1 月<br/>可用 100 美元<br/>已花費 40 美元"] -->|"重設：60 美元未用完，<br/>保留 50 美元為額度"| FEB["2030 年 2 月<br/>可用 150 美元<br/>已花費 158 美元"]
  FEB -->|"重設：高於上限的 8 美元<br/>以花費形式帶入"| MAR["2030 年 3 月<br/>可用 100 美元<br/>開始時已花費 8 美元"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

在每次重設時，LiteLLM 會先算出額度。未用完的金額，也就是基本 `max_budget` 加上目前額度再減去該期間花費，會成為新的額度，維持在零到上限減去 `max_budget` 之間。因此，期間結束時超出上限就不會留下額度。接著，在 `budget_rollover` 開啟的情況下，高於上限的花費，也就是 `max_budget` 加上任何額度，會在下一個期間保留為該預算的花費；若未開啟，花費會回到零。若圖中的使用者在 3 月不再花費，92 美元會未用完，而 4 月會再次以完整的 50 美元額度開始，因為額度永遠不會超過上限。當請求的實際成本高於剩餘空間，或金鑰 [受節流](./budget_throttling.md) 而非被阻擋時，花費可能在期間結束時高於上限。

## 適用時機 {#when-to-use-it}

當上限是隨時間計算的硬性額度，且超支應由下一個期間償還而非被免除時，請開啟 `budget_rollover`。固定每月額度的團隊因最後一個較長的請求而超支，或受節流的金鑰在超過其 `max_budget` 後仍繼續提供服務，接著會在下個月以較少的空間開始，因此平均值會維持在上限。這適合按期間核對花費、且希望超支從下一個期間扣除的財務團隊。

當各月用量不平均時，請設定 `rollover_max_budget`。多數月份用量很少的工程師，可將部分額度存起來供用量較大的月份使用，而上限可防止存款無限制地成長。`team_member_rollover_max_budget` 會為團隊中每位成員做同樣的事，該團隊會給成員預設預算。

若要一次性提高額度，請改用 [臨時預算提高](./temporary_budget_increase.md)，它會自行到期。若要讓群組共用餘裕而非帶入下一個期間，請給他們團隊預算並取消依成員上限。額度僅適用於內部使用者與團隊成員，因此需要每個期間更多空間的金鑰、團隊、組織或專案，需要更高的 `max_budget`。

## 支援範圍 {#supported-scopes}

### 超支帶入 {#overage-carry-over}

`litellm_settings.budget_rollover: true` 會同時為每個支援的範圍開啟此功能。

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 是 | 高於 `litellm_settings.max_budget` 的花費會在 `budget_duration` 重設時帶入。 |
| 組織 | 是 | 會在組織預算重設時帶入。 |
| 團隊 | 是 | 會帶入團隊的 `max_budget` 與每個 `budget_limits` 期間。 |
| 團隊成員 | 是 | 會帶入成員預算，以基本預算加上任何額度來衡量。 |
| 專案 | 是 | 會在專案預算重設時帶入。 |
| 虛擬金鑰 | 是 | 會帶入金鑰的 `max_budget`、其連結的預算列與每個 `budget_limits` 期間。 |
| 內部使用者 | 是 | 會帶入個人預算，以基本預算加上任何額度來衡量，以及每個 `budget_limits` 期間。 |
| 客戶 | 是 | 會帶入以 `/customer/new` 建立的客戶與客戶管理預算。客戶管理的 `budget_limits` 期間在每個期間開始時為空。 |
| 標籤 | 是 | 以 `/tag/new` 建立的標籤。`tag_budget_config` 中的標籤預算不會帶入。 |
| 模型存取群組 | 是 | 會在群組預算重設時帶入。 |
| AI 工具 | 否 | 每個工具預算在下一個期間開始時為零。 |
| 代理程式工作階段 | 否 | 工作階段預算沒有重設。其計數器只會在 `LITELLM_MAX_BUDGET_PER_SESSION_TTL` 之後到期。 |

### 未用完預算帶入 {#unused-budget-carry-over}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 否 | - |
| 組織 | 否 | `/organization/new` 接受 `rollover_max_budget`，但對組織花費沒有作用。 |
| 團隊 | 否 | 團隊自有預算不會獲得額度。`team_member_rollover_max_budget` 涵蓋其成員。 |
| 團隊成員 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `team_member_rollover_max_budget`，或在團隊成員預設值中使用 **Member Rollover Cap (USD)**。 |
| 專案 | 否 | - |
| 虛擬金鑰 | 否 | 金鑰沒有 `rollover_max_budget`。 |
| 內部使用者 | 是 | 在 `/user/new`、`/user/update` 或 `/user/bulk_update` 上設定 `rollover_max_budget`，或在使用者編輯表單中使用 **Rollover Cap (USD)**。 |
| 客戶 | 否 | - |
| 標籤 | 否 | - |
| 模型存取群組 | 否 | - |
| AI 工具 | 否 | - |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

### 將超支帶入下一個期間 {#carry-overage-into-the-next-period}

請在 `config.yaml` 中開啟它。

```yaml title="config.yaml"
litellm_settings:
  budget_rollover: true
```

當 `config.yaml` 未設定它時，代理程式管理員可改在管理介面 **Router Settings** 的 **General** 索引標籤上切換 `budget_rollover`，它會儲存於資料庫中並套用至每個執行個體。`config.yaml` 中的值會鎖定該開關。重設工作會在每次執行時讀取此設定，因此它會從下一次重設起生效。

### 將未用完的預算帶給使用者 {#carry-unused-budget-forward-for-a-user}

請將 `rollover_max_budget` 與低於它的 `max_budget` 及 `budget_duration` 一起設定。

```bash
curl -X POST 'http://0.0.0.0:4000/user/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_id": "alice", "max_budget": 100, "budget_duration": "1mo", "rollover_max_budget": 150}'
```

當使用者最終會有上限卻沒有 `budget_duration`、沒有 `max_budget`、`max_budget` 為零或以下，或 `max_budget` 等於或高於上限時，LiteLLM 會以 400 拒絕變更。這也適用於之後的編輯，因此請先清除上限，再移除重設期間。傳送 `"rollover_max_budget": null` 可關閉額度，這也會捨棄已獲得的任何額度。在管理介面中，請在 **Internal Users** 下開啟使用者，編輯它，並填寫 **Rollover Cap (USD)**。

額度會提高使用者個人預算的上限，因此它會套用於該預算適用的任何地方，也就是沒有團隊的金鑰，以及在 `general_settings.apply_user_budget_to_team_keys` 開啟時的團隊金鑰。它不會提高使用者的 `budget_limits` 期間。

### 將未用完的預算帶給團隊成員 {#carry-unused-budget-forward-for-team-members}

請在團隊的預設成員預算旁設定 `team_member_rollover_max_budget`。成員預算需要一個重設期間，可以是 `team_member_budget_duration`，或在建立團隊時未提供該值時使用團隊自有的 `budget_duration`。

```bash
curl -X POST 'http://0.0.0.0:4000/team/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_alias": "research",
    "max_budget": 2000,
    "budget_duration": "1mo",
    "team_member_budget": 100,
    "team_member_budget_duration": "1mo",
    "team_member_rollover_max_budget": 150
  }'
```

請將相同欄位傳送至 `/team/update`，以在現有團隊上新增、變更或清除它。在管理介面中，請在 **Teams** 下開啟團隊，前往 **Member Defaults**，選取 **Edit Defaults** 並填寫 **Member Rollover Cap (USD)**。團隊管理員只有在代理程式管理員將 `team_member_rollover_max_budget` 列入 `general_settings.team_admin_editable_team_fields` 時才能變更它。每位成員會各自獲得額度，而團隊的 `max_budget` 仍會限制所有成員的合計花費。

### 檢查帶入的額度 {#check-carried-credit}

對於有上限的使用者，`/user/info` 會回傳 `rollover_max_budget`、目前的 `rollover_credit` 與 `effective_max_budget`，後者是 `max_budget` 加上額度。`/team/info` 會為 `team_memberships` 中的每個項目回傳 `rollover_credit` 與 `effective_max_budget`。由 `budget_rollover` 帶入的超支，會顯示為新期間開始時的花費。

## 限制 {#limits}

超支是對 `max_budget` 加上任何額度來衡量，絕不包含 [臨時預算提高](./temporary_budget_increase.md)。因此，在提高額度生效期間高於基本預算的花費，在 `budget_rollover` 開啟時會帶入下一個期間。

[依模型預算](./per_model_budgets.md) 與 AI 工具預算絕不會帶入任何內容，而客戶管理的 `budget_limits` 期間在每個期間開始時為空。

對於 `budget_limits` 期間，LiteLLM 只會把帶入的超支保留在該期間的花費計數器中，而非資料庫，因此若 Redis 在該期間遺失該計數器，超支就會遺失。

遞轉只會改變重設時發生的事。沒有 `budget_duration` 的預算永遠不會重設，因此這兩個設定對它都沒有作用。

## 相關內容 {#related}

[預算重設時間與時區](./budget_reset_and_tz.md) 說明重設發生的時間，[多個預算期間](./budget_windows.md) 說明 `budget_limits`，而 [團隊成員](./team_member_budgets.md) 說明 `team_member_rollover_max_budget` 所建立的成員預算。
