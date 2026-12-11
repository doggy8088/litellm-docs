---
title: 自助預算變更
description: 讓金鑰擁有者在不經管理員的情況下調低、或在限制內調高自己的虛擬金鑰預算，並了解哪些管理員可以在 /key/update 上變更金鑰預算。
---

# 自助預算變更 {#self-serve-budget-changes}

<SinceVersion v="1.107.0" />

`general_settings.self_serve_budget_policy` 讓建立虛擬金鑰且仍擁有它的人，在不經管理員的情況下變更該金鑰的 `max_budget`、`budget_limits` 與 `budget_duration`。它預設為 `disabled`，政策不允許的每項變更都由下方的[管理員規則](#team-admins-and-member_key_budgets)決定。

## 運作方式 {#how-it-works}

在 `/key/update` 上，LiteLLM 把請求與金鑰儲存的預算比較，將變更歸為三種之一：它收緊預算、它放寬預算，或它觸及永遠需要管理員的欄位，也就是 `spend`、`soft_budget`、`budget_id`，或連結到 `budget_id` 的金鑰上的 `max_budget` 與 `budget_duration`。當呼叫者的 `user_id` 同時與金鑰的 `user_id` 和 `created_by` 相符時，由政策決定該擁有者是否可以做這項變更。其他一切都走管理員規則，該規則以 403 拒絕其他呼叫者。在團隊金鑰上，在團隊中沒有角色的呼叫者，或其 `team_member_permissions` 中沒有 `/key/update` 的成員，會先收到 401。此政策也適用於送到 `/key/regenerate` 的預算欄位 <SinceVersion v="1.114.0-rc.1" />。

| 值 | 金鑰擁有者在不經管理員的情況下可變更的內容 |
| --- | --- |
| `disabled`（預設） | 無 |
| `lower_only` | 調低 `max_budget` 或為原本沒有的金鑰設定一個、新增視窗或調低視窗的上限，或清除 `budget_duration` |
| `ceiling` | `lower_only` 允許的一切，再加上調高或移除 `max_budget`、調高、刪除或重新命名視窗，以及設定或變更 `budget_duration`，範圍以 `/key/generate` 允許擁有者的程度為限。`key_generation_settings` 角色閘門適用，非團隊管理員的團隊成員需要在 `team_member_permissions` 中有 `/key/generate`，任何上限都不能超過呼叫者自己的 `max_budget`，如[虛擬金鑰預算](./key_budgets.md#how-it-works)所述，且當 `upperbound_key_generate_params.max_budget` 已設定時，不能移除 `max_budget` |

在 `ceiling` 下，高於呼叫者自己 `max_budget` 的上限會回傳 400。從 Admin UI 工作階段編輯的團隊金鑰沒有這種天花板，而同時是金鑰所屬團隊或其組織管理員的擁有者會走管理員路徑，同樣沒有天花板。視窗以其確切的 `budget_duration` 字串比對，因此把 `7d` 重新命名為 `1w` 會刪除一個視窗。送出 `budget_limits` 永遠算是一項變更，即使清單完全相同，政策也將它視為收緊。新的 `budget_duration` 算是放寬，因為它重新啟動重設排程 <SinceVersion v="1.109.0" />，但在沒有 `max_budget` 的金鑰上除外，那種情況下它不是預算變更。

在 `config.yaml` 的 `general_settings` 下或以 `/config/update` 設定政策。Admin UI 沒有對應的切換開關，但金鑰編輯表單會呼叫 `/key/update` 並遵循它。上述三個值以外的值會記錄警告並表現為 `disabled`。使用 `lower_only` 時，擁有者可以在其金鑰的每週視窗之下新增一個更緊的每日視窗。

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $OWNER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "budget_limits": [{"budget_duration": "7d", "max_budget": 50}, {"budget_duration": "24h", "max_budget": 5}]}'
```

## 支援的範圍 {#supported-scopes}

此政策只涵蓋虛擬金鑰。[內部使用者](./internal_user_budgets.md)、團隊、團隊成員、組織與專案預算仍由管理員管理。

### 團隊管理員與 `member_key_budgets` {#team-admins-and-member_key_budgets}

這些關於 `/key/update` 上預算欄位的規則，無論政策為何都適用。

| 呼叫者 | 金鑰 | 可變更的預算欄位 |
| --- | --- | --- |
| proxy 管理員 | 任何金鑰 | 全部 |
| 團隊管理員 | 他們在團隊中的自己的金鑰，以及沒有擁有者的團隊金鑰 | 全部 |
| 具備 `member_key_budgets` 的團隊管理員 <SinceVersion v="1.104.0" /> | 團隊其他成員擁有的金鑰 | `max_budget`、`budget_duration`、`soft_budget` 與 `budget_limits`，且請求不得變更其他任何欄位 |
| 團隊所屬組織的組織管理員 | 團隊中的任何金鑰，前提是他們是 `team_member_permissions` 中有 `/key/update` 的團隊成員 | 全部 |
| 具備 `/key/update` 的團隊成員 | 他們建立且仍擁有的金鑰 | 政策允許的內容 |

沒有 `member_key_budgets` 時，團隊管理員對另一位成員擁有的金鑰執行 `/key/update` 會回傳 403，無論它變更什麼。proxy 管理員透過把 `member_key_budgets` 加入 `general_settings.team_admin_editable_team_fields`，將該權限授予 proxy 上的每位團隊管理員，如[選擇團隊管理員可編輯的內容](./access_control.md#choosing-what-team-admins-can-edit)所述。
