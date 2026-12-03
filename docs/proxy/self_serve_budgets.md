---
title: 自助式預算變更
description: 讓金鑰擁有者無需管理員即可降低，或在限制內提高自己虛擬金鑰的預算，並了解哪些管理員可以變更金鑰預算。
---

# 自助式預算變更 {#self-serve-budget-changes}

<SinceVersion v="1.107.0" />

預設只有管理員可以變更虛擬金鑰的預算。`general_settings.self_serve_budget_policy` 可讓建立金鑰且仍擁有該金鑰的人，透過 `/key/update` 變更該金鑰的 `max_budget`、`budget_limits` 與 `budget_duration`，無需管理員介入。`disabled` 為預設值。`lower_only` 可讓擁有者收緊金鑰的預算。`ceiling` 還可讓擁有者放寬預算，但放寬幅度不得超過其在建立金鑰時以 `/key/generate` 所能達到的範圍。

本頁也說明還有哪些人可以變更金鑰預算：Proxy 管理員、團隊管理員、具有 `member_key_budgets` 權限的團隊管理員，以及具有 `/key/update` 團隊權限的團隊成員。

## 運作方式 {#how-it-works}

```mermaid
flowchart TD
  accTitle: 誰可以在 /key/update 上變更金鑰預算
  accDescr: Proxy 管理員一律可以變更。團隊管理員若要變更其他成員擁有的金鑰，需要 member_key_budgets 權限，且只能變更預算欄位。否則，金鑰擁有者在 self_serve_budget_policy 允許時可以進行變更；其他人必須是該金鑰所屬團隊或組織的管理員，否則會收到 403。
  REQ["/key/update 變更<br/>預算欄位"] --> PA{"Proxy 管理員？"}
  PA -->|是| OK["允許"]
  PA -->|否| TA{"團隊管理員，要變更<br/>其他成員擁有的金鑰？"}
  TA -->|是| MKB{"已開啟 member_key_budgets<br/>且只變更預算欄位？"}
  MKB -->|是| OK
  MKB -->|否| DENY["403"]
  TA -->|否| OWN{"呼叫者建立且<br/>仍擁有該金鑰？"}
  OWN -->|是| POL{"政策允許<br/>這項變更？"}
  POL -->|是| OK
  POL -->|否| ADM{"該金鑰所屬團隊的<br/>團隊或組織管理員？"}
  OWN -->|否| ADM
  ADM -->|是| OK
  ADM -->|否| DENY
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會將請求與金鑰儲存的預算進行比較，並將變更歸為三類：收緊預算、放寬預算，或觸及一律需要管理員的欄位。`lower_only` 可讓擁有者進行收緊變更，`ceiling` 還可讓擁有者在上限內進行放寬變更，其他情況則落入管理員規則。編輯團隊金鑰的團隊成員，還需要在團隊的 `team_member_permissions` 中具有 `/key/update`，否則請求會在上述規則執行前就回傳 401。傳送至 `/key/regenerate` 的預算欄位遵循相同的擁有者與管理員規則。<SinceVersion v="1.114.0" />

## 適用時機 {#when-to-use-it}

當由各人管理自己的金鑰，且您希望他們無需提交工單即可收緊金鑰時，請開啟 `lower_only`，例如為在 CI 中執行的金鑰新增每日區間，或在與承包商共用金鑰前降低金鑰上限。以這種方式進行的操作都無法提高支出，因此對多數團隊而言，這是安全的預設值。

當各人已在額度內自行建立金鑰，且應該能夠在這些金鑰之間調動預算時，請開啟 `ceiling`。擁有者提高或移除金鑰上限的幅度，不得超過 `/key/generate` 原本允許的範圍，因此這項變更絕不會超出其建立新金鑰時已能做到的範圍。

這項政策不會讓任何人獲得更多總預算。個人、團隊成員與團隊預算仍由管理員掌管，且各自仍會限制其涵蓋的請求。若要暫時給某人更多空間，請由管理員新增[臨時預算提高](./temporary_budget_increase.md)。若要讓團隊負責人管理其成員的金鑰預算，請依[下方](#team-admins-and-member_key_budgets)所述，為團隊管理員啟用 `member_key_budgets`。

## 支援的範圍 {#supported-scopes}

| 範圍 | 支援 | 設定方式 |
| --- | --- | --- |
| 整個 Proxy | 否 | - |
| 組織 | 否 | - |
| 團隊 | 否 | 團隊管理員可以在 `team_admin_editable_team_fields` 列出 `max_budget` 時降低團隊的 `max_budget`，並在同時列出 `raise_max_budget` 時提高它。請見[選擇團隊管理員可以編輯的內容](./access_control.md#choosing-what-team-admins-can-edit) |
| 團隊成員 | 否 | Proxy 管理員、團隊管理員或組織管理員會以 `/team/member_update` 設定成員預算 |
| 專案 | 否 | - |
| 虛擬金鑰 | 是 | `self_serve_budget_policy`，位於 `general_settings` 下。涵蓋金鑰建立者與擁有者在 `/key/update` 與 `/key/regenerate` 上對 `max_budget`、`budget_limits` 與 `budget_duration` 的操作 |
| 內部使用者 | 否 | 非管理員在自己的使用者上變更預算欄位時，`/user/update` 會回傳 403 |
| 客戶 | 否 | - |
| 標籤 | 否 | - |
| 模型存取群組 | 否 | - |
| AI 工具 | 否 | - |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

### 開啟 {#turn-it-on}

在 `config.yaml` 的 `general_settings` 下設定此政策，或在 `/config/update` 上以 `general_settings` 傳送。管理介面沒有提供切換開關。非 `disabled`、`lower_only` 或 `ceiling` 的值會記錄警告，並以 `disabled` 的方式運作。

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  self_serve_budget_policy: lower_only
```

