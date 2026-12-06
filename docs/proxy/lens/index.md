---
slug: /proxy/lens
title: LiteLLM Lens
description: 瞭解您的公司如何使用 AI。從團隊追蹤支出到工作類型或工作階段，並將您在追蹤中發現的模式轉化為閘道防護欄。
image: /img/lens/company-usage-demo.png
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# LiteLLM Lens {#litellm-lens}

:::info Beta
Lens 目前為 [Beta](../../development_stages.md#beta)。
:::

瞭解團隊如何使用 AI，以及經費用到哪裡。請從公司支出開始，深入其背後的工作，並開啟能說明它的工作階段。[探索 AI 用量與效率](./company-usage.md)

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="公司儀表板顯示每日 AI 支出、依工作類型劃分的明細，以及各團隊的用量。" maxWidth="min(94%, 960px)" />

<span id="feature-guides" />

## AI 用量與效率 {#how-lens-works}

在新的工作區中，管理員請選擇 **I want to understand how my company uses AI.**。若要查看您的第一個程式碼工作階段，請[連接程式碼代理程式](./coding-agents.md)、執行一項任務，然後開啟 **Traces**。

**[追蹤支出到工作](./company-usage.md)。**在 **Overview** 中，請選擇一個團隊或人員。請使用 **Work** 依費用比較活動，然後開啟一個類別以查看其追蹤。

**[探索洞察中的節省金額](./insights.md)。**查看一項變更可以節省多少，並檢查估算背後的工作階段。

**[將重複的工作流程變成技能](./potential-skills.md)。**查看人們在各工作階段中重複的步驟，並下載團隊可以重複使用的技能。

**[從訊號建立防護欄](./signal-to-guardrail.md)。**在已記錄的追蹤中找出一個行為、檢查相符項目，然後用同一個問題篩選閘道中的新請求。

## 開始使用 {#get-started}

**[將 Lens 連接至您的閘道](./deployment/litellm.md)**，即可使用您現有的 LiteLLM 權限，查看依使用者與團隊劃分的支出。閘道管理員還能將追蹤訊號轉化為防護欄。

<span id="try-lens-locally" />

若要先以範例工作階段試用 Lens，請依照[獨立 Docker 快速入門](./deployment/local.md)操作，並開啟 **Demo data**。

## 正在開發代理程式？ {#working-on-an-agent}

請選擇 **I want to improve agents I’m building.**，以檢查執行、調查失敗，並對照已儲存的範例測試變更。[代理程式開發指南](./agent-development.md)

## 變更工作區 {#change-workspaces}

已升級且具備現有追蹤或設定的安裝，會在代理程式開發中開啟。管理員可以開啟 **Settings > Workspace experience > Run analysis for**，選擇 **Company usage only**、**Agent development only** 或 **Both experiences**，再選取 **Save changes**。Lens 只會執行您啟用的分析。兩者皆啟用時，每個人在相同設定中選擇 **My view**。
