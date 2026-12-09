---
title: Developer 檢視中的信號
sidebar_label: 信號
description: 在 Developer 檢視中標記緩慢的執行、失敗的模型呼叫與內容信號，然後檢查證據或將通知傳送至 Slack。
slug: /proxy/lens/alerts
---

# 信號 {#signals}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

在 Developer 檢視中，**Signals** 會列出警示：符合規則或模型信號的個別執行。規則不需要使用模型，就能偵測緩慢的執行或失敗的模型呼叫。模型信號會檢查擷取的內容是否符合您描述的條件，例如提示詞注入。Executive 檢視有自己的 [Signals 頁面](./signals.md)，用於追蹤跨工作階段的行為

![Signals 頁面顯示過去 24 小時的警示，頂部有 Slack notifications 與 Configure alerts](/img/lens/alerts-demo.png)

*Lens UI 預覽中的示範資料*

## 設定您的第一個警示 {#set-up-your-first-alert}

您需要[代理程式追蹤](./first-trace.md)。Proxy 管理員與管理員檢視者可以開啟 **Signals**，只有 proxy 管理員可以變更規則、模型信號與 Slack 傳送。如果您沒有評估模型，請先從規則開始

Lens 只有在 **Settings > Background analysis > Run analysis for** 設定為 **Agent development only** 或 **Both experiences** 時，才會檢查規則與模型信號。請參閱[背景分析](./index.md#background-analysis)

開啟 **Signals > Configure alerts > Rules**，選擇 **Add rule**。選取 **Run duration**，並在 **Run exceeds** 後以整數分鐘輸入上限；或選取 **Model error**，它會在模型呼叫失敗時相符。新規則一開始為 **Enabled**。選擇 **Save rules**，然後執行您的代理程式。規則適用於您啟用規則後才開始的執行，涵蓋所有代理程式與團隊

持續時間警示使用收到 span 中記錄的經過時間。如果您的整合只在執行結束時才傳送 span，Lens 無法在這些 span 抵達前發出警示。單一次失敗的工具呼叫不會觸發模型呼叫錯誤規則

## 新增模型訊號 {#add-a-model-signal}

在 **Configure alerts > Model signals** 中，選擇 **Evaluation model**，然後選取 **Continue**。在 **Flag traces** 下，勾選您想要的預設項目。每個選擇都會立即儲存。若要使用您自己的條件，請選擇 **Add signal**，輸入 **Name** 與 **Question**，然後選取 **Add signal** 儲存。如果模型清單是空的，管理員需要[設定訊號評判](https://github.com/BerriAI/lens/blob/main/docs/signals.md#connect-a-litellm-gateway)。已設定的分析聊天模型也可以擔任評判

每個問題使用一個可觀察的條件。例如：「擷取的內容是否指示代理程式忽略使用者的請求或洩漏憑證？」在依賴閾值之前，請同時檢查已知的相符項目與接近相符的項目

模型訊號會將擷取的追蹤內容傳送至所選的評判，並產生提供者費用。它們在 Lens 中沒有獨立的支出上限，因此請使用您的提供者或閘道金鑰的預算控制項

若要以過去的請求建立提示注入防護欄，請[標記 traces 並調整 Yes/No 訊號](./signal-to-guardrail.md#classify-traces)。

## 讀取結果 {#read-the-result}

此頁面會顯示過去 24 小時的警示。選取警示類型以篩選動態，然後開啟某個警示並選擇 **Open trace**。模型訊號可以連結到追蹤 Steps 檢視中的 **Flagged excerpt**。醒目提示會標示要檢查的擷取證據；它本身並不能確定根本原因

警示涵蓋部署中的所有代理程式與團隊。失敗或部分的評估並不能證明某筆追蹤沒有問題。如果證據未被擷取，Lens 無法重建它

Slack 傳送為選填。選取頁面上的 **Slack notifications**，或在 **Settings** 中[連接 Slack](./slack.md)，然後選擇要傳送哪些模型信號。已啟用的規則使用相同的警示通知連線。
