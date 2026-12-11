---
title: 內部使用者預算
description: 以 max_budget 限制一位 LiteLLM 內部使用者在其個人金鑰上的花費，並了解該個人上限何時也會套用到其團隊金鑰。
---

# 內部使用者預算 {#internal-user-budgets}

{/* keep-version-note */}

內部使用者預算是單一使用者的個人上限（以美元計），以使用者身上的 `max_budget` 設定。它涵蓋使用者的個人金鑰，在團隊範圍的請求上會被略過，除非設定 `general_settings.apply_user_budget_to_team_keys: true`，不過這類請求仍會累計到使用者的花費，如[預算優先順序](./access_management/inheritance.md#budgets)所述。新建立的內部使用者可從 `litellm_settings.max_internal_user_budget` 取得預設的個人預算，詳見[預設預算](./default_budgets.md)。

## 運作方式 {#how-it-works}

當請求使用使用者擁有的金鑰（例如以 `/key/generate` 加上其 `user_id` 建立的金鑰），或以其身分行事的 JWT 或 SSO 工作階段時，該請求會計入該使用者。一旦使用者的花費達到 `max_budget`，其個人金鑰與工作階段上的請求就會失敗，直到預算重設或有人調高它。在團隊內部，則改由[團隊成員預算](./team_member_budgets.md)限制該使用者。

只有 proxy 管理員能變更既有使用者的預算。`/user/update` 是 proxy 管理員專用路由，因此內部使用者呼叫它會收到 401。變更會在處理它的 proxy 執行個體上立即生效，Redis 會將它廣播到其他執行個體。沒有 Redis 時，其他執行個體會繼續強制執行舊值，直到其快取的使用者副本到期為止，預設為 60 秒。

## 設定預算 {#set-a-budget}

```bash
curl -X POST "$LITELLM_BASE_URL/user/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<user-id>", "max_budget": 10, "budget_duration": "1mo"}'
```

在 Admin UI 中，從 **Internal Users** 頁面開啟該使用者，在 **Details** 分頁使用 **Edit Settings** 設定 **Max Budget (USD)** 與 **Reset Budget**，或選取 **Unlimited Budget** 移除上限。

## 欄位 {#fields}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `max_budget` | `/user/new`、`/user/update` | 以美元計的個人上限。`null` 會移除它。 |
| `budget_duration` | `/user/new`、`/user/update` | 使用者花費重設的頻率，例如 `1mo`。未設定時預算永不重設。 |
| `user_info.spend`、`user_info.budget_reset_at` | `GET /user/info?user_id=<user-id>` 回應 | 使用者在目前期間的花費（包含團隊範圍的請求），以及重設時間。 |

[預算功能](./budgets.md#budget-features)列出了哪些範圍支援視窗、結轉、警示等功能。
