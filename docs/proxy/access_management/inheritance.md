---
title: 存取繼承與預算優先順序
description: 組織、團隊、使用者與虛擬金鑰的權限如何在 LiteLLM 中結合，以及哪些預算可以封鎖各類請求。
---

# 存取繼承與預算優先順序 {#access-inheritance-and-budget-precedence}

{/* keep-version-note */}

權限可以指派給組織、團隊、使用者與虛擬金鑰。LiteLLM 會檢查這些權限，決定請求可以存取哪些模型、MCP 伺服器與代理程式。本頁說明權限如何繼承與檢查，以及哪些[預算](#budgets)可以封鎖請求。

```mermaid
flowchart TD
  accTitle: 組織、團隊、使用者與虛擬金鑰的關係
  accDescr: 組織包含一個團隊。使用者可以屬於該團隊。虛擬金鑰可以指派給團隊與使用者。
  O["組織"] -->|包含| T["團隊"]
  U["使用者"] -.->|屬於| T
  T -->|擁有| K["虛擬金鑰"]
  U -.->|擁有（指派時）| K
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

虛擬金鑰可以指派給團隊與使用者。下表說明團隊、使用者與組織的權限如何影響金鑰可以存取的內容。

## 指派給團隊的金鑰 {#keys-assigned-to-a-team}

使用者可以屬於多個團隊，但虛擬金鑰使用的是指派給它的團隊權限。[代表呼叫者行事的代理程式](./agents.md#act-for-the-caller)也可以轉送該呼叫者的使用者與團隊 ID。

| 資源 | 金鑰與團隊 | 使用者與組織 |
| --- | --- | --- |
| **模型** | 金鑰與團隊都必須允許該模型。存取群組可以允許額外的模型，詳見下文。 | 團隊成員的模型限制可以進一步限制存取。使用者的模型清單適用於沒有團隊的金鑰。LiteLLM 會在建立或更新團隊時檢查組織的模型清單，不會在每個請求上另外做組織模型檢查。 |
| **MCP 伺服器與工具** | 金鑰與團隊都必須允許該伺服器。未設定任何 MCP 伺服器的金鑰，預設會繼承其團隊的伺服器。工具權限也會一併檢查。 | 使用者與組織的權限可以進一步限制伺服器與工具。 |
| **代理程式** | 金鑰與團隊都必須允許該代理程式。未設定代理程式限制的金鑰會繼承其團隊的存取權。 | 團隊金鑰沒有額外的使用者或組織代理程式限制。 |

例如，若團隊允許 **Search** 與 **Support**，而其金鑰只允許 **Search**，該金鑰就只能呼叫 Search 代理程式。

### 存取群組可以擴大存取範圍 {#access-groups-add-grants}

指派給金鑰的已授權[存取群組](../access_groups.md)可以允許其團隊不允許的模型與 MCP 伺服器。至於代理程式，團隊也必須允許該代理程式。移除存取權時，請一併檢查存取群組權限與金鑰本身的權限。

標示為[所有金鑰皆可使用](../../mcp_control.md#public-mcp-servers-allow_all_keys)的 MCP 伺服器也可以授予存取權。設定 `general_settings.mcp_allow_all_keys_respects_mcp_scope: true`，即可把虛擬金鑰的 MCP 限制套用到這些伺服器。

## 沒有團隊的金鑰 {#keys-without-a-team}

個人金鑰只有在金鑰與其使用者都允許時才能呼叫模型。若使用者設有 `no-default-models`，其個人金鑰就無法呼叫模型。

預設情況下，個人金鑰不會繼承其使用者所屬團隊的權限。設定 `litellm_settings.personal_key_model_access_from_teams: true` 後，使用者的團隊中至少要有一個也允許該模型。此設定也會讓 MCP 伺服器與代理程式繼承使用者團隊的權限。上述 MCP 與代理程式權限檢查仍然適用。此設定預設為關閉。

[服務帳號金鑰](../service_accounts.md)屬於某個團隊，沒有使用者擁有者。金鑰的擁有者是被指派給它的使用者，可能與建立它的管理員不同。

## 空的選取項目可以還原存取權 {#empty-selections-can-restore-access}

清除選取項目可以移除限制，或還原繼承的存取權。

| 選取項目 | 意義 |
| --- | --- |
| 金鑰模型清單為空 | 金鑰不加上任何模型限制。團隊與使用者的限制仍如上所述適用。**All Team Models** 使用指派團隊的模型清單。 |
| 金鑰沒有 MCP 選取項目 | 金鑰預設繼承其團隊的 MCP 伺服器。[要求每個金鑰都有明確的 MCP 權限](../../mcp_control.md#require-keys-to-define-their-own-mcp-access)即可關閉此行為。**No MCP Servers** 會封鎖該金鑰的所有 MCP 存取。 |
| 金鑰或團隊沒有代理程式限制 | 代理程式存取預設為開放。設定 `general_settings.agent_access_default_deny: true`，即可要求非管理員金鑰必須有明確的代理程式權限。 |

若要完全停止某個應用程式的請求，請封鎖或刪除其虛擬金鑰。

## 預算 {#budgets}

一個請求可以同時落在多個預算之下。LiteLLM 會以各自的支出檢查每個適用預算，一旦其中任何一個用完就拒絕請求，因此最嚴格的現行上限勝出。請求的成本會計入它所屬的每個範圍，且沒有任何預算會從另一個預算中劃出，因此提高一個上限永遠不會解除另一個上限。當多個上限同時超額時，[錯誤](../budget_exceeded_errors.md)會指出其中一個，而提高該上限可能會讓下一個浮現。

### 哪些預算適用 {#budget-scope-matrix}

標示為「是」的儲存格表示 LiteLLM 會為該請求檢查該預算。未設定的預算永遠不會封鎖。

| 請求 | 金鑰 | 團隊 | 團隊成員 | 內部使用者 | 專案 | 組織 |
| --- | --- | --- | --- | --- | --- | --- |
| 個人金鑰 | 是 | 否 | 否 | 是 | 否 | 若金鑰有指定 |
| 由成員擁有的團隊金鑰 | 是 | 是 | 是 | [選擇加入](#apply-user-budget-to-team-keys) | 若金鑰屬於某個專案 | 是 |
| [服務帳號](../multi_tenant_architecture.md#service-accounts)金鑰，或其他沒有擁有者的團隊金鑰 | 是 | 是 | 否 | 否 | 若金鑰屬於某個專案 | 是 |
| 沒有團隊的 Claude Code 閘道或 `lite login` 工作階段，或 JWT | 否 | 否 | 否 | 是 | 否 | 若 JWT 有指定 |
| 上述情形但有團隊 | 否 | 是 | 是 | 選擇加入 | 否 | 是 |

組織是金鑰或 JWT 指定的組織，否則是團隊的組織。登入工作階段與 JWT 沒有金鑰預算，而透過 [JWT 金鑰對應](../jwt_key_mapping.md)對應的 JWT 會以其金鑰的身分執行，因此適用金鑰的列。在其所屬列之外，請求還會檢查它指定的客戶預算、請求或其金鑰上的每個[標籤](../tag_budgets.md)、授予該模型的[模型存取群組](../model_access_group_budgets.md)，以及[整個 proxy](../proxy_budget.md)。[各模型預算](../per_model_budgets.md)與[代理程式工作階段預算](../../a2a_iteration_budgets.md)會再加上各自的檢查。

### 團隊成員預算 {#team-member-budget-precedence}

成員自己的 `max_budget_in_team`（在 `/team/member_add` 或 `/team/member_update` 上設定）會取代該成員的團隊預設 `team_member_budget`，而沒有自己預算的成員會使用預設值。兩者都不會改變團隊的 `max_budget`，LiteLLM 會以整個團隊的支出另外檢查它。請參閱[團隊成員預算](../team_member_budgets.md)。

### 團隊請求上的個人預算 {#apply-user-budget-to-team-keys}

預設情況下，範圍屬於某個團隊的請求會略過內部使用者的個人 `max_budget`，改由團隊與團隊成員預算限制它。該使用者的支出仍會計入這些請求，因此團隊支出可能會用完其個人金鑰所依賴的個人預算。若要也檢查團隊金鑰與團隊工作階段的個人預算，請設定：

```yaml
general_settings:
  apply_user_budget_to_team_keys: true
```

服務帳號沒有使用者，因此無論如何都不適用個人預算。

### 客戶預算 {#customer-budget-resolution}

在 `user` 欄位或客戶標頭中指定的客戶永遠不是已驗證的使用者，如[客戶與內部使用者](../multi_tenant_architecture.md#customers-vs-internal-users)所述。其預算先是客戶自己的預算，否則是請求金鑰的 `end_user_budget_id`（只有 proxy 管理員可以設定），再否則是 `litellm_settings.max_end_user_budget_id`。`litellm_settings.max_end_user_budget` 接受美元金額，但 LiteLLM 永遠不會強制執行它，因此請改將 `max_end_user_budget_id` 指向 `/budget/new` 資料列。[客戶管理](../customers.md)會以相同方式檢查其組織、團隊與成員預算，各自獨立。

### 範例 {#examples}

**已提高額度的成員仍會被團隊上限封鎖。** 一個團隊有 `max_budget: 1000` 與 `team_member_budget: 120`，而一位成員有 `max_budget_in_team: 240`。一旦團隊的總支出達到 $1,000，該成員的下一個請求就會失敗，即使他們只花費了 $50，因為 LiteLLM 會獨立檢查團隊上限。

## 角色與限制 {#roles-and-limits}

[角色](../access_control.md)控制管理操作，例如建立金鑰或編輯團隊。模型、MCP 與代理程式權限控制金鑰可以呼叫的內容。[預算](#budgets)與[速率限制](../rate_limits.md)會限制使用量，而金鑰自身的限制不會覆寫適用於該請求的其他限制。

設定方式請參閱 [LLM 存取](./llm.md)、[MCP 存取](./mcp.md)與[代理程式存取](./agents.md)。
