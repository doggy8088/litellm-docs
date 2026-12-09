---
title: 發現
description: 找出重複發生的代理程式問題、檢查支援的追蹤，並告訴 Lens 哪些問題需要注意。
slug: /proxy/lens/findings
---

# 發現 {#findings}

:::warning 在 Lens 0.13.0 中移除
[Lens 0.13.0](https://github.com/BerriAI/lens/releases/tag/v0.13.0) 已從 Developer 檢視中移除 **Findings**，連向它的連結會開啟 **Traces**。本頁適用於 Lens 0.12.0 與更早版本。
:::

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

發現會收集調查在代理程式執行中發現的問題。每個發現都會說明發生了什麼事、建議修正方式，並連結到擷取的證據。對於符合特定規則或訊號的個別執行，請使用[警示](./alerts.md)

![支援代理程式的發現，包含建議的轉交服務與受影響追蹤的圖表](/img/lens/findings-demo.png)

*Lens UI 預覽中的示範資料*

## 取得您的第一個發現 {#get-your-first-finding}

您需要管理員存取權、[代理程式追蹤](./first-trace.md)與一個分析模型。開啟 **Settings > Models & analysis** 以檢查連線。如果沒有可用的模型，請依照[設定分析模型](https://github.com/BerriAI/lens/blob/main/docs/analysis.md)。分析會將所選的追蹤內容傳送至該模型，並產生提供者費用

連接模型後，Lens 會為每個尚未被調查涵蓋的代理程式建立每日調查。第一次執行會等待過去 24 小時內 10 筆符合條件的正式環境追蹤。評估流量不計入。現有的調查會保持其排程

開啟 **Findings** 並選擇您的代理程式。清單上方細長的橫條會顯示調查的狀態與下一次執行。**Run now** 會以已儲存的設定開始一次檢閱。**Settings** 可讓您變更預期行為、檢查項目、模型、排程或每月預算

選取 **All agents** 時，選擇 **View all investigations** 可查看每項調查及其記錄。選取單一代理程式時，請在排程列中選擇 **History**。自訂檢閱與過去的執行請參閱[調查](./investigations.md)

## 檢閱發現 {#review-a-finding}

選取某個發現，即可閱讀 **Summary** 與 **Suggested fix**。**Frequency** 會顯示受影響的取樣追蹤占比。它並不是對每一次正式環境執行的測量。請開啟範例旁的 **View span**，以檢查其原始追蹤中所引用的步驟

修正問題後，請選擇 **Mark resolved**。如果該行為是刻意的，請在 **What should Lens remember?** 下方說明原因，然後選擇 **This is expected**。Lens 會在之後對同一調查的調查中使用該意見回饋

側欄徽章會計算未讀的發現，最多顯示 **9+**。開啟某個發現會在此瀏覽器中將其標示為已讀。已讀狀態並不會解決問題

## 如果沒有出現任何內容 {#if-nothing-appears}

請檢查結果上方的 **Showing**：代理程式選取範圍適用於此頁面。正在等待追蹤的代理程式需要更多符合條件的活動。設定警告需要管理員檢查 **Models & analysis**。如果檢閱完成卻沒有發現，請開啟其記錄查看它檢閱了什麼；空白清單並不代表檢閱失敗

若要在頻道中接收新的發現，請[連接 Slack](./slack.md)
