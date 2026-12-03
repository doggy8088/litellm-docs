---
title: 團隊預算
description: 限制團隊在其金鑰、專案與成員上的全部花費。Proxy 管理員與組織管理員可以設定，團隊管理員在 proxy 管理員允許時也可以設定。
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 團隊預算 {#team-budgets}

{/* keep-version-note */}

團隊預算會限制所有歸屬於該團隊的請求花費，以美元計價。這涵蓋持有該團隊 `team_id` 的每一把金鑰，不論持有者是誰，包括服務帳戶金鑰與該團隊[專案](./project_management.md)中的金鑰，以及代表該團隊行事的 SSO 與 JWT 工作階段。當團隊隸屬於某個組織時，即使金鑰本身未設定組織，同一筆花費也會同時計入[組織預算](./organization_budgets.md)。

團隊預算位於組織之下、其內部的[團隊成員](./team_member_budgets.md)、專案與[虛擬金鑰](./key_budgets.md)預算之上。LiteLLM 會檢查請求適用的每一項預算，任一項超出上限就拒絕該請求，因此即使成員或金鑰仍有額度，團隊用完時仍會被擋下。[預算優先順序](./access_management/inheritance.md#budgets)列出了每一種請求適用的上限。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 計入團隊預算的花費
  accDescr: 團隊金鑰的花費、團隊專案中金鑰的花費，以及代表團隊行事的 SSO 或 JWT 工作階段的花費，都會計入團隊預算。專案中的金鑰同時會計入專案預算。當團隊隸屬於組織時，同一筆花費也會同時計入組織預算。
  KEYS["團隊金鑰"] --> TEAM["團隊預算<br/>max_budget"]
  PROJ["團隊專案中的<br/>金鑰"] --> PB["專案預算"] --> TEAM
  SES["代表團隊行事的<br/>SSO 與 JWT 工作階段"] --> TEAM
  TEAM --> ORG["組織預算<br/>（若團隊有所屬組織）"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會記錄每一次回應的費用並歸屬到團隊，在下一個請求到達時將團隊花費與 `max_budget` 比較。花費一旦超過上限，歸屬於該團隊的所有請求都會失敗，直到預算重設或有人提高上限為止。`budget_duration` 決定花費多久歸零一次，未設定 `budget_duration` 的團隊永不重設。

## 適用時機 {#when-to-use-it}

為每個部門、產品或環境分別給予額度，讓某一群組的流量無法用掉屬於其他群組的花費。團隊預算是一個共用額度，因此當某人不應花掉整個額度時，請搭配[團隊成員預算](./team_member_budgets.md)；要在應用程式之間拆分額度時，請搭配[專案預算](./project_management.md)。

若要限制團隊內單一模型的花費，請使用[每個模型預算](./per_model_budgets.md#team)。若要限制單一程式撰寫工具（例如 Claude Code 或 Cursor），請使用 [AI 工具預算](./ai_tool_budgets.md)。若要讓多個團隊共用一個額度，請使用[組織預算](./organization_budgets.md)。

## 設定預算 {#add-budgets-to-teams}

建立團隊時設定 `max_budget`（美元）與 `budget_duration`（花費多久重設一次），或稍後再用 `/team/update` 設定。未設定 `budget_duration` 時，預算永不重設。期間可使用秒（`"30s"`）、分鐘（`"30m"`）、小時（`"1h"`）、天（`"30d"`）、週（`"1w"`）或月（`"1mo"`），而[預算重設時間與時區](./budget_reset_and_tz.md)說明了重設發生的時機。

<Tabs>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "team_alias": "QA Prod Bot",
            "max_budget": 0.000000001,
            "budget_duration": "1d"
        }'
```

回應

```json
{
 "team_alias": "QA Prod Bot",
 "team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a",
 "max_budget": 1e-09,
 "budget_duration": "1d",
 "budget_reset_at": "2030-06-14T22:48:36.594000Z"
}
```

[**查看 API 參考文件**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="ui" label="管理介面">

在 **Teams** 頁面按一下 **Create Team**，填寫 **Max Budget (USD)** 與 **Reset Budget**。

<Image img={require('../../img/create_team_gif_good.gif')} />

</TabItem>
</Tabs>

為團隊建立一把金鑰，讓它的請求使用團隊預算：

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a"}'
```

團隊花費一旦超過 `max_budget`，使用其任何一把金鑰發出的請求都會失敗並回傳 `budget_exceeded` 錯誤。狀態碼預設為 `422`，而[超出預算錯誤](./budget_exceeded_errors.md#change-the-status-code)說明了如何改為回傳 `429`。

```json
{
 "error": {
   "message": "Budget has been exceeded! Team=de35b29e-6ca8-4f47-b804-2b79d07aa99a Current cost: 3.5e-06, Max budget: 1e-09",
   "type": "budget_exceeded",
   "param": null,
   "code": "422"
 }
}
```

隸屬於組織的團隊，其 `max_budget` 不能高於組織的預算；而在組織外建立團隊時，除了 proxy 管理員以外的任何人，都不能給予高於自己個人 `max_budget` 的上限。

同一個請求也可以設定團隊的其他預算欄位。`team_member_budget` 會為團隊內的每位成員提供預設額度，詳見[團隊成員預算](./team_member_budgets.md)。`soft_budget` 必須低於 `max_budget`，且絕不會阻擋請求。當團隊花費超過 `soft_budget` 時，它會寄信到 `metadata.soft_budget_alerting_emails` 中的地址，詳見[團隊軟性預算警示](./ui_team_soft_budget_alerts.md)；而[軟性預算與預算提醒](./budget_alerts.md)則涵蓋按 `max_budget` 百分比寄送的電子郵件提醒與 Slack 提醒。

## 查看花費 {#check-spend}

`GET /team/info?team_id=<team_id>` 會在 `team_info` 下回傳 `spend`、`max_budget`、`budget_duration` 與 `budget_reset_at`，以及 `budget_limits_usage`（對應[預算區間](./budget_windows.md)）與 `model_max_budget_usage`（對應[每個模型預算](./per_model_budgets.md)）。在管理介面中，**Teams** 清單會顯示每個團隊的花費與預算對照，團隊的 **Overview** 頁籤則會在 **Budget Status** 中顯示下一次重設。

### Prometheus 指標 {#prometheus-metrics}

啟用 [Prometheus](./prometheus.md) 回呼後，proxy 會回報每個團隊的剩餘預算、最高預算與距離下次重設的小時數，分別為 `litellm_remaining_team_budget_metric`、`litellm_team_max_budget_metric` 與 `litellm_team_budget_remaining_hours_metric`，並標上 `team` 與 `team_alias` 標籤。詳見[團隊預算指標](./prometheus.md#team---budget)。

```yaml
litellm_settings:
  callbacks: ["prometheus"]
```

```shell
litellm_remaining_team_budget_metric{team="de35b29e-6ca8-4f47-b804-2b79d07aa99a",team_alias="QA Prod Bot"} 9.699999999999992e-06
```

## 變更或移除預算 {#change-or-remove-a-budget}

將新值傳送到 `/team/update`。變更 `max_budget` 會保留團隊目前的花費，因此若上限調降到低於團隊已花費的金額，下一個請求就會被阻擋。變更 `budget_duration` 會設定新的重設日期；重新傳送目前的期間則不會改變日期，而 `"budget_duration": null` 會停止重設。傳送 `"max_budget": null` 即可移除上限。

```shell
curl -X POST 'http://0.0.0.0:4000/team/update' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a", "max_budget": 500, "budget_duration": "1mo"}'
```

在管理介面中，於 **Teams** 下開啟團隊，前往 **Settings**，按一下 **Edit Settings**，變更 **Max Budget (USD)**、**Soft Budget (USD)** 或 **Reset Budget**，再按一下 **Save Changes**。

誰可以變更上限取決於其角色。組織管理員只能處理其組織內的團隊，而組織內團隊的 `max_budget` 必須維持在組織預算以下。

| 呼叫者 | 設定或降低 `max_budget` | 提高 | 移除 |
| --- | --- | --- | --- |
| Proxy 管理員 | 是 | 是 | 是 |
| 團隊所屬組織的組織管理員 | 是 | 是 | 是 |
| 團隊管理員 | 僅在 `team_admin_editable_team_fields` 列出 `max_budget` 時 | 僅在其同時列出 `raise_max_budget` 時 | 否 |

`team_admin_editable_team_fields` 是 `general_settings` 下的全 proxy 清單，也可以在管理介面的 Settings > UI > Team admin editable fields 中編輯。團隊管理員若變更清單中未列出的欄位，會收到 403。`budget_duration` 不能列入此清單，因此只有 proxy 管理員與組織管理員可以變更團隊的重設期間。所有項目請見[選擇團隊管理員可以編輯的項目](./access_control.md#choosing-what-team-admins-can-edit)，而金鑰擁有者可以自行變更的內容請見[自助預算變更](./self_serve_budgets.md)。

```yaml
general_settings:
  team_admin_editable_team_fields: ["max_budget", "raise_max_budget", "soft_budget"]
```

## 預設預算 {#default-budget-for-new-teams}

建立時未設定預算的團隊沒有花費上限。`litellm_settings.default_team_params` 會在建立請求未設定預算時，為每個新團隊提供 `max_budget` 與 `budget_duration`，適用於以 `/team/new` 建立的團隊、來自 SSO 或 SCIM 群組的團隊，以及使用 `team_id_upsert: true` 的 JWT 驗證建立的團隊。預設值會在建立團隊時複製到團隊上，因此之後變更預設值不會影響現有團隊。

```yaml
litellm_settings:
  default_team_params:
    max_budget: 100
    budget_duration: "30d"
```

其他欄位與舊版 `default_team_settings` 清單請見[預設預算](./default_budgets.md#teams)。

## 預算功能 {#budget-features}

哪些預算功能適用於團隊預算。每個功能頁面都會列出其支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 否 | 團隊會將 `max_budget` 與 `budget_duration` 保留在團隊記錄上。 |
| [預設預算](./default_budgets.md) | 是 | 使用 `max_budget` 與 `budget_duration` 的 `default_team_params`。 |
| [每個模型預算](./per_model_budgets.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `model_max_budget`。每個項目一個計數器，由團隊上的每一把金鑰共用。 |
| [多個預算區間](./budget_windows.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `budget_limits`。沒有管理介面欄位。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `budget_duration`，以及其 `budget_limits` 中的每個區間。 |
| [預算結轉](./budget_rollover.md)，超支結轉 | 是 | 適用於團隊的 `max_budget` 與每個 `budget_limits` 區間。 |
| [預算結轉](./budget_rollover.md)，未使用預算結轉 | 否 | 團隊自身的預算不會獲得額度。`team_member_rollover_max_budget` 涵蓋其成員。 |
| [軟性預算與預算提醒](./budget_alerts.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `metadata.max_budget_alert_emails`，以按 `max_budget` 百分比寄送電子郵件；或使用舊版 `soft_budget` 與 `metadata.soft_budget_alerting_emails`，詳見[團隊軟性預算警示](./ui_team_soft_budget_alerts.md)。當請求因超過 `max_budget` 被拒絕時，Slack 與 webhook 會發出提醒。 |
| [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) | 是 | 在 `/team/new` 或 `/team/update` 上設定 `soft_budget` 與 `metadata.soft_budget_alerting_emails`，或在團隊設定中使用 **Soft Budget (USD)** 與 **Soft Budget Alerting Emails**。 |
| [超出預算錯誤](./budget_exceeded_errors.md) | 是 | `Budget has been exceeded! Team=<team_id>`，或針對 `budget_limits` 區間顯示 `ExceededBudget: Team=<team_id> over 1d budget.` |
| [節流超出預算的金鑰](./budget_throttling.md) | 否 | 超出預算的團隊會拒絕請求。團隊速率限制絕不會按比例縮減。 |
| [預算備援](./budget_fallbacks.md) | 否 | 團隊的每個模型上限一律拒絕請求。 |
| [暫時增加預算](./temporary_budget_increase.md) | 否 | 使用 `/team/update` 變更團隊的 `max_budget` |
| [預算保留](./budget_reservation.md) | 是 | 保留團隊 `max_budget` 與每個 `budget_limits` 區間的額度。 |
| [失效關閉預算強制執行](./fail_closed_budgets.md) | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 區間。 |
| [免費模型預算](./free_model_budgets.md) | 是 | 不檢查團隊的 `max_budget`、其 `budget_limits` 區間與每個模型預算。 |
| [自助預算變更](./self_serve_budgets.md) | 否 | 當 `team_admin_editable_team_fields` 列出 `max_budget` 時，團隊管理員可以降低團隊的 `max_budget`；同時列出 `raise_max_budget` 時則可以提高。詳見[選擇團隊管理員可以編輯的項目](./access_control.md#choosing-what-team-admins-can-edit) |

## 限制 {#limits}

團隊預算不會獲得結轉額度，也無法暫時提高，因此團隊需要更多額度時請提高 `max_budget`。超支仍可透過[預算結轉](./budget_rollover.md)帶入下一個期間，該功能也涵蓋團隊的預算區間。

團隊預算會根據資料庫中的花費強制執行，因此在沒有資料庫的 proxy 上無法限制任何花費。未設定 `metadata.soft_budget_alerting_emails` 的 `soft_budget` 不會寄送任何通知。

## 相關內容 {#related}

[團隊成員預算](./team_member_budgets.md)限制團隊內的每一個人，[組織預算](./organization_budgets.md)限制一組團隊，[使用 LiteLLM 的多租戶架構](./multi_tenant_architecture.md)說明團隊與金鑰及使用者的關係，而[預算與花費上限](./budgets.md)涵蓋其他所有範圍。
