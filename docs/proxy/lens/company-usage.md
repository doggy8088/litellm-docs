---
title: AI 使用情形與效率
description: 從公司總覽開始，沿著團隊、工作類型、模型與個別工作階段，追蹤 AI 支出。
slug: /proxy/lens/company-usage
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# AI 使用情形與效率 {#company-usage}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

**我的團隊在哪方面花費最多？**跟著一個團隊，從其總支出一路追蹤到個別工作階段。開啟 **Demo data**，用範例流量試試這個做法。

## 1. 選擇要探索誰的使用情形 {#1-choose-whose-usage-to-explore}

在 **Executive** 檢視中開啟 **Overview**。儀表板一開始顯示過去 7 天，並呈現已記錄的支出、工作階段、token 與快取輸入占比。使用日期選擇器變更期間。閘道管理員與管理員檢視者可以開啟 **All users**，選擇團隊或人員。其他使用者只能看到自己的使用情形。

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="公司 Overview 顯示已記錄的支出、依團隊區分的使用情形，以及背後的工作類型，已開啟 Demo data。" maxWidth="min(100%, 960px)" />

若要查看您自己的數字，請關閉 **Demo data**，並 [將 Lens 連接到您的閘道](./deployment/litellm.md)。**Overview** 會列出最近的 traces，直到管理員選取 **Set up models** 並選擇四個分析模型為止。在此之前，**Work**、**Insights** 與 **Potential Skills** 會保持鎖定。若要記錄程式撰寫工作階段，請依照 [Codex](./coding-agents.md#codex)、[Claude Code](./coding-agents.md#claude-code) 或 [OpenCode](./coding-agents.md#opencode) 的設定步驟操作。

## 2. 找出支出背後的工作 {#2-find-the-work-behind-the-spend}

開啟 **Work**，選擇 **Work type** 與 **Spend**。各列會依所選的量測排序，最大者排在最前面。切換到 **Tokens** 或 **Sessions**，查看同一類別是否也占了大部分使用量。選擇 **Model** 比較各模型。

例如，一個團隊可能在技術文件上花費最多，但執行的分類工作階段卻更多。[查看工作細分並選擇類別](./work.md)

## 3. 開啟工作階段 {#3-open-the-sessions}

選擇一種工作類型，開啟其對應的 **Traces**。Lens 會保留相同的團隊與日期範圍。開啟一個工作階段，檢查其訊息、模型呼叫、工具呼叫與已記錄的成本。針對某個特別昂貴的工作階段，**Overview > Highest-spend sessions** 可以直接開啟它。[閱讀追蹤記錄](./traces.md#inspect-a-run)

[洞察](./insights.md)會列出所選範圍與期間的預估節省金額。展開一項建議，選擇 **View supporting traces**，查看哪些工作階段促成了這項預估。

若要重複使用跨工作階段反覆出現的工作流程，請在[潛在技能](./potential-skills.md)中查看建議的技能及其佐證追蹤。

若要追蹤跨工作階段反覆出現的行為，請開啟 [Signals](./signals.md)，在某個信號旁選擇 **View traces**。管理員可以 [將決策信號轉為防護欄](./signal-to-guardrail.md)
