---
title: 機會
description: 查看團隊或使用者可以在哪些地方減少支出、Lens 如何估算節省金額，以及哪些已記錄的工作階段支持每項建議。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 機會 {#opportunities}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

開啟 **Opportunities**。Lens 會依所選人員與日期範圍的預估節省金額，為建議排序。展開一項建議，查看 Lens 如何為它定價，以及哪些團隊占了這項預估

<LensScreenshot src="/img/lens/company-opportunities-demo.png" alt="Demo data 中的一次較便宜模型試用，在 527 個工作階段中預估可節省 $11,957.64，並依團隊細分，附有查看支持追蹤記錄的按鈕。" maxWidth="min(100%, 960px)" />

## 檢查變更是否值得執行 {#check-whether-a-change-is-worth-making}

在本範例中，最大的機會是試用較便宜的模型。Lens 將 527 個工作階段的 token 重新計價，預估可節省約 $11,958。選擇 **View supporting traces**，挑選幾項具代表性的任務，在建議的模型上試試看。在變更代理程式的模型之前，請確認答案是否仍符合您的需求

**Potential savings** 會考量重疊情形。當同一筆支出符合多項建議時，Lens 只會將該筆支出的最大預估值計入一次

## 會出現哪些建議？ {#which-suggestions-appear}

當 Lens 掌握每項預估所需的使用情形與定價時，可以從已記錄的流量中標示計費失敗、重複的未快取指示，以及龐大的工具結果。已設定的分析模型還能找出可批次執行的離線工作，以及值得在較便宜模型上試試的例行工作

對於 **Fetch large tool results in smaller pages**，請查看代理程式實際使用了多少工具回應內容。如果第一頁就能回答問題，請只在需要時才擷取下一頁。擷取每一頁會降低預估的節省金額
