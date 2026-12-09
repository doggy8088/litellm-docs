---
title: 工作細分
description: 依支出、token 或工作階段比較工作類型與模型。開啟一個類別，查看背後的工作階段。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 工作細分 {#work-breakdown}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

在 **Executive** 檢視中，開啟 **Work**。選擇 **Work type** 與 **Spend**，查看所選使用者或團隊中哪些活動成本最高。切換到 **Sessions**，查看人們最常進行哪些活動

<LensScreenshot src="/img/lens/company-work-demo.png" alt="在開啟 Demo data 的 Work 細分中，程式碼審查占 32 個工作階段支出的 31.4%。偵錯的工作階段較多，占比則較小。" maxWidth="min(100%, 960px)" />

選擇一種工作類型，開啟其 [追蹤記錄](./traces.md#inspect-a-run)。日期範圍與使用者或團隊的選擇會沿用。若要比較模型，請選擇 **Model**，並依 **Spend**、**Tokens** 或 **Sessions** 排序

若要使用這些工作類型路由未來的請求，請[從您的流量建立 autorouter](./autorouter.md)。

## 選擇工作類別 {#choose-work-categories}

**Work** 在分析模型設定完成之前會保持鎖定。工作區管理員可以開啟 **Settings > Analysis models > Configure models**，選擇四個模型角色並儲存。Lens 會用 **Decision model** 依工作類型為工作階段分類

工作區管理員可以在 **Work** 中選取 **Edit categories**，開啟或關閉某個類別，或輸入 **New category** 後選擇 **Add**。選擇 **Save categories**。Lens 會將超出已啟用類別範圍的工作歸為 **Other**
