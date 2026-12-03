---
title: 共用預算
description: 使用 /budget/new 建立可重複使用的預算，再以 budget_id 附加到多把金鑰、客戶、標籤或組織上，各自計入自己的花費。
---

# 共用預算 {#shared-budgets}

<SinceVersion v="1.38.0" />

共用預算是 LiteLLM 預算資料表中的一列，存放 `max_budget`、`budget_duration`、`tpm_limit` 與 `rpm_limit` 等上限。先以 `/budget/new` 建立一次，再以其 `budget_id` 附加到金鑰、客戶、標籤、組織、專案或模型存取群組上。該列上的每個物件都獲得相同的上限，並各自計入自己的花費，因此一列就像一種定價方案。編輯該列後，其上的所有物件都會套用新的上限。

即使您從未呼叫 `/budget/new`，有幾個範圍仍會把預算存放在一列中。組織、專案、客戶、標籤、模型存取群組與團隊成員資格會把上限存放在由 `budget_id` 參照的列中，當您傳入 `max_budget` 這類預算欄位時，LiteLLM 會為其中一個物件建立專屬列。團隊、內部使用者與金鑰會把 `max_budget` 與 `budget_duration` 存放在自己的記錄上，而金鑰也可以透過 `budget_id` 指向一列。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 一列預算列支援多個物件
  accDescr: 名為 pro-tier 的預算列設有 50 美元的最高預算，每 30 天重設一次。兩位客戶與一把虛擬金鑰以 budget_id 指向它。各自保留自己的花費，因此已花費 50 美元的客戶會被阻擋，而另一位客戶與該金鑰仍可繼續使用。
  A["客戶 A<br/>花費 $12，可以使用"] -->|budget_id| ROW["預算列 pro-tier<br/>max_budget $50，budget_duration 30d"]
  B["客戶 B<br/>花費 $50，已被阻擋"] -->|budget_id| ROW
  K["虛擬金鑰<br/>花費 $3，可以使用"] -->|budget_id| ROW
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

每次請求時，LiteLLM 會從該列讀取上限，並與呼叫物件自己的花費比較，因此客戶 B 花費達到 $50 時，只會阻擋客戶 B。當該列的 `budget_duration` 結束時，重設工作會在同一時刻重設該列上所有物件的花費。擁有自己的 `budget_duration` 的金鑰則會依自己的排程重設。

## 適用時機 {#when-to-use-it}

當多個物件應獲得相同上限時，請使用共用預算。典型情況是為應用程式的客戶提供免費方案與付費方案，每種方案各是一列，許多客戶指向它；以及為一批金鑰提供標準額度與速率限制，如[預算與速率限制分級](./rate_limit_tiers.md)所示。將客戶或金鑰移至另一個方案只需變更一個 `budget_id`，變更方案只需呼叫一次 `/budget/update`。一列也是 `max_end_user_budget_id` 與金鑰的 `end_user_budget_id` 所指向的目標，用來為沒有自己預算的客戶提供預設值，詳見[預設預算](./default_budgets.md)。

