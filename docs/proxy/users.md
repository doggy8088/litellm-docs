---
keywords: [預算, 花費上限, 設定花費上限, 花費額度上限]
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 預算與速率限制 {#budgets-rate-limits}

自 v1.111 起，客戶與終端使用者的花費追蹤請先參閱[客戶管理](./customers.md)。以下終端使用者預算範例涵蓋受支援的[舊版 API](./legacy_end_users.md)。

:::note[內部使用者與客戶的預算各自獨立]
內部使用者是指向 LiteLLM 進行驗證的人，例如以 SSO 登入的員工。在以下舊版範例中，請求主體裡的 `user` 指的是您應用程式的客戶。驗證請求時使用的仍是應用程式的憑證。

| `litellm_settings` 下的設定 | 用途 |
| --- | --- |
| `max_internal_user_budget` | 具備 `internal_user` 角色的新帳號的預設個人預算。使用 `internal_user_budget_duration` 設定重設週期。 |
| `max_end_user_budget_id` | 舊版客戶 ID 的備援預算。它不會限制向 Proxy 驗證的員工。 |

如需了解各項請求適用哪些上限，請參閱[身分與預算](./identities_and_budgets.md)。
:::

:::info[**預算設定選項**]
**個人預算**：建立不含 team_id 的虛擬金鑰，以設定個人花費上限

**團隊預算**：在虛擬金鑰中加入 team_id，以使用[團隊的共用預算](#team)

**[團隊成員預算](#team-members)**：在團隊的共用預算內，為個別成員設定花費上限

若要限制團隊成員在特定程式撰寫工具上的花費，請設定[依 AI 工具限制](./ai_tool_budgets.md)。

**代理程式預算**：對代理程式設定速率限制（tpm/rpm）與工作階段層級上限（迭代次數、金額預算）[**跳至**](#agents)

對於團隊範圍的金鑰，團隊與團隊成員的上限可與金鑰本身的上限及其他適用的上限同時生效。擁有者的個人上限預設會跳過。設定 `general_settings.apply_user_budget_to_team_keys: true` 也可強制執行。
:::

需求：

- 需要一個 Postgres 資料庫（例如 [Supabase](https://supabase.com/)、[Neon](https://neon.tech/) 等）[**參閱設定**](./virtual_keys.md#setup)

:::warning[預算需要資料庫]

本頁的所有預算都是依據從資料庫讀取的花費來強制執行，因此在[無資料庫部署](./docker_quick_start.md#running-without-a-database)中，沒有任何一項預算能發揮限制作用。`litellm_settings.max_budget` 在該情況下會放行而非報錯：Proxy 的全域花費只有在存在資料庫用戶端時才會載入，若沒有可比較的總額，全域預算檢查便會跳過，請求會持續獲得服務並超出上限。當設定了預算卻未連接資料庫時，啟動時會記錄一次警告，但請求時不會有任何阻擋。金鑰、團隊與使用者預算也基於相同原因無法使用，因為沒有資料庫就無法解析虛擬金鑰（`No connected db.`）。如果預算是您控管花費的方式之一，請使用資料庫執行

:::


## 設定預算 {#set-budgets}

### 全域 Proxy {#global-proxy}

對 Proxy 上的所有呼叫套用預算

**步驟 1. 修改 config.yaml**

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY

litellm_settings:
  # other litellm settings
  max_budget: 0 # (float) sets max budget as $0 USD
  budget_duration: 30d # (str) frequency of reset - You can set duration as seconds ("30s"), minutes ("30m"), hours ("30h"), days ("30d").
```


**步驟 2. 啟動 Proxy**

```bash
litellm /path/to/config.yaml
```


**步驟 3. 傳送測試呼叫**

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header "Autherization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ],
}'
```


### 團隊 {#team}

為團隊範圍內的所有請求設定共用預算。若要在共用預算內限制某個人的花費，請設定[團隊成員預算](#team-members)。

:::info

**以下為逐步教學，說明如何透過 API 或管理介面為團隊設定與重設預算**


#### **為團隊加入預算** {#add-budgets-to-teams}
```shell 
curl --location 'http://localhost:4000/team/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "team_alias": "my-new-team_4",
  "members_with_roles": [{"role": "admin", "user_id": "5c4a0aa3-a1e1-43dc-bd87-3c2da8382a3a"}],
  "rpm_limit": 99
}' 
```


[**參閱 API 參考**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

**回應範例**

```shell
{
    "team_alias": "my-new-team_4",
    "team_id": "13e83b19-f851-43fe-8e93-f96e21033100",
    "admins": [],
    "members": [],
    "members_with_roles": [
        {
            "role": "admin",
            "user_id": "5c4a0aa3-a1e1-43dc-bd87-3c2da8382a3a"
        }
    ],
    "metadata": {},
    "tpm_limit": null,
    "rpm_limit": 99,
    "max_budget": null,
    "models": [],
    "spend": 0.0,
    "max_parallel_requests": null,
    "budget_duration": null,
    "budget_reset_at": null
}
```


#### **為團隊加入預算期間** {#add-budget-duration-to-teams}

`budget_duration`：預算會在指定期間結束時重設。若未設定，預算永不重設。期間可設定為秒（"30s"）、分鐘（"30m"）、小時（"30h"）、天（"30d"）。

```
curl 'http://0.0.0.0:4000/team/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "team_alias": "my-new-team_4",
  "members_with_roles": [{"role": "admin", "user_id": "5c4a0aa3-a1e1-43dc-bd87-3c2da8382a3a"}],
  "budget_duration": "30s",
}'
```


### 團隊成員 {#team-members}

使用團隊上的 `team_member_budget` 為每位成員設定預設額度。在個別成員資格上設定 `max_budget_in_team`，可取代該成員的預設額度。這兩項設定都不會改變團隊的共用上限。


#### 步驟 1. 建立使用者 {#step-1-create-user}

使用 `user_id=ishaan` 建立使用者

```shell
curl --location 'http://0.0.0.0:4000/user/new' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "ishaan"
}'
```


#### 步驟 2. 將使用者加入現有團隊，並設定 `max_budget_in_team` {#step-2-add-user-to-an-existing-team---set-max_budget_in_team}

將使用者加入團隊時設定 `max_budget_in_team`。我們使用步驟 1 中設定的相同 `user_id`

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_add' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "max_budget_in_team": 0.000000000001, "member": {"role": "user", "user_id": "ishaan"}}'
```


#### 步驟 3. 為步驟 1 的團隊成員建立金鑰 {#step-3-create-a-key-for-team-member-from-step-1}

使用步驟 1 的 `user_id=ishaan`

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "ishaan",
        "team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32"
}'
```

來自 `/key/generate` 的回應

我們在步驟 4 中使用此回應中的 `key`
```shell
{"key":"YOUR_LITELLM_VIRTUAL_KEY", "models":[],"spend":0.0,"max_budget":null,"user_id":"ishaan","team_id":"e8d1460f-846c-45d7-9b43-55f3cc52ac32","max_parallel_requests":null,"metadata":{},"tpm_limit":null,"rpm_limit":null,"budget_duration":null,"allowed_cache_controls":[],"soft_budget":null,"key_alias":null,"duration":null,"aliases":{},"config":{},"permissions":{},"model_max_budget":{},"key_name":null,"expires":null,"token_id":null}% 
```


#### 步驟 4. 為團隊成員發出 /chat/completions 請求 {#step-4-make-chatcompletions-requests-for-team-member}

使用步驟 3 的金鑰發出此請求。發出 2 至 3 個請求後，預期會看到以下錯誤 `ExceededBudget: Crossed spend within team` 


```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "llama3",
    "messages": [
        {
        "role": "user",
        "content": "tes4"
        }
    ]
}'
```


#### 更新團隊成員的預算 {#update-a-team-members-budget}

使用 `/team/member_update` 更新現有團隊成員的 `max_budget_in_team`。新預算會在成員的下一個請求生效

這會給予成員自己的預算。成員不再遵循團隊的 `team_member_budget` 預設值，之後以 `/team/update` 變更該預設值時也不會影響此成員。若要變更仍使用預設值的所有成員的預算，請改為在 `/team/update` 上更新 `team_member_budget`

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "user_id": "ishaan", "max_budget_in_team": 10}'
```


成員已在此團隊累積的花費會計入新預算。請參閱[稍後加入的預算也會納入既有花費](#existing-spend-counts-against-a-budget-added-later)

預算變更為永久生效。當成員的 `budget_duration` 期間結束時，重設只會將其目前週期的花費歸零為 $0，並將下一個重設日期往後移，因此調高的 `max_budget_in_team` 在之後的每個週期都會維持新值，不會回復為先前的金額或團隊預設值。以 `/team/update` 調高 `team_member_budget` 時，仍使用團隊預設值的所有成員也適用相同行為

當使用團隊預設值的成員以這種方式取得自己的預算時，其目前的重設期間會延續，下一次重設仍落在與先前相同的日期。在同一通 `/team/member_update` 呼叫中傳送 `budget_duration`，則會從該時間點開始新的期間

若要暫時調高成員的預算，請在 `/team/member_update` 上同時傳送 `temp_budget_increase` 與 `temp_budget_expiry`（UTC 日期時間），或在介面中編輯成員時填寫 **Temporary Budget Increase (USD)** 與 **Temporary Budget Expiry (UTC)**。調高金額會加在成員的預算之上，若成員使用團隊預設值，則加在團隊預設值之上，直到 `temp_budget_expiry` 為止，之後便不再適用，無須任何操作。它會在該時間到期，而非在下一次預算重設時到期，因此若希望它只在目前週期內有效，請將到期日設定為成員的下一次重設時間。僅獲得暫時調高金額且仍使用團隊預設值的成員會繼續使用團隊預設值，而完全沒有預算的成員則不受調高金額影響

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "user_id": "ishaan", "temp_budget_increase": 25, "temp_budget_expiry": "2026-11-01T00:00:00Z"}'
```


若要讓自訂預算的成員回到團隊預設值，請在團隊的 **Members** 分頁中，點按其預算旁的 **Use team default**，或呼叫 `POST /team/{team_id}/member/{user_id}/reset_budget`。成員的花費會保留，之後以 `/team/update` 變更 `team_member_budget` 時也會再次套用到他們身上。<SinceVersion v="1.104.0" />

#### 重設團隊成員的花費 {#reset-a-team-members-spend}

重設依成員團隊內預算所追蹤的花費，但不變更預算本身。此操作會設定成員目前週期的花費，也就是與其預算比較的數值，總花費與記錄則保持不變。可由 Proxy 管理員，或團隊或其組織的管理員呼叫。團隊管理員無法重設自己的花費，只有 Proxy 管理員可以這麼做

<Tabs>
<TabItem value="ui" label="UI">

1. 前往 **Teams** 並開啟團隊
2. 開啟 **Members** 分頁
3. 在成員列的 **Actions** 欄中，點按 **Reset spend** 圖示（編輯與刪除圖示之間的重新整理圖示）
4. **Reset Team Member Spend** 對話方塊會顯示成員及其目前週期花費。點按 **Reset** 將其設為 $0

此圖示只會顯示給可以編輯團隊的使用者，且只出現在 **Current Cycle Spend (USD)** 高於 $0 的列上。團隊管理員不會在自己的列上看到它，但 Proxy 管理員會看到

</TabItem>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/e8d1460f-846c-45d7-9b43-55f3cc52ac32/member/ishaan/reset_spend' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{"reset_to": 0}'
```


`reset_to` 必須是至少為 0 的數字，且不得大於成員目前的花費或其預算

回應：

```shell
{"team_id":"e8d1460f-846c-45d7-9b43-55f3cc52ac32","user_id":"ishaan","spend":0.0,"previous_spend":3.495e-05,"max_budget":10.0}
```


當團隊管理員針對自己的使用者呼叫時，端點會回傳 403（`Cannot reset your own spend. Ask a proxy admin.`）；當使用者在該團隊中沒有成員資格列時，則回傳 404

</TabItem>
</Tabs>

重設會在成員的下一個請求生效，適用於每個 Proxy 執行個體。一次只適用於一位成員，且沒有批次版本，因此請針對每位要重設的成員重複操作

#### 稍後加入的預算也會納入既有花費 {#existing-spend-counts-against-a-budget-added-later}

系統會追蹤每位團隊成員的花費，包含沒有預算的成員。在團隊的 **Members** 分頁中，**Current Cycle Spend (USD)** 是與成員預算比較的數值，當成員的 `budget_duration` 期間結束時會歸零為 $0；**Total Spend (USD)** 則是累計值，永不重設。沒有預算的成員沒有預算期間，因此其目前週期花費永遠不會自動重設，會持續增加。舊版本只會追蹤有預算的成員的花費，在舊版本上加入的成員會在升級後的下一個請求開始被追蹤

若您稍後為該成員設定預算，他們已累積的花費會立即計入。無論是使用 `/team/update` 在團隊上設定 `team_member_budget`（會將團隊的成員預算連結至每位尚未有預算的成員），或使用 `/team/member_update` 為一位成員設定 `max_budget_in_team`，皆適用此規則。例如，某成員在沒有預算的情況下花費了 $500，管理員接著設定 $100 的成員預算，成員的下一個請求便會因超出預算而被拒絕

有兩種解法。若新預算設有 `budget_duration`，成員目前週期的花費會在下一次重設時歸零為 $0，無須任何操作即可解除封鎖。若沒有 `budget_duration`，成員會持續遭到封鎖，直到有人在介面中或透過 API [重設其花費](#reset-a-team-members-spend)


### 內部使用者 {#internal-user}

為使用者在團隊範圍之外提出的請求設定個人預算。

:::info

對於團隊範圍的請求，除非 `general_settings.apply_user_budget_to_team_keys` 為 `true`，否則 LiteLLM 會跳過個人上限。

若要在一個團隊內限制使用者的花費，請使用[團隊成員預算](#team-members)。

:::

LiteLLM 提供 `/user/new` 端點來建立這類預算。

您可以：
- 為使用者加入預算 [**跳至**](#add-budgets-to-users)
- 加入預算期間以重設花費 [**跳至**](#add-budget-duration-to-users)

預設情況下，`max_budget` 設為 `null`，不會對金鑰進行檢查

#### **為使用者加入預算** {#add-budgets-to-users}
```shell 
curl --location 'http://localhost:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{"models": ["azure-models"], "max_budget": 0, "user_id": "krrish3@berri.ai"}' 
```


[**參閱 API 參考**](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management/new_user_user_new_post)

**回應範例**

```shell
{
    "key": "YOUR_LITELLM_VIRTUAL_KEY",
    "expires": "2023-12-22T09:53:13.861000Z",
    "user_id": "krrish3@berri.ai",
    "max_budget": 0.0
}
```


#### **為使用者加入預算期間** {#add-budget-duration-to-users}

`budget_duration`：預算會在指定期間結束時重設。若未設定，預算永不重設。期間可設定為秒（"30s"）、分鐘（"30m"）、小時（"30h"）、天（"30d"）。

```
curl 'http://0.0.0.0:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "team_id": "core-infra", # [OPTIONAL]
  "max_budget": 10,
  "budget_duration": "30s",
}'
```


#### 為現有使用者建立新金鑰 {#create-new-keys-for-existing-user}

現在您只要使用該 user_id（例如 krrish3@berri.ai）呼叫 `/key/generate` 即可，效果如下：
- **預算檢查**：此金鑰會檢查 krrish3@berri.ai 的預算（即 $10）
- **花費追蹤**：此金鑰的花費也會更新 krrish3@berri.ai 的花費

```bash
curl --location 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data '{"models": ["azure-models"], "user_id": "krrish3@berri.ai"}'
```


### 虛擬金鑰 {#virtual-key}

對金鑰套用預算。

您可以：
- 為金鑰加入預算 [**跳至**](#add-budgets-to-keys)
- 加入預算期間以重設花費 [**跳至**](#add-budget-duration-to-keys)

**預期行為**
- 每個金鑰的成本會自動填入 `LiteLLM_VerificationToken` 資料表
- 金鑰超過其 `max_budget` 後，請求會失敗
- 若設定了期間，花費會在期間結束時重設

預設情況下，`max_budget` 設為 `null`，不會對金鑰進行檢查

#### **為金鑰加入預算** {#add-budgets-to-keys}

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "team_id": "core-infra", # [OPTIONAL]
  "max_budget": 10,
}'
```


金鑰已超過預算時對 `/chat/completions` 的請求範例

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer <generated-key>' \
  --data ' {
  "model": "azure-gpt-3.5",
  "user": "e09b4da8-ed80-4b05-ac93-e16d9eb56fca",
  "messages": [
      {
      "role": "user",
      "content": "respond in 50 lines"
      }
  ],
}'
```



金鑰已超過預算時 `/chat/completions` 的預期回應
```shell
{
  "detail":"Authentication Error, ExceededTokenBudget: Current spend for token: 7.2e-05; Max Budget for Token: 2e-07"
}   
```


#### **為金鑰加入預算期間** {#add-budget-duration-to-keys}

`budget_duration`：預算會在指定期間結束時重設。若未設定，預算永不重設。期間可設定為秒（"30s"）、分鐘（"30m"）、小時（"30h"）、天（"30d"）。

```
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "team_id": "core-infra", # [OPTIONAL]
  "max_budget": 10,
  "budget_duration": "30s",
}'
```


#### **在金鑰上設定多個預算期間** {#set-multiple-budget-windows-on-a-key}

在同一把金鑰上同時套用不同時間尺度的多個預算上限，例如將金鑰限制為每天 **$10** 且每月 **$100**。

**什麼時候適合使用？**

單一 `budget_duration` 期間無法防止某一天用量暴增而燒掉整個月的預算。多個預算期間可讓您：

- 在一天內阻擋失控的用量激增，同時仍允許正常的每月花費。
- 為 Claude Code 的推出設定每日防護欄（`24h`）與每月上限（`30d`），讓單一高用量工作階段不會耗盡整個月份。
- 在每週上限之上，分層加入針對突發工作負載的精細每小時上限。

:::info

如需進一步了解預算在金鑰、團隊與使用者之間的運作方式，請參閱[使用者預算文件](https://docs.litellm.ai/docs/proxy/users)。

:::

**透過 API**

傳遞 `budget_limits`，以 `{budget_duration, max_budget}` 物件清單的形式傳入：

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "budget_limits": [
    {"budget_duration": "24h",  "max_budget": 10},
    {"budget_duration": "30d",  "max_budget": 100}
  ]
}'
```


每個期間都會獨立追蹤，並依各自的排程重設：

| `budget_duration` | 重設時間 |
|---|---|
| `1h`  | 每小時 |
| `24h` | 每天 UTC 午夜 |
| `7d`  | 每週一 UTC 午夜（或設定的重設時間） |
| `30d` | 每月 1 日 UTC 午夜 |

**透過儀表板**

開啟 **Virtual Keys → Create Key → Optional Settings → Budget Windows**。

<Image img={require('../../img/key_budget_window_1.png')} dark={require('../../img/key_budget_window_1_dark.png')} alt="金鑰表單中的預算期間區段" />

點按 **+ Add Budget Window** 以新增一列，從下拉式選單中選擇期間，並輸入花費上限。

<Image img={require('../../img/key_budget_window_2.png')} dark={require('../../img/key_budget_window_2_dark.png')} alt="含期間與花費上限的預算期間列" />

為不同的時間期間新增第二列（例如在每天 $10 之上再加每月 $100）。

<Image img={require('../../img/key_budget_window_3.png')} dark={require('../../img/key_budget_window_3_dark.png')} alt="兩個不同期間的預算期間" />

每個期間下方都會顯示重設排程，讓您隨時清楚花費何時重設。

<Image img={require('../../img/key_budget_window_4.png')} dark={require('../../img/key_budget_window_4_dark.png')} alt="每個預算期間下方顯示的重設排程" />


### 虛擬金鑰（依模型） {#-virtual-key-model-specific}

為虛擬金鑰可用的每個模型設定個別預算。例如，一把金鑰可以有：

- `{{openai_large}}` 每天 $0.0000001 的預算
- `{{openai_small}}` 每 30 天 $10 的預算

<EnterpriseFeature />

`model_max_budget` 使用 **[`Dict[str, GenericBudgetInfo]`](#genericbudgetinfo)** 結構描述。

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "model_max_budget": {"{{openai_large}}": {"budget_limit": "0.0000001", "time_period": "1d"}}
}'
```


**透過儀表板**

若要為新金鑰加入依模型預算，請前往 **Virtual Keys → Create Key → Optional Settings → Per-Model Budgets**。若要更新現有金鑰，請開啟該金鑰的編輯頁面並使用相同區段。

![金鑰表單上的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-empty.png)

選擇 **+ Add Model Budget**，選擇模型、設定花費上限，並選擇預算期間。每個模型都有各自的追蹤與重設排程。例如，某個模型的每日上限不會影響另一個模型的每月上限。上限可以小於 $0.01。

![已填寫的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-filled.png)

#### LiteLLM 如何比對模型名稱 {#how-litellm-matches-model-names}

LiteLLM 會依據請求中的模型名稱及其提供者前綴形式來比對預算。例如，`claude-opus-4-8` 的預算適用於使用以下任一名稱的請求：

- `claude-opus-4-8`
- `anthropic/claude-opus-4-8`
- `bedrock/anthropic.claude-opus-4-8`
- `us.anthropic.claude-opus-4-8`

請使用 `model_list` 中設定的名稱來設定預算。如果您以多個名稱路由相同模型，請使用無前綴的模型系列名稱，讓一個預算適用於所有支援的變體。

#### 查看目前用量 {#view-current-usage}

`/key/info` 會同時回傳 `model_max_budget_usage` 與 `model_max_budget`。對於每個設有預算的模型，它會回報目前預算期間的花費金額。LiteLLM 使用相同的用量值來強制執行預算，因此回報的用量與強制執行一致。`/user/info` 與 `/team/info` 會針對使用者或團隊上設定的依模型預算回傳相同的區塊。

```bash
curl -X GET 'http://0.0.0.0:4000/key/info?key=sk-...' \
--header 'Authorization: Bearer <your-master-key>'
```


```json
{
  "info": {
    "model_max_budget": {"{{openai_large}}": {"budget_limit": 0.0001, "time_period": "30d"}},
    "model_max_budget_usage": {
      "{{openai_large}}": {
        "current_spend": 0.0002,
        "budget_limit": 0.0001,
        "time_period": "30d",
        "budget_reset_at": "2026-11-14T09:30:12.418093+00:00"
      }
    }
  }
}
```


<SinceVersion v="1.107.0" /> 每個項目還包含 `budget_reset_at`，首次出現於 `v1.107.0-rc.1`。它是模型目前預算期間結束、其 `current_spend` 歸零為 0 的時間。超出此上限的模型會在此時間再次接受請求，除非仍有其他預算阻擋，例如金鑰、使用者、團隊、團隊成員或終端使用者上的依模型預算，或金鑰 `max_budget` 這類整體預算。該值為 UTC 的 ISO 8601 時間戳記。它不是同一回應頂層的 `budget_reset_at`，後者屬於以 `budget_duration` 設定的整體預算。

期間會在模型上的第一個成功請求完成時開啟，即使該請求成本為 $0，例如快取命中或對定價為 $0 的模型的請求，且從該時刻起持續 `time_period`，而非從日曆邊界起算。同一期間內的後續請求不會移動 `budget_reset_at`。例如，`1d` 期間會在開啟後 24 小時結束。`1mo` 期間會在下個月的同一天同一時間以 UTC 結束，若該月較短，則在該月最後一天結束。

當沒有期間開啟時，`budget_reset_at` 為 `null`，也就是在模型上的第一個請求之前，以及期間結束之後、直到下一個請求開啟新期間為止。

在 v1.109.0 之前，若沒有 Redis，每個 Proxy 執行個體與每個工作程序都會保留自己的期間。視由哪一個回應而定，同一項目在一個上面可能讀到 `null`，在另一個上面讀到時間戳記，或是兩個不同的時間戳記。<SinceVersion v="1.109.0" /> 它們會透過資料庫共用每個金鑰、使用者與團隊的期間。未處理開啟期間之請求的執行個體會讀到 `null`，直到該期間在資料庫中有花費為止，以預設 `proxy_batch_write_at` 為 10 秒而言，成本超過 $0 的請求通常需要最多約 20 秒。`proxy_batch_write_at` 較大時，或[讀取複本](./db_read_replica)落後於主資料庫時，需要的時間會更長。

在 `/team/info` 上，當金鑰對請求使用的模型有自己的 `budget_limit` 時，該請求既不受團隊在該模型名稱下之項目的限制，也不會計入該項目，兩個名稱都會如[LiteLLM 如何比對模型名稱](#how-litellm-matches-model-names)所述，與請求的模型名稱比對。該項目的期間只會在來自沒有此類預算的金鑰的請求時開啟。

如果模型的 `time_period` 缺少或無效，該模型會從 `model_max_budget_usage` 中省略，而非以零用量回報。

#### 測試預算 {#test-the-budget}

使用上方所示的小額 `{{openai_large}}` 預算，第一個請求應該會成功。第二個請求應在金鑰超出上限後被拒絕。

**[LangChain 與 OpenAI SDK 使用範例](../proxy/user_keys#request-format)**

<Tabs>
<TabItem label="成功的呼叫" value="allowed">

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer <sk-generated-key>' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "testing request"
        }
      ]
    }
'
```


</TabItem>
<TabItem label="被拒絕的呼叫" value="not-allowed">

再次傳送相同的請求。當金鑰超過其 `{{openai_large}}` 預算後，LiteLLM 會拒絕它。

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer <sk-generated-key>' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "testing request"
        }
      ]
    }
'
```


預期回應：

```json
{
    "error": {
        "message": "LiteLLM Virtual Key: 9769f3f6768a199f76cc29xxxx, key_alias: None, exceeded budget for model={{openai_large}}",
        "type": "budget_exceeded",
        "param": null,
        "code": "400"
    }
}
```


</TabItem>
</Tabs>

預設情況下，超出依模型預算時，LiteLLM 會回傳 `budget_exceeded` 錯誤。若要改為將請求路由至另一個模型，請參閱[預算備援](./budget_fallbacks)。

### 內部使用者（依模型） {#internal-user-model-specific}

使用內部使用者依模型預算，將同一上限套用至該使用者擁有的所有金鑰。這可防止使用者建立另一把金鑰來規避上限。例如，當工程師擁有多把金鑰時，可使用此範圍為每位工程師設定每月 $200 的 Opus 預算。

<EnterpriseFeature />

`model_max_budget` 使用與金鑰層級設定相同的 **[`Dict[str, GenericBudgetInfo]`](#genericbudgetinfo)** 結構描述。您可以使用 `/user/new` 或 `/user/update` 進行設定。

```bash
curl 'http://0.0.0.0:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "user_id": "engineer-1",
  "model_max_budget": {"{{anthropic_large}}": {"budget_limit": 200, "time_period": "1mo"}}
}'
```


每月預算請使用 `1mo`。<SinceVersion v="1.107.0" /> 期間會在使用者對該模型提出第一個請求時開啟，並在一個日曆月後以 UTC 重設，首次出現於 `v1.107.0-rc.1`，詳情請參閱[查看目前用量](#view-current-usage)。使用者超過上限後，LiteLLM 會拒絕以該使用者任何金鑰提出的請求：

```json
{
    "error": {
        "message": "LiteLLM User: engineer-1, exceeded budget for model={{anthropic_large}}",
        "type": "budget_exceeded",
        "param": null,
        "code": "429"
    }
}
```


`/user/info` 會在 `model_max_budget_usage` 中回傳每個模型在目前預算期間的花費，格式與 `/key/info` 相同，包含每個期間在 `budget_reset_at` 的重設時間。

**透過儀表板**

前往 **Internal Users**，選擇使用者，然後開啟 **Details → Edit → Per-Model Budgets**。對於每個現有預算，儀表板會顯示目前期間的花費金額。

![內部使用者上的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/user-per-model-budget.png)

使用者層級與金鑰層級的預算會獨立追蹤。如果金鑰有自己的依模型預算，每個請求會同時計入該金鑰預算與擁有者的使用者預算。任一上限超出時，LiteLLM 都會拒絕請求。


### 代理程式 {#agents}

為在 LiteLLM [代理程式閘道](../a2a.md)註冊的代理程式設定預算與速率限制。您可以控制：
- **依代理程式速率限制**：代理程式本身的 `tpm_limit` 與 `rpm_limit`
- **依工作階段速率限制**：每個工作階段適用的 `session_tpm_limit` 與 `session_rpm_limit`
- **依工作階段迭代上限**：代理程式 `litellm_params` 中的 `max_iterations`
- **依工作階段預算上限**：代理程式 `litellm_params` 中的 `max_budget_per_session`

<Tabs>
<TabItem value="agent-rate-limits" label="代理程式速率限制">

在代理程式上設定 `tpm_limit` 與 `rpm_limit`，以限制所有工作階段的總輸送量。

```bash
curl -X POST 'http://localhost:4000/v1/agents' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "agent_name": "my-research-agent",
    "agent_card_params": {
      "name": "my-research-agent",
      "description": "A research agent",
      "url": "http://my-agent:8080",
      "version": "1.0.0"
    },
    "tpm_limit": 100000,
    "rpm_limit": 100
  }'
