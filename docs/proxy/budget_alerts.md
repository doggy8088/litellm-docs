---
title: 軟性預算與預算警示
description: 當金鑰、團隊、專案、使用者、標籤或 proxy 預算接近或超過上限時，傳送 Slack、Teams、webhook 與電子郵件警示；軟性預算永不封鎖請求。
---

# 軟性預算與預算警示 {#soft-budgets-and-budget-alerts}

<SinceVersion v="1.28.11" />

軟性預算是一個美元金額；當某個範圍的花費達到它時會傳送警示，而且永不封鎖請求。預算警示也會在 `max_budget` 即將用完時與用完時提出警告。`soft_budget` 與警示收件者是在與該範圍預算相同的端點上設定，而 proxy 管理員在 `general_settings.alerting` 中選擇目的地。

## 運作方式 {#how-it-works}

LiteLLM 在每個回應之後記錄花費，並在下一個請求到達時檢查預算，因此警示會隨花費跨過門檻後的第一個請求送出。除非花費已達到 `max_budget`，該請求仍會獲得服務；若已達到，則會收到 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)。

Slack、Microsoft Teams 與 webhook 目的地會收到一個事件，其 `event_group` 會指出範圍，例如 `key`、`team`、`team_member`、`user`、`project`、`organization`、`proxy`、`tag` 或 `model_access_group`。當花費達到 `soft_budget` 時，`event` 為 `soft_budget_crossed`；當 `max_budget` 只剩 15% 或更少時，為 `threshold_crossed`；當它已花完時，為 `budget_crossed`。設有軟性預算的金鑰，當其花費速度推估會在預算重設前超過軟性預算時，也會傳送 `projected_limit_exceeded`；若金鑰沒有 `budget_duration`，則以月底前為準。當軟性預算只剩 15% 或更少時，該警示改以 `threshold_crossed` 或 `budget_crossed` 送達。[Webhook 事件 API 規格](./alerting.md#api-spec-for-webhook-event) 列出了 webhook 欄位。

<EnterpriseFeature feature="Emailing budget alerts" />

電子郵件警示需要在 `general_settings.alerting` 中加入 `email`，並設定 [電子郵件整合](./email.md#1-configure-email-integration)。它們會在 `max_budget` 的整數百分比時送出，各自有其收件者，而 [電子郵件通知](./email.md#3-configure-budget-alerts-optional) 列出了每個範圍的收件者。

每則 Slack、Teams、webhook 或 SMTP 警示在 `alerting_args.budget_alert_ttl` 期間內，依每個範圍、事件與目的地只傳送一次，因此同樣屬於 `threshold_crossed` 的「剩餘 5%」警示，會等到「剩餘 15%」警示的時間窗結束。每封百分比或軟性預算電子郵件在 `EMAIL_BUDGET_ALERT_TTL` 期間內，依每個範圍與門檻只傳送一次。兩個時間窗預設皆為 24 小時，而且預算重設不會清除它們，因此只要花費仍高於門檻，警示可能在一天後重複出現。若有多個 worker 或 pod，請設定 [Redis](./redis_requirements.md)，讓它們共用這些時間窗。沒有 Redis 時，每個程序會保留自己的時間窗，並可能再次傳送同一則警示。

## 支援的範圍 {#supported-scopes}

| 範圍 | 警示內容 |
| --- | --- |
| 整個 proxy | `litellm_settings.max_budget` 在剩餘 15% 時與花完時，透過 Slack、Teams 與 webhook |
| 組織 | [在 `max_budget` 的百分比時傳送電子郵件](./email.md#organization-budget-thresholds-and-recipients) <SinceVersion v="1.115.0" />，以及當請求因超過 `max_budget` 被拒絕時透過 Slack、Teams 與 webhook。組織的 `soft_budget` 不會傳送任何警示 |
| 團隊 | 在 `max_budget` 的百分比時傳送電子郵件 <SinceVersion v="1.112.0" />、舊版 [團隊軟性預算](#team-soft-budget-alerts)（它也會在剩餘 15% 時傳送 `threshold_crossed`），以及當請求因超過 `max_budget` 被拒絕時透過 Slack、Teams 與 webhook |
| 團隊成員 | 在成員預算的百分比時傳送電子郵件 <SinceVersion v="1.105.0" />。花費達到最低百分比後，也會在剩餘 15% 時與花完時透過 Slack、Teams 與 webhook 警示 |
| 專案 | `soft_budget` 透過 Slack、Teams、webhook 與電子郵件，以及當請求因超過 `max_budget` 被拒絕時透過 Slack、Teams 與 webhook |
| 虛擬金鑰 | `soft_budget`、`projected_limit_exceeded`，以及 `max_budget` 在剩餘 15% 時與花完時，透過 Slack、Teams 與 webhook。在 `soft_budget` 時傳送電子郵件，並在 `max_budget` 的 80% 或設定的百分比時傳送 <SinceVersion v="1.83.10" /> |
| 內部使用者 | `max_budget` 在剩餘 15% 時與花完時，透過 Slack、Teams 與 webhook，適用於個人預算所涵蓋的請求 |
| 客戶 | Customer Management 會傳送自己的 [預算 webhook](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks) |
| 標籤、模型存取群組 | `soft_budget` 透過 Slack、Teams 與 webhook <SinceVersion v="1.114.0-rc.1" /> |

其他範圍不會傳送預算警示。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `alerting` | `general_settings` | 啟用目的地。`slack` 會張貼至 `SLACK_WEBHOOK_URL`，`ms_teams` 至 `MS_TEAMS_WEBHOOK_URL`，`webhook` 至 `WEBHOOK_URL`，`email` 則使用電子郵件整合 |
| `alert_types` | `general_settings` | 若您設定它，它必須包含 `budget_alerts`，Slack、Teams、webhook 與 SMTP 警示才會送出，預設清單即是如此。百分比與軟性預算電子郵件會忽略它 |
| `alert_to_webhook_url` | `general_settings` | 將 `budget_alerts` 對應到它自己的 Slack 頻道。請參閱 [警示](./alerting.md#map-slack-channels-to-alert-type) |
| `alerting_args.budget_alert_ttl` | `general_settings` | 同一則 Slack、Teams、webhook 或 SMTP 警示可重複傳送前的秒數，預設為 86400 |
| `soft_budget` | `/key/generate`、`/key/update`、`/project/new`、`/project/update`、`/tag/new`、`/tag/update`、`PUT /access_group/{access_group}/budget`，以及用於 [團隊軟性預算](#team-soft-budget-alerts) 的 `/team/new` 或 `/team/update` | 觸發軟性預算警示的花費（美元） |
| `metadata.max_budget_alert_emails` | 金鑰、團隊或組織。在 Admin UI 中，金鑰表單的 **Budget Alert Thresholds** 與團隊設定中的 **Team Budget Alerts** | 將 `max_budget` 的整數百分比對應到收件者 |
| `metadata.team_member_max_budget_alert_emails` | 團隊 | 將團隊中每位成員預算的百分比對應到額外收件者 |
| `default_key_max_budget_alert_emails` | `litellm_settings` | 每把金鑰都會繼承的百分比對應表 |
| `EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE` | 環境 | 未被任何百分比對應表涵蓋的金鑰，其唯一的電子郵件門檻，預設為 0.8 |
| `EMAIL_BUDGET_ALERT_TTL` | 環境 | 同一封百分比或軟性預算電子郵件可重複傳送前的秒數，預設為 86400 |

## 範例 {#example}

當 `general_settings.alerting` 中有 `slack` 與 `email` 時，這把金鑰在花費達到 $80 後，會警示 Slack 並寄電子郵件給其擁有者，也就是建立金鑰時指定的使用者。在其每月曆月 $100 的額度中，它也會在 $50 時寄給擁有者與一位團隊負責人，並在 $90 時寄給擁有者與財務人員。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<owner-user-id>",
    "max_budget": 100,
    "budget_duration": "1mo",
    "soft_budget": 80,
    "metadata": {
      "max_budget_alert_emails": {"50": ["<team-lead-email>"], "90": ["<finance-email>"]}
    }
  }'
```

## 團隊軟性預算警示 {#team-soft-budget-alerts}

<SinceVersion v="1.81.9" />

<EnterpriseFeature feature="The team soft budget email" />

當團隊花費達到團隊的 `soft_budget` 時，它會寄電子郵件給團隊 `metadata.soft_budget_alerting_emails` 中的地址，該值可以是清單或逗號分隔字串。即使 `general_settings.alerting` 中沒有 `email`，且不需重新啟動，它也能運作，但它需要 [電子郵件整合](./email.md#1-configure-email-integration)。`general_settings.alerting` 中的 Slack、Teams 與 webhook 目的地也會收到警示。沒有收件者的軟性預算不會在任何地方傳送警示。當團隊有 `max_budget` 時，軟性預算必須低於它；沒有 `max_budget` 的團隊仍可使用此警示。電子郵件在 `EMAIL_BUDGET_ALERT_TTL` 期間內，每個團隊最多送出一次。

### 設定團隊軟性預算 {#team-soft-budget-setup}

這種固定金額警示已淘汰，建議改用 `metadata.max_budget_alert_emails` 中的百分比，因為百分比會在 `max_budget` 變更時隨之調整。既有警示仍可運作且可編輯，沒有任何機制會遷移它們；同時設有兩者的團隊會收到兩種警示。在 Admin UI 中，開啟 **Teams**，選取團隊，然後依序選取 **Settings** 與 **Edit Settings**，並使用 **Legacy dollar alerts (deprecated)** 下方的欄位。使用 API 時，將 `{"soft_budget": 500, "metadata": {"soft_budget_alerting_emails": ["<lead-email>"]}}` 傳送至 `PATCH /team/{team_id}` <SinceVersion v="1.93.0" />，它會合併 `metadata` 而非取代它。

### 檢查警示 {#team-soft-budget-check}

若要檢查設定，請讓團隊花費跨過一個較低的測試軟性預算，然後確認列出的收件者之一收到了電子郵件。

## 限制 {#limits}

金鑰、團隊或專案的軟性預算警示會讀取 worker 快取副本上的花費；該副本在到期時會從資料庫重新載入，預設為 60 秒（`general_settings.user_api_key_cache_ttl`）。花費會每隔 `proxy_batch_write_at` 秒批次寫入資料庫，預設為 10 秒。因此，軟性預算警示可能在花費跨過軟性預算後約一分鐘才送出。

當 `general_settings.alerting` 中有 `email` 時，`budget_crossed` 警示也會透過 SMTP 寄出電子郵件，只使用 `SMTP_*` 設定，但百分比包含 100 的金鑰或團隊成員除外。來自沒有自己電子郵件的預算檢查的 `threshold_crossed` 警示也是如此，例如內部使用者的 `max_budget`。每份副本會寄給警示所指名的金鑰擁有者或使用者，或寄給團隊中每位有電子郵件地址的成員；組織、專案與 proxy 警示則沒有收件者。
