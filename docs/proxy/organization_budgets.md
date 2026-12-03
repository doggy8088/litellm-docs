---
title: 組織預算
description: 以 max_budget 限制一個 LiteLLM 組織中每個團隊、專案與金鑰的合計支出；只有 Proxy 管理員可以設定或變更它。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 組織預算 {#organization-budgets}

{/* keep-version-note */}
<EnterpriseFeature feature="組織預算" />

組織預算會限制組織內所有內容的合計支出。當請求的金鑰帶有該組織的 `organization_id`，或金鑰所屬的團隊屬於該組織時，就會動用該預算；團隊的金鑰即使未設定組織，也會計入該團隊所屬的組織。專案金鑰也會算入，因為專案屬於一個團隊。

組織上限會在每個團隊、專案、團隊成員與金鑰自己的預算之上檢查。LiteLLM 會檢查請求所屬的每一項預算，任何一項超出上限時就會拒絕請求；因此即使團隊仍有預算，一旦組織用完預算，仍會遭到封鎖。

## 運作方式 {#how-it-works}

```mermaid
flowchart BT
  accTitle: 團隊、專案與金鑰的支出會彙總到組織預算
  accDescr: 專案金鑰會計入其專案、專案所屬的團隊與組織。團隊金鑰會計入其團隊與組織，即使金鑰未指名組織也一樣。以組織的 organization_id 建立且沒有團隊的金鑰，會直接計入組織。每個團隊保有自己的預算，組織預算則會一併限制它們。
  PKEY["專案金鑰"] --> PROJ["專案"]
  PROJ --> TEAMA["團隊 A<br/>max_budget $250"]
  AKEY["團隊金鑰<br/>未設定 organization_id"] --> TEAMA
  BKEY["團隊金鑰"] --> TEAMB["團隊 B<br/>max_budget $250"]
  TEAMA --> ORG["組織<br/>max_budget $1,000"]
  TEAMB --> ORG
  OKEY["帶有 organization_id<br/>且沒有團隊的金鑰"] --> ORG
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

### 組織內的團隊預算 {#team-budgets-inside-an-organization}

團隊的 `max_budget` 不得設定得高於其組織的上限。`/team/new` 與 `/team/update` 會以 400 錯誤拒絕較高的值，`Team max_budget (...) exceeds organization's max_budget (...)`。LiteLLM 不會把各團隊預算的總和與組織預算比較，因此數個團隊各自都可以使用組織的完整金額，組織上限才是限制它們合計支出的關鍵。之後調降組織預算時，現已高於新上限的團隊預算會維持不變。

### 預算用完時 {#when-the-budget-runs-out}

一旦組織的支出達到 `max_budget`，其中每個團隊與金鑰的請求都會以 `budget_exceeded` 錯誤失敗，錯誤中會指名 `Organization=<organization_id>`。除非您設定了 `budget_exceeded_status_code`，狀態碼為 `422`；請參閱[預算超限錯誤](./budget_exceeded_errors.md)。若已設定[警示](./alerting.md)，當 LiteLLM 因預算而拒絕請求時，也會傳送組織預算警示。

## 適用時機 {#when-to-use-it}

當一個業務單位、部門或租戶擁有多個團隊，且必須遵守一個總額時，請使用組織預算。組織管理員可以管理其中的團隊，總額則由 Proxy 管理員掌握。只需要一個群組時，使用[團隊預算](./team_budgets.md)即可。若要限制一個人，請使用[團隊成員預算](./team_member_budgets.md)，因為組織成員資格上的每人額度不會被執行。

## 設定預算 {#set-a-budget}

只有 Proxy 管理員可以建立組織，其他呼叫端會收到 401 錯誤。請在建立組織時設定以美元計的 `max_budget` 與 `budget_duration`，或傳送 `budget_id` 以附加一個以 `/budget/new` 建立的[共用預算](./shared_budgets.md)。未設定 `budget_duration` 時，預算永不重設。

<Tabs>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/organization/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "organization_alias": "research",
    "max_budget": 1000,
    "budget_duration": "1mo"
  }'
```

請在建立團隊時傳送回應中的 `organization_id`，將團隊加入組織：

```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_alias": "research-agents",
    "organization_id": "<organization_id>",
    "max_budget": 250
  }'
```

[**參閱 API 參考文件**](https://docs.litellm.ai/api-reference/#tag/organization~20management/new_organization_organization_new_post)

</TabItem>
<TabItem value="ui" label="Admin UI">

請在左側導覽中開啟 **Organizations**，再選取 **+ Create New Organization**。在 **Create Organization** 中輸入 **Organization Name**，設定 **Max Budget (USD)**，並選擇每日、每週或每月 **Reset Budget** 期間，或選擇 **No reset**。

</TabItem>
</Tabs>

## 查看支出 {#check-spend}

`GET /organization/info` 會回傳組織的 `spend` 與其 `litellm_budget_table`，其中包含 `max_budget`、`budget_duration` 與 `budget_reset_at`。Proxy 管理員、Proxy 管理員檢視者與該組織的管理員可以呼叫它。

```shell
curl 'http://0.0.0.0:4000/organization/info?organization_id=<organization_id>' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