```


</TabItem>
<TabItem value="session-rate-limits" label="工作階段速率限制">

設定 `session_tpm_limit` 與 `session_rpm_limit`，以限制個別工作階段的輸送量。

```bash
curl -X POST 'http://localhost:4000/v1/agents' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "agent_name": "my-research-agent",
    "agent_card_params": {
      "name": "my-research-agent",
      "description": "A research agent",
      "url": "http://my-agent:8080",
      "version": "1.0.0"
    },
    "session_tpm_limit": 50000,
    "session_rpm_limit": 50
  }'
```


</TabItem>
<TabItem value="session-budgets" label="工作階段預算">

在代理程式的 `litellm_params` 中設定 `max_iterations` 與 `max_budget_per_session`，以限制個別工作階段。此功能需要 `require_trace_id_on_calls_by_agent`，LiteLLM 才能依工作階段追蹤呼叫。

```bash
curl -X POST 'http://localhost:4000/v1/agents' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "agent_name": "my-research-agent",
    "agent_card_params": {
      "name": "my-research-agent",
      "description": "A research agent",
      "url": "http://my-agent:8080",
      "version": "1.0.0"
    },
    "litellm_params": {
      "require_trace_id_on_calls_by_agent": true,
      "max_iterations": 25,
      "max_budget_per_session": 5.00
    }
  }'
