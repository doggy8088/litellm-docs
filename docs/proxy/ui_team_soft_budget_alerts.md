import Image from '@theme/IdealImage';

# 團隊軟性預算警示 {#team-soft-budget-alerts}

<EnterpriseFeature>電子郵件預算警示需要企業授權。</EnterpriseFeature>

為團隊設定軟性預算，當支出超過門檻時收到電子郵件警示，而且不會封鎖任何請求。

:::note[舊版固定金額警示]

此固定金額電子郵件設定已棄用。如需設定新的警示，請使用[團隊預算百分比門檻](./email.md#team-budget-thresholds-and-recipients)，其格式與金鑰警示相同。現有的固定金額警示仍受支援且可編輯。不會自動移轉；若同時設定兩種類型，兩種警示會各自獨立傳送。

:::

## 總覽 {#overview}

**軟性預算**是一個支出門檻，超過時會觸發電子郵件通知，但**不會封鎖請求**。這與硬性預算（`max_budget`）不同，硬性預算會在達到上限後拒絕請求。

<Image img={require('../../img/ui_team_soft_budget_alerts.png')} />

團隊軟性預算警示可讓您：

- **提早收到通知**：當團隊支出超過軟性預算門檻時收到電子郵件警示
- **讓請求持續流通**：與硬性預算不同，軟性預算絕不會封鎖 API 呼叫
- **指定特定收件者**：將警示傳送給特定的電子郵件地址（例如團隊主管、財務人員），而不只是團隊成員
- **無須全域警示**：團隊軟性預算警示會獨立以電子郵件傳送，不依賴 Slack 或其他全域警示設定

:::warning[需要電子郵件整合]
團隊軟性預算警示會以電子郵件傳送。您必須在 proxy 上設定好可用的電子郵件整合（SendGrid、Resend 或 SMTP），警示才能送達。設定方式請參閱[電子郵件通知](./email.md)。
:::

:::info[自動生效]
只要您在團隊上設定軟性預算與至少一個警示電子郵件地址，團隊軟性預算警示就會**自動生效**。無須額外的 proxy 設定或重新啟動；每一次請求都會檢查警示。
:::

## 運作方式 {#how-it-works}

每當使用屬於某個團隊的金鑰提出 API 請求時，proxy 會檢查：

1. 團隊是否設定了 `soft_budget`？
2. 團隊目前的 `spend` 是否大於或等於 `soft_budget`？
3. `soft_budget_alerting_emails` 中是否有設定任何電子郵件地址？

若三個條件都符合，就會向已設定的收件者傳送電子郵件警示。警示會**去重**，因此同一則警示在 24 小時內只會傳送一次。

## 如何設定團隊軟性預算警示 {#how-to-set-up-team-soft-budget-alerts}

### 1. 前往 Admin UI {#1-navigate-to-the-admin-ui}

前往 Admin UI（例如 `http://localhost:4000/ui`，或您的 `PROXY_BASE_URL/ui`）。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_1a6defaed1494d6da0001459511ecfd5_text_export.jpeg)

### 2. 前往 Teams {#2-go-to-teams}

點擊側邊欄的 **Teams**。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/f06d75ad-25ef-4ee8-90c3-9604f8e46a1c/ascreenshot_2d258fa280f6463b966bf7a05bb102d5_text_export.jpeg)

### 3. 選擇團隊 {#3-select-a-team}

點擊您要設定軟性預算警示的團隊。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/490f09fb-6bf5-45a8-a384-676889f34c88/ascreenshot_15cceb22abe64df0bf7d7c742ecb5b2f_text_export.jpeg)

### 4. 開啟團隊設定 {#4-open-team-settings}

點擊 **Settings** 分頁以查看團隊設定。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/28dd1bc5-7d07-462f-b277-33f885bdc07e/ascreenshot_12f2b762b5d24686801d93ad5b067e06_text_export.jpeg)

### 5. 編輯設定 {#5-edit-settings}

點擊 **Edit Settings** 以修改團隊的預算設定。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/30a483ea-7e01-4fdc-ac5f-a5572388d138/ascreenshot_0915eadd9e754a798489853b82de3cb5_text_export.jpeg)

### 6. 設定軟性預算 {#6-set-the-soft-budget}

點擊 **Soft Budget (USD)** 欄位並輸入您想要的門檻。例如，測試時輸入 `0.01`，正式環境則輸入較高的值，例如 `500`。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/8b306d80-4943-4ad0-a51a-94b5ebdd6680/ascreenshot_5bb6e65c6428473fac2607f6a7f4b98a_text_export.jpeg)

### 7. 新增警示電子郵件 {#7-add-alerting-emails}

點擊 **Soft Budget Alerting Emails** 欄位，並輸入一個或多個以逗號分隔、應接收警示的電子郵件地址。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/a97c6efa-cc93-45d7-979e-d2a533f423b9/ascreenshot_2d8223ce8e934aa1bfadfb2f78aee5fc_text_export.jpeg)

### 8. 儲存變更 {#8-save-changes}

點擊 **Save Changes**。軟性預算警示現在已生效，無須重新啟動 proxy。

![](https://colony-recorder.s3.amazonaws.com/files/2026-02-07/865ba6f1-3fc6-4c19-8e08-433561d6c3f7/ascreenshot_b2f0503ada3a479a83dc8b7d01c1f8da_text_export.jpeg)

### 9. 確認已收到電子郵件警示 {#9-verify-email-alert-received}

團隊支出超過軟性預算後，系統會向已設定的收件者傳送電子郵件警示。以下是警示電子郵件的範例：

<Image img={require('../../img/ui_team_soft_budget_email_example.png')} />

## 設定參考 {#settings-reference}

| 設定 | 說明 |
| --- | --- |
| **Soft Budget (USD)** | 觸發電子郵件警示的支出門檻。超過此上限時，請求**不會**被封鎖。 |
| **Soft Budget Alerting Emails** | 當軟性預算被超過時，接收警示的電子郵件地址，以逗號分隔。至少需要一個電子郵件地址，警示才會傳送。 |

:::tip[軟性預算與最高預算的差異]

- **Soft Budget**：建議性門檻。會傳送電子郵件警示，但**不會**封鎖請求。
- **Max Budget**：硬性上限。預算被超過後會封鎖請求。

您可以在同一個團隊上同時設定兩者，同時取得早期警示（軟性）與硬性停止（最高）。
:::

## API 設定 {#api-configuration}

您也可以在建立或更新團隊時，透過 API 設定團隊軟性預算：

```bash
curl -X POST 'http://localhost:4000/team/update' \
  --header "Authorization: Bearer $LITELLM_API_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "team_id": "your-team-id",
    "soft_budget": 500.00,
    "metadata": {
      "soft_budget_alerting_emails": ["lead@example.com", "finance@example.com"]
    }
  }'
```

## 相關文件 {#related-documentation}

- [電子郵件通知](./email.md) – 設定 LiteLLM Proxy 的電子郵件整合（Resend、SMTP）
- [警示](./alerting.md) – 設定 Slack 與其他警示管道
- [成本追蹤](./cost_tracking.md) – 追蹤團隊、金鑰與使用者的支出
