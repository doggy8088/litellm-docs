---
title: 團隊成員預算
description: 為一個團隊內的每個人設定花費上限，包含每位成員的預設額度，以及由代理、組織或團隊管理員設定的個別覆寫。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 團隊成員預算 {#team-member-budgets}

{/* keep-version-note */}

團隊成員預算會限制一個人在一個團隊範圍內的請求花費，以美元計。它會計入該成員所擁有的團隊金鑰產生的花費，以及成員代表團隊進行 SSO 或 JWT 工作階段所產生的花費，因此同時屬於兩個團隊的人在每個團隊都有各自獨立的預算與花費。服務帳戶金鑰沒有擁有者，因此不適用成員預算。

團隊以 `team_member_budget` 為每位成員設定預設額度，並以 `team_member_budget_duration` 設定重設週期，而單一成員資格上的 `max_budget_in_team` 會取代該成員的預設值。兩者都不會改變[團隊預算](./team_budgets.md)，團隊預算仍會限制所有成員的合計花費，而 LiteLLM 也會同時檢查其上的金鑰、專案與組織預算。任何一個預算超過上限都會拒絕請求，因此即使團隊預算用完，成員仍可能被阻擋。

## 運作方式 {#how-it-works}

```mermaid
flowchart TB
  accTitle: 團隊預算內的成員預算
  accDescr: 一個團隊有 1,000 美元的預算供所有成員共用，以及 120 美元的預設成員預算。Alice 與 Bob 採用團隊預設值，因此每人上限為 120 美元。Carol 有自己的 max_budget_in_team，金額為 240 美元。每位成員的花費也會算入團隊預算，因此一旦團隊總花費達到 1,000 美元，三人全部都會被阻擋，即使某位成員尚未超過自己的上限。
  A["alice<br/>團隊預設值：$120"] --> T["團隊預算<br/>$1,000（所有成員共用）"]
  B["bob<br/>團隊預設值：$120"] --> T
  C["carol<br/>max_budget_in_team：$240"] --> T
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

沒有自己預算的成員共用團隊的預設預算列，各自計入自己的花費。由於他們在請求時讀取該列，變更 `team_member_budget` 會立即影響仍採用預設值的每位成員。設有 `max_budget_in_team` 的成員則有自己的專屬列，之後變更預設值不會影響他們。成員的[臨時增加](./temporary_budget_increase.md#team-member)會加到適用的金額上，直到到期為止。[團隊成員預算優先順序](./access_management/inheritance.md#team-member-budget-precedence)說明了判斷順序，該處的實際範例也顯示，提高額度的成員仍可能被團隊上限阻擋。

一旦成員在該團隊的花費達到其預算，請求會失敗並回傳 `budget_exceeded` 錯誤，錯誤訊息會指明成員與團隊，例如 `Budget has been exceeded! User=alice in Team=e8d1460f-846c-45d7-9b43-55f3cc52ac32 ...`。

### 已有花費會計入之後新增的預算 {#existing-spend-counts-against-a-budget-added-later}

系統會追蹤每位團隊成員的花費，包含沒有預算的成員。在團隊的 **成員** 分頁中，**本期花費（美元）** 是用來與成員預算比對的數值，當成員的 `budget_duration` 區間結束時會回到 $0，而 **總花費（美元）** 是累計值，永遠不會重設。沒有預算的成員沒有預算區間，因此其本期花費不會自動重設，會持續累積。舊版本只會追蹤設有預算的成員花費，而在其中一個舊版本上加入的成員，會在升級後的下一次請求開始被追蹤。

如果您之後為該成員設定預算，他們已累積的花費會立即計入新預算。這同時適用於以 `/team/update` 在團隊上設定 `team_member_budget`（會把團隊的成員預算連結到每位尚未有預算的成員），以及以 `/team/member_update` 為個別成員設定 `max_budget_in_team`。例如，某位成員在沒有預算的情況下花費了 $500，管理員接著設定 $100 的成員預算，該成員的下一次請求就會因超出預算而被拒絕。

有兩種解決方式。如果新預算設有 `budget_duration`，成員的本期花費會在下一次重設時回到 $0，無須任何操作即可解除阻擋。如果沒有 `budget_duration`，成員會持續被阻擋，直到有人在 UI 或透過 API [重設其花費](#reset-a-team-members-spend)。

## 適用時機 {#when-to-use-it}

當團隊中的每個人都應獲得相同額度時，請設定團隊預設值，讓一個人無法花光整個團隊預算。當某位成員的工作需要的額度高於或低於預設值時，請為其設定 `max_budget_in_team`。若要讓不同群組的人獲得不同額度，請將每個群組放在各自的團隊中，各自設定預設值，如[分層 SSO 預算](./identity_provisioning.md#tiered-sso-budgets)所示。

成員預算只涵蓋其團隊內的花費。若要限制一個人在所有個人金鑰上的總花費，請使用[內部使用者預算](./internal_user_budgets.md)。組織的 `max_budget_in_organization` 會被追蹤，但永遠不會阻擋請求，因此團隊成員預算才是強制執行每人上限的方式。

## 設定預算 {#set-a-budget}

代理管理員、該團隊的管理員，或該團隊所屬組織的組織管理員，都可以設定成員預算。團隊管理員只能透過 `general_settings.team_admin_editable_team_fields` 所列的欄位變更團隊預設值，例如 `team_member_budget` 與 `team_member_budget_duration`，而在 `/team/member_add` 與 `/team/member_update` 上設定個別成員預算則無須額外權限。請見[選擇團隊管理員可以編輯的內容](./access_control.md#choosing-what-team-admins-can-edit)。

當團隊預設值首次建立時未設定 `team_member_budget_duration`，成員會依團隊本身的 `budget_duration` 重設。傳送 `"team_member_budget_duration": null` 可讓成員預算不重設。

### 在管理 UI 中設定團隊成員預算 {#set-team-member-budgets-in-the-admin-ui}

若要為團隊的每位成員設定相同額度：

1. 前往 **團隊** 並開啟該團隊。
2. 開啟 **成員預設值** 分頁並點選 **編輯預設值**。
3. 輸入 **預設預算（美元）** 並選擇 **預設預算期間**，然後點選 **儲存變更**。

您也可以在建立團隊時，於 **其他設定** 下設定 **團隊成員預算（美元）**。

若要為個別成員設定不同的預算：

1. 開啟團隊的 **成員** 分頁。
2. 在該成員的列中，點選 **操作** 欄內的 **編輯成員**。
3. 在 **編輯成員** 對話框中，設定 **團隊成員預算（美元）**，若應重設，也請設定 **預算重設週期**。若要新增有時限的增加額度，請填寫 **臨時預算增加（美元）** 與 **臨時預算到期日（UTC）**。
4. 點選 **儲存變更**。

### 使用 API 設定團隊成員預算 {#set-team-member-budgets-with-the-api}

若要讓每位成員獲得相同的預設值，請在 `/team/new` 或 `/team/update` 上設定 `team_member_budget` 與 `team_member_budget_duration`。

```shell
curl -X POST 'http://0.0.0.0:4000/team/update' \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "team_member_budget": 120, "team_member_budget_duration": "1mo"}'
```

若要為個別成員設定自己的預算，請依下列步驟操作。

**步驟 1：建立使用者**，`user_id=alice`。

```shell
curl --location 'http://0.0.0.0:4000/user/new' \
    --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "alice"
}'
```

**步驟 2：以 `max_budget_in_team` 將使用者加入現有團隊。**

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_add' \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "max_budget_in_team": 0.000000000001, "member": {"role": "user", "user_id": "alice"}}'
```

