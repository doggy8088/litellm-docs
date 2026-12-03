---
title: 虛擬金鑰預算
description: 以 max_budget 與選擇性的重設期間，限制一把 LiteLLM 虛擬金鑰的支出；由管理員設定，金鑰擁有者也可在限制內自行設定。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 虛擬金鑰預算 {#virtual-key-budgets}

{/* keep-version-note */}

虛擬金鑰預算會限制一把 LiteLLM API 金鑰的支出，以美元計。使用該金鑰發出的每項請求，都會把成本加到金鑰的 `spend` 上；一旦 `spend` 達到金鑰的 `max_budget`，該金鑰的請求就會失敗，直到預算重設或有人提高它為止。未設定 `max_budget` 的金鑰沒有金鑰上限，這是預設值。

金鑰上的支出也會算入其上層範圍：金鑰所屬的[團隊](./team_budgets.md)、擁有它的[團隊成員](./team_member_budgets.md)、其[專案](./project_management.md)與其[組織](./organization_budgets.md)；若金鑰沒有團隊，或 `general_settings.apply_user_budget_to_team_keys` 開啟，擁有者的[個人預算](./internal_user_budgets.md)也會算入。LiteLLM 會檢查每一項適用的預算，任何一項超出上限時就會拒絕請求；因此即使金鑰仍有餘額，一旦團隊用完預算，仍會遭到封鎖。[預算優先順序](./access_management/inheritance.md#budgets)列出每一種金鑰適用的上限。

## 適用時機 {#when-to-use-it}

當金鑰就是您想停止的對象時，請為金鑰設定預算：一個應用程式、一條 CI 管線、一位承包商或一個代理程式各用一把金鑰，如此一來失控的迴圈只會停在該金鑰，不會封鎖團隊的其他金鑰。請為會續期的額度加上重設期間，例如整合服務每月 50 美元；若為一次性的補助（例如試用金鑰），請不要設定重設期間，讓它在用完後結束。

若要限制一個人所有金鑰的合計支出，請改用[內部使用者預算](./internal_user_budgets.md)或[團隊成員預算](./team_member_budgets.md)。若要一起限制多把金鑰，請把它們放進團隊或專案並為該團隊或專案設定預算。若要讓多把金鑰共用同一組上限，並能在一處變更，請把它們連結到一項[共用預算](./shared_budgets.md)。

## 設定預算 {#add-budgets-to-keys}

請在建立金鑰時傳送以美元計的 `max_budget`，或之後以 `/key/update` 傳送。金鑰的支出達到上限後就會遭到封鎖，因此 `max_budget` 為 `0` 時，除了呼叫[免費模型](./free_model_budgets.md)的請求外，每項請求都會遭到封鎖。

<Tabs>
<TabItem value="api" label="API">

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "ci-pipeline", "max_budget": 10}'
```

請同時傳送 `team_id`，讓金鑰也使用團隊的預算。非 Proxy 管理員的呼叫端，不能為新金鑰設定高於自己呼叫時所用金鑰 `max_budget` 的 `max_budget`，否則會收到 400 錯誤。

</TabItem>
<TabItem value="ui" label="Admin UI">

請開啟 **Virtual Keys**，選取 **+ Create New Key**，展開 **Optional Settings**，在 **Budget Settings** 下設定 **Max Budget (USD)** 與 **Reset Budget**。當金鑰屬於一個團隊時，表單不接受高於團隊預算的預算。

</TabItem>
</Tabs>

### 依排程重設預算 {#add-budget-duration-to-keys}

`budget_duration` 會在每個期間結束時，把金鑰的支出設回零。未設定它時，預算永不重設。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "ci-pipeline", "max_budget": 10, "budget_duration": "30d"}'
```

期間可使用秒（`"30s"`）、分（`"30m"`）、時（`"1h"`）、日（`"30d"`）、週（`"1w"`）或月（`"1mo"`）。重設會落在設定時區中的日曆邊界上，因此 `30d` 與 `1mo` 會在每月 1 日重設。重設的發生時間，請參閱[預算重設時間與時區](./budget_reset_and_tz.md)。在管理介面中，**Reset Budget** 提供每小時、每日、每週、每月與每年期間。

### 軟性預算 {#soft-budget}

`soft_budget` 絕不會阻擋請求。當金鑰的支出跨越它時，LiteLLM 會傳送警示，說明請參閱[軟性預算與預算警示](./budget_alerts.md)。請在 `/key/generate` 或 `/key/update` 上設定它，或在管理介面中編輯金鑰時設為 **Soft Budget (USD)**。

### 連結共用預算 {#link-a-shared-budget}

`budget_id` 會把金鑰指向以 `/budget/new` 建立的預算記錄列。金鑰沒有自己的 `max_budget` 時，會套用該記錄列的 `max_budget`；兩者都設定時，金鑰自己的 `max_budget` 勝出；金鑰的 `soft_budget` 一律來自該記錄列。金鑰沒有自己的 `budget_duration` 時，會在該記錄列的期間結束時重設。該記錄列上的每把金鑰仍各自計算自己的支出。請參閱[共用預算](./shared_budgets.md)。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "pro-tier-app", "budget_id": "pro-tier"}'
```

### 一把金鑰上的多個上限 {#set-multiple-budget-windows-on-a-key}

`budget_limits` 可一次為一把金鑰設定多個上限，例如每天 10 美元與每月 100 美元，每個上限各自追蹤並依各自的排程重設。請參閱[多重預算期間](./budget_windows.md)。`model_max_budget` 會為金鑰可以呼叫的每個模型設定各自的預算，例如 `{{openai_large}}` 每天一個較小的上限，`{{openai_small}}` 每月一個較大的上限。請參閱[每模型預算](./per_model_budgets.md#virtual-key)，若要改為重新路由而非拒絕，請參閱[預算備援](./budget_fallbacks.md)。

## 查看支出 {#check-spend}

`/key/info` 會回傳金鑰的預算欄位。以金鑰本身呼叫時，會回報該金鑰的資訊；管理員可以傳送 `?key=` 加上金鑰或其雜湊值。

```bash
curl 'http://0.0.0.0:4000/key/info' \
  -H 'Authorization: Bearer sk-...'
