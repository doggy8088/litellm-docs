---
title: 預算結轉
description: 使用 budget_rollover 將超支結轉至下一個預算期間，或使用 rollover_max_budget 將未使用的預算作為額度結轉至上限為止。
---

# 預算結轉 {#budget-rollover}

<SinceVersion v="1.100.0" />

預設情況下，重設會讓下一個期間從零花費開始，因此超支會被寬免，未使用的預算則會消失。`budget_rollover` 會將超支結轉至下一個期間，適用於重設工作所重設的每一項預算，而 `rollover_max_budget` <SinceVersion v="1.112.0" /> 會將未使用的預算作為額度結轉，適用於內部使用者與團隊成員。

## 運作方式 {#how-it-works}

當 `litellm_settings.budget_rollover: true` 時，重設時超過上限的花費會保留在預算上，作為下一個期間的起始花費，因此在期間結束時花費為 $110 的 $100 預算，下一個期間會從 $10 開始。上限是 `max_budget` 加上任何額度，永不包含 [暫時調高預算](./temporary_budget_increase.md)。當某個請求的成本高於剩餘空間，或金鑰被 [節流](./budget_throttling.md) 而非封鎖時，花費會在期間結束時高於上限。當 `config.yaml` 未設定 `budget_rollover` 時，proxy 管理員可以在 Admin UI 的 **Router Settings** 的 **General** 索引標籤上開啟它，它會儲存在資料庫中。

`rollover_max_budget` 是基礎預算加上結轉額度的上限。每次重設時，未使用金額（即 `max_budget` 加上目前額度，再減去該期間的花費）會成為新額度，並保持在 0 與上限減去 `max_budget` 之間。`max_budget: 100` 且 `rollover_max_budget: 150` 的使用者若花費 $40，下一個期間開始時會有 $150 可用，因為 $60 未使用，其中 $50 能容納在上限之下。期間結束時超過上限，則不會留下額度。

上限必須高於 `max_budget`，`max_budget` 必須高於 0，而且預算需要 `budget_duration`，否則變更會回傳 400。`"rollover_max_budget": null` 會關閉額度並捨棄已取得的任何額度。`/user/info` 會回傳 `rollover_credit` 與 `effective_max_budget`，後者是 `max_budget` 加上額度，而 `/team/info` 會為 `team_memberships` 中的每個項目回傳兩者。

```bash
curl -X POST "$LITELLM_BASE_URL/user/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<user-id>", "max_budget": 100, "budget_duration": "1mo", "rollover_max_budget": 150}'
```

## 支援的範圍 {#supported-scopes}

| 設定 | 設定位置 | 涵蓋的範圍 |
| --- | --- | --- |
| `budget_rollover` | `litellm_settings`，或 Admin UI 中的 **Router Settings** | 整個 proxy、組織、團隊、團隊成員、專案、金鑰、內部使用者、以 `/customer/new` 建立的客戶、[Customer Management](./customers.md) 預算、標籤與模型存取群組，以及金鑰、團隊與內部使用者的 `budget_limits` 時間窗 |
| `rollover_max_budget` | `/user/new`、`/user/update` 或 `/user/bulk_update`，或使用者編輯表單中的 **Rollover Cap (USD)** | 內部使用者 |
| `team_member_rollover_max_budget` | `/team/new` 或 `/team/update`，或團隊成員預設值中的 **Member Rollover Cap (USD)** | 團隊成員 |

這兩項設定都不涵蓋 [個別模型預算](./per_model_budgets.md)、`tag_budget_config` 或代理程式工作階段。

## 限制 {#limits}

使用者的額度會提高其 [個人預算](./internal_user_budgets.md) 的上限，因此只適用於該預算適用的情況，而且不會提高使用者的 `budget_limits` 時間窗。只有當 proxy 管理員將 `team_member_rollover_max_budget` 列入 `team_admin_editable_team_fields` 時，團隊管理員才能變更它，如 [選擇團隊管理員可編輯的內容](./access_control.md#choosing-what-team-admins-can-edit) 所述。

LiteLLM 只將 `budget_limits` 時間窗結轉的超支保存在其花費計數器中，該計數器存放在 Redis 或每個 worker 的記憶體中，因此在期間內遺失該計數器會捨棄它。

沒有 `budget_duration` 的預算永不重設，因此這兩項設定都不會改變它。
