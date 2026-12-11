---
title: 共用預算
description: 以 /budget/new 建立可重用的預算，並以 budget_id 將它附加到金鑰、客戶、標籤、組織、專案與模型存取群組。
---

# 共用預算 {#shared-budgets}

<SinceVersion v="1.38.0" />

共用預算是 LiteLLM 預算表中的一列，持有 `max_budget`、`budget_duration`、`tpm_limit` 與 `rpm_limit` 等限制。proxy 管理員以 `/budget/new` 建立它一次，任意數量的金鑰、客戶、標籤、組織、專案與模型存取群組之後都能以 `budget_id` 指向它。

## 運作方式 {#how-it-works}

列上的每個物件取得該列的限制，並以自己的花費對照這些限制，因此一列的作用像定價層級，永遠不匯集花費。當 $50 列上的一位客戶超過 $50 時，只有該客戶被封鎖。速率限制也是如此，因此 `rpm_limit: 100` 列上的兩支金鑰各可以每分鐘發送 100 個請求。若要限制許多呼叫者的合計花費，請把他們放進同一個團隊、標籤、組織或模型存取群組，改為對那個群組編列預算。

當列的 `budget_duration` 結束時，[重設工作](./budget_reset_and_tz.md#reset-job)會一起重設列上的每個物件。設定了自己 `budget_duration` 的金鑰依自己的排程重設。

`POST /budget/update` 為列上的每個物件變更該列。送到 `/organization/update`、`/tag/update`、`/customer/update` 或 `PUT /access_group/{access_group}/budget` 的預算欄位，以及送到 `/key/update` 的 `soft_budget`，也會寫入物件指向的列，因此在共用列上，它們會為列上的每個人變更限制。`/project/update` 則改為給專案一份共用列的自己的副本 <SinceVersion v="1.114.0-rc.1" />。

以下建立一列並把一位客戶附加到它。`POST /budget/info` 搭配 `{"budgets": ["pro-tier"]}` 讀回各列，`GET /budget/list` 列出全部。在 Admin UI 中，於 **Access Control** 下開啟 **Budgets** 並選取 **Create Budget**。

```bash
curl -X POST "$LITELLM_BASE_URL/budget/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"budget_id": "pro-tier", "max_budget": 50, "budget_duration": "30d", "rpm_limit": 100}'

curl -X POST "$LITELLM_BASE_URL/customer/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<customer-id>", "budget_id": "pro-tier"}'
```

## 支援的範圍 {#supported-scopes}

團隊與內部使用者把預算保留在自己的記錄上，LiteLLM 也自行管理團隊成員列，因此它們都不接受 `budget_id`。[Customer Management](./customers.md) 的組織、團隊與成員也接受 `budget_id`，而且它們是唯一接受帶有[預算視窗](./budget_windows.md)的列的物件。

### 每個範圍讀取的內容 {#what-each-scope-reads}

| 範圍 | 附加該列的方式 | 它套用的列欄位 |
| --- | --- | --- |
| 組織 | `/organization/new` 上的 `budget_id`，或由 proxy 管理員在 `/organization/update` 上設定 <SinceVersion v="1.114.0-rc.1" /> | `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` 與 `model_max_budget` <SinceVersion v="1.114.0-rc.1" /> |
| 專案 | `/project/new` 上的 `budget_id`，或由 proxy 管理員在 `/project/update` 上設定 <SinceVersion v="1.114.0-rc.1" /> | `max_budget`、`soft_budget`、`budget_duration` 與 `model_max_budget` <SinceVersion v="1.114.0-rc.1" /> |
| 虛擬金鑰 | `/key/generate` 或 `/key/update` 上的 `budget_id` | `soft_budget`，以及當金鑰自己沒有時，`max_budget`、`tpm_limit`、`rpm_limit`、`tpd_limit` 與 `model_max_budget`，和當金鑰自己沒有時的 `budget_duration` |
| 客戶 | `/customer/new` 或 `/customer/update` 上的 `budget_id`，或一個[預設客戶預算](./default_budgets.md) | `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit`、`tpd_limit`、`model_max_budget`、`model_tpm_limit`、`model_rpm_limit` |
| 標籤 | `/tag/new` 或 `/tag/update` 上的 `budget_id` | `max_budget`、`soft_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` 與 `model_max_budget` <SinceVersion v="1.114.0-rc.1" /> |
| 模型存取群組 | `PUT /access_group/{access_group}/budget` 上的 `budget_id` | `max_budget`、`soft_budget`、`budget_duration` |

## 限制 {#limits}

持有 [`budget_limits` 視窗](./budget_windows.md)的列不能附加到本頁的任何範圍，把視窗加入它們其中之一已在使用的列也會被拒絕。

`/key/generate` 在 `budget_id` 旁邊帶有 `soft_budget` 時，會給金鑰一個新的私有列並捨棄共用列，而[金鑰預設值](./default_budgets.md#limits)可以填入新金鑰自己的限制，之後這些限制會勝過列的限制。

`POST /budget/delete` 搭配 `{"id": "pro-tier"}` 會把該列從其上的金鑰、客戶、專案、標籤與模型存取群組分離，它們會失去該列的限制。組織或 Customer Management 使用的列不能刪除。
