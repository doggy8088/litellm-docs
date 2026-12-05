---
title: 代理程式開發
description: 在 Lens 代理程式開發工作區中，檢查代理程式執行、調查反覆出現的問題，並以已儲存的追蹤記錄測試變更。
slug: /proxy/lens/agent-development
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 代理程式開發 {#agent-development}

{/* keep-version-note: This overview links existing Lens features that ship independently of the LiteLLM gateway. */}

開啟 **Traces**，選擇一個代理程式，然後開啟一次執行。查看訊息、工具呼叫、延遲與成本，了解發生了什麼事。如果清單是空的，請開啟 **Demo data** 探索範例，或 [傳送您的第一筆追蹤記錄](./first-trace.md)。

## 調查失敗 {#investigate-a-failure}

[執行調查](./investigations.md)，找出反覆出現的問題。開啟一則 [發現](./findings.md)，查看它發生的頻率、建議的修正方式，以及支持它的追蹤記錄。

<LensScreenshot src="/img/lens/findings-demo.png" alt="一則 Lens 發現顯示重複的訂單查詢、建議的修正方式，以及受影響的執行。" caption="已開啟 Demo data 的代理程式發現。" maxWidth="min(94%, 800px)" />

## 測試修正 {#test-a-fix}

將具代表性的一次執行儲存到 [資料集](./datasets.md)，加入您預期的回應，然後在變更提示、工具或模型後 [執行評估](./evals.md)。

| 您想… | 開啟 |
| --- | --- |
| 了解一次緩慢的請求 | [報告](./reports.mdx#trace-a-slow-developer-request) |
| 在執行失敗或變慢時收到通知 | [快訊](./alerts.md) |
| 比較各模型間的品質、成本與延遲 | [模型最佳化](./model-optimizations.md) |
