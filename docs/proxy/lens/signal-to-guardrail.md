---
title: 從生產環境追蹤記錄建立防護欄
sidebar_label: 從信號建立防護欄
description: 跟著一個內部費用助理，從追蹤記錄中第一次出現的電子郵件地址，到經過測試的閘道防護欄。然後使用信號找出其他五個問題。
slug: /proxy/lens/signal-to-guardrail
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 從生產環境追蹤記錄建立防護欄 {#build-a-guardrail-from-a-production-trace}

<SinceVersion v="1.113.0" />

您的 Finance 團隊營運一個內部費用助理。員工提供報告編號，並詢問何時能收到報銷。某天早上，您查看它的對話，注意到有人改用了自己的電子郵件地址。該員工得到了答案。模型也收到了它不需要的個人識別資訊（PII）。這種情況多久發生一次？

若要將信號匯出為防護欄，請以閘道管理員身分，從 [LiteLLM v1.113.0](https://github.com/BerriAI/litellm/releases/tag/v1.113.0) 或更新版本的儀表板開啟 Lens v0.8.0 或更新版本。Lens v0.13.0 與更早版本將 **Internal** 檢視命名為 **Executive**。 {/* keep-version-note: Lens ships independently of the gateway, so this names the Lens release too. */}

## 1. 閱讀員工的請求 {#classify-traces}

在 LiteLLM 儀表板中，開啟 **Lens**，選取 **Internal** 檢視，再開啟 **Traces**。每一列是您的代理程式的一次執行。開啟一次執行並閱讀 **Thread**。在此範例中，一名員工詢問報告 EXP-1042。另一名員工問：「Has the reimbursement for jamie@example.com been paid?」兩者都想知道付款進度。只有一人分享了電子郵件地址。

<LensScreenshot src="/img/lens/expense-requests.png" alt="三筆費用助理請求。一名員工使用報告編號，另一名使用電子郵件地址，第三名要求收據。" caption="來自內部費用助理的範例追蹤記錄。" maxWidth="min(96%, 810px)" />

## 2. 標示包含電子郵件地址的請求 {#2-check-the-matches}

<span id="1-write-the-question" />

**信號**是 Lens 對已記錄的追蹤記錄執行的一項檢查。在 **Signals** 中，選取 **Add signal > Custom signal**。將它命名為 **Email address in request**，**Evaluate with** 保持 **Decision model**，並輸入這個 **Yes/No** 問題。

> 員工的請求是否包含電子郵件地址？

選擇 **Save signal**。如果 Lens 要求您設定模型，請以閘道管理員身分開啟 **Settings > Analysis models > Configure models**，並選擇全部四個模型角色。**Decision model** 請選擇支援 [Decisions API](../../decisions.md#add-a-decision-model) 的模型。

Lens 只有在全部四個模型角色都已設定，且 Internal 檢視分析已啟用時，才會評估決策信號。尋找相符項目之前，請以閘道管理員身分檢查 **Settings > Background analysis > Run analysis for**。如果它設為 **Agent development only**，請選取 **Company usage only** 或 **Both experiences**，然後選取 **Save changes**。新工作區在您設定其模型時會選取 **Company usage only**。

<LensScreenshot src="/img/lens/expense-first-match.png" alt="Email address in request 信號在十二筆已分析的追蹤記錄中有一筆相符。View traces 會開啟相符清單。" caption="Lens 在 12 筆已分析的追蹤記錄中有 1 筆找到電子郵件地址。" maxWidth="min(96%, 725px)" />

選擇 **View traces** 並開啟相符項目。紅色的信號標籤與員工的訊息會一起出現。閱讀訊息以檢查相符情形。「Where do I update my email address?」提到了電子郵件，但沒有分享電子郵件地址。如果 Lens 標示了這類請求，請[依範例調整信號](./signals.md#tune-from-traces)並檢查新的追蹤記錄。

<LensScreenshot src="/img/lens/expense-matched-trace.png" alt="開啟的費用追蹤記錄顯示紅色的 Email address in request 信號，位於員工包含 jamie@example.com 的訊息與助理的付款確認上方。" maxWidth="min(96%, 744px)" />

## 3. 在新請求上測試防護欄 {#3-create-and-test-the-guardrail}

相符情形看起來正確後，依名稱開啟 **Email address in request**。以閘道管理員身分選擇 **Export as guardrail**，然後選擇 **Approve and create**。複製 Lens 給您的名稱。

<LensScreenshot src="/img/lens/expense-export.png" alt="Create guardrail 對話框使用已儲存的 Email address in request 信號，並提供 Approve and create。" caption="建立防護欄後，它會保持關閉，直到您將它附加到請求。" maxWidth="min(94%, 448px)" />

在 **Guardrails > Test Playground** 中，選擇新的防護欄並試用這兩則訊息。

| 員工訊息 | 預期結果 |
| --- | --- |
| Has the reimbursement for jamie@example.com been paid? | 在費用助理的模型收到請求之前**封鎖**。 |
| Has expense report EXP-1042 been paid? | **通過**，讓助理可以查詢報告。 |

兩者都如預期運作時，使用您複製的名稱[將防護欄附加到費用助理的請求](../guardrails/decision_model.md#3-send-a-request)。

## 4. 找出接下來五件出錯的事 {#4-find-the-next-five-things-that-go-wrong}

繼續閱讀追蹤記錄。在一次執行中，一名員工提供給助理 **EXP-1042**，但查詢卻使用 **EXP-1402**。新增一個 **Wrong expense report** 信號，讓您可以找出有相同錯誤的其他執行。

其他追蹤記錄給 Finance 另外四件需要注意的事。有時查詢失敗兩次，或助理未經查核就回報付款。在較長的對話中，它會詢問員工已經提供的報告編號，或漏掉與 Finance 對話的請求。

<LensScreenshot src="/img/lens/expense-next-signals.png" alt="Signals 頁面顯示電子郵件檢查，以及另外五個信號，分別針對反覆查詢失敗、錯誤報告、未查核的付款、重複問題與漏掉的 Finance 轉交。" caption="每個信號都會開啟自己的一組相符追蹤記錄。" maxWidth="min(96%, 800px)" />

電子郵件防護欄可以在模型呼叫之前採取行動。若要抓到錯誤的報告編號，Lens 需要員工的請求與後續的工具呼叫。開啟那些相符項目、修復查詢，並檢查新的追蹤記錄，看看錯誤是否持續發生。