共用列永遠不會合併花費。若要限制多位呼叫者的合計花費，請將他們放在同一個團隊、標籤、組織或[模型存取群組](./model_access_group_budgets.md)之下，並為該物件設定預算。若要為團隊的每位成員提供相同額度，請如[團隊成員](./team_member_budgets.md)所述設定團隊的 `team_member_budget`。[客戶管理](./customers.md)有自己的[成員預算範本](./customer_management/api_reference.md#member-budget-templates)，對其成員的運作方式相同。

## 支援的範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理 | 否 | 代理預算是 `litellm_settings` 下的 `max_budget`。 |
| 組織 | 是 | 在 `/organization/new` 上設定 `budget_id`，或在 `/organization/update` 上設定以移至另一列 <SinceVersion v="1.114.0" />。 |
| 團隊 | 否 | 團隊會把 `max_budget` 與 `budget_duration` 存放在團隊記錄上。 |
| 團隊成員 | 否 | LiteLLM 會自行管理這些列。團隊的 `team_member_budget` 會建立一列供每位沒有自己預算的成員共用，而 `max_budget_in_team` 會為一位成員建立專屬列。 |
| 專案 | 是 | 在 `/project/new` 上設定 `budget_id`，或在 `/project/update` 上設定以移至另一列 <SinceVersion v="1.114.0" />。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `budget_id`。金鑰自己的 `max_budget`、`tpm_limit`、`rpm_limit` 與 `model_max_budget` 會優先於該列。 |
| 內部使用者 | 否 | 使用者會把 `max_budget` 與 `budget_duration` 存放在使用者記錄上。 |
| 客戶 | 是 | 在 `/customer/new` 或 `/customer/update` 上設定 `budget_id`，或以 `max_end_user_budget_id` 與金鑰的 `end_user_budget_id` 為沒有自己預算的客戶提供預設值。客戶管理改用成員預算範本。 |
| 標籤 | 是 | 在 `/tag/new` 或 `/tag/update` 上設定 `budget_id`。 |
| 模型存取群組 | 是 | 在 `PUT /access_group/{access_group}/budget` 上設定 `budget_id`。 |
| AI 工具 | 否 | 工具上限是按團隊與成員透過 `/team/{team_id}/ai_tool_budgets` 存放，而非存放在預算列中。 |
| 代理程式工作階段 | 否 | `max_budget_per_session` 存放在代理程式的 `litellm_params` 中。 |

## 使用方式 {#how-to-use-it}

### 建立一列 {#create-a-row}

只有代理管理員可以建立、變更或刪除列。不填 `budget_id` 時，LiteLLM 會自動產生一個。

```bash
curl -X POST 'http://0.0.0.0:4000/budget/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "budget_id": "pro-tier",
    "max_budget": 50,
    "budget_duration": "30d",
    "tpm_limit": 100000,
    "rpm_limit": 100
  }'
```

`/budget/new` 也接受 `soft_budget`、`max_parallel_requests`、`tpd_limit`、`model_max_budget`、`model_tpm_limit`、`model_rpm_limit` 與 `budget_limits`。並非每個範圍都會讀取每個欄位，如[各範圍讀取的內容](#what-each-scope-reads)下的表格所示。

### 附加它 {#attach-it}

建立或更新物件時傳入該列的 ID。客戶的範例如下：

```bash
curl -X POST 'http://0.0.0.0:4000/customer/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_id": "customer-123", "budget_id": "pro-tier"}'
```

虛擬金鑰的範例如下，建立時不設定自己的 `max_budget`，讓該列的上限生效：

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "pro-key-1", "budget_id": "pro-tier"}'
```

標籤在 `/tag/new` 上接受 `budget_id`，組織在 `/organization/new` 上，專案在 `/project/new` 上，模型存取群組則在 `PUT /access_group/{access_group}/budget` 上。若要稍後將某個物件移至另一列，只需將新的 `budget_id` 傳送至 `/key/update`、`/customer/update`、`/tag/update`、`/organization/update`、`/project/update` 或存取群組端點。組織與專案在更新時接受新的 `budget_id` <SinceVersion v="1.114.0" />。每個物件的資訊端點，例如 `/customer/info`、`/key/info` 或 `/tag/info`，都會回傳該物件自己的 `spend`。

### 各範圍讀取的內容 {#what-each-scope-reads}

| 範圍 | LiteLLM 套用的列欄位 |
| --- | --- |
| 組織 | `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` |
| 專案 | `max_budget`、`soft_budget`、`budget_duration` |
| 虛擬金鑰 | `soft_budget`，以及金鑰本身沒有值時才套用的 `max_budget`、`tpm_limit`、`rpm_limit`、`tpd_limit` 與 `model_max_budget`，以及金鑰沒有設定時才套用的 `budget_duration` |
| 客戶 | `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit`、`tpd_limit`、`model_max_budget`、`model_tpm_limit`、`model_rpm_limit` |
| 標籤 | `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` |
| 模型存取群組 | `max_budget`、`budget_duration` |

來自一列的速率限制也是按物件計算：兩把金鑰共用一列 `rpm_limit: 100` 時，每把金鑰每分鐘各自可以發送 100 個請求。

### 讀取與變更列 {#read-and-change-rows}

`POST /budget/info` 搭配 `{"budgets": ["pro-tier"]}` 會回傳列出的列。`GET /budget/list` 會回傳所有列，而 `GET /management/v1/budgets` <SinceVersion v="1.96.0" /> 會以分頁方式回傳，並支援排序與篩選。代理管理員與管理員檢視者都可以讀取這兩個清單。

`POST /budget/update` 會變更該列上每個物件的設定。請傳送 `budget_id` 以及只需變更的欄位。

```bash
curl -X POST 'http://0.0.0.0:4000/budget/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"budget_id": "pro-tier", "max_budget": 75}'
```

`POST /budget/delete` 搭配 `{"id": "pro-tier"}` 會移除一列。請見[限制](#limits)，了解仍在使用該列的物件會發生什麼事。

### 管理 UI {#admin-ui}

開啟 **存取控制** 下的 **預算** 並選擇 **建立預算**。輸入 **預算 ID**、**最高預算** 及其 **重設週期**，以及選填的 **每分鐘 token 數**、**每分鐘請求數** 與 **每日批次 token 數** 上限。從列的操作選單中編輯或刪除列。在金鑰表單上，代理管理員可以選擇一列作為金鑰的 **預設客戶預算**，這會設定其 `end_user_budget_id`。

## 限制 {#limits}

傳送至物件自身更新端點的預算欄位會編輯其指向的列。在共用列上，傳送至 `/organization/update`、`/project/update`、`/customer/update`、`/tag/update` 或 `PUT /access_group/{access_group}/budget` 的 `max_budget`，或傳送至 `/key/update` 的 `soft_budget`，會變更該列上每個物件的上限。若要變更單一物件，請先將其移至自己的列。

有幾種建立請求會以專屬列取代共用列。`/key/generate` 在 `budget_id` 旁邊加上 `soft_budget` 時，會為該金鑰建立新列並捨棄共用列；`/customer/new` 在 `budget_id` 旁邊加上任何其他預算欄位時也是如此（`max_budget` 與 `budget_id` 並用時會被拒絕）。在金鑰上，`default_key_generate_params` 與 `upperbound_key_generate_params` 也可能填入金鑰自己的 `max_budget`、`budget_duration`、`tpm_limit` 與 `rpm_limit`，這些值接著會優先於該列。請見[預設預算](./default_budgets.md)。

帶有 [`budget_limits` 區間](./budget_windows.md)的列，例如在管理 UI 中以 **每月與每年** 重設選項建立的列，無法附加到本頁的任何範圍，而為其中一個範圍已在使用的列加上區間也會被拒絕。區間適用於[客戶管理](./customers.md)。

刪除仍有金鑰、客戶、專案、標籤或模型存取群組使用的列會將其分離，而這些物件會失去其上限。組織使用的列無法刪除，而客戶管理範本則透過客戶管理刪除。透過 `/budget/*` 進行的變更不會記錄在[稽核記錄](./audit_logs.md)中。

## 相關內容 {#related}

[預算](./budgets.md)涵蓋每個預算範圍，[預設預算](./default_budgets.md)涵蓋將新客戶指向一列的設定，而[舊版終端使用者](./legacy_end_users.md#assign-pricing-tiers)會完整說明客戶定價分級的流程。
