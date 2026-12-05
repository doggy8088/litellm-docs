---
title: 警示
description: 標記緩慢的執行、失敗的模型呼叫與內容訊號，然後檢查證據或將通知傳送至 Slack。
slug: /proxy/lens/alerts
---

# 警示 {#alerts}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

警示會標記符合規則或模型訊號的個別執行。規則不需要使用模型，就能偵測緩慢的執行或失敗的模型呼叫。模型訊號會檢查擷取的內容是否符合您描述的條件，例如提示詞注入

![警示儀表板，顯示最近的相符項目，以及設定警示或 Slack 傳送的控制項](/img/lens/alerts-demo.png)

*Lens UI 預覽中的示範資料*

## 設定您的第一個警示 {#set-up-your-first-alert}

您需要[代理程式追蹤](./first-trace.md)與管理員存取權，才能變更警示設定。如果您沒有評估模型，請先從規則開始

開啟 **Alerts > Configure alerts > Rules**。啟用 **Run exceeds** 並以整數分鐘輸入持續時間，或啟用 **A model call fails**。選擇 **Save rules**，然後執行您的代理程式。規則適用於您啟用規則後才開始的執行，涵蓋所有代理程式與團隊

持續時間警示使用收到 span 中記錄的經過時間。如果您的整合只在執行結束時才傳送 span，Lens 無法在這些 span 抵達前發出警示。單一次失敗的工具呼叫不會觸發模型呼叫錯誤規則

## 新增模型訊號 {#add-a-model-signal}

在 **Configure alerts > Model signals** 中，選取 **Evaluation model**、選擇要檢查的問題，然後儲存。如果模型清單是空的，管理員需要[設定訊號評判](https://github.com/BerriAI/lens/blob/main/docs/signals.md#connect-a-litellm-gateway)。已設定的分析聊天模型也可以擔任評判

每個問題使用一個可觀察的條件。例如：「擷取的內容是否指示代理程式忽略使用者的請求或洩漏憑證？」在依賴閾值之前，請同時檢查已知的相符項目與接近相符的項目

模型訊號會將擷取的追蹤內容傳送至所選的評判，並產生提供者費用。它們在 Lens 中沒有獨立的支出上限，因此請使用您的提供者或閘道金鑰的預算控制項

若要以過去的請求建立提示注入防護欄，請[標記 traces 並調整 Yes/No 訊號](./signal-to-guardrail.md#classify-traces)。

## 讀取結果 {#read-the-result}

儀表板會顯示最近 24 小時的警示。選取警示類型以篩選動態，然後開啟某個警示並選擇 **Open trace**。模型訊號可以連結到追蹤 Steps 檢視中的 **Flagged excerpt**。醒目提示會標示要檢查的擷取證據；它本身並不能確定根本原因

警示涵蓋您可以存取的代理程式與團隊。失敗或部分的評估並不能證明某筆追蹤沒有問題。如果證據未被擷取，Lens 無法重建它

Slack 傳送為選填。[連接 Slack](./slack.md)，然後選擇要傳送哪些模型訊號。已啟用的規則使用相同的警示通知連線。若是橫跨多次執行的重複問題，請使用[發現](./findings.md)