**步驟 3：為該團隊成員建立金鑰**，使用相同的 `user_id` 與團隊的 `team_id`。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
    --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "user_id": "alice",
        "team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32"
}'
```

**步驟 4：使用該金鑰發送 `/chat/completions` 請求。**當成員在團隊內的花費達到 `max_budget_in_team` 後，請求會失敗並回傳該成員的 `budget_exceeded` 錯誤。

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Authorization: Bearer <key-from-step-3>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "Hello"
        }
    ]
}'
```

## 查看花費 {#check-spend}

在團隊的 **成員** 分頁中，**本期花費（美元）** 是用來與每位成員預算比對的花費，**總花費（美元）** 是他們在該團隊的累計花費，而 **預算期間** 會顯示本期涵蓋的日期。**團隊成員預算（美元）** 欄會顯示每位成員採用的是 **團隊預設值**，還是有 **自訂** 預算。

`GET /team/info?team_id=<team_id>` 會在 `team_memberships` 中回傳相同的資料。每個項目包含 `spend`、`total_spend`、成員在 `litellm_budget_table` 中的預算列，以及 `budget_source`，其值為 `team_default`、`custom` 或 `none`。

## 變更或移除預算 {#change-or-remove-a-budget}

### 更新團隊成員的預算 {#update-a-team-members-budget}

使用 `/team/member_update` 更新現有團隊成員的 `max_budget_in_team`。新預算會在成員的下一次請求生效。

