---
title: 工作細分
description: 依支出、token 或工作階段比較工作類型與模型。開啟一個類別，查看背後的工作階段。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 工作細分 {#work-breakdown}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

開啟 **Work**。選擇 **Work type** 與 **Spend**，查看所選使用者或團隊中哪些活動成本最高。切換到 **Sessions**，查看人們最常進行哪些活動

<LensScreenshot src="/img/lens/company-work-demo.png" alt="在範例團隊中，技術文件占支出的 38.1%。分類與標籤的工作階段較多。" maxWidth="min(100%, 960px)" />

選擇一種工作類型，開啟其 [追蹤記錄](./traces.md#inspect-a-run)。日期範圍與使用者或團隊的選擇會沿用。若要比較模型，請選擇 **Model**，並依 **Spend**、**Tokens** 或 **Sessions** 排序

## 選擇工作類別 {#choose-work-categories}

工作區管理員可以開啟 **Configure models**，選擇一個輕量分析模型，然後選擇 **Save model**。Lens 會用它依工作類型為工作階段分類。**Model** 細分使用已記錄的使用情形，在您設定分析模型之前就能運作

在 **Work > Edit categories** 中，開啟或關閉某個類別，或輸入 **New category** 後選擇 **Add**。選擇 **Save categories**。Lens 會將超出已啟用類別範圍的工作歸為 **Other**
