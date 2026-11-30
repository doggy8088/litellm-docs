---
title: 追蹤與代理程式
description: 尋找代理程式執行、閱讀其對話，並檢查模型呼叫、工具、時間、成本與標記的證據。
slug: /proxy/lens/traces
---

# 追蹤與代理程式 {#traces-and-agents}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

追蹤會記錄一次代理程式執行，包括其輸入、回應、模型呼叫與工具。**Traces** 是 Lens 的起始頁面。**Agents** 會依檢測所記錄的代理程式名稱，將這些執行分組

![Thread 檢視中擷取的支援對話，可使用 Steps 進行詳細檢查](/img/lens/traces-demo.png)

*Lens UI 預覽中的示範資料*

## 連接代理程式 {#connect-an-agent}

開啟 **Agents > Connect agent** 並選擇您的框架。依照產生的追蹤設定操作，然後執行一次您的代理程式。[第一筆追蹤指南](./first-trace.md)提供可複製的範例，並說明要使用哪個追蹤金鑰與端點

未連接任何代理程式時，**Traces > Connect agent** 會開啟相同的設定。追蹤金鑰只會傳送遙測資料；它不會授予讀取追蹤的權限

## 檢查執行 {#inspect-a-run}

在 **Traces** 中選擇代理程式與時間範圍，然後開啟一次執行。**Thread** 是預設檢視，會把對話放在最前面。請使用 **Steps** 查看個別模型與工具呼叫、其輸入與輸出、時間與屬性

開啟旗標或引用的 span 會直接帶您前往相關步驟。較早的對話回合只有在檢測記錄了共用工作階段時才會出現。缺少的提示詞文字或成本不會重建：內容必須被擷取，成本則需要相符的計費資料

選擇 **Add to dataset**，將有用的執行儲存為[測試案例](./datasets.md)。結果上方的 **Showing** 篩選條件會讓目前的代理程式範圍在各頁面都可見。清除它即可回到所有代理程式

如果清單是空的，請檢查代理程式與時間篩選條件、關閉 **Demo data**，然後依照[追蹤疑難排解](./first-trace.md)操作。示範模式只會顯示範例資料，不會驗證您的追蹤連線
