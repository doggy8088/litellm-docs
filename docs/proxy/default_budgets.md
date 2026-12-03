---
title: 預設預算
description: 當建立內部使用者、團隊、團隊成員、金鑰與客戶的請求未設定預算時，自動為其提供預算的設定。
---

# 預設預算 {#default-budgets}

{/* keep-version-note */}

預設預算會補上無人設定的預算。大多數預設值是 `config.yaml` 中 `litellm_settings` 下的代理層級設定：內部使用者使用 `max_internal_user_budget`、`internal_user_budget_duration` 與 `default_internal_user_params`，團隊使用 `default_team_params`，金鑰使用 `default_key_generate_params` 與 `upperbound_key_generate_params`，客戶使用 `max_end_user_budget_id`。另外兩個預設值是按團隊設定：其成員使用 `team_member_budget`，每個 AI 工具則使用按成員區分的上限。`litellm_settings.max_budget` 搭配 `budget_duration` 是整個代理的單一預算。

使用者、團隊與金鑰的預設值會在 LiteLLM 建立物件時複製到物件上，因此之後變更預設值不會影響現有物件。團隊成員、AI 工具與客戶的預設值會在請求到達時查詢，因此變更後會立即影響所有依賴它的人。

## 運作方式 {#how-it-works}

適用哪個內部使用者預設值取決於使用者的建立方式，而這是最常見的意外來源。

```mermaid
flowchart LR
  accTitle: 新內部使用者會獲得哪個預設預算
  accDescr: 透過 user new 端點或 SCIM 建立的使用者會先採用 default_internal_user_params，只有在請求設定 internal_user 角色時才採用 max_internal_user_budget。首次透過管理 UI SSO 或 lite login 登入建立的使用者會從 max_internal_user_budget 開始，而 default_internal_user_params 會取代其指明的任何欄位。由團隊或組織 member_add 建立的使用者會採用 default_internal_user_params，若無則改用 max_internal_user_budget。由 JWT 驗證以 user_id_upsert 建立的使用者只會讀取 default_internal_user_params。
  NEW["/user/new 或 SCIM"] --> D1["default_internal_user_params，<br/>接著在 user_role 為 internal_user 時<br/>採用 max_internal_user_budget"]
  SSO["管理 UI SSO 或<br/>lite login，首次登入"] --> D2["max_internal_user_budget，<br/>由 default_internal_user_params<br/>中的欄位取代"]
  ADD["/team/member_add 或<br/>/organization/member_add"] --> D3["default_internal_user_params，<br/>否則為 max_internal_user_budget"]
  JWT["JWT user_id_upsert"] --> D4["只採用 default_internal_user_params"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

在 `/user/new`、`/team/new` 與 `/key/generate` 這類 API 呼叫中，請求中的 `max_budget` 或 `budget_duration` 一律優先於預設值。只有使用者的建立會讀取這些設定，[限制](#limits)中說明的更新路徑是唯一例外。

## 適用時機 {#when-to-use-it}

請使用預設值，確保沒有新物件在沒有上限的情況下開始運作。典型情況是為每位透過 SSO 登入的員工提供每月額度、為每個團隊提供起始預算以避免團隊意外不受限制、為自助使用者建立的金鑰設定上限，以及為尚未加入付費方案的應用程式每位客戶提供免費方案預算。

預設值不會變更已存在的物件。若要變更現有使用者或團隊，請使用 `/user/bulk_update`、`/user/update` 或 `/team/update`。若要為不同群組的人提供不同額度，請為每個群組使用一個團隊並設定各自的 `team_member_budget`，如[分層 SSO 預算](./identity_provisioning.md#tiered-sso-budgets)所示。若要在自己建立的物件之間共用同一組上限，請附加一個[共用預算](./shared_budgets.md)。

## 支援的範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理 | 否 | `litellm_settings.max_budget` 搭配 `budget_duration` 是代理唯一的預算，因此沒有預設值可設。請見[整個代理預算](./proxy_budget.md)。 |
| 組織 | 否 | 在 `/organization/new` 上設定 `max_budget` 或 `budget_id`。 |
| 團隊 | 是 | 在 `default_team_params` 中設定 `max_budget` 與 `budget_duration`。 |
| 團隊成員 | 是 | 在 `/team/new` 或 `/team/update` 上按團隊設定 `team_member_budget` 與 `team_member_budget_duration`。沒有代理層級的預設值。 |
| 專案 | 否 | 在 `/project/new` 上設定預算。 |
| 虛擬金鑰 | 是 | `default_key_generate_params`，接著為仍未設定的項目使用 `upperbound_key_generate_params`。`max_ui_session_budget` 會限制管理 UI 工作階段金鑰。 |
| 內部使用者 | 是 | `max_internal_user_budget`、`internal_user_budget_duration` 與 `default_internal_user_params`，取決於使用者的建立方式。 |
| 客戶 | 是 | `max_end_user_budget_id`，或呼叫金鑰的 `end_user_budget_id`，會為沒有自己預算的客戶指明一列預算。客戶管理會使用每個組織的預設成員範本。 |
| 標籤 | 否 | `tag_budget_config` 會在設定中為具名標籤宣告預算。它不會為新標籤提供預算。 |
| 模型存取群組 | 否 | 以 `PUT /access_group/{access_group}/budget` 設定預算。 |
| AI 工具 | 是 | 在 `PUT /team/{team_id}/ai_tool_budgets` 上設定 `default_member_max_budget`，為該工具的每位團隊成員提供上限，除非他們已有覆寫值。 |
| 代理程式工作階段 | 否 | 在每個代理程式上設定 `max_budget_per_session`。 |

## 使用方式 {#how-to-use-it}

### 設定 {#config}

```yaml title="config.yaml"
litellm_settings:
  max_budget: 5000
  budget_duration: "1mo"
  max_internal_user_budget: 120
  internal_user_budget_duration: "1mo"
  default_team_params:
    max_budget: 1000
    budget_duration: "1mo"
  default_key_generate_params:
    max_budget: 25
    budget_duration: "1mo"
  upperbound_key_generate_params:
    max_budget: 100
    budget_duration: "1mo"
  max_end_user_budget_id: "free-tier"
