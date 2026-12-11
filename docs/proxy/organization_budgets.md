---
title: 組織預算
description: 限制 LiteLLM 組織中每個團隊、專案與金鑰的合計花費，並了解其中的團隊預算如何對照該上限檢查。
---

# 組織預算 {#organization-budgets}

{/* keep-version-note */}

<EnterpriseFeature feature="組織預算" />

組織預算限制組織中每個團隊、專案與金鑰合計的花費，以美元計。只有 proxy 管理員能建立組織或變更其預算。

## 運作方式 {#how-it-works}

當請求的金鑰帶有該組織的 `organization_id`，或金鑰所屬團隊屬於該組織時，該請求會計入該組織。本身沒有 `organization_id` 的團隊金鑰仍會計入，團隊專案中的金鑰也一樣。

### 請求當下 {#at-request-time}

LiteLLM 會在每個請求上檢查組織的花費，疊加在其下層的團隊、團隊成員、專案與金鑰預算之上。一旦該花費達到 `max_budget`，組織中每個團隊與金鑰的請求都會失敗，即使某個團隊還有預算額度。請參閱[預算優先順序](./access_management/inheritance.md#budgets)。

### 建立或變更團隊時 {#when-a-team-is-created-or-changed}

組織的 `max_budget` 也限制每個團隊自己的 `max_budget`。`/team/new` 與 `/team/update` 會以 400 拒絕較高的團隊值，訊息為 `Team max_budget (...) exceeds organization's max_budget (...)`，而把 `max_budget` 較高的團隊移入該組織會以 403 失敗。此檢查一次只比較一個團隊。LiteLLM 從不把各團隊預算的總和與組織的預算比較，因此多個團隊可以各取得組織的完整金額，之後調低組織預算也會讓較高的團隊預算維持原樣。請求當下的檢查才是限制其合計花費的機制。

### 每位成員的額度 {#per-member-allowances}

`/organization/member_update` 接受 `max_budget_in_organization`，將它儲存在成員資格上，LiteLLM 也會追蹤每位成員在組織中的花費。但從來沒有請求會因它而被拒絕。`/organization/member_add` 接受該欄位但不儲存它。若要限制單一個人，請使用[團隊成員預算](./team_member_budgets.md)。

## 設定預算 {#set-a-budget}

```bash
curl -X POST "$LITELLM_BASE_URL/organization/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"organization_alias": "<org-alias>", "max_budget": 1000, "budget_duration": "1mo"}'
```

在 Admin UI 中，於 **Organizations** 頁面選取 **+ Create New Organization** 並填寫 **Max Budget (USD)** 與 **Reset Budget**，或之後在該組織的 **Settings** 分頁以 **Edit Settings** 變更它們。

## 欄位 {#fields}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `max_budget` | `/organization/new`、`/organization/update` | 以美元計的組織合計花費上限。未設定時，只有其團隊與金鑰的預算適用。 |
| `budget_duration` | `/organization/new`、`/organization/update` | 組織花費重設的頻率，例如 `1mo`。未設定時預算永不重設。 |
| `budget_id` | `/organization/new`，或 `/organization/update` <SinceVersion v="1.114.0-rc.1" /> | 改從一個[共用預算](./shared_budgets.md)列取得限制。 |
| `spend`、`litellm_budget_table` | `GET /organization/info?organization_id=<organization_id>` 回應 | 目前花費，以及生效中的上限與重設日期。proxy 管理員、proxy 管理員檢視者與該組織的管理員可讀取它。 |
| `max_budget_in_organization` | `/organization/member_update` | 一個會被儲存與追蹤、但永不強制執行的每位成員金額。 |

[預算功能](./budgets.md#budget-features)列出了哪些範圍支援視窗、結轉、警示等功能。
