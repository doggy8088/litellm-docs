---
title: 模型最佳化示範
description: 使用範例流量與結果，探索 Live、Shadow 與 Offline 模型比較。
slug: /proxy/lens/model-optimizations-demo
---

# 模型最佳化示範 {#model-optimizations-demo}

{/* keep-version-note: This walkthrough uses Lens demo data, independent of a LiteLLM release. */}

Lens 的 **Demo data** 模式為模型最佳化提供合成流量、比較、資料集與執行器連線。比較、連線與分數皆在您的瀏覽器中模擬

此示範一開始有四項已完成的最佳化，每項對應不同的代理程式：支援（搭配即時使用者回饋）、銷售（搭配即時 LLM 評判）、研究（搭配 Shadow）與發行審查（搭配 Offline）

## 開始 {#start}

開啟 Lens，在頂部列開啟 **Demo data**，在其旁選取 **Developer**，然後開啟 **Model optimizations**。若要不登入就四處看看，請在 Lens 登入頁面選取 **Explore demo data**

## 演練 {#rehearse}

1. 開啟 **Model optimizations** 並檢查任一已完成的範例
2. 選擇 **New optimization > Live**。設定代理程式、流量百分比與模型預設組合。選擇 **User feedback** 或 **LLM judge**，然後開始。評判取樣位於 **Advanced** 下。試試 **Pause**、**Resume** 與 **Finish test**
3. 選擇 **New optimization > Shadow**。選取模型並開始。Lens 會將最終模型呼叫與記錄的 trace 上下文進行比較
4. 開啟 **Datasets > Customer support > Optimize models**。保留 **Final model call** 並執行比較。批次會自動完成。開啟案例以比較答案，或依照 **Open source trace**
5. 建立 Offline 比較並選取 **Full agent > Connect agent**。保留範例執行器 URL 並選擇 **Connect runner**。執行比較以展示 full-agent 路徑。連線與執行皆為模擬；不會向執行器 URL 傳送任何請求
6. 從 Shadow 或 Offline 結果使用 **Start live test**，將其建議的模型帶入 Live 設定

預設組合會排除選取的代理程式無法使用的模型。案例結果包括成功的答案、品質衰退與現有的工具限制。服務成本與分數皆為合成資料

## 重設與持續性 {#reset-and-persistence}

在展示前，請在 Model optimizations 清單上使用 **Reset demo**。它會還原四項已完成的範例，並清除示範比較、執行器連線、資料集編輯與 eval 定義

比較、連線、資料集修訂版本與 eval 定義會保留在瀏覽器中。開啟 Model optimizations 時，Offline 批次會繼續執行。當該區段開啟時，Live 與 Shadow 流量會持續推進

資料集支援編輯、修訂記錄、新增 trace 案例與 JSONL 匯出。現有的 Evals 區段包括一個範例 eval 與模擬的 **Run eval** 動作。可以在示範工作階段內變更訊號設定