```

```json
{
  "info": {
    "key_alias": "ci-pipeline",
    "spend": 7.42,
    "total_spend": 31.9,
    "max_budget": 10.0,
    "budget_duration": "30d",
    "budget_reset_at": "2030-02-01T00:00:00+00:00",
    "model_spend": {"{{openai_small}}": 7.42}
  }
}
```

`spend` 僅涵蓋目前期間，`total_spend` 是永不重設的終身支出，`model_spend` 會依模型區分支出，`budget_reset_at` 是目前期間結束的時間。`max_budget` 是金鑰自己的值，因此從共用預算取得上限的金鑰，會在 `litellm_budget_table` 下顯示該值。在管理介面中，請從 **Virtual Keys** 開啟金鑰，**Overview** 索引標籤會顯示本期間的支出、重設時間與終身支出。

在 OpenAI 格式的路由上，成功的回應也會帶有 `x-litellm-key-max-budget`（金鑰有上限時）、`x-litellm-key-spend`（金鑰的支出，包含本次回應）與 `x-litellm-response-cost`（本次回應的成本）。有多個工作程序時，`x-litellm-key-spend` 可能落後於其他工作程序剛記錄的支出，因此請以 `/key/info` 作為權威值。請參閱[回應標頭](./response_headers.md)。

### 預算用完時呼叫端會收到什麼 {#what-callers-get-when-it-runs-out}

使用已達預算的金鑰發出請求時，該請求會在 LiteLLM 呼叫提供者之前失敗：

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=ci-pipeline (sk-...abcd) Current cost: 10.02, Max budget: 10.0",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

訊息會以金鑰的別名指名該金鑰；沒有別名時以 `key` 指名，後面接著金鑰經過遮罩的名稱。`budget_limits` 期間失敗時，訊息改為 `ExceededBudget: Key over 1d budget.`。狀態碼預設為 422。關於如何變更狀態碼，以及如何區分預算拒絕與提供者錯誤，請參閱[預算超限錯誤](./budget_exceeded_errors.md)。

## 變更或移除預算 {#change-or-remove-a-budget}

請將新的值傳送至 `/key/update`。變更 `max_budget` 時會保留金鑰目前的支出，因此把上限調降到低於金鑰已支出的金額時，下一項請求就會遭到封鎖。變更 `budget_duration` 時，會以新的 `budget_reset_at` 開始新的期間，不會清除支出；重新傳送目前的值時，日期會維持不變。

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key": "sk-...", "max_budget": 25, "budget_duration": "1mo"}'
```