```


工作階段超過上限時，請求會收到 **429 Too Many Requests** 回應。

完整詳情請參閱[代理程式迭代預算](../a2a_iteration_budgets)指南。

</TabItem>
</Tabs>

:::info

您也可以使用 `PATCH /v1/agents/{agent_id}` 更新現有代理程式的速率限制：

```bash
curl -X PATCH 'http://localhost:4000/v1/agents/<agent_id>' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "tpm_limit": 200000,
    "rpm_limit": 200,
    "session_tpm_limit": 50000,
    "session_rpm_limit": 50
  }'
```


:::


### 客戶 {#customers}

在 `/chat/completions` 的 `user` 欄位中傳遞客戶 ID，即可設定舊版客戶預算。請使用您現有的應用程式金鑰進行驗證。您不需要為每位客戶建立個別金鑰。

**步驟 1. 建立預算**

```shell
curl --location 'http://0.0.0.0:4000/budget/new' \
        --header "Authorization: Bearer $LITELLM_API_KEY" \
        --header 'Content-Type: application/json' \
        --data '{
        "budget_id": "default-customer-budget",
        "max_budget": 0.0001
        }'
```


**步驟 2. 在 config.yaml 中將 `max_end_user_budget_id` 指向該預算**

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY

litellm_settings:
  max_end_user_budget_id: "default-customer-budget" # fallback for legacy customer IDs
```