此政策適用於來自 API 的 `/key/update`，也適用於呼叫相同路由的管理介面金鑰編輯表單。政策拒絕的變更會回傳 403，超出上限的 `ceiling` 變更則回傳 400。

### 各個值允許的內容 {#what-each-value-allows}

| 呼叫者建立且擁有的金鑰上的變更 | `disabled` | `lower_only` | `ceiling` |
| --- | --- | --- | --- |
| 降低 `max_budget`，或在原本沒有上限的金鑰上設定上限 | 管理員 | 擁有者 | 擁有者 |
| 提高 `max_budget`，或以 `null` 移除上限 | 管理員 | 管理員 | 擁有者，在上限內 |
| 新增 `budget_limits` 區間，或降低現有區間的上限 | 管理員 | 擁有者 | 擁有者 |
| 提高區間的上限，或刪除或重新命名區間 | 管理員 | 管理員 | 擁有者，在上限內 |
| 清除具有 `max_budget` 的金鑰上的 `budget_duration` | 管理員 | 擁有者 | 擁有者 |
| 在具有 `max_budget` 的金鑰上設定或變更 `budget_duration` | 管理員 | 管理員 | 擁有者，在上限內 |
| `spend`、`soft_budget`、`budget_id`，或連結至 `budget_id` 的金鑰上的 `max_budget` 與 `budget_duration` | 管理員 | 管理員 | 管理員 |

<SinceVersion v="1.109.0" /> 新的 `budget_duration` 會被視為放寬，因為它會從現在起重新啟動重設排程，可能讓已用完的金鑰獲得全新的期間。在沒有 `max_budget` 的金鑰上，沒有上限需要重設，因此該處的 `budget_duration` 不會被視為預算變更。`budget_limits` 中的區間會依其確切的 `budget_duration` 字串進行比對，因此將 `7d` 重新命名為 `1w` 會被視為刪除一個區間。重新傳送金鑰已有的 `max_budget` 或 `budget_duration` 不算變更。傳送 `budget_limits` 一律算作一次變更，即使清單完全相同，`lower_only` 與 `ceiling` 會將其視為收緊；傳送 `spend` 或 `soft_budget` 則一律需要管理員。

擁有者是指 `user_id` 同時符合金鑰的 `user_id` 與 `created_by` 的呼叫者。管理員為他人建立的金鑰，對該人而言並非自助式金鑰；重新指派給其他使用者的金鑰，對建立者而言也不再是自助式金鑰。

### `ceiling` 模式下的上限 {#the-ceiling-in-ceiling-mode}

當擁有者放寬預算時，LiteLLM 會檢查 `/key/generate` 對同一把金鑰會檢查的內容。

