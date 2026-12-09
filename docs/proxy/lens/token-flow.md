---
title: 權杖流向
description: 為代理程式開啟工作類型，然後從總量出發，依工作類型與模型追蹤其權杖或成本，直到已完成或發生錯誤的請求。
slug: /proxy/lens/profiles/token-flow
---

# 權杖流向 {#token-flow}

:::warning 在 Lens 0.13.0 中移除
[Lens 0.13.0](https://github.com/BerriAI/lens/releases/tag/v0.13.0) 已從 **Developer** 檢視中移除包含 Token flow 的 **Profiles**，指向它的連結會開啟 **Traces**。本頁適用於 Lens 0.12.0 與更早版本。
:::

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

權杖流向為代理程式回答一個問題：權杖都用到哪裡去了。它由左至右呈現用量：從總量出發，經過每個請求所屬的工作類型與提供服務的模型部署，最後是請求已完成或發生錯誤。本頁將說明如何開啟此功能、如何閱讀圖表，以及如何深入查看背後的執行紀錄。

![支援代理程式的權杖流向：總量流入八種工作類型，再經過三個模型，最後是已完成或發生錯誤的結果](/img/lens/token-flow-demo.png)

*來自 Lens UI 預覽的示範資料*

## 開始之前 {#before-you-start}

您需要該代理程式的[已記錄代理程式追蹤](./first-trace.md)。開啟工作類型還需要一位 Proxy 管理員，以及已連接 LiteLLM 閘道上的一個聊天模型，Lens 會用它來分類執行紀錄。不需要探索模型或嵌入模型。

如果該代理程式在 [Profiles](./profiles.md) 中已有記錄或探索出的類別，請直接跳至[閱讀圖表](#read-the-diagram)；權杖流向會將這些類別用作工作類型。

## 開啟此功能 {#turn-it-on}

開啟 **Profiles**，選取代理程式並選擇時間範圍。選取 **Token flow** 分頁，然後選擇 **Enable with defaults**。

![設定前的 Token flow 分頁，顯示 Enable with defaults 與 Customize](/img/lens/token-flow-setup.png)

**Enable with defaults** 會建立八種工作類型並開始分類新的執行紀錄：撰寫程式碼與功能開發、疑難排解、錯誤修正、事件補救、Slack 回覆、資料分析、簡報與文件，以及行政工作。按鈕下方的文字會標示負責分類的模型。

若想改用自己的清單，請在啟用前選擇 **Customize**。您可以重新命名或改寫任何工作類型、移除不適用的類型、使用 **Add work type** 新增類型、挑選 **Classification model**，然後選擇 **Enable token flow**。模型在分類執行紀錄時會閱讀這些描述，因此請以平實的陳述寫明哪些內容屬於該類型。

![Customize 表單，包含每種工作類型的名稱與描述，以及分類模型](/img/lens/token-flow-customize.png)

Lens 會依據每次新執行紀錄第一個請求的前 1,500 個字元進行分類。該文字會經由您的閘道傳送給分類模型，並產生提供者費用。啟用前已有的執行紀錄會維持 **Unclassified**，等待結果的執行紀錄則計為待處理，因此圖表會隨著新流量陸續填滿。

## 閱讀圖表 {#read-the-diagram}

請由左至右閱讀各欄：**Total**、**Work type**、**Model**、**Outcome**。每欄皆以最大的項目排在最前面，色帶的寬度代表其占總量的比例。圖表上方的卡片會顯示相同選取範圍的總權杖數、已知花費、請求數與已完成比例。

將滑鼠懸停在節點或色帶上，即可醒目顯示所有經過它的路徑。懸停在工作類型上會顯示哪些模型提供服務、其中有多少發生錯誤；懸停在 **Errored** 上則會顯示失敗來自哪些工作類型與模型。

圖表下方的表格列出每種工作類型及其占比、輸入權杖、輸出權杖、請求數與錯誤占比。當您需要色帶背後的數字時，請使用此表格。

## 在權杖與成本之間切換 {#switch-between-tokens-and-cost}

**Measure** 可將圖表在 **Tokens**（輸入加輸出）與 **Cost**（閘道記錄的花費）之間切換。使用較便宜模型的工作類型，以成本計算的占比會比以權杖計算的占比小，因此在決定優化方向之前請兩者都比較。沒有對應帳單紀錄的請求不會計入成本。

![Token flow 的 Measure 設為 Cost，顯示每種工作類型占已記錄花費的比例](/img/lens/token-flow-cost.png)

## 依 harness 篩選 {#filter-by-harness}

當您的追蹤記錄了 harness 時，**Harness** 可將圖表縮小至單一 harness，例如某個撰寫程式碼的代理程式。選擇 **All harnesses** 即可回到完整檢視。若選取的 harness 在該範圍內沒有用量，分頁會如此說明，並提供 **Clear harness filter**。

## 開啟某種工作類型背後的執行紀錄 {#open-the-runs-behind-a-work-type}

在圖表或表格中選取一種工作類型或其中一條色帶，即可開啟 **Classified runs**。清單會顯示每筆相符的執行紀錄及其模型、權杖與成本。選取一筆執行紀錄，即可查看 Lens 據以分類的依據：第一個使用者提示的有界預覽、工具名稱、分類器的信心水準與理由，然後開啟其追蹤以查看完整執行過程。

您可以用它來檢查出乎意料的占比。若執行紀錄被歸入錯誤的工作類型，請選擇 **Customize work types**，收緊名稱與描述。

## 預覽匯出 {#preview-the-export}

**Export** 分頁會將相同的用量呈現為每個請求一筆的豐富事件，包含工作類型、模型、結果、權杖與成本。您可以在 **OTLP logs**、**Webhook** 與 **S3** 之間切換，查看各目的地的承載內容，並將事件下載為 NDJSON，以載入現有的儀表板。

這是使用示範資料的預覽。Lens 尚未將這些事件傳送至任何目的地。

![Export 分頁，顯示某個豐富用量事件的 OTLP 記錄承載內容與 NDJSON 下載](/img/lens/token-flow-export.png)

## 請求的計算方式 {#how-requests-are-counted}

權杖流向會將每個閘道請求計算一次，即使它被匯出多次；屬於其他代理程式或與其他代理程式共用的請求則不計入。當請求的任一呼叫以錯誤狀態結束時，該請求即為 **Errored**；此結果並不表示工作是否已合併、關閉或接受。較長的時間範圍可能只有部分資料，分頁會在這種情況下說明。

如需 API 路由與計算規則，請參閱 [Token flow 參考文件](https://github.com/BerriAI/lens/blob/main/docs/task-profiles.md#token-flow)。