此預算適用於所有沒有自己預算的客戶，包含資料庫中尚不存在的客戶。LiteLLM 會快取預算物件 60 秒，因此對它的編輯最多需要一分鐘才會生效。浮點數設定 `max_end_user_budget` 已不再強制執行；如果您的設定中有它，請如上所示將其取代為 `max_end_user_budget_id`。

3. 發出 /chat/completions 呼叫，傳遞 'user' - 第一次呼叫成功
```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
        --header 'Content-Type: application/json' \
        --header 'Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY' \
        --data ' {
        "model": "azure-gpt-3.5",
        "user": "ishaan3",
        "messages": [
            {
            "role": "user",
            "content": "what time is it"
            }
        ]
        }'
```


4. 發出 /chat/completions 呼叫，傳遞 'user' - 呼叫失敗，因為 'ishaan3' 已超出預算
```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
        --header 'Content-Type: application/json' \
        --header 'Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY' \
        --data ' {
        "model": "azure-gpt-3.5",
        "user": "ishaan3",
        "messages": [
            {
            "role": "user",
            "content": "what time is it"
            }
        ]
        }'
```


錯誤
```shell
{"error":{"message":"ExceededBudget: End User=ishaan3 over budget. Spend=0.0008869999999999999, Budget=0.0001","type":"auth_error","param":"None","code":401}}%
```


