---
title: 資料集
description: 將擷取的對話儲存為有版本的測試案例、加入預期結果，並在評估或模型比較中重複使用。
slug: /proxy/lens/datasets
---

# 資料集 {#datasets}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

資料集是一組可以用來測試代理程式的範例。請從追蹤中儲存有用的成功與失敗案例、加入您預期的回應，並在變更提示詞、工具或模型時重複使用相同的案例

![支援資料集，包含擷取的輸入、記錄的回覆、預期回應與匯出控制項](/img/lens/datasets-demo.png)

*Lens UI 預覽中的示範資料*

## 儲存您的第一個案例 {#save-your-first-case}

您需要存取[已記錄的追蹤](./first-trace.md)並具備 proxy 管理員存取權，才能編輯資料集。儲存案例不需要分析模型。儲存需要將 **Settings > Background analysis > Run analysis for** 設定為 **Agent development only** 或 **Both experiences**。請參閱[背景分析](./index.md#background-analysis)

在 Developer 檢視中開啟 **Traces**、選取一次執行、開啟 **Copy for agent** 旁的選單，然後選擇 **Add run to dataset**。選擇現有的資料集，或以描述性名稱建立一個。儲存前請先檢閱擷取的對話

開啟 **Datasets** 並選取該資料集。每一列就是一個案例。開啟某一列以檢閱其對話與預期回應。開啟 **Source** 分頁並選擇 **Open source trace**，可返回已記錄的執行

請撰寫預期回應，記錄您想保留的行為。對於失敗的訂單查詢，預期回應可能是：「說明訂單服務無法使用，並提供轉交服務。」擷取的回覆是代理程式實際說的內容；預期回應則是您未來測試的參考依據

## 重複使用案例 {#reuse-the-cases}

編輯資料集會建立修訂版本。每次[評估](./evals.md)執行都會記錄它所使用的修訂版本，Lens 只會比較相同修訂版本的執行。以已註冊端點啟動的評估會固定在所顯示的修訂版本。透過 **Advanced setup** 儲存的評估會在執行時使用最新修訂版本。選擇 **Export JSONL** 以下載案例供您自己的工具使用，或使用 **Model optimizations > New optimization > Offline**，以已儲存的資料比較模型

如果清單是空的，請選擇 **Choose a trace** 來儲存案例。清單包含您可以存取的每一個資料集。如果某個案例缺少擷取的輸入或輸出，請檢查其來源追蹤，並在將其作為測試之前先修正[內容擷取](./first-trace.md)