在管理介面中，**Organizations** 表格會顯示每個組織的 **Spend (USD)** 與 **Budget (USD)**，組織的 **Overview** 索引標籤則會顯示其 **Budget Status**。

## 變更或移除預算 {#change-or-remove-a-budget}

只有 Proxy 管理員可以變更預算。組織管理員呼叫 `/organization/update` 時，會在路由檢查中收到 401 錯誤。請將新的值傳送至 `/organization/update`，或傳送 `"max_budget": null` 以移除上限。已計入的支出會保留，並對照新的值檢查。

```shell
curl -X PATCH 'http://0.0.0.0:4000/organization/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "organization_id": "<organization_id>",
    "max_budget": 1500
  }'
```

以 `budget_id` 建立的組織會把上限保留在該共用預算記錄列上，因此在此處變更 `max_budget`，會連帶變更連結到同一記錄列的所有其他對象。若要改為將組織移到另一列記錄列，請改為傳送新的 `budget_id` 至 `/organization/update` <SinceVersion v="1.114.0" />。

在管理介面中，請開啟組織，前往其 **Settings** 索引標籤，選取 **Edit Settings**，更新 **Max Budget (USD)** 或 **Reset Budget**，再選取 **Save Changes**。

## 預設預算 {#default-budget}

組織沒有預設預算。未設定 `max_budget` 或 `budget_id` 建立的組織沒有組織上限，其團隊與金鑰僅受各自預算的限制。請參閱[預設預算](./default_budgets.md#supported-scopes)。

## 預算功能 {#budget-features}

哪些預算功能適用於組織預算。每項功能頁面都會列出它支援的所有範圍。

| 功能 | 是否支援 | 詳細說明 |
| --- | --- | --- |
| [共用預算](./shared_budgets.md) | 是 | `/organization/new` 上的 `budget_id`，或 `/organization/update` 上的 `budget_id`（用以移到另一列記錄列）<SinceVersion v="1.114.0" />。 |
| [預設預算](./default_budgets.md) | 否 | 請在 `/organization/new` 上設定 `max_budget` 或 `budget_id`。 |
| [每模型預算](./per_model_budgets.md) | 否 | 組織端點接受 `model_max_budget`，但不會執行它。請在組織的團隊或金鑰上設定。 |
| [多重預算期間](./budget_windows.md) | 否 | LiteLLM 會拒絕組織上的 `budget_limits`，以及預算記錄列帶有期間的 `budget_id`。 |
| [預算重設時間與時區](./budget_reset_and_tz.md) | 是 | `/organization/new` 或 `/organization/update` 上的 `budget_duration`。 |
| [預算遞轉](./budget_rollover.md)，超支帶入 | 是 | 會在組織預算重設時帶入。 |
| [預算遞轉](./budget_rollover.md)，未用完預算帶入 | 否 | `/organization/new` 接受 `rollover_max_budget`，但對組織支出沒有作用。 |
| [軟性預算與預算警示](./budget_alerts.md) | 是 | 請在 `/organization/new` 或 `/organization/update` 上設定 `max_budget`。只有在請求因超出上限而遭到拒絕時，才會傳送 Slack 與 webhook 警示。組織上的 `soft_budget` 會儲存，但不會傳送任何內容。 |
| [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) | 否 | 組織的 `soft_budget` 不會傳送警示。 |
| [預算超限錯誤](./budget_exceeded_errors.md) | 是 | `Budget has been exceeded! Organization=<organization_id>` |
| [節流超支金鑰](./budget_throttling.md) | 否 | 組織超出預算時會拒絕請求，即使金鑰本身受到節流也一樣。 |
| [預算備援](./budget_fallbacks.md) | 否 | - |
| [臨時提高預算](./temporary_budget_increase.md) | 否 | `/organization/new` 與 `/organization/update` 接受這兩個欄位，但組織預算檢查會忽略它們。請改為變更 `max_budget`。 |
| [預算保留](./budget_reservation.md) | 是 | 會預留組織 `max_budget` 的金額。 |
| [Fail-closed 預算執行](./fail_closed_budgets.md) | 是 | `general_settings.fail_closed_budget_enforcement: true`。 |
| [免費模型與預算](./free_model_budgets.md) | 是 | 不檢查組織的 `max_budget`。 |
| [自助變更預算](./self_serve_budgets.md) | 否 | - |

## 限制 {#limits}

組織上限僅限制總支出。LiteLLM 接受組織上的 `model_max_budget`，但不會執行它，因此請改在組織的團隊或金鑰上設定[每模型預算](./per_model_budgets.md)。組織上的 `soft_budget` 會儲存，但不會傳送警示；請參閱[軟性預算與預算警示](./budget_alerts.md)。以 `/organization/member_update` 上的 `max_budget_in_organization` 設定的每人額度會被追蹤，但永遠不會阻擋請求，因此請使用[團隊成員預算](./team_member_budgets.md)來限制一個人。

## 相關內容 {#related}

[多租戶架構](./multi_tenant_architecture.md)說明組織、團隊與金鑰如何巢狀組成，[專案](./project_management.md)涵蓋團隊內的專案預算，[預算優先順序](./access_management/inheritance.md#budgets)列出每一種請求適用的上限。
