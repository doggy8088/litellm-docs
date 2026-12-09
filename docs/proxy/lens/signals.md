---
title: Executive 檢視中的信號
sidebar_label: 信號
description: 依已記錄的指標或一個是／否問題標示工作階段、檢查相符的追蹤記錄，並將決策信號轉為閘道防護欄。
---

# 信號 {#signals}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

在 **Executive** 檢視中，開啟 **Signals**，查看哪些工作階段符合某條規則。在某個信號旁選擇 **View traces**，檢查在您的日期範圍與使用者或團隊內的相符情形。選擇信號名稱，查看其定義。**Developer** 檢視有自己的 [Signals 頁面](./alerts.md)，用於針對個別代理程式執行發出警示

## 新增信號 {#add-a-signal}

工作區管理員可以選擇 **Add signal**，並挑選預設項目或 **Custom signal**。為它命名，並在 **Evaluate with** 下選擇 Lens 檢查它的方式

| 選擇 | 用途 | 範例 |
| --- | --- | --- |
| **Metadata rule** | 針對步驟錯誤、工具呼叫、輸入 token 或輸出 token 的臨界值。Lens 會直接檢查已記錄的值 | 若要找出工具反覆失敗的工作階段，請選擇 **Step errors**，並將 **At least** 設為 **2** |
| **Decision model** | 關於工作階段期間發生了什麼事的是否問題。此方式使用 **Settings > Analysis models** 中設定的 **Decision model** | 「Did the user ask to share customer contact details externally?」 |

選擇 **Save signal**。Lens 分析工作階段後，開啟幾筆相符項目查看。若要調整規則，請選擇其名稱、編輯後再儲存。


## 依範例調整信號 {#tune-from-traces}

在 **Executive** 檢視中，開啟 **Signals**，選擇現有決策信號旁的 **Tune**，或選擇 **Tune from traces** 開始建立新的信號。在 **Developer** 檢視中，管理員可以開啟 **Signals > Configure alerts > Model signals** 並選取 **Tune from traces**，或開啟現有信號並在該處選取 **Tune from traces**。調整會使用分析聊天模型來撰寫問題。

對於 **Yes/No** 信號，請至少選擇一筆應相符的追蹤記錄與一筆應通過的追蹤記錄。將每筆標示為 **Yes** 或 **No**，然後選擇 **Tune signal**。Lens 會草擬一個問題、為範例評分，並挑選相符的臨界值。檢視不一致之處，並使用 **Try fresh traces** 在選擇 **Save signal** 之前檢查您尚未標示的範例。您也可以調整 Choice 與 Score 信號。匯出防護欄需要 Yes/No 信號。

## 將信號用作防護欄 {#use-a-signal-as-a-guardrail}

若要篩選新的閘道請求，請從傳入訊息中可辨識的行為著手。您可以自行撰寫 Yes/No 問題，或讓 Lens 根據您標示的追蹤記錄擬合一個問題。[從信號建立防護欄](./signal-to-guardrail.md)
