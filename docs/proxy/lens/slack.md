---
title: Slack 通知
description: 連接一次 Slack 頻道，然後選擇重複發生的發現、個別警示，或兩者都要。
slug: /proxy/lens/slack
---

# Slack 通知 {#slack-notifications}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

連接一個 Slack 頻道，再選擇它要接收哪些 Lens 通知。**Findings** 會回報調查在多次執行中發現的問題。**Alerts** 會回報符合規則或模型訊號的個別執行，例如提示詞注入

![Settings 中已連接 Slack，並有各自的 Configure findings 與 Configure alerts 按鈕](/img/lens/slack-demo.png)

*Lens UI 預覽中的示範資料。示範模式不會傳送 Slack 訊息*

## 連接您的頻道 {#connect-your-channel}

您需要 Lens 管理員存取權，以及在目的 Slack 工作區中新增傳入 webhook 的權限。Lens 部署需要設定其公開 UI 位址，讓通知連結開啟正確的頁面

請使用 [Slack 設定指南](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/)建立傳入 webhook，並選取目的頻道。在 Lens 中開啟 **Settings > Integrations > Connect Slack**、貼上 webhook URL，然後選擇 **Save connection**

Lens 會將 webhook 加密儲存。連接它並不會開啟通知。儲存後，您應會看到 **Slack connected** 與兩個設定按鈕

## 選擇要傳送的內容 {#choose-what-to-send}

**Configure findings** 會開啟新發現的開關。它涵蓋此 Lens 部署中所有代理程式與團隊的未解決問題發現。請使用已授權該範圍的頻道。訊息包含問題標題、代理程式、支援執行數量與 Lens 連結；擷取的提示詞與回應會留在 Lens 中。啟用時不會傳送現有的發現。Lens 0.13.0 仍會傳送現有調查的新發現，但不再顯示 Findings 頁面。如果連結沒有開啟相關追蹤，請開啟 **Traces**，並搜尋訊息中提到的代理程式。

**Configure alerts** 會開啟 **Signals** 與 **Slack notifications** 面板。選擇要傳送哪些模型訊號並啟用通知。已啟用的規則使用相同的連線。請在 [Signals](./alerts.md) 的 **Configure alerts** 下設定規則與模型訊號

每個選擇都是獨立的。變更警示傳送方式不會開啟或關閉發現。只有當 **Settings > Background analysis > Run analysis for** 設為 **Agent development only** 或 **Both experiences** 時，Lens 才會傳送兩者。若要變更目的頻道，請選擇 **Change connection** 並儲存取代用的 webhook

## 檢查傳送狀態 {#check-delivery}

請使用警示 Slack 設定中的 **Send test alert** 檢查連線。再確認新的符合條件發現或警示確實送達所選頻道。只儲存連線並不能證明 Slack 已接受訊息

如果 Lens 回報部署管理的發現設定，這些通知在您於此處儲存發現設定之前，會使用現有的伺服器設定。範圍傳送與重試行為請參閱[伺服器端 Slack 設定](https://github.com/BerriAI/lens/blob/main/docs/slack.md)