客戶預算在每次部署中都是全域的。花費僅依客戶 ID 追蹤，因此同一客戶會在每個虛擬金鑰與團隊之間共用一個預算，客戶預算也無法限定於單一金鑰或團隊。

## 重設預算 {#reset-budgets}

跨金鑰、內部使用者、團隊與客戶重設預算

`budget_duration`：預算會在指定期間結束時重設。若未設定，預算永不重設。期間可設定為秒（"30s"）、分鐘（"30m"）、小時（"30h"）、天（"30d"）。

<Tabs>
<TabItem value="users" label="內部使用者">

```bash
curl 'http://0.0.0.0:4000/user/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10,
  "budget_duration": "30s", # KEY CHANGE
}'
```

</TabItem>
<TabItem value="keys" label="金鑰">

```bash
curl 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10,
  "budget_duration": "30s", # KEY CHANGE
}'
```


</TabItem>
<TabItem value="teams" label="團隊">

```bash
curl 'http://0.0.0.0:4000/team/new' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data-raw '{
  "max_budget": 10,
  "budget_duration": "30s", # KEY CHANGE
}'
```

</TabItem>
</Tabs>

**注意：**預設情況下，伺服器每 10 分鐘檢查一次重設，以盡量減少資料庫呼叫。

若要變更此設定，請設定 `proxy_budget_rescheduler_min_time` 與 `proxy_budget_rescheduler_max_time`

例如：每 1 秒檢查一次
```yaml
general_settings: 
  proxy_budget_rescheduler_min_time: 1
  proxy_budget_rescheduler_max_time: 1
```


## 備援至「免費」模型 {#fallback-to-free-models}

如果金鑰、使用者或團隊已達預算上限，對設定為 `input_cost_per_token: 0` 與 `output_cost_per_token: 0` 的模型的請求仍可通過。零成本模型會完全跳過預算檢查。

這可讓您將免費或自行託管的模型設定為備援，讓已耗盡預算的金鑰仍可存取。

若要將模型標記為免費，請在 `config.yaml` 中將兩個成本欄位明確設為 `0`：

```yaml
model_list:
  - model_name: my-free-model
    litellm_params:
      model: ollama/llama3
      input_cost_per_token: 0
      output_cost_per_token: 0
```


**注意：**成本欄位必須明確設為 `0`。若未設定（`null`/缺少），模型不會被視為免費，預算檢查仍會套用。

## 預算保留 {#budget-reservation}

預算保留預設為啟用。它會在提供者處理請求之前先行記帳，協助在並行流量下強制執行預算。

### 運作方式 {#how-it-works}

1. LiteLLM 會依據請求主體與模型的定價，估算請求的最高成本。
2. 它會暫時保留該金額，計入適用的預算。
3. 如果保留金額會超出預算，LiteLLM 會在將請求傳送給提供者之前拒絕它。
4. 回應計價完成後，LiteLLM 會以實際成本取代保留金額。

當請求含有 `max_tokens` 或 `max_completion_tokens` 時，LiteLLM 會在估算中使用該值。否則，它會使用模型的設定上限。對於沒有 token 計價的路由，例如部分圖片與音訊路由，LiteLLM 無法保留成本，改為使用已記錄的花費來強制執行預算。

### 停用預算保留 {#disable-budget-reservation}

只有在未核銷的保留導致受影響的請求完成後出現非預期的 `BudgetExceededError` 回應時，才將停用保留作為暫時性緩解措施：

```yaml
general_settings:
  disable_budget_reservation: true
```


:::warning

停用保留可能讓並行請求超出已設定的預算，因為每個請求只會依據已記錄的花費進行評估。

