---
title: 團隊預算
description: 使用 max_budget 限制 LiteLLM 團隊在其金鑰、專案與成員上的所有花費，並了解誰可以設定它，以及它如何置於組織之下。
---

# 團隊預算 {#team-budgets}

{/* keep-version-note */}

團隊預算會以美元為單位，限制所有以該團隊為範圍的請求花費。Proxy 管理員與該團隊所屬組織的管理員可以設定它；經 proxy 管理員允許時，團隊管理員也可以變更它。

## 運作方式 {#how-it-works}

每一筆以該團隊為範圍的請求都會計入。這涵蓋任何帶有該團隊 `team_id` 的金鑰，不論擁有者是誰，包括服務帳戶與[專案](./project_management.md)金鑰，以及代表該團隊行事的 JWT 或 SSO 工作階段。一旦團隊花費超過 `max_budget`，每一筆以該團隊為範圍的請求都會失敗，直到預算重設或有人調高它為止。

團隊預算位於[組織預算](./organization_budgets.md)之下，並位於其內部的[團隊成員](./team_member_budgets.md)、專案與[金鑰](./key_budgets.md)預算之上。每一項都會個別檢查，因此即使某位成員或某把金鑰仍有剩餘額度，一旦團隊額度用完，仍會被阻擋。請參閱[預算優先順序](./access_management/inheritance.md#budgets)。

組織內的團隊，其 `max_budget` 不能高於該組織的預算。非 proxy 管理員的呼叫者，不能在組織之外建立 `max_budget` 高於其個人 `max_budget` 的團隊。

只有當 `general_settings.team_admin_editable_team_fields` 列出 `max_budget` 時，團隊管理員才能變更上限；只有當清單同時包含 `raise_max_budget` 時，才能調高它。他們永遠不能移除上限或變更 `budget_duration`。請參閱[選擇團隊管理員可編輯的項目](./access_control.md#choosing-what-team-admins-can-edit)。

## 設定預算 {#add-budgets-to-teams}

```bash
curl -X POST "$LITELLM_BASE_URL/team/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_alias": "<team-alias>", "max_budget": 500, "budget_duration": "1mo"}'
```

在 Admin UI 中，於 **Teams** 頁面選取 **Create Team**，並填寫 **Max Budget (USD)** 與 **Reset Budget**；或稍後在團隊的 **Settings** 索引標籤中以 **Edit Settings** 變更它們。

## 欄位 {#fields}

| 欄位 | 設定位置 | 用途 |
| --- | --- | --- |
| `max_budget` | `/team/new`、`/team/update` | 以美元計價的團隊總花費上限。`null` 會移除它。 |
| `budget_duration` | `/team/new`、`/team/update` | 團隊花費多久重設一次，例如 `1mo`。若未設定，預算永不重設。 |
| `soft_budget` | `/team/new`、`/team/update` | 低於 `max_budget` 的警示門檻，永不阻擋請求。請參閱[軟性預算與預算警示](./budget_alerts.md)。 |
| `team_member_budget` | `/team/new`、`/team/update` | 每位成員的預設上限。請參閱[團隊成員預算](./team_member_budgets.md)。 |
| `team_info.spend`、`team_info.budget_reset_at` | `GET /team/info?team_id=<team_id>` 回應 | 目前期間的團隊花費，以及它何時重設。 |
| `litellm_remaining_team_budget_metric` | [Prometheus](./prometheus.md#team---budget) | 每個團隊的剩餘預算，與 `litellm_team_max_budget_metric` 及 `litellm_team_budget_remaining_hours_metric` 並列。 |

[預算功能](./budgets.md#budget-features)列出哪些範圍支援時間窗、結轉、警示與其他功能。
