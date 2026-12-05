---
title: 追蹤
description: 透過模型與工具呼叫，追蹤緩慢的開發人員請求。請使用瀑布圖與閘道時間，找出請求花費時間的位置。
slug: /proxy/lens/traces
---

# 追蹤 {#traces-and-agents}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

追蹤會記錄一次代理程式執行，包括其輸入、回應、模型呼叫與工具呼叫。兩個工作區使用相同的追蹤檢視器。若要調查支出，請從[用量總覽](./company-usage.md)或[機會](./opportunities.md)開啟一個工作階段。在[代理程式開發](./agent-development.md)中，請開啟 **Traces**，或在 **Agents** 中依代理程式瀏覽

## 檢查請求時間 {#check-request-timings}

1. 請開啟 [緩慢請求報告](./reports.mdx#trace-a-slow-developer-request)中引用的追蹤。您也可以在 **Traces** 中搜尋開發人員的 trace ID，或依代理程式與時間找到該次執行。
2. 請選取 **Steps → Waterfall**。請跟隨回應等待的步驟。請選取一個長條以查看其 **Duration**。重疊的長條是平行執行的。如果存放庫搜尋花了 8 秒，模型才得以開始，請調查搜尋工具。
3. 對於透過 LiteLLM 的緩慢模型呼叫，請選取該模型步驟。在 **Request → Spend log** 下，如果出現相符的 `request_id`，請複製它。在閘道的 **Logs** 中，請依 **Request ID** 篩選並開啟該項目。請比較 **Duration** 與 **LiteLLM Overhead**，並檢查 **Retries**。如果大部分等待時間來自額外負擔，請調查閘道。對於緩慢開始的串流，請在可用時檢查 **Time to First Token**。

如果您有閘道回應，請比較其[延遲標頭](../response_headers.md#latency-headers)中的 `x-litellm-response-duration-ms` 與 `x-litellm-overhead-duration-ms`。例如，假設一次未快取、非串流的呼叫花了 8,000 毫秒，閘道額外負擔為 100 毫秒。在只有一次提供者嘗試的情況下，提供者來回大約花了 7.9 秒，包括網路時間。

如果您只有模型步驟的持續時間，就無法得知閘道、提供者與網路之間的分配。如果開發人員感受到的等待時間比追蹤顯示的更長，請比較同一請求的用戶端時間。

## 連接代理程式 {#connect-an-agent}

在代理程式開發中，請開啟 **Agents > Connect agent** 並選擇您的框架。依照產生的追蹤設定操作，然後執行一次您的代理程式。[第一筆追蹤指南](./first-trace.md)提供可複製的範例，並說明要使用哪個追蹤金鑰與端點

未連接任何代理程式時，**Traces > Connect agent** 會開啟相同的設定。追蹤金鑰只會傳送遙測資料；它不會授予讀取追蹤的權限

## 檢查執行 {#inspect-a-run}

請在 **Traces** 中開啟一次執行。**Thread** 是預設檢視，會把對話放在最前面。請使用 **Steps** 查看個別模型與工具呼叫、其輸入與輸出、時間與屬性

![Thread 檢視中擷取的支援對話，可使用 Steps 進行詳細檢查](/img/lens/traces-demo.png)

*Lens UI 預覽中的示範資料*

開啟旗標或引用的 span 會直接帶您前往相關步驟。較早的對話回合只有在檢測記錄了共用工作階段時才會出現。缺少的提示詞文字或成本不會重建：內容必須被擷取，成本則需要相符的計費資料

在代理程式開發中，請選擇 **Add to dataset**，將有用的執行儲存為[測試案例](./datasets.md)。結果上方的 **Showing** 篩選條件會讓目前的代理程式範圍在各頁面都可見。清除它即可回到所有代理程式

如果清單是空的，請檢查您的範圍與日期區間、關閉 **Demo data**，然後依照[追蹤疑難排解](./first-trace.md)操作。示範模式只會顯示範例資料，不會驗證您的追蹤連線
