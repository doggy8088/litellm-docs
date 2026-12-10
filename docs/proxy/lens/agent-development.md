---
title: Developer 檢視
description: 在 Lens Developer 檢視中，檢查代理程式執行、以信號標記執行，並以已儲存的追蹤記錄測試變更。
slug: /proxy/lens/agent-development
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Developer 檢視 {#developer-view}

{/* keep-version-note: This overview links existing Lens features that ship independently of the LiteLLM gateway. */}

在頂部列選取 **Developer**，然後開啟 **Traces**。在下拉選單中選擇一個代理程式，然後開啟一次執行。查看訊息、工具呼叫、延遲與成本，了解發生了什麼事。如果清單是空的，請開啟 **Demo data** 探索範例，或 [傳送您的第一筆追蹤記錄](./first-trace.md)。

<LensScreenshot src="/img/lens/traces-demo.png" alt="Thread 檢視中擷取的支援對話，並有 Steps 可供詳細檢查。" caption="已開啟 Demo data 的支援代理程式執行。" maxWidth="min(94%, 800px)" />

所有有權存取 Lens 的人都能看到 **Traces** 與 **Agents**。**Signals**、**Datasets**、**Evals** 與 **Model optimizations** 需要 proxy 管理員或管理員檢視者角色，變更它們則需要 proxy 管理員。它們只有在 [**Run analysis for**](./index.md#background-analysis) 設定為 **Agent development only** 或 **Both experiences** 時才會儲存與執行。 **Prompt Management** 也需要 proxy 管理員或管理員檢視者角色（編輯與發佈需要 proxy 管理員），且在任何背景分析模式下都能運作。

## 標記要查看的執行 {#flag-the-runs-to-look-at}

開啟 **Signals**，選擇 **Configure alerts**。規則會標記超過某個持續時間、或有模型呼叫失敗的執行。模型信號會檢查擷取的內容是否符合您描述的條件，例如提示詞注入。開啟一個相符項目，選擇 **Open trace**，查看其背後的執行。[設定您的第一個警示](./alerts.md#set-up-your-first-alert)

## 測試修正 {#test-a-fix}

將具代表性的一次執行儲存到 [資料集](./datasets.md)，加入您預期的回應，然後在變更提示、工具或模型後 [執行評估](./evals.md)。

| 您想… | 開啟 |
| --- | --- |
| 找出一次緩慢的請求把時間花在哪裡 | [Traces](./traces.md#check-request-timings) |
| 將相符的執行傳送至 Slack 頻道 | [Slack 通知](./slack.md) |
| 在不重新部署的情況下版本管理與發佈提示詞 | [提示詞管理](./prompt-management.md) |
| 比較各模型間的品質、成本與延遲 | [模型最佳化](./model-optimizations.md) |
