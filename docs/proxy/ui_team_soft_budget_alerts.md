---
title: 團隊軟性預算警示
description: 當團隊支出超過固定金額軟性預算時，以電子郵件通知您指定的收件者，且不會封鎖請求。您可以在 Admin UI 或使用 /team/update 進行設定。
---

import Image from '@theme/IdealImage';

# 團隊軟性預算警示 {#team-soft-budget-alerts}

<SinceVersion v="1.81.9" />
<EnterpriseFeature feature="Team soft budget email alerts" />

團隊軟性預算是一個金額門檻，當團隊支出超過該金額時會觸發一封電子郵件，且不會封鎖任何請求。請在團隊上設定 `soft_budget`，並在 `metadata.soft_budget_alerting_emails` 中列出收件者，例如團隊主管或財務人員，而非每一位成員。硬性預算 `max_budget` 則會在達到上限後拒絕請求；您可以在同一個團隊上同時設定兩者，以取得早期警示與硬性停止。

:::note[舊版固定金額警示]

此固定金額電子郵件設定已棄用。如需設定新的警示，請使用[團隊預算百分比門檻](./email.md#team-budget-thresholds-and-recipients)，其格式與金鑰警示相同。現有的固定金額警示仍受支援且可編輯。不會自動移轉；若同時設定兩種類型，兩種警示會各自獨立傳送。

:::

<Image img={require('../../img/ui_team_soft_budget_alerts.png')} />

警示會透過 proxy 的電子郵件整合（SendGrid、Resend 或 SMTP）以電子郵件傳送；即使 `general_settings.alerting` 中沒有設定 `email`、也沒有設定 Slack，警示仍可運作。只要團隊已有軟性預算與至少一位收件者，警示就會立即生效，無須重新啟動 proxy。請參閱[電子郵件通知](./email.md)以設定整合。

## 運作方式 {#how-it-works}

```mermaid
flowchart TD
  accTitle: LiteLLM 如何決定傳送團隊軟性預算警示
  accDescr: 對於團隊金鑰提出的每一個請求，LiteLLM 會檢查團隊支出是否已達到軟性預算，以及是否已設定警示電子郵件。若兩者皆符合，且過去 24 小時內未曾向該團隊傳送警示，就會以電子郵件通知已設定的收件者。無論如何，請求都會照常處理。
  R["帶有團隊金鑰的<br/>請求"] --> Q1{"團隊支出達到或<br/>超過 soft_budget？"}
  Q1 -->|否| S["請求已處理"]
  Q1 -->|是| Q2{"soft_budget_alerting_emails<br/>已有電子郵件地址？"}
  Q2 -->|否| S
  Q2 -->|是| Q3{"過去 24 小時內<br/>已傳送過警示？"}
  Q3 -->|是| S
  Q3 -->|否| E["以電子郵件通知收件者"] --> S
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會在團隊金鑰提出的每一個請求上，檢查該團隊已記錄的支出。一旦支出達到或超過 `soft_budget`，且團隊已列出至少一位收件者，就會向他們傳送電子郵件，之後在 `EMAIL_BUDGET_ALERT_TTL` 秒內（預設為 24 小時）不會再向該團隊傳送下一則警示。若同時設定了 Slack 或 webhook 警示，這些管道也會收到同一則警示。

## 適用時機 {#when-to-use-it}

當團隊支出超過某個金額時，請使用團隊軟性預算來提醒指定的對象，例如團隊主管或財務聯絡人；特別適合沒有設定 `max_budget`、因而無法使用百分比警示的團隊。已在使用此功能的現有團隊請繼續保留，因為不會自動移轉。

對於已設定 `max_budget` 的團隊，請優先使用[團隊預算百分比門檻](./email.md#team-budget-thresholds-and-recipients)，它會在多個百分比門檻發出警示、各有專屬收件者，並在預算變更時跟著調整。若要提醒每位成員各自的額度，請使用團隊成員門檻；若要設定金鑰、使用者、專案或整個 proxy 的警示，請參閱[軟性預算與預算警示](./budget_alerts.md)。

## 支援範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個 proxy | 否 | proxy 預算改為傳送 Slack 與 webhook 警示。請參閱[軟性預算與預算警示](./budget_alerts.md)。 |
| 組織 | 否 | 組織的 `soft_budget` 不會傳送警示。 |
| 團隊 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `soft_budget` 與 `metadata.soft_budget_alerting_emails`，或在團隊設定中使用 **Soft Budget (USD)** 與 **Soft Budget Alerting Emails**。 |
| 團隊成員 | 否 | 在團隊上使用 `metadata.team_member_max_budget_alert_emails`。請參閱[軟性預算與預算警示](./budget_alerts.md#email-alerts-at-percentages-of-max_budget)。 |
| 專案 | 否 | 專案的 `soft_budget` 會透過 `general_settings.alerting` 發出警示。請參閱[軟性預算與預算警示](./budget_alerts.md#set-a-soft-budget)。 |
| 虛擬金鑰 | 否 | 金鑰的 `soft_budget` 會透過 `general_settings.alerting` 與金鑰擁有者的電子郵件發出警示。請參閱[軟性預算與預算警示](./budget_alerts.md#set-a-soft-budget)。 |
| 內部使用者 | 否 | 使用者沒有軟性預算。 |
| 客戶 | 否 | Customer Management 會傳送自己的[預算 webhook](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks)。 |
| 標籤 | 否 | 標籤的 `soft_budget` 不會傳送警示。 |
| 模型存取群組 | 否 | 群組的 `soft_budget` 不會傳送警示。 |
| AI 工具 | 否 | AI 工具預算會傳送自己的警示。請參閱 [AI 工具預算](./ai_tool_budgets.md)。 |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

### Admin UI {#how-to-set-up-team-soft-budget-alerts}

#### 1. 前往 Admin UI {#1-go-to-the-admin-ui}

在 `http://0.0.0.0:4000/ui` 開啟 Admin UI，或在您的部署上使用 `PROXY_BASE_URL/ui`。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_1a6defaed1494d6da0001459511ecfd5_text_export.jpeg)

#### 2. 前往 Teams {#2-go-to-teams}

在側邊欄點擊 **Teams**。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_2d258fa280f6463b966bf7a05bb102d5_text_export.jpeg)

