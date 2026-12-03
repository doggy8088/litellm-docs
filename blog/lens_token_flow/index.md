---
slug: lens-token-flow
title: "Lens Token Flow：瞭解您代理程式的權杖用在何處"
date: 2026-12-02
authors: [moe]
description: "在 Lens Profiles 中，從工作類型到模型再到結果，追蹤代理程式的權杖與成本。一鍵啟用八種預設工作類型，再依需求自訂。"
image: /img/lens/token-flow-demo.png
tags: [lens, agent-tracing, engineering]
hide_table_of_contents: true
---

**這裡有 1 億個權杖。它們用在哪裡？**

花費儀表板能回答是哪個金鑰、團隊或模型使用了權杖。但主管通常問的是另一個問題：有多少用在功能開發、有多少用在疑難排解、有多少用在事件處理，又有多少最終以錯誤收場。過去要回答這個問題，得匯出完整的工作階段記錄、截斷數百 MB 的提示內容，再自行撰寫分類器。

**Token flow** 是 Lens Profiles 中的新分頁，能直接從 Lens 已有的追蹤回答這個問題。它由左至右追蹤代理程式的權杖：總量、每個請求所屬的工作類型、提供服務的模型，以及請求已完成或發生錯誤。

Token flow 將隨 v0.8.0 之後的下一個 Lens 版本推出。Lens 獨立於 LiteLLM 發佈，因此除了需要已執行 Lens 的閘道之外，不需要升級 LiteLLM。

{/* truncate */}

![Lens Profiles 中的 Token flow：總量流入八種工作類型，再經過三個模型，最後是已完成或發生錯誤的結果](/img/lens/token-flow-demo.png)

*來自 Lens UI 預覽的示範資料*

## 一鍵開啟 {#one-click-to-turn-it-on}

開啟 **Profiles**，選取代理程式並切換至 **Token flow**。若該代理程式尚未有任何類別，請選擇 **Enable with defaults**。Lens 會建立八種工作類型並開始分類新的執行紀錄：撰寫程式碼與功能開發、疑難排解、錯誤修正、事件補救、Slack 回覆、資料分析、簡報與文件，以及行政工作。

![設定前的 Token flow 分頁，顯示 Enable with defaults 與 Customize](/img/lens/token-flow-setup.png)

預設值只是起點。**Customize** 可讓您在啟用前重新命名、移除或新增工作類型，並選擇分類模型；啟用後則可使用 **Customize work types** 進行編輯。已記錄 `task_category` 或已有探索出類別的代理程式會直接使用這些類別，無須設定。

設定需要一位 Proxy 管理員，以及您閘道上的一個聊天模型。不需要嵌入模型或探索執行。

## 無須匯出並截斷工作階段 {#no-session-export-to-truncate}

Lens 會依據每次執行紀錄第一個請求的前 1,500 個字元進行分類。這段預覽足以分辨錯誤修正與投影片製作，而且無論工作階段變得多長，分類成本都能維持在較小且可預測的範圍。完整的提示與回應則保留在原處。

## 閱讀圖表 {#read-the-diagram}

每條色帶的寬度為輸入權杖加輸出權杖，將滑鼠懸停在節點或色帶上，即可醒目顯示所有經過它的路徑。**Measure** 可將整張圖表從權杖切換為閘道記錄的花費，**Harness** 則可在追蹤有記錄時將範圍縮小至單一 harness。選取一種工作類型或其中一條色帶，即可開啟背後的執行紀錄，並查看 Lens 據以分類的輸入預覽與工具名稱。在截圖中，撰寫程式碼與功能開發占三個模型共 99.9M 權杖的 50%，事件補救則占權杖的 4.5%，其中 14% 用在發生錯誤的請求上。圖表下方的表格列出每種工作類型的占比、輸入權杖、輸出權杖、請求數與錯誤占比，這些數字可直接用於檢討。

權杖流向採用與 Profiles 其餘部分相同的計算規則。每個閘道請求只計算一次，即使它被匯出多次；屬於其他代理程式的請求不計入，而在多個部署之間重試的請求會出現在多個部署之下。當請求的任一呼叫以錯誤狀態結束時，該請求即為發生錯誤。這是追蹤結果；它尚未說明提取請求是否已合併或事件是否已關閉。

## 接下來的計畫 {#what-comes-next}

第一個版本以每個代理程式為單位。接下來將推出所有代理程式共用的一組工作類型、將快取權杖顯示為獨立色帶，以及合併的提取請求等交付結果。新的 **Export** 分頁會以 OTLP、webhook 與 S3 形式，將此用量預覽為每個請求一筆的豐富事件；將這些事件傳送至目的地的功能尚未建置。

請參閱 [Token flow 操作說明](/docs/proxy/lens/profiles/token-flow)與 [Token flow 參考文件](https://github.com/BerriAI/lens/blob/main/docs/task-profiles.md#token-flow)開始使用。
