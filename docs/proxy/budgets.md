---
title: 預算與支出上限
description: 在金鑰、使用者、團隊、組織、專案、客戶、標籤與模型存取群組上設定支出上限，並控制達到上限時會發生什麼事。
---

# 預算與支出上限 {#budgets-and-spend-limits}

{/* keep-version-note */}

預算會在下列其中一個範圍內限制 LiteLLM 的支出：

- [整個 Proxy](./proxy_budget.md)：通過 Proxy 的所有支出。
- [組織](./organization_budgets.md)：其團隊與金鑰的所有支出。即使金鑰未設定組織，團隊的金鑰支出仍會計入該團隊所屬的組織。
- [團隊](./team_budgets.md)：限定於該團隊的請求所支出的所有費用，涵蓋其金鑰、專案與成員。
- [團隊成員](./team_member_budgets.md)：一個人在一個團隊內的支出。
- [專案](./project_management.md)：一個專案中金鑰的支出。專案屬於一個團隊，因此這筆支出也會算入該團隊。
- [虛擬金鑰](./key_budgets.md)：一把 LiteLLM API 金鑰的支出。
- [內部使用者](./internal_user_budgets.md)：一個人在團隊以外的請求上的支出；當 `apply_user_budget_to_team_keys` 開啟時，團隊請求也會算入。
- [客戶](#customer-budgets)：您的應用程式的一位客戶的支出，以 `user` 欄位或客戶標頭識別，涵蓋傳送其 ID 的每一把金鑰。
- [標籤](./tag_budgets.md)：帶有該標籤的每個請求的支出，涵蓋所有金鑰與團隊。
- [模型存取群組](./model_access_group_budgets.md)：對群組內模型發出請求的支出，涵蓋所有呼叫端。
- [AI 工具](./ai_tool_budgets.md)：一種程式撰寫工具（例如 Claude Code 或 Cursor）在一個團隊內或為其一位成員所支出的費用。
- [代理程式工作階段](../a2a_iteration_budgets.md)：一個代理程式工作階段的支出，以代理程式的 `max_budget_per_session` 設定上限。

[每模型預算](./per_model_budgets.md)可將金鑰、內部使用者、團隊、團隊成員或客戶的預算，進一步限縮到單一模型。預算以美元計，選擇性的 `budget_duration`（例如 `1d`、`30d` 或 `1mo`）會依排程重設支出。

LiteLLM 會在呼叫提供者之前，檢查請求所屬的每一項預算；其中任何一項用完後，就會拒絕請求，直到該預算重設或您提高它為止。預算為選用，未設定預算的範圍沒有支出上限。[預算優先順序](./access_management/inheritance.md#budgets)列出每一種請求適用的預算，[身分](./multi_tenant_architecture.md#identities)說明這些範圍之間的關係。

本頁的所有內容都是限制呼叫端。[預算路由](./provider_budget_routing.md)是另一項功能：它會把流量從已用完自身預算的提供者、部署或標籤移開。[速率限制](./rate_limits.md)限制每分鐘的 token 與請求數，與預算分開設定。

若要建立、檢視或刪除金鑰本身，請參閱[虛擬金鑰](./virtual_keys.md)。本頁的 API 範例使用位於 `http://0.0.0.0:4000` 的 Proxy，以及 `LITELLM_MASTER_KEY` 中的管理員金鑰。

## 預算如何運作 {#how-budgets-work}

### 每個預算的設定位置 {#where-each-budget-is-set}

| 範圍 | 預算設定位置 |
| --- | --- |
| 整個 Proxy | `litellm_settings` 下的 `max_budget` 與 `budget_duration` |
| 組織 | `/organization/new` 或 `/organization/update` |
| 團隊 | `/team/new` 或 `/team/update` |
| 團隊成員 | 團隊上的 `team_member_budget`，或針對一位成員的 `max_budget_in_team` |
| 專案 | `/project/new` 或 `/project/update` |
| 虛擬金鑰 | `/key/generate` 或 `/key/update` |
| 內部使用者 | `/user/new` 或 `/user/update` |
| 客戶 | 客戶管理，或舊版終端使用者使用的 `/customer/new` |
| 標籤 | `/tag/new` 或 `/tag/update` |
| 模型存取群組 | `PUT /access_group/{access_group}/budget` |
| AI 工具 | `PUT /team/{team_id}/ai_tool_budgets` |
| 代理程式工作階段 | 代理程式 `litellm_params` 中的 `max_budget_per_session` |

### 共用預算與內嵌欄位 {#shared-budgets-and-inline-fields}

團隊、內部使用者與金鑰會把 `max_budget`、`budget_duration` 與相關欄位保留在各自的記錄上。組織、專案、客戶、標籤、模型存取群組與團隊成員資格，則把上限存放在以 `budget_id` 參照的預算記錄列中。以 `/budget/new` 建立的一列記錄可以同時支援多個物件，例如許多客戶共用的定價方案，而每個物件仍各自計算自己的支出。請參閱[共用預算](./shared_budgets.md)。

### 預算需要資料庫 {#budgets-need-a-database}

Proxy、組織、團隊、團隊成員、金鑰與使用者預算，都是對照從資料庫讀取的支出來執行，因此在[沒有資料庫的部署](./docker_quick_start.md#running-without-a-database)上，這些預算都不會限制任何支出。關於 Proxy 整體上限在這種情況下的行為，請參閱[整個 Proxy 預算](./proxy_budget.md)。

### 堆疊預算如何合併 {#how-stacked-budgets-combine}

LiteLLM 會檢查請求所屬的每一項預算，任何超出上限的範圍都會拒絕請求，因此最嚴格的有效上限勝出。提高其中一項上限絕不會解除另一項：一位成員的額度從 120 美元提高到 240 美元後，一旦團隊的共用預算用完，仍會遭到封鎖。[存取繼承](./access_management/inheritance.md#budgets)列出每一種請求適用的上限，[預算範圍矩陣](./access_management/inheritance.md#budget-scope-matrix)亦同。

### 預設預算 {#default-budgets}

`litellm_settings` 下的設定會在建立新內部使用者、團隊、金鑰與客戶的請求未設定預算時，為它們提供預算，例如 `max_internal_user_budget`、`default_team_params`、`default_key_generate_params` 與 `max_end_user_budget_id`；團隊自己的 `team_member_budget` 則對其成員發揮相同作用。適用哪一項預設值取決於物件的建立方式，例如 `/user/new`、SSO 登入或 JWT `user_id_upsert`。組織、專案、標籤與模型存取群組沒有預設值。請參閱[預設預算](./default_budgets.md)。

## 預算管理功能 {#budget-management-features}

這些功能會改變預算的設定、計算、重設或執行方式。每一項功能都有自己的頁面，其中有支援範圍的表格。

| 功能 | 用途 |
| --- | --- |
| [共用預算](./shared_budgets.md) | 以一列預算記錄支援多位客戶、金鑰、標籤或組織，例如一個定價方案。 |
| [預設預算](./default_budgets.md) | 自動為新使用者、團隊、金鑰與客戶提供預算。 |
| [每模型預算](./per_model_budgets.md) | 在範圍整體預算之下，限制個別模型的支出。 |
| [多重預算期間](./budget_windows.md) | 同時執行多個上限，例如每天 10 美元與每月 100 美元。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 依您的時區，將重設時間對齊日曆上的日、週與月。 |
| [預算遞轉](./budget_rollover.md) | 將超支或未用完的預算帶入下一個期間。 |
| [軟性預算與預算警示](./budget_alerts.md) | 在預算用完之前或用完時，以 Slack、webhook 或電子郵件提醒擁有者。 |
| [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) | 當團隊跨越固定金額的軟性預算時，寄送電子郵件給指定的收件人。 |
| [預算超限錯誤](./budget_exceeded_errors.md) | 了解並變更預算用完時呼叫端會收到的訊息。 |
| [節流超支金鑰](./budget_throttling.md) | 讓超支的金鑰變慢，而非停止服務。 |
| [預算備援](./budget_fallbacks.md) | 當金鑰的每模型預算用完時，重新路由到另一個模型。 |
| [臨時提高預算](./temporary_budget_increase.md) | 提高金鑰或團隊成員的預算，直到到期時間為止。 |
| [預算保留](./budget_reservation.md) | 為每項請求預留預估成本，避免大量並行請求同時超支。 |
| [Fail-closed 預算執行](./fail_closed_budgets.md) | 在 Redis 或資料庫中斷期間，拒絕無法驗證支出的請求。 |
| [免費模型與預算](./free_model_budgets.md) | 在預算用完後，仍可使用零成本模型。 |
| [自助變更預算](./self_serve_budgets.md) | 讓金鑰擁有者在限制內自行變更金鑰預算。 |

## 預算超限時 {#when-a-budget-is-exceeded}

遇到已用完預算的請求，會在 LiteLLM 呼叫提供者之前失敗。下列設定會變更回應內容、讓超支的金鑰變慢而非停止、決定無法讀取支出時的處理方式，並控制重設時結轉的內容。

### 回應代碼 {#response-code}

超支的請求預設會以錯誤類型 `budget_exceeded` 與狀態碼 422 失敗，`litellm_settings.budget_exceeded_status_code` 可變更狀態碼。代理程式工作階段預算與設定檔中的標籤預算，失敗方式有所不同。請參閱[預算超限錯誤](./budget_exceeded_errors.md)。

### 節流而非封鎖 {#throttle-instead-of-block}

設定 `throttle_on_budget_exceeded: true` 的金鑰，在超過自己的 `max_budget` 後仍會繼續提供服務，但只能使用 `litellm_settings.budget_exceeded_throttle_percentage` 所指定的 TPM 與 RPM 上限比例。請參閱[節流超支金鑰](./budget_throttling.md)。

### Fail-closed 與 fail-open {#fail-closed-vs-fail-open}

`general_settings.fail_closed_budget_enforcement: true` 會在無法驗證支出時，以 503 拒絕有預算的請求，而非放行。請參閱 [Fail-closed 預算執行](./fail_closed_budgets.md)。

### 模型預算超限時重新路由 {#reroute-on-model-breach}

當金鑰的每模型上限達到時，金鑰上的 `budget_fallbacks` 會把請求沿著其他模型的鏈重新路由，而非拒絕請求。請參閱[預算備援](./budget_fallbacks.md)。

### 重設時遞轉 {#rollover-at-reset}

`litellm_settings.budget_rollover: true` 會把超支帶入下一個期間，`rollover_max_budget` 則會把使用者或團隊成員未用完的預算以額度形式帶入下一個期間。請參閱[預算遞轉](./budget_rollover.md)。

## 支出警示 {#spend-alerts}

`soft_budget` 絕不會阻擋請求，會在支出跨越它時傳送警示。接近與跨越 `max_budget` 時，系統會以 Slack、webhook 或電子郵件傳送上限預算警示；電子郵件門檻可針對每把金鑰、團隊或團隊成員以百分比設定，每則警示預設每天最多重複一次。各範圍會發出警示與否，以及透過哪個管道，會因範圍而異。請參閱[軟性預算與預算警示](./budget_alerts.md)與[團隊軟性預算警示](./ui_team_soft_budget_alerts.md)。客戶管理會傳送自己的[預算 webhook](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks)。

## 角色與權限 {#roles-and-permissions}

### 管理員 {#admins}

Proxy 管理員可以設定與變更所有預算。團隊管理員可以變更其團隊內金鑰的預算；若要變更其他成員擁有的金鑰，則需要在 `general_settings.team_admin_editable_team_fields` 中列入 `member_key_budgets`。團隊管理員只能在 Proxy 管理員於 `general_settings.team_admin_editable_team_fields` 列出的欄位上變更團隊設定：列入 `max_budget` 時，他們可以維持或調降團隊預算；再列入 `raise_max_budget` 時，可以把預算提高到組織上限為止；而且他們永遠不能移除預算。請參閱[自助變更預算](./self_serve_budgets.md#admin-rules-for-key-budgets)與[選擇團隊管理員可以編輯的內容](./access_control.md#choosing-what-team-admins-can-edit)。

### 金鑰擁有者自助操作 {#self-serve-by-key-owners}

`general_settings.self_serve_budget_policy` 可讓建立金鑰且仍擁有金鑰的人，無需管理員即可調降金鑰預算，或在限制內提高它。請參閱[自助變更預算](./self_serve_budgets.md)。

### 團隊金鑰上的個人預算 {#personal-budgets-on-team-keys}

限定於團隊的金鑰受團隊與團隊成員預算管轄，擁有者的個人 `max_budget` 預設不適用。請設定 `general_settings.apply_user_budget_to_team_keys: true`，以同時執行個人預算。請參閱[將使用者預算套用到團隊金鑰](./access_management/inheritance.md#apply-user-budget-to-team-keys)。

### 團隊成員權限 {#team-member-permissions}

團隊上的 `team_member_permissions` 會列出其成員針對該團隊可以呼叫的路由，例如用於編輯團隊金鑰的 `/key/update`，或用於查看整個團隊用量的 `/team/daily/activity` 與 `/spend/logs`。透過 `/key/update` 進行的預算編輯，仍遵循上述規則。請參閱[團隊成員權限](./access_control.md#team-member-permissions)。

## 稽核預算變更 {#budget-changes}

開啟稽核記錄後，LiteLLM 會記錄金鑰、團隊或內部使用者的每次建立、更新與刪除，包括預算編輯，並記錄變更前後的值、變更者與使用的 API 金鑰。透過 `/budget/*` 或組織、專案、標籤與客戶端點所做的變更不會記錄。持有企業授權時，稽核記錄預設開啟，`litellm_settings.store_audit_logs` 可明確開啟或關閉。

若要記錄自動化金鑰所做變更背後的實際人員，請傳送 `litellm-changed-by` 標頭。只有當呼叫的金鑰或其團隊設有 `metadata.allow_litellm_changed_by_header: true` 時，LiteLLM 才會將它用作 `changed_by`；否則會記錄呼叫者的使用者 ID。請參閱[稽核記錄](./audit_logs.md)與[將管理變更歸屬到使用者](./audit_logs.md#attribute-management-changes-to-users)。

## 組織、團隊與專案預算 {#container-budgets}

組織包含團隊，團隊包含專案，金鑰可以屬於其中任何一層。容器之下每把金鑰的支出，都會計入該容器的預算。設定團隊的 `max_budget` 時，不得高於其組織的上限，但 LiteLLM 不會把各團隊的預算加總；組織的上限會在每次請求時分別檢查。完整逐步說明（包括管理介面的步驟）請參閱[組織](./organization_budgets.md)。

<EnterpriseFeature feature="組織或專案預算" />

### 設定容器預算 {#set-a-container-budget}

將 `max_budget`、`budget_duration`，以及選擇性的 `soft_budget`，傳送至 `/team/new`、`/organization/new` 或 `/project/new`。`soft_budget` 僅對團隊與專案發出警示；請參閱[軟性預算與預算警示](./budget_alerts.md)。組織與專案也接受 `budget_id`，用以連結一項[共用預算](./shared_budgets.md)。團隊可以在同時設定 `team_member_budget`，作為每位成員的預設額度。使用 Terraform 時，請使用 `litellm_team`、`litellm_organization`、`litellm_project` 與 `litellm_budget` 資源；請參閱 [Terraform](./configuration/terraform.md)。

```bash
curl -X POST 'http://0.0.0.0:4000/team/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_alias": "research",
    "max_budget": 1000,
    "soft_budget": 800,
    "budget_duration": "1mo",
    "team_member_budget": 120,
    "team_member_budget_duration": "1mo"
  }'
```

### 查看容器預算 {#check-a-container-budget}

`/team/info`、`/organization/info` 與 `/project/info` 會在預算欄位之外，回傳容器目前的 `spend`。

### 變更或移除容器預算 {#change-or-remove-a-container-budget}

將新的值傳送至 `/team/update`、`/organization/update` 或 `/project/update`。只有 Proxy 管理員，或該組織內團隊的組織管理員，可以用 `max_budget: null` 移除團隊的上限。

### 預設團隊預算 {#default-team-budgets}

未填寫 `max_budget` 或 `budget_duration` 的新團隊，會從 `litellm_settings.default_team_params` 取得這些值。組織與專案沒有 Proxy 層級的預設值。請參閱[預設預算](./default_budgets.md#teams)。

## API 金鑰預算 {#key-budgets}

### 建立時設定金鑰預算 {#set-a-key-budget-at-creation}

`/key/generate` 接受 `max_budget`、`budget_duration` 與 `soft_budget`，或連結預算記錄列的 `budget_id`；未設定自己的 `budget_duration` 的金鑰，會遵循該記錄列的重設排程。`budget_limits` 可一次設定多個期間，例如每日與每月上限；請參閱[多重預算期間](./budget_windows.md)。[每模型預算](./per_model_budgets.md)可限制個別模型。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"max_budget": 100, "budget_duration": "30d", "soft_budget": 80}'
```

### 查看金鑰預算與支出 {#check-a-key-budget-and-spend}

`/key/info` 會回傳金鑰在目前期間的 `spend`、所有期間合計的 `total_spend`、依模型區分的 `model_spend`，以及 `budget_reset_at`。

### 新增或變更金鑰預算 {#add-or-change-a-key-budget}

將新的值傳送至 `/key/update`。誰可以變更它們，請參閱[角色與權限](#roles-and-permissions)。

### 臨時提高預算 {#temporary-budget-increases}

`/key/update` 上的 `temp_budget_increase` 與 `temp_budget_expiry` 會在到期時間之前，把金額加到金鑰的 `max_budget` 上，兩者必須一起設定。請參閱[臨時提高預算](./temporary_budget_increase.md)。

### 移除金鑰預算 {#remove-a-key-budget}

請傳送 `max_budget: null` 至 `/key/update`，並傳送 `budget_duration: null` 以停止重設。

### API 金鑰預設預算 {#api-key-default-budgets}

`litellm_settings.default_key_generate_params` 會為未填寫 `max_budget` 與 `budget_duration` 的新金鑰補上這些值，`litellm_settings.upperbound_key_generate_params` 則會限制 `/key/generate` 接受的值。請參閱[預設預算](./default_budgets.md#keys)。

## 使用者預算 {#user-budgets}

一個人可以同時在三個地方持有預算：自己的帳戶、所屬的每個團隊，以及所屬的每個組織。

### 個人預算 {#personal-budget}

`/user/new` 或 `/user/update` 上的 `max_budget` 與 `budget_duration` 會限制使用者的個人支出。它適用於沒有團隊的金鑰；限定於團隊的金鑰會跳過個人預算，除非 `general_settings.apply_user_budget_to_team_keys` 為 true。`rollover_max_budget` 可讓未用完的預算帶入下一個期間；請參閱[預算遞轉](./budget_rollover.md)與[內部使用者](./internal_user_budgets.md)。

### 團隊內的預算 {#budget-inside-a-team}

團隊的 `team_member_budget` 與 `team_member_budget_duration` 會給每位成員相同的預設額度，`/team/member_add` 或 `/team/member_update` 上的 `max_budget_in_team` 則可為一位成員覆寫它。團隊自己的上限仍適用於所有成員的合計支出。請參閱[團隊成員](./team_member_budgets.md)與[團隊成員預算優先順序](./access_management/inheritance.md#team-member-budget-precedence)。

### 組織內的預算 {#budget-inside-an-organization}

`/organization/member_update` 接受 `max_budget_in_organization`，LiteLLM 會追蹤該成員在組織內的支出。支出達到該金額時，請求不會遭到拒絕，因此若要執行每人上限，請使用團隊成員預算。

### 查看與變更使用者預算 {#check-and-change-a-user-budget}

`/user/info` 會回傳使用者的支出與預算。請以 `/user/update` 或 `/user/bulk_update` 變更個人預算，以 `/team/member_update` 變更團隊成員的預算。

### 使用者預設預算 {#user-default-budgets}

`max_internal_user_budget` 與 `internal_user_budget_duration` 適用於透過 API、管理介面或 `lite login` 建立的使用者；`default_internal_user_params` 會在這些路徑上覆寫它們，而且只有 `default_internal_user_params` 適用於 JWT 佈建的使用者；請參閱[預設預算](./default_budgets.md#internal-users)。團隊的 `team_member_budget` 是該團隊內的預設值。關於不使用 SCIM 的分級額度，請參閱[分級 SSO 預算](./identity_provisioning.md#tiered-sso-budgets)。

## 客戶預算 {#customer-budgets}

客戶是您的應用程式所服務的人員或帳戶，與 LiteLLM 的內部使用者不同；請參閱[客戶與終端使用者](./multi_tenant_architecture.md#customers)。

### 客戶管理 {#customer-management}

<SinceVersion v="1.111.0" />

客戶管理會把客戶追蹤為組織、團隊與成員，以請求標頭識別。每一層都可以設定自己的預算，成員預算範本則會給每位成員一個預設額度。請在管理介面中設定，或透過 `/management/v1/customer_organizations`、`/management/v1/customer_teams` 與 `/management/v1/customer_members` 設定。請參閱[客戶管理](./customers.md#customer-budgets)與[設定客戶預算並讀取用量](./customer_management/track-customer-spend.md)。

### 舊版終端使用者 {#legacy-end-users}

較舊的整合方式會在請求的 `user` 欄位，或在 `x-litellm-customer-id` 或 `x-litellm-end-user-id` 標頭中傳送客戶 ID。請以 `/customer/new` 或 `/customer/update` 為該客戶設定預算，傳送 `max_budget` 或 `budget_id`，但不要兩者都傳。`/customer/info` 會回傳其支出，`/customer/delete` 會移除該記錄。請參閱[設定客戶預算](./legacy_end_users.md#setting-customer-budgets)。

### 預設客戶預算 {#default-customer-budget}

沒有自己預算的客戶，會使用呼叫金鑰的 `end_user_budget_id` 所指名的預算記錄列，否則使用 `litellm_settings.max_end_user_budget_id`。數字形式的 `max_end_user_budget` 不會被執行。請參閱[預設預算](./default_budgets.md#customers)、[客戶預算解析](./access_management/inheritance.md#customer-budget-resolution)與[所有客戶的預設預算](./legacy_end_users.md#default-budget-for-all-customers)。

## 標籤預算 {#tag-budgets}

### 資料庫中的標籤 {#tags-in-the-database}

請以 `/tag/new` 建立標籤，傳送 `max_budget` 與 `budget_duration`，或傳送 `budget_id`。帶有該標籤的請求所產生的支出，不論是透過金鑰的標籤或請求自己的標籤，都會計入該標籤；標籤超出上限後，請求會遭到拒絕。`/tag/info`、`/tag/update` 與 `/tag/delete` 可讀取、變更與移除標籤。請參閱[標籤預算](./tag_budgets.md)。

### 設定檔中的標籤 {#tags-in-config}

<EnterpriseFeature feature="在設定檔中定義標籤預算" />

`litellm_settings.tag_budget_config` 會在 `config.yaml` 中宣告標籤預算，每個標籤預算各有 `max_budget` 與 `budget_duration`。路由器的預算限制器會執行這些預算，說明請參閱[預算路由](./provider_budget_routing.md#tag-budgets)。這些設定檔中的標籤，與以 `/tag/new` 建立的標籤不同。

## 模型存取群組預算 {#model-access-group-budgets}

模型存取群組可以在接觸群組內模型的每把金鑰之間共用一項預算。請以 `PUT /access_group/{access_group}/budget` 設定，以 `GET` 讀取，以 `DELETE` 在相同路徑上移除。請參閱[模型存取群組預算](./model_access_group_budgets.md)。

## 每模型預算 {#per-model-budgets}

`model_max_budget` 會在金鑰、內部使用者、團隊、團隊成員或舊版客戶整體預算之下，限制個別模型的支出，每個模型各有自己的上限與重設期間。對已達上限的模型發出請求時，該請求會遭到拒絕，該範圍的其他模型則繼續運作；[預算備援](./budget_fallbacks.md)可改為把金鑰重新路由到另一個模型。請參閱[每模型預算](./per_model_budgets.md)。

## 預算與支出追蹤 {#spend-tracking}

### 沒有預付餘額 {#no-prepaid-balance}

預算會限制支出，不會持有預付餘額。支出是 LiteLLM 針對每項請求自行計算的成本，因此預算的準確度取決於背後的模型價格。請參閱[支出追蹤](./cost_tracking.md)與[自訂定價](./custom_pricing.md)。

### 支出欄位 {#spend-fields}

| 欄位 | 位置 | 意義 |
| --- | --- | --- |
| `spend` | 每個帶有預算的範圍 | 目前期間內的支出，在 `budget_reset_at` 時重設 |
| `total_spend` | 金鑰與團隊成員資格 | 終身支出，永不重設 |
| `model_spend` | 金鑰、內部使用者、團隊、專案與組織 | 依模型區分的支出 |
| `budget_reset_at` | 帶有 `budget_duration` 的範圍 | 目前期間結束的時間 |

### 重設工作 {#reset-job}

背景工作會重設 `budget_reset_at` 已過的預算，預設約每十分鐘執行一次，因此預算在期間結束後，仍可能維持封鎖數分鐘。每日、每週與每月期間會依設定的時區，對齊日曆邊界。請參閱[預算重設時間與時區](./budget_reset_and_tz.md#reset-job)。

### 期間支出儲存 {#window-storage}

每個 [`budget_limits` 期間](./budget_windows.md)的支出，會依實體與期間，存放在 `LiteLLM_BudgetWindowSpend` 資料表中，因此每個期間會依各自的排程重設。
