---
title: 信號
description: 依已記錄的指標或一個是／否問題標示工作階段、檢查相符的追蹤記錄，並將決策信號轉為閘道防護欄。
---

# 信號 {#signals}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

開啟 **Signals**，查看哪些工作階段符合某條規則。在某個信號旁選擇 **View traces**，檢查在您的日期範圍與使用者或團隊內的相符情形。選擇信號名稱，查看其定義

## 新增信號 {#add-a-signal}

工作區管理員可以選擇 **Add signal**、為它命名，並選擇 Lens 評估它的方式

| 選擇 | 用途 | 範例 |
| --- | --- | --- |
| **Metadata rule** | 針對步驟錯誤、工具呼叫、輸入 token 或輸出 token 的臨界值。Lens 會直接檢查已記錄的值 | 若要找出工具反覆失敗的工作階段，請選擇 **Step errors**，並將 **At least** 設為 **2** |
| **Decision model** | 關於工作階段期間發生了什麼事的是否問題。此方式使用已設定的分析模型 | 「Did the user ask to share customer contact details externally?」 |

選擇 **Save signal**。Lens 分析工作階段後，開啟幾筆相符項目查看。若要調整規則，請選擇其名稱、編輯後再儲存。

## 將信號用作防護欄 {#use-a-signal-as-a-guardrail}

若要篩選新的閘道請求，請從傳入訊息中可辨識的行為著手。您可以自行撰寫 Yes/No 問題，或讓 Lens 根據您標示的追蹤記錄擬合一個問題。[從信號建立防護欄](./signal-to-guardrail.md)