```

### 整個代理 {#whole-proxy}

整個代理沒有預設值。`litellm_settings.max_budget` 搭配 `budget_duration` 是其唯一的預算，詳見[整個代理預算](./proxy_budget.md)。

### 內部使用者 {#internal-users}

`max_internal_user_budget` 與 `internal_user_budget_duration` 是一般的預設值。`default_max_internal_user_budget` 是較舊的名稱，只有在未設定 `max_internal_user_budget` 時才會讀取。`default_internal_user_params` 接受與 `/user/new` 相同的欄位，例如 `max_budget`、`budget_duration`、`user_role` 與 `models`，而其 `max_budget` 在每個同時讀取兩者的路徑上都會優先於 `max_internal_user_budget`。在管理 UI 中，請在 **內部使用者** 的 **預設使用者設定** 分頁上編輯它。

| 使用者的建立方式 | `default_internal_user_params` | `max_internal_user_budget` |
| --- | --- | --- |
| `/user/new` | 填入請求未填的欄位，適用於 `proxy_admin` 以外的任何角色 | 只有在請求設定 `user_role: internal_user` 且 `max_budget` 仍未設定時才適用 |
| SCIM | 與 `/user/new` 相同 | 與 `/user/new` 相同。SCIM 使用者會獲得 `internal_user_viewer`，除非 `default_internal_user_params` 設定了 `user_role`，因此這通常不適用 |
| 管理 UI SSO 或 `lite login`，首次登入 | 取代其指明的欄位 | 會先套用於每位新使用者，無論角色為何 |
| 自訂 SSO 處理常式 | 取代其指明的欄位 | 只有在角色為 `internal_user` 且 `max_budget` 仍未設定時才適用 |
| `/team/member_add` 或 `/organization/member_add` 建立未知使用者 | 其 `max_budget` 與 `budget_duration` | 在 `default_internal_user_params` 沒有 `max_budget` 時使用 |
| JWT 驗證搭配 `user_id_upsert` | 其 `max_budget`、`budget_duration` 與其他使用者欄位 | 不讀取 |

請見[私人網路或沒有 SCIM](./identity_provisioning.md#no-scim)，了解依賴 `default_internal_user_params` 的 JWT 設定。

### 團隊 {#teams}

`default_team_params` 會為未填寫的新團隊填入 `max_budget`、`budget_duration`、`tpm_limit` 與 `rpm_limit`。它適用於 `/team/new` <SinceVersion v="1.82.3" />，以及 LiteLLM 從 SSO 群組、SCIM 群組與搭配 `team_id_upsert` 的 JWT 驗證所建立的團隊。請明確傳送 `budget_duration: null`，讓團隊不重設。當 `default_team_params` 未設定 `max_budget` 時，LiteLLM 仍會從較舊的 `default_team_settings` 清單的第一個項目取得一個值。在管理 UI 中，請在 **團隊** 的 **預設團隊設定** 分頁上編輯它。

### 團隊成員 {#team-members}

團隊的 `team_member_budget` 與 `team_member_budget_duration` 是每位成員的預設額度。沒有自己預算的成員共用一列預算，各自計入自己的花費，而 `/team/member_add` 或 `/team/member_update` 上的 `max_budget_in_team` 會為個別成員覆寫它。請見[團隊成員](./team_member_budgets.md)。

### 金鑰 {#keys}

`default_key_generate_params` 會為透過 `/key/generate` 與 `/key/service-account/generate` 建立的金鑰填入 `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` 與 `max_parallel_requests`。`upperbound_key_generate_params` 接著會以其上限填入仍未設定的項目，並拒絕超出上限的請求。優先順序為請求中的值，接著是 `default_key_generate_params`，最後是上限。明確設定 `budget_duration: null` 可避免 `default_key_generate_params` 設定重設週期，但 `upperbound_key_generate_params` 中的 `budget_duration` 仍會填入。`/user/new` 為新使用者建立的金鑰，以及管理 UI 工作階段金鑰，都不讀取這兩個設定。請見[預設 /key/generate 參數](./virtual_keys.md#default-keygenerate-params)與[上限 /key/generate 參數](./virtual_keys.md#upperbound-keygenerate-params)。

`max_ui_session_budget` 是每次管理 UI 登入工作階段金鑰的美元上限，涵蓋 Playground 與測試連線呼叫。預設值為 $1。

### 客戶 {#customers}

先為預設方案建立一列預算，再將 `max_end_user_budget_id` 指向它 <SinceVersion v="1.80.5" />。每位沒有自己預算的客戶，包含首次出現的客戶，都會採用該列的上限，例如 `max_budget`、`tpm_limit`、`rpm_limit` 與 `model_max_budget`，並各自計入自己的花費。

```bash
curl -X POST 'http://0.0.0.0:4000/budget/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"budget_id": "free-tier", "max_budget": 5, "budget_duration": "1mo"}'
```

金鑰的 `end_user_budget_id` <SinceVersion v="1.103.0" /> 會為透過該金鑰呼叫的客戶指明一列，並優先於 `max_end_user_budget_id`。只有代理管理員可以在 `/key/generate` 或 `/key/update` 上設定它，且該列必須存在。在管理 UI 中，它是金鑰的 **預設客戶預算**。客戶自己的預算一律優先於兩者。請見[客戶預算解析](./access_management/inheritance.md#customer-budget-resolution)。

在[客戶管理](./customers.md)中，沒有範本的新成員會採用其組織的預設成員範本，該範本以 `default_budget_template` 或 `default_budget_template_id` 設定。請見[成員預算範本](./customer_management/api_reference.md#member-budget-templates)。

### AI 工具 {#ai-tools}

在團隊的 **每種 AI 工具上限** 中，**每位成員預設值（美元）** 會為該工具設定 `default_member_max_budget`。每位對該工具沒有自己上限的成員都會獲得它。請見[每種 AI 工具上限](./ai_tool_budgets.md)。

## 限制 {#limits}

每當請求設定 `user_role: internal_user` 卻未附上 `max_budget` 或 `budget_duration` 時，`/user/update` 與 `/user/bulk_update` 都會重新套用 `max_internal_user_budget` 與 `internal_user_budget_duration`，即使使用者原本就已是該角色。若要在這類請求中保留使用者目前的預算，請一併附上預算欄位。

系統會接受但忽略純數字 `max_end_user_budget`，`max_user_budget` 也是如此。請使用 `max_end_user_budget_id` 搭配一列預算來設定客戶預算。

依賴金鑰 `end_user_budget_id` 的客戶花費，會在 `max_end_user_budget_id` 列重設時重設，而非依金鑰列的排程；當未設定 `max_end_user_budget_id` 時，則完全不會重設。

`default_key_generate_params` 與 `upperbound_key_generate_params` 會將其值寫入金鑰本身，因此透過 `budget_id` 使用[共用預算](./shared_budgets.md)建立的金鑰，會改用預設的 `max_budget`，而非該列的上限，除非請求設定了自己的值。

組織、專案、標籤、模型存取群組與代理程式工作階段沒有預設值。`tag_budget_config` 會為您在設定中指明的標籤宣告預算，由路由器強制執行，屬於 Enterprise 功能。請見[設定中的標籤](./budgets.md#tags-in-config)。

## 相關內容 {#related}

[預算](./budgets.md)涵蓋每個預算範圍，[共用預算](./shared_budgets.md)涵蓋客戶預設值所指向的列，而[預算優先順序](./access_management/inheritance.md#budgets)會列出每種請求適用的上限。
