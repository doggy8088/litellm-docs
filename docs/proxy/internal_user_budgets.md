---
title: 內部使用者預算
description: 以個人 max_budget 限制一位內部使用者在團隊外的花費，並為每位新使用者自動提供預設預算。
---

# 內部使用者預算 {#internal-user-budgets}

{/* keep-version-note */}

內部使用者預算是以使用者身上的 `max_budget` 設定的一人個人上限。它涵蓋使用者在團隊外提出的請求：他們擁有的每把沒有團隊的金鑰，以及代表任何團隊的 Claude Code SSO 工作階段與 JWT 請求。團隊範圍內的請求會跳過它，除非 `general_settings.apply_user_budget_to_team_keys` 為 `true`；在團隊內，改由[團隊成員預算](./team_member_budgets.md)限制該人。

個人上限會與金鑰自己的預算、金鑰有指定時的組織預算，以及[整個代理預算](./proxy_budget.md)一起檢查。LiteLLM 會檢查請求所屬的每個預算，當其中任何一個超出上限時就會拒絕請求。

## 運作方式 {#how-it-works}

一個人可能在多處持有預算，而以下三種容易混淆的預算所限制的對象各不相同。

| 預算 | 限制對象 | 適用範圍 | 設定方式 |
| --- | --- | --- | --- |
| 內部使用者 | 一位內部使用者 | 他們沒有團隊的金鑰與工作階段，團隊金鑰則只有在設定 `apply_user_budget_to_team_keys` 時才適用 | 在 `/user/new` 或 `/user/update` 上設定 `max_budget` |
| [團隊成員](./team_member_budgets.md) | 一個團隊內的一位內部使用者 | 以該團隊金鑰提出的請求 | 在團隊上設定 `team_member_budget`，或為個別成員設定 `max_budget_in_team` |
| [客戶](./customers.md) | 您應用程式的一位終端使用者，絕非內部使用者 | 在 `user` 欄位或客戶標頭中指明該客戶的請求，涵蓋每把金鑰 | 客戶管理，或為[舊版終端使用者](./legacy_end_users.md)使用 `/customer/new` |

使用者的 `spend` 會計入他們擁有的每把金鑰，包含團隊金鑰，即使個人上限不適用於這些金鑰。因此，個人預算為 $100 的使用者若透過團隊金鑰花費了 $150，在預算重設或您提高預算之前，其個人金鑰都會被阻擋。

### 團隊金鑰上的個人預算 {#personal-budgets-on-team-keys}

預設情況下，團隊範圍內的金鑰受金鑰、團隊與團隊成員預算管轄，會跳過擁有者的個人上限。請設定 `apply_user_budget_to_team_keys`，以便同時在團隊金鑰與團隊工作階段上強制執行個人 `max_budget`。

```yaml
general_settings:
  apply_user_budget_to_team_keys: true
```

