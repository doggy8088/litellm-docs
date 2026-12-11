---
title: 預設預算
description: 當建立新內部使用者、團隊、團隊成員、金鑰與客戶的請求未設定預算時，給予他們預算的設定，以及每項設定的適用方式。
---

# 預設預算 {#default-budgets}

{/* keep-version-note */}

預設預算會填補新物件上無人設定的預算。Proxy 管理員在 `config.yaml` 的 `litellm_settings` 下設定大多數預設值，而每個團隊的 `team_member_budget` 是其自身成員的預設值。

## 運作方式 {#how-it-works}

使用者、團隊與金鑰的預設值會在 LiteLLM 建立物件時複製到物件上，因此之後變更預設值不會影響既有物件。團隊成員與客戶的預設值會在每個請求時讀取，因此變更會觸及依賴它們的每個人。建立請求中的 `max_budget` 或 `budget_duration` 永遠優先於預設值，而 `/team/new` 上明確的 `"budget_duration": null` 會略過團隊預設重設期間。金鑰遵循 [限制](#limits) 下的規則。

```yaml title="config.yaml"
litellm_settings:
  max_internal_user_budget: 120
  internal_user_budget_duration: "1mo"
  default_team_params:
    max_budget: 1000
    budget_duration: "1mo"
  default_key_generate_params:
    max_budget: 25
  upperbound_key_generate_params:
    max_budget: 100
  max_end_user_budget_id: "free-tier"
```

### 為所有內部使用者設定預設預算 {#set-default-budget-for-all-internal-users}

`max_internal_user_budget` 與 `internal_user_budget_duration` 是單純的預設值，而 `default_max_internal_user_budget` 是較舊的名稱，只在 `max_internal_user_budget` 未設定時讀取。`default_internal_user_params` 接受 `/user/new` 欄位，例如 `max_budget`、`budget_duration`、`user_role`、`models` 與 `teams`，而 Admin UI 中 **Internal Users** 的 **Default User Settings** 索引標籤可編輯它。新使用者獲得哪一項，取決於 LiteLLM 建立使用者的方式。

| 使用者的建立方式 | 獲得的預算 |
| --- | --- |
| `/user/new` 或 SCIM | `default_internal_user_params` 填補請求未填的欄位，除非請求設定 `user_role: proxy_admin`。只有當請求設定 `user_role: internal_user` 且尚未設定 `max_budget` 時，`max_internal_user_budget` 才適用。除非 `default_internal_user_params` 設定 `user_role`，否則 SCIM 使用者會獲得 `internal_user_viewer` |
| 首次 Admin UI SSO 或 `lite login` 登入 | 先套用 `max_internal_user_budget`，不論角色為何，然後 `default_internal_user_params` 取代它指名的每個欄位 |
| `/team/member_add` 或 `/organization/member_add`，且使用者尚不存在 | 來自 `default_internal_user_params` 的 `max_budget` 與 `budget_duration`，否則為 `max_internal_user_budget` 與 `internal_user_budget_duration` |
| 帶有 `user_id_upsert` 的 JWT 驗證 | 只有 `default_internal_user_params` |

這些預設值設定使用者的 [個人預算](./internal_user_budgets.md)。[為 SSO 使用者設定每月額度](./identity_provisioning.md#set-monthly-allowances-for-sso-users-without-scim) 說明了落在團隊金鑰上的 SSO 登入。

## 支援的範圍 {#supported-scopes}

| 範圍 | 設定 | 作用 |
| --- | --- | --- |
| 內部使用者 | `max_internal_user_budget`、`internal_user_budget_duration`、`default_internal_user_params` | 請參閱 [上方](#set-default-budget-for-all-internal-users) |
| 團隊 | `default_team_params`，或 **Teams** 的 **Default Team Settings** 索引標籤 | 在 `/team/new` <SinceVersion v="1.82.3" /> 上，以及 SSO、SCIM、LDAP 與 JWT `team_id_upsert` 建立的團隊上，填補 `max_budget`、`budget_duration`、`tpm_limit` 與 `rpm_limit`。若那裡沒有 `max_budget`，LiteLLM 會從較舊的 `default_team_settings` 清單的第一個項目取得 |
| 團隊成員 | 團隊上的 `team_member_budget` 與 `team_member_budget_duration` | 每位沒有自己 `max_budget_in_team` 的成員的額度。請參閱 [團隊成員預算](./team_member_budgets.md) |
| 虛擬金鑰 | `default_key_generate_params`，然後是 `upperbound_key_generate_params` | 為來自 `/key/generate` 與 `/key/service-account/generate` 的金鑰填補 `max_budget`、`budget_duration`、`tpm_limit`、`rpm_limit` 與 `max_parallel_requests`。上限設定也會以 400 拒絕較大的值 |
| Admin UI 工作階段金鑰 | `max_ui_session_budget` | 限制每把 Admin UI 登入工作階段金鑰，它執行 playground 與測試連線呼叫。預設為 $1 |
| 客戶 | `max_end_user_budget_id`，或呼叫金鑰的 `end_user_budget_id` <SinceVersion v="1.103.0" /> | 為每位沒有自己預算的客戶指名一列 [共用預算](./shared_budgets.md) 資料，包括首次出現的客戶。[客戶預算](./access_management/inheritance.md#customer-budget-resolution) 說明了 LiteLLM 挑選資料列的順序 |

組織、專案、標籤、模型存取群組與代理程式工作階段沒有預設值，而 `litellm_settings.max_budget` 是 [整個 proxy 自己的預算](./proxy_budget.md)。在 [Customer Management](./customers.md) 中，新的組織、應用程式與應用程式群組可以採用已設定的預設預算範本，而新成員會採用其組織的預設成員範本。

## 限制 {#limits}

當 `/user/update` 與 `/user/bulk_update` 將使用者移至 `internal_user` 角色，且未傳送 `max_budget` 或 `budget_duration` 時，它們會套用 `max_internal_user_budget` 與 `internal_user_budget_duration`。`litellm_settings.max_user_budget` 會被接受但被忽略，因此請為內部使用者使用 `max_internal_user_budget`。

金鑰預設值會寫入金鑰本身，因此以共用 `budget_id` 建立的金鑰會獲得預設的 `max_budget`，而非該資料列的 `max_budget`，除非請求設定自己的值。明確的 `"budget_duration": null` 會略過 `default_key_generate_params`，但 `upperbound_key_generate_params.budget_duration` 仍會填補它。`/user/new` 隨新使用者建立的金鑰，兩項設定都不讀取。

LiteLLM 預設會將預設客戶預算資料列快取 60 秒，因此對它的編輯最多需要一分鐘才會生效。當設定了 `max_end_user_budget_id` 資料列時，使用金鑰 `end_user_budget_id` 的客戶會隨該資料列重設，否則隨金鑰的資料列重設。