:::

預算已耗盡時，請求仍會被拒絕。在保留停用期間，LiteLLM 也會為每個請求記錄警告。

如果 Redis 無法使用或含有過時資料時，預算仍必須維持硬性上限，請保持保留啟用，並同時設定 [`fail_closed_budget_enforcement`](#hard-budget-enforcement-fail-closed)。

### 批次請求 {#batch-requests}

預算保留無法估算批次工作的完整成本。`POST /batches` 請求包含的是 `input_file_id`，而非檔案中的提示，因此 LiteLLM 無法在提交時為完整工作負載計價。提交保留會在提交回應後釋放，LiteLLM 會在批次完成時記錄最終成本。

使用[批次速率限制](../batches#how-rate-limiting-for-batches-api-works)來控制批次輸送量，並監控已完成批次的成本以進行預算報告。

## 嚴格預算強制執行（失效關閉） {#hard-budget-enforcement-fail-closed}

預算檢查會從 Redis 中的跨 Pod 計數器讀取目前花費，讓強制執行在各個工作程序與複本之間保持快速且一致。該計數器是熱路徑上的事實來源，資料庫則在背景進行核對。如果 Redis 重新啟動並載入較舊的快照，計數器可能會低於資料庫中已記錄的花費；熱路徑上會信任該過時值，可能讓金鑰持續花費並超出其 `max_budget`，直到計數器獲得修正。

對於即使 Redis 降級，設定的預算仍必須是硬性上限的部署，請設定 `fail_closed_budget_enforcement`：

```yaml
general_settings:
  fail_closed_budget_enforcement: true
```


啟用後，每個有預算的請求在獲准之前，都會依據具權威性的資料庫驗證花費（涵蓋金鑰、團隊、使用者、組織、終端使用者、標籤與依期間預算），因此過時或遺失的 Redis 計數器無法低報花費。資料庫讀取會合併並在處理程序內快取數秒，因此額外負載會限制在每個有預算的實體、每個快取期間、每個工作程序約一次讀取，而非每個請求一次讀取。如果目前花費既無法依據 Redis、也無法依據資料庫驗證，請求會以 `503` 被拒絕，而非在無法驗證的預算下獲准。

將此設定保持關閉（預設值），可讓正常且未超出預算的流量完全不碰資料庫；在預設模式下，每當計數器讀數低於呼叫者最後已知的記錄花費時，仍會與資料庫交叉核對，可在無須每次請求都讀取資料庫的情況下，捕捉常見的過時計數器情況。

## 設定速率限制 {#set-rate-limits}

您可以設定：
- tpm 上限（每分鐘 token 數）
- rpm 上限（每分鐘請求數）
- 並行請求上限
- 針對指定金鑰或團隊的依模型 rpm/tpm 上限

### TPM 速率限制類型（輸入/輸出/總計） {#tpm-rate-limit-type-inputoutputtotal}

預設情況下，TPM（每分鐘 token 數）速率限制會計算**總 token 數**（輸入 + 輸出）。您可以改為設定為只計算輸入 token 或只計算輸出 token。

在 `config.yaml` 中設定 `token_rate_limit_type`：

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  token_rate_limit_type: "output"  # Options: "input", "output", "total" (default)
```


| 值 | 說明 |
|-------|-------------|
| `total` | 計算總 token 數（提示 + 完成）。**預設行為。** |
| `input` | 只計算提示/輸入 token |
| `output` | 只計算完成/輸出 token |

此設定會全域套用至所有 TPM 速率限制檢查（金鑰、使用者、團隊等）。

### 預估輸出 Token（不含 `max_tokens` 的請求） {#estimated-output-tokens-requests-without-max_tokens}

TPM 上限的強制執行方式，是在呼叫前保留 token，並在呼叫後依據實際用量核對。當請求省略 `max_tokens` / `max_completion_tokens` 時，LiteLLM 必須猜測要保留多少輸出 token，而內建的猜測值是每個金鑰、團隊與模型共用的單一靜態估算值。

這個猜測值在兩個方向上都可能是錯的。如果您的模型實際輸出的量多於估算值，並行請求都會依據低估的保留量獲得准入，待它們完成後，期間便會超出上限。如果它輸出的量遠少於估算值，過度保留會阻擋預算本可服務的請求。

使用 `default_estimated_output_tokens`（單一值）與 `default_estimated_output_tokens_per_model`（模型名稱對應值的對映）來宣告您的模型實際輸出的數量。兩者都可以在金鑰與團隊上設定。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "tpm_limit": 1000000,
  "default_estimated_output_tokens": 2048,
  "default_estimated_output_tokens_per_model": {
    "{{openai_large}}": 4096,
    "{{openai_small}}": 1024
  }
}'
```


相同的兩個欄位也適用於 `/team/new` 與 `/team/update`，且都可以在金鑰與團隊設定頁面的管理介面中編輯。

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "default_estimated_output_tokens": 4096,
  "default_estimated_output_tokens_per_model": {"{{openai_large}}": 8192}
}'
```


保留輸出預算的**解析順序**，以第一個相符者為準：

| 優先順序 | 來源 |
| --- | --- |
| 1 | 請求的 `max_tokens` 或 `max_completion_tokens` |
| 2 | 金鑰的 `default_estimated_output_tokens_per_model[model]` |
| 3 | 金鑰的 `default_estimated_output_tokens` |
| 4 | 團隊的 `default_estimated_output_tokens_per_model[model]` |
| 5 | 團隊的 `default_estimated_output_tokens` |
| 6 | 內建靜態估算值 |

值必須為正整數，管理端點會以 `422` 拒絕其他值，並指明違規欄位。缺少的值，或因直接寫入 `metadata` 而非透過這些欄位而格式錯誤的值，會落到下一層，因此未宣告任何值的金鑰，其行為與目前完全相同。嵌入請求不受影響，因為它們不產生輸出 token。

:::tip
請依據該模型實際觀察到的輸出分佈，以 p95 左右為準來設定估算值，而非依據其最大上下文。兩個方向都會付出代價：

- 宣告的量**多於**模型實際輸出時，會限制預算本可服務的流量。如果宣告值加上輸入估算值超出請求所計入的上限，每個此類請求都會被拒絕，而 Proxy 會在偵錯層級記錄保留量與上限，讓您了解原因。
- 宣告的量**少於**模型實際輸出時，比什麼都不宣告更糟，因為保留量會小於內建估算值，更多並行請求會在實際用量落地前獲得准入。
:::

:::note
對於最小適用 TPM 上限低於 4096 的租戶，Proxy 已透過注入相當於該上限四分之一的 `max_tokens` 來硬性限制生成。宣告值大於該上限時會提高上限，因此您絕不會被截斷至低於您所說的模型輸出量。宣告值小於該上限時會被忽略，因為估算值描述的是典型回應，不應無聲地截斷長尾。
:::


<Tabs>
<TabItem value="per-team" label="依團隊">

使用 `/team/new` 或 `/team/update`，將速率限制保存至團隊的多把金鑰。


```shell
curl --location 'http://0.0.0.0:4000/team/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"team_id": "my-prod-team", "max_parallel_requests": 10, "tpm_limit": 20, "rpm_limit": 4}' 
```


[**參閱 API 參考**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

**預期回應**

```json
{
    "key": "YOUR_LITELLM_VIRTUAL_KEY",
    "expires": "2024-01-19T01:21:12.816168",
    "team_id": "my-prod-team"
}
```


</TabItem>
<TabItem value="per-team-model" label="依團隊依模型">

**為團隊設定依模型速率限制**

使用 `model_rpm_limit` 與 `model_tpm_limit` 為團隊所有金鑰設定依模型速率限制。這些上限適用於團隊中的所有金鑰，金鑰會繼承這些上限，除非在金鑰層級覆寫。

使用 `/team/new` 或 `/team/update`，並以將模型名稱對應至其上限的字典形式傳入 `model_rpm_limit` 與 `model_tpm_limit`：

```shell
curl --location 'http://0.0.0.0:4000/team/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
  "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
}'
```


**使用依模型上限更新現有團隊：**

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
  "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
}'
```