[服務帳戶金鑰](./multi_tenant_architecture.md#service-accounts)沒有使用者擁有者，因此無論如何都不適用個人上限。請見[團隊請求上的個人預算](./access_management/inheritance.md#apply-user-budget-to-team-keys)。

## 適用時機 {#when-to-use-it}

請使用個人預算為每個人提供其自有金鑰的額度，例如在任何團隊之外的實驗，或限制透過 SSO 登入並在未加入團隊的情況下使用代理的人。開啟 `apply_user_budget_to_team_keys` 後，它會成為一個人所有行為的單一上限，涵蓋每個團隊。若要限制一個人在某個團隊預算中的占比，請使用[團隊成員預算](./team_member_budgets.md)。若要限制應用程式所服務的人員或帳戶，請使用[客戶預算](./customers.md)，它絕不會限制向代理驗證身分的員工。

## 設定預算 {#set-a-budget}

### API {#api}

在 `/user/new` 或 `/user/update` 上設定 `max_budget`。若未設定，且沒有[預設預算](#default-budget)，使用者便沒有個人上限。加上 `budget_duration` 可依排程重設使用者的花費；若未設定，預算永遠不會重設。

```shell
curl -X POST 'http://0.0.0.0:4000/user/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_id": "alice", "models": ["{{openai_small}}"], "max_budget": 10, "budget_duration": "30d"}'
```

[**查看 API 參考**](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management/new_user_user_new_post)

回應包含該使用者的一把金鑰：

```json
{
  "key": "sk-YF2OxDbrgd1y2KgwxmEA2w",
  "expires": null,
  "user_id": "alice",
  "max_budget": 10.0
}
```

當使用者的花費達到 `max_budget` 時，請求會失敗並回傳 `budget_exceeded` 錯誤，內容為 `ExceededBudget: User=alice over budget.`，後面接著花費與預算。請見[超出預算錯誤](./budget_exceeded_errors.md)。

### 為現有使用者建立新金鑰 {#create-new-keys-for-an-existing-user}

以使用者的 `user_id` 呼叫 `/key/generate`。只要金鑰沒有團隊，就會檢查使用者的預算，而該金鑰上的花費也會更新使用者的花費。

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_id": "alice", "models": ["{{openai_small}}"]}'
```

### 管理 UI {#admin-ui}

開啟 **內部使用者**，選擇該使用者，然後在 **詳細資料** 分頁上選擇 **編輯設定**。設定 **最高預算（美元）**，選擇 **重設預算** 週期，再選擇 **儲存變更**。

### 限制個別模型的花費 {#cap-individual-models}

在 `/user/new` 或 `/user/update` 上設定 `model_max_budget`，可限制使用者在每個模型上的花費。它適用於使用者擁有的每把金鑰，包含團隊金鑰。請見[每模型預算](./per_model_budgets.md#internal-user-model-specific)。

## 查看花費 {#check-spend}

`GET /user/info` 會在 `user_info` 下回傳使用者的目前 `spend`、`max_budget`、`budget_duration` 與 `budget_reset_at`。使用者可以讀取自己的記錄，代理管理員與代理管理員檢視者可以讀取任何人的記錄。

```shell
curl 'http://0.0.0.0:4000/user/info?user_id=alice' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

在管理 UI 中，**內部使用者** 表格會顯示每位使用者的 **花費（美元）** 與 **預算（美元）**，而使用者的 **總覽** 分頁會顯示花費與預算的對照。

## 變更或移除預算 {#change-or-remove-a-budget}

只有代理管理員可以變更現有使用者的預算，而使用者若為自己的記錄傳送預算欄位，會收到 `403` 錯誤。請將新的 `max_budget` 或 `budget_duration` 傳送至 `/user/update`，或一次為多位使用者傳送至 `/user/bulk_update`。傳送 `"max_budget": null` 可移除上限，傳送 `"budget_duration": null` 可停止重設。已計入的花費會保留，並以新值進行比對。在管理 UI 中，如上所述編輯使用者並勾選 **無上限預算** 即可移除上限。

設定 `user_role: internal_user` 卻未附上 `max_budget` 或 `budget_duration` 的 `/user/update` 或 `/user/bulk_update`，會將兩者重設為 `max_internal_user_budget` 與 `internal_user_budget_duration`，即使使用者原本就已是該角色。若要在這類請求中保留使用者目前的預算，請一併附上預算欄位。

## 預設預算 {#default-budget}

`litellm_settings.max_internal_user_budget` 與 `internal_user_budget_duration` 會在建立使用者的請求未設定預算時，為新內部使用者提供個人預算，而 `default_internal_user_params` 也可以設定相同的欄位。適用哪一個取決於使用者的建立方式，可能是透過 `/user/new`、SSO 登入、SCIM 或 JWT `user_id_upsert`，因此請見[預設預算](./default_budgets.md#internal-users)了解每種路徑。預設值會在建立時複製到使用者身上，因此之後變更預設值不會影響現有使用者。若要在不使用 SCIM 的情況下為不同群組提供不同額度，請見[分層 SSO 預算](./identity_provisioning.md#tiered-sso-budgets)。

### 範例：為每位新使用者設定預設預算 {#set-default-budget-for-all-internal-users}

這會為每個以 [`user_role="internal_user"`](./self_serve.md#available-roles) 建立、且未設定自己 `max_budget` 的帳戶提供個人預算。$0 的預設值可讓效果一目了然。

1. 在 `config.yaml` 中定義預設預算。

```yaml
model_list:
  - model_name: "{{openai_small}}"
    litellm_params:
      model: "{{openai_small}}"
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  max_internal_user_budget: 0 # amount in USD
  internal_user_budget_duration: "1mo" # reset every month
```

2. 建立未設定 `max_budget` 的內部使用者。回應包含該使用者的一把金鑰。

```bash
curl -X POST 'http://0.0.0.0:4000/user/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_role": "internal_user"}'
```

3. 以回傳的金鑰傳送請求。

```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <key-from-step-2>' \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hey, how'"'"'s it going?"}]
  }'
```

預期的回應：

```json
{
  "error": {
    "message": "ExceededBudget: User=<user_id> over budget. Spend=0.0, Budget=0.0",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

## 預算功能 {#budget-features}

哪些預算功能適用於內部使用者預算。每個功能頁面都會列出其支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 否 | 使用者會把 `max_budget` 與 `budget_duration` 存放在使用者記錄上。 |
| [預設預算](./default_budgets.md) | 是 | `max_internal_user_budget`、`internal_user_budget_duration` 與 `default_internal_user_params`，取決於使用者的建立方式。 |
| [每模型預算](./per_model_budgets.md) | 是 | 在 `/user/new` 或 `/user/update` 上設定 `model_max_budget`。適用於使用者擁有的每把金鑰，包含團隊金鑰。 |
| [多重預算區間](./budget_windows.md) | 是 | 在 `/user/new`、`/user/update` 或 `/user/bulk_update` 上設定 `budget_limits` <SinceVersion v="1.111.0" />。只在適用使用者個人預算的地方檢查。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | `/user/new` 或 `/user/update` 上的 `budget_duration`、`litellm_settings.internal_user_budget_duration`，以及每個 `budget_limits` 區間。 |
| [預算結轉](./budget_rollover.md)，超支結轉 | 是 | 會結轉個人預算，以基礎預算加上任何額度為基準衡量，也會結轉每個 `budget_limits` 區間。 |
| [預算結轉](./budget_rollover.md)，未使用預算結轉 | 是 | 在 `/user/new`、`/user/update` 或 `/user/bulk_update` 上設定 `rollover_max_budget`，或在使用者編輯表單中使用 **結轉上限（美元）**。 |
| [軟性預算與預算提醒](./budget_alerts.md) | 是 | 在 `/user/new` 或 `/user/update` 上設定 `max_budget`。在適用個人預算的請求上，Slack 與 webhook 會在剩餘 15% 與 5% 時以及超過上限時發送提醒。沒有軟性預算或電子郵件。 |
| [團隊軟性預算提醒](./ui_team_soft_budget_alerts.md) | 否 | 使用者沒有軟性預算。 |
| [超出預算錯誤](./budget_exceeded_errors.md) | 是 | `ExceededBudget: User=<user_id> over budget.`，或 `budget_limits` 區間的 `over 1d budget.` |
| [節流超出預算的金鑰](./budget_throttling.md) | 否 | 超出個人預算的使用者會被拒絕。 |
| [預算備援](./budget_fallbacks.md) | 否 | 使用者的每模型上限一律拒絕。`/user/new` 會將 `budget_fallbacks` 複製到其建立的金鑰上，在該處對該金鑰的上限生效。 |
| [臨時預算增加](./temporary_budget_increase.md) | 否 | 以 `/user/update` 變更使用者的 `max_budget` |
| [預算保留](./budget_reservation.md) | 是 | 會保留個人 `max_budget` 與每個 `budget_limits` 區間，適用於個人預算涵蓋的請求。 |
| [嚴格預算強制執行](./fail_closed_budgets.md) | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 區間。 |
| [免費模型與預算](./free_model_budgets.md) | 是 | 不會檢查個人 `max_budget`、`budget_limits` 區間與 `model_max_budget`。 |
| [自助預算變更](./self_serve_budgets.md) | 否 | 非管理員變更自己使用者上的預算欄位時，`/user/update` 會回傳 403 |

## 限制 {#limits}

個人預算絕不適用於服務帳戶金鑰或隨請求傳送的客戶 ID，因為兩者都不是內部使用者。除非開啟 `apply_user_budget_to_team_keys`，否則它不會限制團隊範圍內的請求，即使這些請求的花費會計入其中。

## 相關內容 {#related}

[團隊成員預算](./team_member_budgets.md)會限制一個人在一個團隊內的花費，[預設預算](./default_budgets.md)涵蓋每個預設值，而[預算優先順序](./access_management/inheritance.md#budgets)會列出每種請求適用的上限。