請傳送 `"max_budget": null` 以移除上限，傳送 `"budget_duration": null` 以停止重設。當 `upperbound_key_generate_params` 設定了 `max_budget`，`/key/update` 會以 400 拒絕更高的值或 `null`。在管理介面中，請從 **Virtual Keys** 開啟金鑰，前往 **Settings**，選取 **Edit Settings**，變更 **Max Budget (USD)**、**Soft Budget (USD)** 或 **Reset Budget**，再選取 **Save Changes**。

若要在不變更上限的情況下清除支出，Proxy 管理員或該金鑰所屬團隊的管理員可以呼叫 `/key/{key}/reset_spend`，並傳送 `reset_to`，其值從零到目前支出之間，不得高於金鑰的預算。它也會重新啟動金鑰的 `budget_limits` 期間。

```bash
curl -X POST 'http://0.0.0.0:4000/key/sk-.../reset_spend' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"reset_to": 0}'
```

Proxy 管理員可以變更任何金鑰的預算。團隊管理員、團隊成員與金鑰自己的建立者，只有在[自助變更預算](./self_serve_budgets.md)列出的情況下才能變更，其中包括 `self_serve_budget_policy` 設定，該設定可讓金鑰擁有者調降自己的金鑰上限，或在限制內提高它。若要短期提高預算並讓它自動到期，請使用[臨時提高預算](./temporary_budget_increase.md)。

## 預設預算 {#default-budget}

未設定預算建立的金鑰沒有金鑰上限。`litellm_settings.default_key_generate_params` 會在請求未填寫 `max_budget` 與 `budget_duration` 時，為透過 `/key/generate` 與 `/key/service-account/generate` 建立的金鑰提供這些值；`upperbound_key_generate_params` 則會以其上限補上仍未設定的值，並拒絕高於上限的請求。

```yaml
litellm_settings:
  default_key_generate_params:
    max_budget: 10
    budget_duration: "30d"
  upperbound_key_generate_params:
    max_budget: 100
```