**替代做法：使用 metadata**

您也可以透過 `metadata` 欄位傳遞依模型上限：

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "metadata": {
    "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
    "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
  }
}'
```


**解析順序：**當金鑰屬於團隊時，速率限制的解析順序為：**金鑰 metadata > 金鑰 model_max_budget > 團隊 metadata**。金鑰可以使用自己的 `model_rpm_limit` 或 `model_tpm_limit` 覆寫團隊層級的依模型上限。

#### 依模型速率限制與備援 {#per-model-rate-limits-and-fallbacks}

預設情況下，當請求超出某個金鑰、團隊、組織、專案或客戶的 `model_rpm_limit` / `model_tpm_limit`，且 `router_settings.fallbacks` 中有該模型的項目時，LiteLLM 會在備援模型上重試請求。備援模型會依據呼叫者對該模型本身的依模型上限獲得准入，而用戶端會從備援模型收到 200 回應，並附上 `x-litellm-attempted-fallbacks: 1` 與 `x-litellm-fallback-reason: rate_limit:<scope>`，例如客戶依模型上限造成跳轉時為 `rate_limit:model_per_end_user`。非模型專屬的上限，例如客戶或金鑰的整體 `tpm_limit`，仍會在每個模型上回傳 429。

若要讓依模型的金鑰、團隊、組織與專案上限成為回傳 429 的硬性上限，請設定：

```yaml
general_settings:
  disable_fallbacks_on_per_model_rate_limits: true
```


其他本機速率限制（例如金鑰的整體 `rpm_limit`）會維持現有的備援行為

**驗證：**發出 `/chat/completions` 請求，並檢查回應標頭 `x-litellm-key-remaining-requests-{model}` 與 `x-litellm-key-remaining-tokens-{model}` 以確認模型專屬上限。

[**參閱 API 參考**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="per-user" label="依內部使用者">

使用 `/user/new` 或 `/user/update`，將速率限制保存至內部使用者的多把金鑰。


```shell
curl --location 'http://0.0.0.0:4000/user/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"user_id": "krrish@berri.ai", "max_parallel_requests": 10, "tpm_limit": 20, "rpm_limit": 4}' 
```


[**參閱 API 參考**](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management/new_user_user_new_post)

**預期回應**

```json
{
    "key": "YOUR_LITELLM_VIRTUAL_KEY",
    "expires": "2024-01-19T01:21:12.816168",
    "user_id": "krrish@berri.ai"
}
```


</TabItem>
<TabItem value="per-key" label="依金鑰">

如果只想針對該金鑰設定，請使用 `/key/generate`。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"max_parallel_requests": 10, "tpm_limit": 20, "rpm_limit": 4}' 
```


**預期回應**

```json
{
    "key": "YOUR_LITELLM_VIRTUAL_KEY",
    "expires": "2024-01-18T20:48:44.297973",
    "user_id": "78c2c8fc-c233-43b9-b0c3-eb931da27b84"  // auto-generated
}
```


</TabItem>
<TabItem value="per-key-model" label="依 API 金鑰依模型">

**為每個 API 金鑰設定依模型速率限制**

設定 `model_rpm_limit` 與 `model_tpm_limit`，以為每個 API 金鑰設定依模型速率限制

此處的 `{{openai_large}}` 是在 [litellm config.yaml](configs.md) 上設定的 `model_name`

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"model_rpm_limit": {"{{openai_large}}": 2}, "model_tpm_limit": {"{{openai_large}}": 1000}}' 
```


**預期回應**

```json
{
    "key": "YOUR_LITELLM_VIRTUAL_KEY",
    "expires": "2024-01-18T20:48:44.297973"
}
```


**驗證此金鑰的模型速率限制已正確設定**

**發出 /chat/completions 請求，檢查是否回傳 `x-litellm-key-remaining-requests-gpt-5.6-terra`**

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello, Claude!ss eho ares"}
    ]
  }'
```



**預期標頭**

```shell
x-litellm-key-remaining-requests-gpt-5.6-terra: 1
x-litellm-key-remaining-tokens-gpt-5.6-terra: 179
```


這些標頭表示：

- 金鑰 `YOUR_LITELLM_VIRTUAL_KEY` 的 gpt-5.6-terra 模型還剩 1 個請求
- 金鑰 `YOUR_LITELLM_VIRTUAL_KEY` 的 gpt-5.6-terra 模型還剩 179 個 token

</TabItem>
<TabItem value="per-agent" label="依代理程式">

為在 [代理程式閘道](../a2a.md)註冊的代理程式設定速率限制。

**代理程式層級上限**會限制所有工作階段的總輸送量：

```shell
curl -X POST 'http://0.0.0.0:4000/v1/agents' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"agent_name": "my-agent", "agent_card_params": {"name": "my-agent", "description": "My agent", "url": "http://my-agent:8080", "version": "1.0.0"}, "tpm_limit": 100000, "rpm_limit": 100}'
```


**工作階段層級上限**會限制個別工作階段的輸送量：

```shell
curl -X POST 'http://0.0.0.0:4000/v1/agents' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"agent_name": "my-agent", "agent_card_params": {"name": "my-agent", "description": "My agent", "url": "http://my-agent:8080", "version": "1.0.0"}, "session_tpm_limit": 50000, "session_rpm_limit": 50}'
```


您也可以透過 `litellm_params` 為每個工作階段設定 **max_iterations**（呼叫次數上限）與 **max_budget_per_session**（金額上限）。詳情請參閱[代理程式迭代預算](../a2a_iteration_budgets)。

</TabItem>
<TabItem value="per-end-user" label="適用於客戶">

:::info 

您也可以在介面中，於 'Rate Limits' 分頁下為客戶建立預算 ID。

:::

使用此方法為傳遞至 `/chat/completions` 的 `user` 設定速率限制，無須為每位使用者建立金鑰

#### 步驟 1. 建立預算 {#step-1-create-budget}

在預算上設定 `tpm_limit`（如有需要，也可以傳遞 `rpm_limit`）

兩者皆為選填；兩者皆未設定的預算不會對其客戶套用任何 LiteLLM TPM 或 RPM 上限，只會套用提供者的速率限制

```shell
curl --location 'http://0.0.0.0:4000/budget/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
    "budget_id" : "free-tier",
    "tpm_limit": 5
}'
```



#### 步驟 2. 使用預算建立 `Customer` {#step-2-create-customer-with-budget}

建立這些新客戶時，我們使用步驟 1 的 `budget_id="free-tier"`

```shell
curl --location 'http://0.0.0.0:4000/customer/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
    "user_id" : "palantir",
    "budget_id": "free-tier"
}'
```



#### 步驟 3. 在 `/chat/completions` 請求中傳遞 `user_id` {#step-3-pass-user_id-id-in-chatcompletions-requests}

將步驟 2 的 `user_id` 以 `user="palantir"` 的形式傳遞