擁有者必須通過 `litellm_settings.key_generation_settings` 中的角色關卡，個人金鑰適用 `personal_key_generation.allowed_user_roles`，團隊金鑰適用 `team_key_generation.allowed_team_member_roles`。非團隊管理員的團隊成員還需要在團隊的 `team_member_permissions` 中具有 `/key/generate`。任一項未通過時，會落入管理員規則，並回傳 403。請見[限制金鑰產生](./virtual_keys.md#restricting-key-generation)。

新的 `max_budget` 以及每個 `budget_limits` 區間的上限，不得高於呼叫者自身的 `max_budget`，也就是發出請求的金鑰的 `max_budget`。對於來自管理介面工作階段的請求，則是使用者個人的 `max_budget`，若使用者沒有個人上限，則是工作階段自身的 `max_ui_session_budget` 上限（預設為 $1）。超出時會回傳 400，並附上 `cannot exceed the caller's own max_budget`。從管理介面編輯的團隊金鑰沒有這類上限，正如 `/key/generate` 對在該處建立的團隊金鑰也不設上限。

在設定 `litellm_settings.upperbound_key_generate_params.max_budget` 期間，擁有者無法移除金鑰的 `max_budget`。此上限也會限制每次 `/key/update` 上的 `max_budget` 與 `budget_duration`，管理員亦同。請見[Upperbound /key/generate 參數](./virtual_keys.md#upperbound-keygenerate-params)。

同時也是該金鑰所屬團隊或組織管理員的擁有者，可以跳過上限檢查，因為管理員規則已允許這項變更。

### 範例 {#example}

在開啟 `ceiling` 的情況下，Alice 使用自己的金鑰 `$ALICE_KEY`，其 `max_budget` 為 100。她建立了 `max_budget` 為 20 的 `sk-alice-ci`，並將其提高至 50：

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key": "sk-alice-ci", "max_budget": 50}'
```

若改為要求 150，則會回傳 400，因為這高於 `$ALICE_KEY` 上的 100。在 `lower_only` 下，提高至 50 會回傳 403，而在現有 7d 區間下新增較緊的 24h 區間仍然可行：

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key": "sk-alice-ci",
    "budget_limits": [
      {"budget_duration": "7d", "max_budget": 20},
      {"budget_duration": "24h", "max_budget": 5}
    ]
  }'
```

請見[多個預算區間](./budget_windows.md)，了解 `budget_limits` 的運作方式。

### 金鑰預算的管理員規則 {#admin-rules-for-key-budgets}

無論政策設為何值，這些規則一律適用。

| 呼叫者 | 金鑰 | 可以變更的預算欄位 |
| --- | --- | --- |
| Proxy 管理員 | 任何金鑰 | 全部，包含 `spend`、`soft_budget` 與 `budget_id` |
| 團隊管理員 | 其在團隊中的自有金鑰，以及團隊的服務帳戶金鑰 | 全部 |
| 具有 `member_key_budgets` 的團隊管理員 | 團隊中其他成員擁有的金鑰 | `max_budget`、`budget_duration`、`soft_budget` 與 `budget_limits`，且請求不得變更其他欄位 |
| 具有 `/key/update` 的團隊成員 | 其在團隊中的自有金鑰，以及團隊的服務帳戶金鑰 | 僅限 `self_serve_budget_policy` 在其建立的金鑰上允許的內容 |

在 `/key/update` 上，組織管理員需要在該金鑰所屬團隊中具有角色。屬於其未加入的團隊的團隊金鑰會回傳 401，其他使用者擁有的金鑰則回傳 403。組織管理員會以 `/team/update` 與 `/team/member_update` 為其組織的團隊與成員變更預算。

### 團隊管理員與 `member_key_budgets` {#team-admins-and-member_key_budgets}

<SinceVersion v="1.104.0" /> 沒有這項權限時，團隊管理員對其他成員擁有的金鑰發出 `/key/update`，無論請求變更什麼，都會回傳 403。具備此權限後，請求只能變更 `max_budget`、`budget_duration`、`soft_budget` 與 `budget_limits`；若請求同時變更任何其他欄位，包含 `spend`、`budget_id` 或臨時預算提高，則會回傳 403 並指明該欄位。無論如何，團隊管理員對自己的金鑰與團隊的服務帳戶金鑰仍保有完整權利。

請在管理介面的 **Settings** > **UI** > **Team admin editable fields** 下新增 `member_key_budgets`，或使用 `PATCH /update/ui_settings`，或在 `config.yaml` 的 `general_settings` 下設定。此清單適用於 Proxy 上的每位團隊管理員，範圍為其管理的團隊。

```bash
curl -X PATCH 'http://0.0.0.0:4000/update/ui_settings' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"team_admin_editable_team_fields": ["member_key_budgets"]}'
```

`PATCH /update/ui_settings` 需要 `STORE_MODEL_IN_DB=True`，且會取代整個清單，因此請一併納入已啟用的項目。請見[選擇團隊管理員可以編輯的內容](./access_control.md#choosing-what-team-admins-can-edit)，了解其他項目，以及設定檔與資料庫值如何互動。

### 團隊成員與 `/key/update` {#team-members-and-keyupdate}

團隊上的 `team_member_permissions` 會列出其成員可為該團隊呼叫的路由。`/key/update` 可讓成員編輯自己在團隊中的金鑰與團隊的服務帳戶金鑰，但這些金鑰上的預算欄位仍需要管理員，或在成員建立且擁有的金鑰上適用自助式政策。在 `ceiling` 下，提高團隊金鑰的預算還需要 `/key/generate`。請見[團隊成員權限](./access_control.md#team-member-permissions)。

## 限制 {#limits}

此政策僅涵蓋虛擬金鑰。內部使用者無法變更自己的個人預算，團隊、團隊成員、組織與專案預算仍由管理員掌管。這些預算各自仍會套用至其涵蓋的請求，因此提高金鑰上限絕不會讓擁有者超出涵蓋該請求的使用者、團隊成員或團隊預算。

`soft_budget` 仍僅限管理員使用，因為 LiteLLM 會將其儲存在金鑰的預算列上，而該列可能是來自 `/budget/new` 的共用層級。基於相同原因，擁有者無法變更 `budget_id`，或連結至該層級的金鑰上的 `max_budget` 與 `budget_duration`。

## 相關內容 {#related}

請見[預算與支出上限](./budgets.md)，了解每個預算範圍；[臨時預算提高](./temporary_budget_increase.md)說明管理員設定的短期提高；[以角色為基礎的存取控制](./access_control.md)則說明此處提及的角色。