`/user/new` 為新使用者建立的金鑰不會讀取這兩項設定，管理介面登入工作階段金鑰則受 `max_ui_session_budget` 限制，預設為 1 美元。請參閱[預設預算](./default_budgets.md#keys)。

## 預算功能 {#budget-features}

哪些預算功能適用於虛擬金鑰預算。每項功能頁面都會列出它支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 是 | `/key/generate` 或 `/key/update` 上的 `budget_id`。金鑰自己的 `max_budget`、`tpm_limit`、`rpm_limit` 與 `model_max_budget` 會勝過記錄列的值。 |
| [預設預算](./default_budgets.md) | 是 | `default_key_generate_params`，接著為仍未設定的值套用 `upperbound_key_generate_params`。`max_ui_session_budget` 會限制管理介面工作階段金鑰。 |
| [每模型預算](./per_model_budgets.md) | 是 | `/key/generate` 或 `/key/update` 上的 `model_max_budget`，或金鑰以 `budget_id` 參照的 `/budget/new` 記錄列上的值（當金鑰未設定自己的值時）。 |
| [多重預算期間](./budget_windows.md) | 是 | `/key/generate` 或 `/key/update` 上的 `budget_limits`，或金鑰表單中的 **Budget Windows**。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | `/key/generate` 或 `/key/update` 上的 `budget_duration`，以及 `budget_limits` 中每個期間。金鑰上的每模型預算從第一次請求起計算，會忽略這兩項設定。 |
| [預算遞轉](./budget_rollover.md)，超支帶入 | 是 | 會帶入金鑰 `max_budget`、其連結的預算記錄列，以及每個 `budget_limits` 期間的超支。 |
| [預算遞轉](./budget_rollover.md)，未用完預算帶入 | 否 | 金鑰沒有 `rollover_max_budget`。 |
| [軟性預算與預算警示](./budget_alerts.md) | 是 | `/key/generate` 或 `/key/update` 上的 `soft_budget` 會向 Slack 與 webhook 發出警示，並寄送電子郵件給金鑰擁有者。`max_budget` 會在剩下 15% 與 5% 時，以及跨越上限時傳送 Slack 與 webhook 警示，並在 80% 時，或在 `metadata.max_budget_alert_emails` 中設定的百分比時，寄送電子郵件給擁有者。 |
| [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) | 否 | 金鑰的 `soft_budget` 會透過 `general_settings.alerting` 與金鑰擁有者的電子郵件發出警示。請參閱[軟性預算與預算警示](./budget_alerts.md#set-a-soft-budget)。 |
| [預算超限錯誤](./budget_exceeded_errors.md) | 是 | `Budget has been exceeded! Key=<key_alias> (sk-...abcd)`，`budget_limits` 期間則為 `ExceededBudget: Key over 1d budget.` |
| [節流超支金鑰](./budget_throttling.md) | 是 | `/key/generate` 或 `/key/update` 上的 `throttle_on_budget_exceeded: true`，加上 `litellm_settings.budget_exceeded_throttle_percentage`。僅涵蓋金鑰自己的 `max_budget`。金鑰上的 `budget_limits` 期間或每模型預算仍會拒絕請求。 |
| [預算備援](./budget_fallbacks.md) | 是 | `/key/generate` 或 `/key/update` 上的 `budget_fallbacks`。它會對金鑰自己的 `model_max_budget` 發揮作用，包括金鑰從 `budget_id` 記錄列取得的上限。 |
| [臨時提高預算](./temporary_budget_increase.md) | 是 | `/key/update` 上的 `temp_budget_increase` 與 `temp_budget_expiry`。僅適用於已有 `max_budget` 的金鑰。 |
| [預算保留](./budget_reservation.md) | 是 | 會預留金鑰 `max_budget`（或其共用預算記錄列）與每個 `budget_limits` 期間的金額。 |
| [Fail-closed 預算執行](./fail_closed_budgets.md) | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 期間。 |
| [免費模型與預算](./free_model_budgets.md) | 是 | 不檢查金鑰的 `max_budget`、`budget_limits` 期間與 `model_max_budget`。 |
| [自助變更預算](./self_serve_budgets.md) | 是 | `general_settings` 下的 `self_serve_budget_policy`。涵蓋 `/key/update` 與 `/key/regenerate` 上的 `max_budget`、`budget_limits` 與 `budget_duration`，適用於金鑰的建立者與擁有者。 |

## 限制 {#limits}

金鑰的 `soft_budget` 儲存在其預算記錄列上。在 `/key/generate` 上，`soft_budget` 會讓 LiteLLM 為該金鑰建立一列專屬記錄列，取代同一請求中傳送的 `budget_id`；因此請透過記錄列本身，為共用記錄列上的金鑰設定軟性預算。在 `/key/update` 上，連結到共用記錄列的金鑰上的 `soft_budget` 會變更該記錄列，連帶影響該記錄列上的每把金鑰。

`default_key_generate_params` 與 `upperbound_key_generate_params` 會把 `max_budget` 寫入金鑰本身，因此以 `budget_id` 建立的金鑰會使用該值，而非記錄列的值，除非請求設定了自己的值。

設定 `throttle_on_budget_exceeded: true` 的金鑰，在超過 `max_budget` 後仍會以降低的速度繼續提供服務，而非失敗。請參閱[節流超支金鑰](./budget_throttling.md)。

金鑰預算會對照資料庫中的支出執行，因此在沒有資料庫的 Proxy 上不會限制任何支出；沒有資料庫時，根本無法解析虛擬金鑰。

## 相關內容 {#related}

[虛擬金鑰](./virtual_keys.md)涵蓋金鑰的建立與管理，[團隊預算](./team_budgets.md)與[內部使用者預算](./internal_user_budgets.md)會限制金鑰上層的範圍，[預算與支出上限](./budgets.md)涵蓋其他所有範圍。
