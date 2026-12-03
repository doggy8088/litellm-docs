---
title: 軟性預算與預算警示
description: 在支出接近或超過預算時，透過 Slack、webhook 或電子郵件通知金鑰、團隊、專案與使用者擁有者，並提供絕不阻擋請求的軟性預算。
---

# 軟性預算與預算警示 {#soft-budgets-and-budget-alerts}

<SinceVersion v="1.28.11" />

軟性預算是一種只會發出警告的美元金額。在虛擬金鑰、團隊或專案上設定 `soft_budget`，當該範圍的支出達到此金額時，LiteLLM 會傳送一次警示，而請求會繼續運作，直到該範圍的 `max_budget` 用完為止。預算警示也會涵蓋 `max_budget` 本身，包括即將用完時與已經用完時。

警示會透過兩種方式送達。`general_settings.alerting` 中列出的 Slack、Microsoft Teams 與 webhook 目的地，會在軟性預算被跨越、`max_budget` 剩下 15% 接著剩下 5% 時，以及被跨越時收到警示。電子郵件警示會在您選擇的 `max_budget` 百分比時寄出，每個百分比各有自己的收件人，透過金鑰或團隊上的 `metadata.max_budget_alert_emails`、團隊上的 `metadata.team_member_max_budget_alert_emails`，以及適用於每個金鑰的 `litellm_settings.default_key_max_budget_alert_emails` 設定。並非每個範圍都會傳送每一種警示，[範圍表格](#supported-scopes)列出了每個範圍會傳送的警示。在本頁中，Slack 也代表 Microsoft Teams，它會收到相同的預算警示。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 金鑰支出跨越軟性預算，接著跨越預算上限
  accDescr: 金鑰的軟性預算為 80 美元，預算上限為 100 美元。支出達到 80 美元後，下一個請求會傳送軟性預算警示，且請求仍會提供服務。支出達到 85 美元、剩下 15% 後，下一個請求會傳送門檻警示，且請求仍會提供服務。支出達到 100 美元後，下一個請求會傳送預算跨越警示，且請求會遭到拒絕。
  S1["支出低於 $80"] -->|"達到 $80<br/>soft_budget"| S2["軟性預算警示<br/>請求仍提供服務"]
  S2 -->|"達到 $85<br/>剩下 15%"| S3["門檻警示<br/>請求仍提供服務"]
  S3 -->|"達到 $100<br/>max_budget"| S4["預算跨越警示<br/>請求遭到拒絕"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會在每次回應後記錄支出，並在下一個請求到達時檢查預算。因此，警示會隨著支出達到門檻後的第一個請求一起發出，而該請求仍會提供服務，除非支出已達到 `max_budget`，此時請求會因 `budget_exceeded` 而失敗。同一則警示一旦傳送，預設會在 24 小時內不再重複傳送，[警示去重](#alert-de-duplication)一節有詳細說明。

## 適用時機 {#when-to-use-it}

請在硬性上限之下設定軟性預算，以便在流量停止前警告金鑰擁有者或團隊負責人，例如在每月 `max_budget` 為 1,000 美元的團隊上設定 `soft_budget: 800`。當財務或值班人員需要在多個時間點收到通知時，請使用百分比電子郵件門檻，例如金鑰或團隊預算的 50%、75% 與 90%，每個層級通知不同的人。使用 Slack 或 webhook 預算警示，將每個即將用完或已經用完的金鑰、使用者與代理預算，集中送入一個頻道或您自己的計費系統。使用團隊成員門檻，提醒每個人注意自己在團隊內的額度。

軟性預算絕不會拖慢或停止流量。若要限制支出，請依 [預算與支出上限](./budgets.md) 的說明設定 `max_budget`。若要讓超支金鑰以降低的輸送量繼續提供服務，請使用[節流](./budget_throttling.md)。對於您自家產品客戶的預算，請使用[客戶管理預算 webhook](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks)；對於不依賴預算的定期支出摘要，請使用 [警示](./alerting.md#all-possible-alert-types) 中的 `spend_reports` 警示類型。

## 支援的範圍 {#supported-scopes}

| 範圍 | 是否支援 | 如何設定 |
| --- | --- | --- |
| 整體代理 | 是 | 設定 `litellm_settings.max_budget`。Slack 與 webhook 會在剩下 15% 與 5% 時，以及被跨越時發出警示。沒有軟性預算或電子郵件。 |
| 組織 | 是 | 在 `/organization/new` 或 `/organization/update` 上設定 `max_budget`。只有在請求因超出預算而遭到拒絕時，才會傳送 Slack 與 webhook 警示。組織上的 `soft_budget` 會儲存，但不會傳送任何內容。 |
| 團隊 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `metadata.max_budget_alert_emails`，以便在 `max_budget` 的百分比時收到電子郵件；或是使用 [團隊軟性預算警示](./ui_team_soft_budget_alerts.md) 中說明的舊版 `soft_budget` 搭配 `metadata.soft_budget_alerting_emails`。Slack 與 webhook 會在請求因超出 `max_budget` 而遭到拒絕時發出警示。 |
| 團隊成員 | 是 | 在團隊上設定 `metadata.team_member_max_budget_alert_emails`，以便在每位成員預算的百分比時收到電子郵件。支出達到最低百分比後，Slack 與 webhook 會在剩下 15% 與 5% 時，以及被跨越時發出警示。沒有軟性預算。 |
| 專案 | 是 | 在 `/project/new` 或 `/project/update` 上設定 `soft_budget`，會傳送 Slack 與 webhook 警示，並以電子郵件通知傳送請求的金鑰擁有者。Slack 與 webhook 會在請求因超出 `max_budget` 而遭到拒絕時發出警示。專案需要 Enterprise。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `soft_budget`，會向 Slack 與 webhook 發出警示，並以電子郵件通知金鑰擁有者。`max_budget` 會在剩下 15% 與 5% 時，以及被跨越時傳送 Slack 與 webhook 警示，並在達到 80% 時，或在 `metadata.max_budget_alert_emails` 中設定的百分比時，以電子郵件通知擁有者。 |
| 內部使用者 | 是 | 在 `/user/new` 或 `/user/update` 上設定 `max_budget`。Slack 與 webhook 會在剩下 15% 與 5% 時，以及被跨越時發出警示，僅限於個人預算適用的請求。沒有軟性預算或電子郵件。 |
| 客戶 | 是 | 僅限客戶管理。其 `soft_budget` 與 `max_budget` 會向 `customer_budget_webhook` 回呼傳送 `soft_budget_crossed` 與 `budget_crossed`。在 `/customer/new` 上為舊版終端使用者設定的 `soft_budget` 不會傳送任何內容。 |
| 標籤 | 否 | `/tag/new` 會儲存 `soft_budget`，但沒有任何機制檢查它，標籤預算用完時也不會傳送警示。 |
| 模型存取群組 | 否 | 群組的 `soft_budget` 會儲存，但沒有任何機制檢查它，群組預算用完時也不會傳送警示。 |
| AI 工具 | 是 | 在以 `PUT /team/{team_id}/ai_tool_budgets` 設定的預算達到 80% 與達到上限時，傳送 Slack 與 webhook 警示。請參閱 [AI 工具預算](./ai_tool_budgets.md)。沒有軟性預算。 |
| 代理程式工作階段 | 否 | 工作階段達到 `max_budget_per_session` 時會收到 429，且不會傳送警示。 |

## 使用方式 {#how-to-use-it}

### 開啟警示目的地 {#turn-on-alert-destinations}

請在 `general_settings.alerting` 下列出目的地。Slack 會從 `SLACK_WEBHOOK_URL` 讀取其 URL，webhook 會發佈至 `WEBHOOK_URL`，電子郵件則需要透過環境變數設定電子郵件整合（Resend、SendGrid 或 SMTP）。

```yaml title="config.yaml"
general_settings:
  alerting: ["slack", "webhook", "email"]
  alerting_args:
    budget_alert_ttl: 86400
```

`budget_alerts` 警示類型預設為開啟。若您設定了 `general_settings.alert_types`，請在清單中加入 `budget_alerts`，否則 Slack 與 webhook 不會收到預算警示。若要把預算警示傳送至專屬的 Slack 頻道，請在 `alert_to_webhook_url` 中對應 `budget_alerts`。請參閱 [警示](./alerting.md#quick-start) 了解 Slack 設定、[將 Slack 頻道對應至警示類型](./alerting.md#map-slack-channels-to-alert-type)、[預算警示的 webhook](./alerting.md#beta-webhooks-for-budget-alerts)，以及[電子郵件通知](./email.md#1-configure-email-integration)。

### 設定軟性預算 {#set-a-soft-budget}

請將 `soft_budget` 與該範圍的其他預算欄位一起傳送。在金鑰上，警示會傳送至 Slack 與 webhook；當 `email` 列於 `general_settings.alerting` 時，也會寄送至金鑰擁有者的電子郵件。在管理介面中，金鑰的編輯檢視中有 **Soft Budget (USD)** 欄位。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "prod-app", "max_budget": 100, "budget_duration": "30d", "soft_budget": 80}'
```

專案的軟性預算會向 Slack 與 webhook 發出警示，並以電子郵件通知傳送請求的金鑰擁有者。當團隊或專案請求同時設定兩者時，`soft_budget` 必須低於 `max_budget`。

```bash
curl -X POST 'http://0.0.0.0:4000/project/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"project_id": "support-bot", "max_budget": 500, "soft_budget": 400}'
```

團隊的軟性預算除非團隊同時在 `metadata.soft_budget_alerting_emails` 中列出收件人，否則不會傳送任何內容。這些地址即使在 `email` 未列於 `general_settings.alerting` 時也會收到電子郵件，且其中列出的任何 Slack 或 webhook 目的地也會收到警示。這項固定金額警示是團隊的舊版選項。[團隊軟性預算警示](./ui_team_soft_budget_alerts.md)有逐步說明，百分比門檻（如下）則是為具有 `max_budget` 的團隊取代它的新選項。

### 以 max_budget 百分比傳送電子郵件警示 {#email-alerts-at-percentages-of-max_budget}

<EnterpriseFeature feature="Email budget alerts" />

電子郵件警示需要在 `general_settings.alerting` 中加入 `email`，並設定電子郵件整合。每個警示會把該範圍預算的一個整數百分比，對應到支出跨越該百分比時通知的收件人。

在金鑰上，請在 `/key/generate` 或 `/key/update` 上設定 `metadata.max_budget_alert_emails` <SinceVersion v="1.83.10" />，或在金鑰表單中填寫 **Budget Alert Thresholds** <SinceVersion v="1.111.0" />。金鑰擁有者的電子郵件一定會加入每個門檻的收件人。沒有此對應表的金鑰只會在支出達到 `max_budget` 的 80% 時寄信給擁有者，因此擁有者沒有電子郵件的金鑰不會傳送任何內容。`EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE` 可以更改此預設值，例如改為 `0.9`。100% 的門檻仍會在遭到拒絕的請求上傳送，因為警示檢查會先執行。

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key": "sk-...",
    "metadata": {
      "max_budget_alert_emails": {
        "50": ["owner@example.com"],
        "90": ["owner@example.com", "finance@example.com"],
        "100": ["oncall@example.com"]
      }
    }
  }'
```

`litellm_settings.default_key_max_budget_alert_emails` 會為每個金鑰提供一份基準對應表。金鑰自己的項目會逐個門檻合併進去，因此金鑰會保留基準收件人（針對某個百分比），再加上自己的收件人。

```yaml title="config.yaml"
litellm_settings:
  default_key_max_budget_alert_emails:
    "80": ["platform-team@example.com"]
```

在團隊上，`metadata.max_budget_alert_emails` 會針對團隊所有金鑰的合併支出發出警示 <SinceVersion v="1.112.0" />，`metadata.team_member_max_budget_alert_emails` 則會針對每位成員在團隊內的支出，對照其成員預算發出警示 <SinceVersion v="1.105.0" />。團隊警示只會寄給列出的收件人。團隊需要正數的 `max_budget`，且每個百分比必須是 1 到 100 之間的整數，並至少有一位收件人，否則更新會遭到拒絕。成員警示一定會包含成員自己的電子郵件，因此空清單只會通知該成員本人，無效的成員項目會遭到忽略。您傳送的 `metadata` 會取代團隊的 metadata，因此請一併包含想要保留的鍵。

```bash
curl -X POST 'http://0.0.0.0:4000/team/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "research",
    "max_budget": 1000,
    "team_member_budget": 100,
    "metadata": {
      "max_budget_alert_emails": {
        "75": ["finance@example.com"],
        "90": ["finance@example.com", "research-lead@example.com"]
      },
      "team_member_max_budget_alert_emails": {
        "80": [],
        "100": ["research-lead@example.com"]
      }
    }
  }'
```

在管理介面中，請開啟 **Teams** 並選取團隊。**Settings > Edit Settings** 下的 **Team Budget Alerts** 存放團隊百分比，**Member Defaults > Edit Defaults** 下的 **Budget Alert Thresholds** 存放成員百分比。請參閱[電子郵件通知](./email.md#3-configure-budget-alerts-optional)，了解完整規則與電子郵件範本。

### Slack 與 webhook 警示 {#slack-and-webhook-alerts}

除了預算本身之外，Slack 與 webhook 預算警示不需要針對每個範圍另外設定。每則警示都會帶有 `event`，其值為 `soft_budget_crossed`、`threshold_crossed`（`max_budget` 剩下 15% 或 5%）或 `budget_crossed`，以及 `event_group`，用以指明範圍，例如 `key`、`team`、`team_member`、`user`、`project`、`organization` 或 `proxy`。具有軟性預算的金鑰，在其目前支出預測會在預算週期結束前，或在沒有 `budget_duration` 的金鑰於月底前超過軟性預算時，也會傳送 `projected_limit_exceeded`。Webhook 會以 JSON 收到警示，[webhook 事件的 API 規格](./alerting.md#api-spec-for-webhook-event)列出了每個欄位。

### 警示去重 {#alert-de-duplication}

每則電子郵件警示在 `EMAIL_BUDGET_ALERT_TTL` 秒內，針對同一金鑰、團隊或團隊成員與同一百分比，最多傳送一次，預設為 24 小時。Slack 與 webhook 警示在 `general_settings.alerting_args.budget_alert_ttl` 秒內，針對同一範圍與同一 `event`，最多傳送一次，同樣預設為 24 小時。預算重設不會清除這些時間窗，因此支出維持在門檻以上時，警示可能在一天後再次傳送。AI 工具警示與客戶管理預算 webhook 的運作方式不同，會在每個預算週期內針對每起事件傳送一次。

```bash
export EMAIL_BUDGET_ALERT_TTL=43200
```

若有多個 worker 或 Pod，請依 [Redis 需求](./redis_requirements.md) 的說明設定 Redis，讓它們共用同一個去重時間窗。否則每個處理程序會保留自己的時間窗，並可能再次傳送同一則警示。

## 限制 {#limits}

15% 與 5% 的 Slack 警示共用 `threshold_crossed` 事件，因此在一個 `budget_alert_ttl` 時間窗內只會傳送其中第一則。金鑰的 `soft_budget` 為 `0` 時視為沒有軟性預算，因此請使用較小的正數值（例如 `0.01`）進行測試。專案軟性預算警示是按呼叫金鑰去重，而非按專案去重，因此多個金鑰使用的專案會針對每個金鑰各傳送一次警示，並分別寄給該金鑰的擁有者。

組織、標籤、模型存取群組與舊版客戶接受 `soft_budget` 欄位，但絕不會對它發出警示。當 `general_settings.alerting` 同時列出 `email` 與 `slack`、`ms_teams` 或 `webhook` 時，每則 Slack 預算警示也會透過 SMTP 以電子郵件寄給警示中指名的使用者，團隊警示則會寄給團隊的每位成員，且只使用 `SMTP_*` 設定。

## 相關內容 {#related}

請參閱[預算與支出上限](./budgets.md)，了解如何設定這些警示監看的預算；參閱[警示](./alerting.md)，了解 Slack、Microsoft Teams 與 webhook 的設定；參閱[電子郵件通知](./email.md)，了解電子郵件整合與範本；參閱[團隊軟性預算警示](./ui_team_soft_budget_alerts.md)，了解舊版團隊逐步說明。
