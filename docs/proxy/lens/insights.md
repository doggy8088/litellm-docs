---
title: 洞察
description: 查看團隊或使用者可以在哪些地方減少支出、Lens 如何估算節省金額，以及哪些已記錄的工作階段支持每項建議。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 洞察 {#insights}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

在 Executive 檢視中，請開啟 **Insights**。Lens 會依所選人員與日期範圍的預估節省金額，為建議排序。展開一項建議，查看 Lens 如何定價，以及哪些團隊促成了這項預估。

<LensScreenshot src="/img/lens/company-insights-demo.png" alt="Insights 在示範資料中依潛在節省金額排序。展開的建議會依團隊顯示預估金額，並附上佐證追蹤的連結。" maxWidth="min(94%, 960px)" />

## 判斷一項變更是否值得做 {#check-whether-a-change-is-worth-making}

在此範例中，Lens 預估改用較便宜的模型可在 92 筆追蹤中節省 $2,670。請選擇 **View supporting traces**，挑選幾個具代表性的任務，在建議的模型上試試看。請先確認答案仍符合您的需求，再變更代理程式的模型。

**Estimated savings** 會考量重疊情形。當同一筆支出符合多項建議時，Lens 只會將該筆支出的最大預估計入一次。

## 會出現哪些建議？ {#which-suggestions-appear}

**Insights** 會保持鎖定，直到工作區管理員在 **Settings > Analysis models** 中設定四個分析模型為止。Lens 會在掌握每項預估所需的用量與定價時，從已記錄的流量中標示計費失敗、重複出現的未快取指示，以及龐大的工具結果。分析模型還可以識別適合批次執行的離線工作，以及值得改用較便宜模型嘗試的例行工作

針對 **Fetch large tool results in smaller pages**，請查看代理程式實際使用了多少工具回應。如果第一頁就能回答問題，請只在需要時才擷取下一頁。擷取每一頁會降低預估的節省金額