這會讓該成員擁有自己的預算，不再遵循團隊的 `team_member_budget` 預設值，之後以 `/team/update` 變更該預設值也不會影響這位成員。若要變更仍採用預設值的每位成員的預算，請改為在 `/team/update` 上更新 `team_member_budget`。

```shell
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H 'Content-Type: application/json' \
-d '{"team_id": "e8d1460f-846c-45d7-9b43-55f3cc52ac32", "user_id": "alice", "max_budget_in_team": 10}'
```

成員已在該團隊累積的花費會計入新預算。請見[已有花費會計入之後新增的預算](#existing-spend-counts-against-a-budget-added-later)。

預算變更是永久性的。當成員的 `budget_duration` 區間結束時，重設只會將其本期花費設回 $0，並將下一次重設日期往後移，因此提高後的 `max_budget_in_team` 會在之後的每個期間維持新值，不會回復為先前的金額或團隊預設值。以 `/team/update` 提高 `team_member_budget` 時，對仍採用團隊預設值的每位成員也是如此。

當採用團隊預設值的成員以這種方式取得自己的預算時，其目前的重設區間會沿用，下一次重設會落在與先前相同的日期。在同一次 `/team/member_update` 呼叫中傳送 `budget_duration`，則會從該時間點開始新的區間。

若要限時提高成員的預算，請在 `/team/member_update` 上同時傳送 `temp_budget_increase` 與 `temp_budget_expiry`，或在管理 UI 中編輯成員時填寫兩個臨時預算欄位。請見[臨時預算增加](./temporary_budget_increase.md#team-member)。

### 讓成員回到團隊預設值 {#put-a-member-back-on-the-team-default}

在團隊的 **成員** 分頁中，點選自訂預算旁的 **使用團隊預設值** 並確認，或呼叫 `POST /team/{team_id}/member/{user_id}/reset_budget`。他們的花費會保留，之後以 `/team/update` 變更 `team_member_budget` 時也會再次影響他們。他們在自訂預算上累積的任何[結轉額度](./budget_rollover.md#carry-unused-budget-forward-for-team-members)都會被捨棄。<SinceVersion v="1.104.0" />

若要移除整個團隊的預設值，請傳送 `"team_member_budget": null` 至 `/team/update`。採用預設值的成員之後便沒有成員上限，而擁有自己預算的成員則會保留。

### 重設團隊成員的花費 {#reset-a-team-members-spend}

<SinceVersion v="1.100.0" />

重設計入成員團隊內預算的花費，而不變更預算本身。這會將成員的本期花費（即用來與其預算比對的數值）設回 $0，總花費與記錄則保持不變。代理管理員，或該團隊或其組織的管理員可以呼叫它。只有代理管理員可以重設自己的花費，因此團隊管理員或組織管理員若以自己為目標會被拒絕。

<Tabs>
<TabItem value="ui" label="UI">

1. 前往 **團隊** 並開啟該團隊。
2. 開啟 **成員** 分頁。
3. 在該成員的列中，點選 **操作** 欄內的 **重設花費**。
4. **重設團隊成員花費** 對話框會顯示該成員及其本期花費。點選 **重設** 即可將其設為 $0。

**操作** 欄內的按鈕只會顯示給可以編輯該團隊的使用者。**重設花費** 在沒有本期花費的列上會停用，在團隊管理員自己的列上也會停用，除非目前登入的是代理管理員。

</TabItem>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/e8d1460f-846c-45d7-9b43-55f3cc52ac32/member/alice/reset_spend' \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H 'Content-Type: application/json' \
-d '{"reset_to": 0}'
```

`reset_to` 必須是至少為 0 的數字，且不得大於成員目前的花費或其預算。

回應：

```json
{"team_id":"e8d1460f-846c-45d7-9b43-55f3cc52ac32","user_id":"alice","spend":0.0,"previous_spend":3.495e-05,"max_budget":10.0}
```

當團隊管理員或組織管理員以自己的使用者為目標時，端點會回傳 403（`Cannot reset your own spend. Ask a proxy admin.`）；當使用者在該團隊中沒有成員資格列時，則回傳 404。

</TabItem>
</Tabs>

重設會在成員的下一次請求生效，適用於每一個代理執行個體。它一次只適用於一位成員，且沒有批次版本，因此請為每位要重設的成員重複操作。

## 預設預算 {#default-budget}

`team_member_budget` 是單一團隊成員的預設值，代理層級沒有適用於團隊成員的全域預設值。以 `/team/member_add` 新增的成員會連結到團隊的預設值，而在現有團隊上設定預設值會連結每位尚未有預算的成員。沒有 `team_member_budget` 的團隊不會為其成員設定自己的上限。請見[預設預算](./default_budgets.md#team-members)。

## 預算功能 {#budget-features}

哪些預算功能適用於團隊成員預算。每個功能頁面都會列出其支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 否 | LiteLLM 會自行管理這些列。團隊的 `team_member_budget` 會建立一列供每位沒有自己預算的成員共用，而 `max_budget_in_team` 會為一位成員建立專屬列。 |
| [預設預算](./default_budgets.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `team_member_budget` 與 `team_member_budget_duration`，按團隊區分。沒有代理層級的預設值。 |
| [每模型預算](./per_model_budgets.md) | 是 | 在 `/team/new` 或 `/team/update` 上為每位成員設定 `team_member_model_max_budget`，或在 `/team/member_update` 上為一位成員設定 `model_max_budget`。 |
| [多重預算區間](./budget_windows.md) | 否 | 成員預算只接受一個 `budget_duration`。請改為在成員的金鑰上設定區間。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | 團隊上的 `team_member_budget_duration`，或 `/team/member_add`、`/team/member_update` 上的 `budget_duration`。 |
| [預算結轉](./budget_rollover.md)，超支結轉 | 是 | 會結轉成員預算，以基礎預算加上任何額度為基準衡量。 |
| [預算結轉](./budget_rollover.md)，未使用預算結轉 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `team_member_rollover_max_budget`，或在團隊成員預設值中使用 **成員結轉上限（美元）**。 |
| [軟性預算與預算提醒](./budget_alerts.md) | 是 | 在團隊上設定 `metadata.team_member_max_budget_alert_emails`，以便在達到每位成員預算的特定百分比時寄送電子郵件。當花費達到最低百分比後，Slack 與 webhook 會在剩餘 15% 與 5% 時以及超過上限時發送提醒。沒有軟性預算。 |
| [團隊軟性預算提醒](./ui_team_soft_budget_alerts.md) | 否 | 請在團隊上使用 `metadata.team_member_max_budget_alert_emails`。請見[軟性預算與預算提醒](./budget_alerts.md#email-alerts-at-percentages-of-max_budget)。 |
| [超出預算錯誤](./budget_exceeded_errors.md) | 是 | `Budget has been exceeded! User=<user_id> in Team=<team_id>`，或 `Budget has been exceeded! TeamMember=<user_id>:<team_id>` |
| [節流超出預算的金鑰](./budget_throttling.md) | 否 | 在團隊內超出預算的成員會被拒絕。 |
| [預算備援](./budget_fallbacks.md) | 否 | 成員的每模型上限會改為透過路由器的 `fallbacks` 重新導向。請見[改為重新導向而非拒絕](./per_model_budgets.md#reroute)。 |
| [臨時預算增加](./temporary_budget_increase.md) | 是 | 在 `/team/member_update` 上設定 `temp_budget_increase` 與 `temp_budget_expiry`，或在管理 UI 中於團隊的 **成員** 分頁上 **編輯成員**。會加到成員自己的預算上，若採用團隊預設值，則加到團隊預設值上 |
| [預算保留](./budget_reservation.md) | 是 | 會保留成員在團隊內的預算，金額取自 `max_budget_in_team` 或團隊的 `team_member_budget`。 |
| [嚴格預算強制執行](./fail_closed_budgets.md) | 是 | `general_settings.fail_closed_budget_enforcement: true`。設有團隊成員預算但沒有成員資格列的成員會被拒絕並回傳 403，直到團隊管理員以 `/team/member_add` 將其加入。 |
| [免費模型與預算](./free_model_budgets.md) | 是 | 不會檢查成員在團隊內的預算，以及團隊為其成員設定的每模型上限。 |
| [自助預算變更](./self_serve_budgets.md) | 否 | 代理管理員、團隊管理員或組織管理員會以 `/team/member_update` 設定成員預算 |

## 限制 {#limits}

成員預算只有一個重設週期，因此無法使用[預算區間](./budget_windows.md)。請改為在成員的金鑰上設定區間。成員預算只會計入團隊範圍內的花費，因此不會限制成員的個人金鑰或其在其他團隊的花費。

## 相關內容 {#related}

[團隊預算](./team_budgets.md)涵蓋所有成員共用的上限，[預算結轉](./budget_rollover.md#carry-unused-budget-forward-for-team-members)讓成員能以 `team_member_rollover_max_budget` 將未使用的額度帶到下期，而[每模型預算](./per_model_budgets.md#team-member)會限制成員在單一模型上的花費。
