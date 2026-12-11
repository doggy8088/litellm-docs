---
title: 團隊成員預算
description: 以團隊預設值 team_member_budget 與以 max_budget_in_team 設定的每位成員覆寫，限制每位使用者在一個 LiteLLM 團隊中的花費。
---

# 團隊成員預算 {#team-member-budgets}

{/* keep-version-note */}

團隊成員預算限制一位使用者在範圍限於一個團隊的請求上的花費，以美元計。由 proxy 管理員、該團隊的管理員與該團隊所屬組織的管理員設定它。

## 運作方式 {#how-it-works}

成員在團隊中的花費計算他們擁有的團隊金鑰，以及他們為團隊行事的 JWT 或 SSO 工作階段。身處兩個團隊的使用者在每個團隊有分開的預算與分開的花費。[團隊預算](./team_budgets.md)仍限制所有成員的合計，因此低於自己上限的成員，一旦團隊用完仍會被封鎖。請參閱[預算優先順序](./access_management/inheritance.md#budgets)。

團隊上的 `team_member_budget` 是每位沒有自己預算的成員的預設值。這些成員共用一個預算列，因此對預設值的變更會傳到他們所有人，他們的花費也依預設值的 `team_member_budget_duration` 一起重設，而不是依每位成員分開的日期。建立時未帶 `team_member_budget_duration` 的預設值，會複製團隊自己的 `budget_duration`。`max_budget_in_team` 給一位成員他自己的預算，之後對預設值的變更不會影響它，它依該成員的 `budget_duration` 重設。

團隊管理員只有在 `general_settings.team_admin_editable_team_fields` 列出 `team_member_budget`（或就其重設期間而言列出 `team_member_budget_duration`）時，才能變更預設值。每位成員的預算不需要額外權限。

### 後來新增的預算會計入既有花費 {#existing-spend-counts-against-a-budget-added-later}

LiteLLM 追蹤每位成員的花費，包括沒有預算的成員。沒有預算的成員沒有重設期間，因此該花費持續增長。在團隊的 **Members** 分頁上，**Current Period Spend (USD)** 是對照預算檢查的值，**Total Spend (USD)** 永不重設。

當您之後在團隊上設定 `team_member_budget`（它把每位沒有預算的成員連結到它），或為一位成員設定 `max_budget_in_team` 時，已累積的花費會立即計入新預算。一位在沒有預算時花了 $500 的成員，在管理員設定 $100 預算後，其下一個請求就會被拒絕。若新預算有重設期間，該成員會在下一次重設時解除封鎖。若沒有，他們會一直被封鎖，直到有人[重設他們的花費](#reset-a-team-members-spend)。

## 設定預算 {#set-a-budget}

```bash
curl -X POST "$LITELLM_BASE_URL/team/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "<team_id>", "team_member_budget": 120, "team_member_budget_duration": "1mo"}'
```

### 在 Admin UI 中設定團隊成員預算 {#set-team-member-budgets-in-the-admin-ui}

從 **Teams** 頁面開啟團隊，然後在 **Member Defaults** 分頁以 **Edit Defaults** 設定預設值，或在 **Members** 分頁中以成員列上的 **Edit member** 設定一位成員的預算。

### 更新團隊成員的預算 {#update-a-team-members-budget}

把一位成員的 `max_budget_in_team` 送到 `/team/member_update`，給他們自己的預算，它從他們的下一個請求起適用。原本在預設值上的成員會保留目前的重設日期，除非同一次呼叫送出 `budget_duration`，那會開始一個新期間。若要把成員放回預設值，請呼叫 `POST /team/{team_id}/member/{user_id}/reset_budget`，或在 **Members** 分頁上選取其預算旁的 **Use team default**。他們的花費會被保留。 <SinceVersion v="1.104.0" />

### 重設團隊成員的花費 {#reset-a-team-members-spend}

`POST /team/{team_id}/member/{user_id}/reset_spend` 搭配 `{"reset_to": 0}` 會設定成員目前期間的花費（對照其預算檢查的值），不改變預算。總花費與記錄會被保留，`reset_to` 不能高於成員目前的花費或預算。proxy 管理員、團隊管理員與組織管理員可呼叫它。只有 proxy 管理員能重設自己的花費，因此以自己為目標的團隊管理員或組織管理員會收到 403。在 Admin UI 中，於 **Members** 分頁上選取成員列上的 **Reset spend**。每次呼叫重設一位成員。 <SinceVersion v="1.100.0" />

## 欄位 {#fields}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `team_member_budget` | `/team/new`、`/team/update` | 以美元計的每位沒有自己預算的成員的預設上限。`null` 會移除預設值。 |
| `team_member_budget_duration` | `/team/new`、`/team/update` | 預設值的重設期間。`null` 會停止重設。 |
| `max_budget_in_team` | `/team/member_add`、`/team/member_update` | 以美元計的一位成員的上限，取代預設值。 |
| `budget_duration` | `/team/member_add`、`/team/member_update` | 一位成員自己的預算的重設期間。在 `/team/member_update` 上取代預設值的預算會保留預設值的期間。否則，沒有 `budget_duration` 的預算永不重設。 |
| `team_memberships` | `GET /team/info?team_id=<team_id>` 回應 | 每位成員目前期間的 `spend`、`total_spend`、`litellm_budget_table` 中的預算，以及 `budget_source`，其值為 `team_default`、`custom` 或 `none`。 |

[預算功能](./budgets.md#budget-features)列出了哪些範圍支援視窗、結轉、警示等功能。
