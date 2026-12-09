---
title: 潛在技能
description: 找出人們在各代理程式工作階段中重複的工作流程、檢查背後的追蹤，並下載團隊可以重複使用的技能。
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# 潛在技能 {#potential-skills}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

當業務與客戶成功團隊都要為客戶電話做準備時，他們的代理程式可能會花費 token 尋找相同的待處理票證與用量報告。Lens 會尋找跨工作階段重複出現的指示，並起草一份 `SKILL.md`，讓下一個人可以重複使用這些步驟。

## 尋找並檢查技能 {#find-and-review-a-skill}

請在 Executive 檢視中開啟 **Potential Skills** 並選擇一個日期（UTC）。Lens 會查看過去七天的追蹤。如果您可以查看全組織的用量，請選擇 **Everyone** 以跨團隊查看，或將搜尋範圍縮小到某個團隊或人員。

在 **Supporting traces** 下，請選擇 **View trace** 閱讀原始請求。請開啟 **Preview SKILL.md**，確認建議的步驟與人們的要求相符。30 天預估會顯示，如果載入技能取代了每次重複的說明，token 用量可能如何變化。

<LensScreenshot src="/img/lens/potential-skills-demo.png" alt="Lens 建議 Prepare a customer call brief。佐證追蹤會先詢問待處理的阻礙，再詢問七天用量。" caption="範例資料。Lens 在三個團隊的 12 筆追蹤中發現了電話準備工作流程。" maxWidth="min(94%, 960px)" />

如果此分頁已鎖定，工作區管理員可以開啟 **Overview** 並選擇 **Set up models**。如果 Lens 顯示 **No skill suggested for this day**，請嘗試其他日期或對象。

## 使用技能 {#use-the-skill}

請選擇 **Download SKILL.md**。如果是 Codex，請將檔案儲存在存放庫中的 `.agents/skills/` 下，放在與檔案 `name` 欄位相符的資料夾中。上述範例應放在 `.agents/skills/customer-call-prep/SKILL.md`。

請在該存放庫中開啟新的 Codex 工作階段並輸入 `$` 以選擇技能。請詢問“Prepare a brief for my next customer call”，並確認摘要會先列出待處理的阻礙，再列出用量數字。[Codex skills guide](https://developers.openai.com/codex/skills/)