```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "llama3",
    "user": "palantir",
    "messages": [
        {
        "role": "user",
        "content": "gm"
        }
    ]
}'
```



</TabItem>
</Tabs>

### 影片生成的速率限制 {#rate-limits-for-video-generation}

Veo 以生成的影片秒數計價，而非以 token 計價，因此適用的是 RPM 上限。在 `/v1/videos` 路由上，建立影片、編輯影片、每次狀態檢查與下載內容，各自會計為一次請求，計入金鑰與團隊的 `rpm_limit`。每隔幾秒就輪詢狀態的用戶端，比起建立的影片數量，會使用多出許多的請求，因此請同時針對輪詢速率與新影片設定 `rpm_limit`。

`tpm_limit` 不會阻擋影片呼叫，因為它們回報 0 個 token。花費會以模型的每秒價格，計在生成請求上。例如，一支 4 秒的 `vertex_ai/veo-3.1-lite-generate-001` 影片會為金鑰增加 $0.20，狀態檢查則增加 $0。編輯會依其回傳影片的長度，在編輯請求上收費。

影片呼叫超過 RPM 上限時，Proxy 會回傳 `429`，並附上 `retry-after` 標頭與指出所觸及上限的訊息：

```json
{
  "error": {
    "message": "Rate limit exceeded for api_key: <hashed key>. Limit type: requests. Current limit: 3, Remaining: 0. Limit resets at: 2026-11-30 17:03:52 UTC",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```


當觸及的是團隊上限時，訊息會以 `Rate limit exceeded for team: <team_id>` 開頭。

## 為所有內部使用者設定預設預算 {#set-default-budget-for-all-internal-users}

使用此方法，在建立具備 [`user_role="internal_user"`](./self_serve.md#available-roles) 的新帳號時設定個人預算。若要變更現有使用者的預算，請使用 `/user/update` 或 Internal Users 頁面。

個人上限預設適用於團隊範圍之外。如需了解 SSO 工作階段與團隊範圍請求，請參閱[身分與預算](./identities_and_budgets.md#set-monthly-allowances-for-sso-users-without-scim)。

1. 在 config.yaml 中定義最大預算

```yaml
model_list: 
  - model_name: "{{openai_small}}"
    litellm_params:
      model: {{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  max_internal_user_budget: 0 # amount in USD
  internal_user_budget_duration: "1mo" # reset every month
```


2. 為使用者建立金鑰

```bash
curl -L -X POST 'http://0.0.0.0:4000/key/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{}'
```


預期回應：

```bash
{
  ...
  "key": "YOUR_LITELLM_VIRTUAL_KEY"
}
```


3. 測試！

```bash
curl -L -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY' \
-d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hey, how's it going?"}]
}'
```


預期回應：

```bash
{
    "error": {
        "message": "ExceededBudget: User=<user_id> over budget. Spend=3.7e-05, Budget=0.0",
        "type": "budget_exceeded",
        "param": null,
        "code": "400"
    }
}
```


### 多執行個體速率限制 {#multi-instance-rate-limiting}


**重要事項：**
- 速率限制適用於任何設定了 `tpm_limit`、`rpm_limit` 或 `max_parallel_requests` 的金鑰、使用者或團隊，無論角色為何。主金鑰除非您加以設定，否則沒有限制。
- 測試速率限制時，請使用具備明確上限的虛擬金鑰，讓限制器有可強制執行的對象。

變更：
- 更新目前請求/token 時，改為使用 async_increment 而非 async_set_cache。
- 記憶體內快取每 0.01 秒與 Redis 同步一次，以避免每個請求都呼叫 Redis。
- 測試發現，此做法比先前實作快 2 倍，並將預期與實際失敗之間的落差縮小至高流量（3 個執行個體共 100 RPS）下最多 10 個請求。

### 嚴格速率限制強制執行（失效關閉） {#hard-rate-limit-enforcement-fail-closed}

在多個執行個體之間，tpm、rpm 與 max_parallel_requests 計數器存放在 Redis（`general_settings.coordination_redis` 或 `REDIS_*` 環境變數）中，讓每個執行個體強制執行相同的上限。當 Redis 無法連線時，每個執行個體會退回使用自己記憶體內的計數器並繼續服務，因此 `rpm_limit: 2` 的金鑰在每個執行個體上最多可通過 2 個請求，在 N 個執行個體上共為上限的 N 倍，直到 Redis 恢復

對於即使 Redis 停機，設定的速率限制仍必須是硬性上限的部署，請設定 `fail_closed_rate_limit_enforcement`：

```yaml
general_settings:
  fail_closed_rate_limit_enforcement: true
```


啟用後，計數器無法依據 Redis 驗證的請求會以 `503` 被拒絕，而非依據每個執行個體的計數器獲得准入。回傳 `503` 而非 `429`，是為了讓用戶端與負載平衡器能區分 Redis 中斷與速率限制。此設定在 Redis 正常回應時不會改變任何行為，不帶速率限制的請求不受影響，而請求後的記帳仍為盡力而為，因此已獲准的請求絕不會在事後失敗

將此設定保持關閉（預設值），可在 Redis 中斷期間繼續以每個執行個體的上限提供服務。沒有 Redis 時，此設定沒有效果：以此設定開啟且未設定 Redis 啟動的 Proxy 會記錄警告，並繼續以每個執行個體強制執行上限。以 `LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` 選取的舊版限制器同樣會忽略此設定


## 授予新模型的存取權 {#grant-access-to-new-model}

使用模型存取群組，授權使用者存取選定的模型，並隨時間加入新模型（例如 mistral、llama-2 等）。

使用 `/key/generate` 與 `/user/new` 有何差異？如果使用 `/user/new`，設定會在為該使用者產生的多把金鑰之間持續生效。

**步驟 1. 在 config.yaml 中指派模型與存取群組**

```yaml
model_list:
  - model_name: text-embedding-ada-002
    litellm_params:
      model: azure/azure-embedding-model
      api_base: "os.environ/AZURE_API_BASE"
      api_key: "os.environ/AZURE_API_KEY"
      api_version: "2023-07-01-preview"
    model_info:
      access_groups: ["beta-models"] # Model Access Group
```


**步驟 2. 使用存取群組建立金鑰**

```bash
curl --location 'http://localhost:4000/user/new' \
-H 'Authorization: Bearer <your-master-key>' \
-H 'Content-Type: application/json' \
-d '{"models": ["beta-models"], # Model Access Group
			"max_budget": 0}'
```



## 為現有內部使用者建立新金鑰 {#create-new-keys-for-existing-internal-user}

只要在 `/key/generate` 請求中包含 user_id 即可。

```bash
curl --location 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data '{"models": ["azure-models"], "user_id": "krrish@berri.ai"}'
```



## API 規格 {#api-specification}

### `GenericBudgetInfo` {#genericbudgetinfo}

定義含時間期間與上限的預算資訊的 Pydantic 模型。

```python
class GenericBudgetInfo(BaseModel):
    budget_limit: float  # The maximum budget amount in USD
    time_period: str    # Duration string like "1d", "30d", etc.
```


#### 欄位： {#fields}
- `budget_limit` (float)：以美元計的最大預算金額
- `time_period` (str)：指定預算時間期間的期間字串。支援的格式：
  - 秒："30s"
  - 分鐘："30m"
  - 小時："30h"
  - 天："30d"

#### 範例： {#example}
```json
{
  "budget_limit": "0.0001",
  "time_period": "1d"
}
```