#### 3. 選擇一個團隊 {#3-select-a-team}

點擊您要設定軟性預算警示的團隊。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/490f09fb-6bf5-45a8-a384-676889f34c88/ascreenshot_15cceb22abe64df0bf7d7c742ecb5b2f_text_export.jpeg)

#### 4. 開啟團隊的設定 {#4-open-the-teams-settings}

點擊 **Settings** 分頁以查看團隊設定。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/28dd1bc5-7d07-462f-b277-33f885bdc07e/ascreenshot_12f2b762b5d24686801d93ad5b067e06_text_export.jpeg)

#### 5. 編輯設定 {#5-edit-the-settings}

點擊 **Edit Settings** 以修改團隊的預算設定。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/30a483ea-7e01-4fdc-ac5f-a5572388d138/ascreenshot_0915eadd9e754a798489853b82de3cb5_text_export.jpeg)

#### 6. 設定軟性預算 {#6-set-the-soft-budget}

在 **Legacy dollar alerts (deprecated)** 下，點擊 **Soft Budget (USD)** 欄位並輸入門檻，例如測試時輸入 `0.01`，正式環境輸入 `500`。若團隊已有設定 **Max Budget (USD)**，軟性預算必須低於該上限。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/8b306d80-4943-4ad0-a51a-94b5ebdd6680/ascreenshot_5bb6e65c6428473fac2607f6a7f4b98a_text_export.jpeg)

#### 7. 新增警示電子郵件 {#7-add-alerting-emails}

點擊 **Soft Budget Alerting Emails** 欄位，並輸入一個或多個以逗號分隔、應接收警示的電子郵件地址。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/a97c6efa-cc93-45d7-979e-d2a533f423b9/ascreenshot_2d8223ce8e934aa1bfadfb2f78aee5fc_text_export.jpeg)

#### 8. 儲存變更 {#8-save-the-changes}

按一下 **Save Changes**。軟性預算警示會立即生效，無須重新啟動 proxy。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/865ba6f1-3fc6-4c19-8e08-433561d6c3f7/ascreenshot_b2f0503ada3a479a83dc8b7d01c1f8da_text_export.jpeg)

#### 9. 確認電子郵件已送達 {#9-check-that-the-email-arrives}

一旦團隊支出超過軟性預算，團隊金鑰提出的下一個請求就會將警示傳送給已設定的收件者。電子郵件如下所示。

<Image img={require('../../img/ui_team_soft_budget_email_example.png')} />

### 設定參考 {#settings-reference}

| 設定 | 說明 |
| --- | --- |
| **Soft Budget (USD)**、`soft_budget` | 觸發電子郵件警示的支出金額。當團隊支出超過此金額時，請求不會被封鎖。 |
| **Soft Budget Alerting Emails**、`metadata.soft_budget_alerting_emails` | 接收警示的電子郵件地址，可以是清單或以逗號分隔的字串。至少需要一個地址，否則不會傳送警示。 |

### API 設定 {#api-configuration}

請使用 `/team/new` 或 `/team/update` 設定相同的欄位。您在 `/team/update` 上傳送的 `metadata` 會取代團隊的 metadata，因此請一併包含您想保留的其他金鑰。

```bash
curl -X POST 'http://0.0.0.0:4000/team/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "your-team-id",
    "soft_budget": 500.00,
    "metadata": {
      "soft_budget_alerting_emails": ["lead@example.com", "finance@example.com"]
    }
  }'
```

## 限制 {#limits}

沒有收件者的軟性預算不會傳送任何警示，連 Slack 或 webhook 也不會傳送。團隊預算重設時，24 小時窗口不會重新開始計算，因此只要支出仍高於軟性預算，警示可能在一天後再次傳送。傳送警示需要可正常運作的電子郵件整合；若未設定 SendGrid、Resend 或 SMTP，警示會被無聲捨棄。

## 相關文件 {#related}

請參閱[軟性預算與預算警示](./budget_alerts.md)，了解 LiteLLM 傳送的各類警示；[電子郵件通知](./email.md)說明電子郵件設定與百分比門檻；[警示](./alerting.md)說明 Slack 與 webhook 管道；[支出追蹤](./cost_tracking.md)則可追蹤團隊、金鑰與使用者的支出。
