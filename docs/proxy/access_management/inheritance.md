---
title: 存取繼承與預算優先順序
description: 了解組織、團隊、使用者與虛擬金鑰的權限如何在 LiteLLM 中結合，以及哪些預算可能阻擋請求。
---

# 存取繼承與預算優先順序 {#access-inheritance-and-budget-precedence}

{/* keep-version-note */}

權限可以指派給組織、團隊、使用者與虛擬金鑰。LiteLLM 會檢查這些權限，決定請求可以存取哪些模型、MCP 伺服器與代理程式。本頁說明權限如何繼承與檢查，以及哪些[預算](#budgets)可能阻擋請求。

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

一個請求可能同時受到多個預算約束。LiteLLM 會將每個適用的範圍與其各自的花費計數器進行比對，當其中任何一個超出上限時，便以 `budget_exceeded` 錯誤拒絕請求，因此最嚴格的現行上限永遠具有決定性。提高其中一個上限並不會解除另一個上限，proxy 管理員角色也不會讓請求免於這些檢查。各上限的設定方式請參閱[預算與花費上限](../budgets.md#how-budgets-work)。

### LiteLLM 檢查的範圍 {#scopes-litellm-checks}

上限只有在其範圍能對應到該請求，且該範圍已設定上限時才適用。

| 範圍 | 與花費比對的上限 | 適用時機 |
| --- | --- | --- |
| 虛擬金鑰 | 金鑰的 `max_budget`，以及其 `budget_limits` 中的每個期間 | 請求以金鑰進行驗證。登入 session 與未對應的 JWT 沒有金鑰上限。 |
| 團隊 | 團隊的 `max_budget`，以及其 `budget_limits` 中的每個期間 | 金鑰或 session 屬於某個團隊的範圍。 |
| 團隊成員 | 成員自己的 `max_budget_in_team`，否則為團隊預設的 `team_member_budget` | 團隊範圍內的請求，且其金鑰或 session 有內部使用者擁有者。 |
| 內部使用者 | 使用者的個人 `max_budget`，以及其 `budget_limits` 中的每個期間 | 有內部使用者且沒有團隊的請求。團隊範圍內的請求僅在設定 [`apply_user_budget_to_team_keys`](#apply-user-budget-to-team-keys) 時適用。 |
| 專案 | 專案的 `max_budget` | 金鑰屬於某個[專案](../project_management.md)。 |
| 組織 | 組織的 `max_budget` | 金鑰指定了某個組織，否則其團隊屬於某個組織。 |
| 客戶 | 客戶的預算，依[順序解析](#customer-budget-resolution) | 請求帶有[客戶 ID](../customers.md)。 |
| 標籤 | 每個標籤的 `max_budget` | 請求上的標籤（包括金鑰自身的標籤）有[預算](../tag_budgets.md)。 |
| 模型存取群組 | 每個群組的 `max_budget` | 已授權該請求的[設有預算的存取群組](../model_access_group_budgets.md)。 |
| Proxy | `litellm_settings.max_budget` | 每個推論請求（設定時）。 |

[個別模型預算](../per_model_budgets.md)只針對請求的模型增加一項檢查。金鑰、使用者或團隊上的 `model_max_budget`，以及團隊為其成員設定的個別模型上限，會拒絕針對已用盡預算之模型的請求，其他模型則繼續運作。金鑰的[預算備援](../budget_fallbacks.md)可將這類請求改路由至另一個模型。

金鑰、團隊或專案上的 `soft_budget` 只會傳送[警示](../budget_alerts.md)，永遠不會阻擋請求。不產生費用的請求（例如呼叫定價為零的模型）會跳過預算檢查。

### 哪些上限適用於請求 {#budget-scope-matrix}

| 請求 | 可能適用的上限 |
| --- | --- |
| 沒有團隊的個人金鑰 | 金鑰上限與擁有者的個人上限。若金鑰指定了組織，也包括該組織的上限。 |
| 由成員擁有的團隊金鑰 | 金鑰上限、團隊上限、該成員在該團隊中的上限、若金鑰屬於某個專案則包括專案上限，以及組織上限。擁有者的個人上限僅在設定 [`apply_user_budget_to_team_keys`](#apply-user-budget-to-team-keys) 時適用。 |
| [服務帳號](../multi_tenant_architecture.md#service-accounts)金鑰 | 金鑰上限、團隊上限、若有專案則包括專案上限，以及組織上限。由於金鑰沒有使用者擁有者，因此不適用個人或成員上限。 |
| 沒有團隊的 [Claude Code SSO](../../tutorials/claude_code_gateway.md#gateway-setup) session | 使用者的個人上限。登入不會建立虛擬金鑰，因此不適用金鑰上限。 |
| 有團隊的 Claude Code SSO session | 團隊上限、成員上限與組織上限。個人上限僅在啟用該選項時適用。 |
| JWT | 與該使用者及請求所代表團隊的 SSO session 相同上限。若 token 中有多個相符的團隊 ID，則以團隊 ID 順序代表第一個可以呼叫該模型的團隊；與任何 LiteLLM 團隊都不相符的 ID 會被略過。若全部都不相符，請求會被拒絕，除非 `litellm_jwtauth` 中已啟用 `team_claim_fallback`，此時會改以使用者的唯一團隊為準。沒有團隊聲明時，僅屬於一個 LiteLLM 團隊的使用者仍代表該團隊，因此個人上限僅在啟用該選項時適用。設定 [`fallback_to_db_teams`](../jwt_user_team_auth.md#use-database-team-memberships) 後，可以使用該使用者的任何資料庫團隊。透過 [JWT 金鑰對應](../jwt_key_mapping.md)對應的 JWT 會以該金鑰的身分執行，因此適用金鑰相關列。 |
| 傳送客戶 ID 的應用程式金鑰 | 所有已適用於該金鑰的上限，再加上客戶的上限。 |

標籤、模型存取群組、個別模型與 proxy 上限可能適用於上述任何一列。各身分代表的意義請參閱[身分](../multi_tenant_architecture.md#identities)。

### 團隊成員覆寫與團隊預設值 {#team-member-budget-precedence}

明確的成員預算（以 `/team/member_add` 或 `/team/member_update` 上的 `max_budget_in_team` 設定）會取代團隊為該成員設定的預設個別成員額度。預設值（以團隊上的 `team_member_budget` 設定）適用於所有沒有自己 `max_budget_in_team` 的成員。成員的臨時提高額度（以 `/team/member_update` 上的 `temp_budget_increase` 搭配 `temp_budget_expiry` 設定）會加到適用的金額上，直到到期為止。兩者都不會改變團隊的總計 `max_budget`，LiteLLM 會另外檢查該上限。設定方式請參閱[團隊成員預算](../team_member_budgets.md)。

### 團隊請求上的個人預算 {#apply-user-budget-to-team-keys}

預設情況下，團隊範圍內的請求受團隊與團隊成員上限管轄，內部使用者的個人 `max_budget` 並不適用。若要同時對團隊金鑰與團隊 session 強制執行個人上限，請設定：

```yaml
general_settings:
  apply_user_budget_to_team_keys: true
```

此設定不會讓服務帳號金鑰擁有使用者擁有者，因此服務帳號請求仍會跳過個人與成員上限。

### 客戶預算解析順序 {#customer-budget-resolution}

客戶 ID 指明應用程式服務的對象；它不會改變已驗證的使用者，詳見[客戶與終端使用者](../multi_tenant_architecture.md#customers)。LiteLLM 會先使用客戶自己的預算，接著使用請求金鑰的 `end_user_budget_id`（只有 proxy 管理員可以設定），最後使用 proxy 層級的 `litellm_settings.max_end_user_budget_id`。

`litellm_settings.max_end_user_budget` 接受美元金額，但 LiteLLM 不會強制執行它。請改以 `/budget/new` 建立預算，並將 `max_end_user_budget_id` 指向該預算的 ID：

```yaml
litellm_settings:
  max_end_user_budget_id: customer-default
```

設定方式請參閱[客戶預算](../budgets.md#customer-budgets)。

### 實際範例 {#worked-examples}

**已提高額度的成員仍會被團隊上限阻擋。**某團隊的 `max_budget` 為 1000，預設 `team_member_budget` 為 120。管理員以 `max_budget_in_team` 將其中一名成員提高至 240。當團隊的合計花費達到 $1,000 時，該成員的下一個請求會被拒絕，即使其 240 的額度中只花了 $50，因為 LiteLLM 會另外檢查團隊上限。

**個人上限與團隊金鑰。**某使用者的個人 `max_budget` 為 50，且已花費 $60。其以團隊金鑰發出的請求預設仍會成功，因為團隊範圍內的請求會跳過個人上限。設定 `apply_user_budget_to_team_keys: true` 後，同樣的請求會被拒絕。

**沒有預算的客戶。**proxy 設定 `max_end_user_budget_id: trial`，而金鑰 A 設定 `end_user_budget_id: free-tier`。沒有自己預算的客戶透過金鑰 A 呼叫時受 `free-tier` 限制，透過金鑰 B 呼叫時受 `trial` 限制。以自己預算建立的客戶透過任一金鑰呼叫時都會保留自己的預算。

當多個上限同時超標時，拒絕訊息會指出其中一個，因此提高該上限後可能會出現下一個。

## 角色與限制 {#roles-and-limits}

[角色](../access_control.md)控制管理操作，例如建立金鑰或編輯團隊。模型、MCP 與代理程式權限控制金鑰可以呼叫的內容。[預算](#budgets)與[速率限制](../rate_limits.md)會限制使用量，而金鑰自身的限制不會覆寫適用於該請求的其他限制。

設定方式請參閱 [LLM 存取](./llm.md)、[MCP 存取](./mcp.md)與[代理程式存取](./agents.md)。
