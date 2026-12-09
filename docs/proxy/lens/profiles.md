---
title: 任務設定檔
description: 查看代理程式處理的任務、比較其用量與花費，依工作類型、模型與結果追蹤權杖，並從已記錄的執行中發現分類。
slug: /proxy/lens/profiles
---

# 任務設定檔 {#profiles}

:::warning 在 Lens 0.13.0 中移除
[Lens 0.13.0](https://github.com/BerriAI/lens/releases/tag/v0.13.0) 已從 **Developer** 檢視中移除 **Profiles**，指向它的連結會開啟 **Traces**。本頁適用於 Lens 0.12.0 與更早版本。
:::

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

任務設定檔會依代理程式處理的任務，將其執行分組。請用它們查看哪些任務占了大多數執行或花費，再檢查每個模型部署的請求、成本與延遲

![支援代理程式的任務設定檔，任務分類依執行次數排序](/img/lens/profiles-demo.png)

*Lens UI 預覽中的示範資料*

## 查看代理程式的任務 {#see-your-agents-tasks}

您需要[已記錄的代理程式追蹤](./first-trace.md)。開啟 **Profiles**，在中央下拉選單或側欄中選取代理程式。選擇時間範圍，再依 **Runs** 或 **Spend** 為細目排序

如果您的追蹤已記錄 `task_category` 或 `scenario`，Lens 會直接使用這些值，不需要設定模型。開啟某個分類，可查看其描述、依模型的用量與最近的執行。選取一次執行以檢查其追蹤。**Investigate these runs** 會以已選取的代理程式、設定檔與回溯期間準備調查；它不會開始分析

成本需要相符的閘道計費記錄。缺少的成本會顯示為無法取得或部分資料，而非零

## 查看權杖流向 {#see-where-tokens-go}

**Token flow** 以由左至右的圖表呈現代理程式的用量：總量、每筆請求所屬的工作類型、提供服務的模型部署，以及請求是完成還是發生錯誤。若代理程式尚無分類，該分頁會提供 **Enable with defaults**，可建立八種工作類型，並以您閘道上的一部聊天模型開始分類新的執行

![支援代理程式的 Token flow，總量流入八種工作類型，再流入三個模型，最後是完成或發生錯誤的結果](/img/lens/token-flow-demo.png)

*Lens UI 預覽中的示範資料*

請依循[Token flow 逐步指南](./token-flow.md)開啟此功能、自訂工作類型、在權杖與成本之間切換、依 harness 篩選、開啟某個工作類型背後的執行，並預覽匯出

## 從追蹤中發現分類 {#discover-categories-from-traces}

任務探索為選填。proxy 管理員需要一個已連接的 LiteLLM 閘道，並具備三個可用模型：用於探索的聊天模型、嵌入模型，以及用於分類的 Decisions 模型。伺服器連線需求請參閱[設定檔模型設定](https://github.com/BerriAI/lens/blob/main/docs/task-profiles.md#enhanced-discovery)

在 **Profiles > Task discovery** 中選擇並儲存模型。選取包含至少 20 筆沒有已記錄分類且符合條件的執行的日期範圍。將取樣數量設為 20 到 500 之間，然後選擇 **Discover categories**。計算執行次數或儲存模型不會呼叫模型；開始探索才會

請檢閱產生的分類，然後選擇 **Start classifying new runs**。您也可以分類探索範圍。否則較舊的執行會保持 **Unclassified**。探索與分類會將擷取的內容傳送至已設定的模型，並產生提供者費用

## 了解檢視方式 {#understand-the-views}

**Breakdown** 包含每一次計入的執行。**Token flow** 涵蓋相同的執行，以權杖計量。**Similarity map** 只會繪製具有已儲存嵌入位置的探索樣本。已記錄的分類與後續分類可能包含沒有地圖位置的執行

部署熱圖會比較請求、平均成本與 p95 延遲。它不會評判答案品質。該比較請使用[模型最佳化](./model-optimizations.md)

**Not configured** 表示探索尚未啟用。**Unclassified** 表示某次執行沒有已儲存的分類指派。**Unknown** 表示它不符合任何啟用的分類，或缺少可分類的請求。如果探索無法開始，請擴大時間範圍或傳送更多未分類的執行，然後選擇 **Refresh count**
