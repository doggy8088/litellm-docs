---
slug: ai-tool-budgets
title: "用 LiteLLM 為您的 AI 工具統整一個預算"
date: 2026-12-01T09:00:00-08:00
authors: [ishaan]
description: "為 Claude Code、GitHub Copilot 與 Antigravity 設定一個共用預算。透過 LiteLLM 為團隊成員設定額度、追蹤用量並執行限額。"
tags: [ai-gateway, spend-tracking, teams]
hide_table_of_contents: true
custom_hero: true
image: /img/ai-tool-budgets/hero.png
---

import ToolBudgetsHero, {ProductScreenshot} from './ToolBudgetsHero';
import {PostByline} from '@theme/BlogPostPage';
import styles from './launch.module.css';

<ToolBudgetsHero />
<PostByline horizontal className={styles.byline} />

為您的團隊在 Claude Code、GitHub Copilot 與 Antigravity 之間設定一個共用預算。將它們的模型請求經由 LiteLLM AI Gateway 路由，設定團隊額度，並追蹤每位成員與每個工具的用量。

:::note 版本供應情形
本篇文章中的各工具限額與用量檢視展示的是未曾發布的預覽，且在任何 LiteLLM 版本中皆無法使用。您仍可為團隊或團隊成員設定一個整體預算。[預算指南](/docs/proxy/budgets)與[團隊成員預算](/docs/proxy/team_member_budgets)僅涵蓋該設定，不包含各工具限額。
:::

{/* truncate */}

## 寫給支援多種程式設計工具的平台管理員 {#for-platform-admins-who-support-several-coding-tools}

您的工程師可以選擇不同的用戶端，而您則在一個團隊預算下管理他們的閘道支出。為成員設定一個整體額度，以限制該成員跨工具的合計用量。

此處的 AI 工具是指用戶端應用程式。LiteLLM 會從請求的 `User-Agent` 標頭識別它。目錄包括 Claude Desktop、Claude Code、Cursor、GitHub Copilot、Codex、OpenCode、Antigravity 與 Gemini CLI，以及已記錄的自訂用戶端產品。

## 1. 為團隊設定預算 {#1-set-a-budget-for-the-team}

開啟 **Teams**、選取您的團隊，然後前往 **Settings → Edit Settings**。輸入 **Max Budget (USD)**、選擇 **Reset Budget**，再選取 **Save Changes**。將重設保留為 **Never resets** 即可使用累計額度，或選擇一個重設週期。

在此範例中，為 Engineering 設定 **$500 預算**。計入 Engineering 的請求會跨工具消耗該額度。在此範例中，請勿設定共用團隊工具上限。

開啟 **Overview → Budget Status → Per AI tool limits** 查看各工具的用量。在下方的示範中，Claude Code 佔 $120、GitHub Copilot 佔 $90、Antigravity 佔 $56。團隊已使用 **$266（共 $500）**，剩餘 $234。

<ProductScreenshot src="/img/ai-tool-budgets/shared-budget-xnapper.png" alt="Engineering 已在 Claude Code、GitHub Copilot 與 Antigravity 之間使用共用預算 $500 中的 $266">
示範資料。三個程式設計工具共用 Engineering 的 $500 預算。
</ProductScreenshot>

## 2. 為團隊成員設定各工具預算 {#2-set-a-budget-per-tool-for-a-team-member}

身為團隊管理員，請開啟團隊的 **Members** 分頁，選取 Alex 的 **AI tools** 儲存格或使用該成員的編輯動作。在 **Edit Member → Per AI tool limits** 下，為 Claude Code 選擇 **Set limit** 或 **Edit limit**。

在 **Limit (USD)** 中輸入 **$60**、選擇 **Reset period**，再選取該列的 **Save** 按鈕。GitHub Copilot 請以 **$50**、Antigravity 以 **$40** 重複操作。選擇 **Never** 即可使用累計工具額度，或選擇每日、每週或每月重設。

這些限額適用於 Alex 在 Engineering 內使用各工具的情形。團隊的 $500 預算與 Alex 整體 $150 額度仍然適用。

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Alex 的成員編輯器顯示 Claude Code 工具限額正改為 $60，旁邊還有 GitHub Copilot 與 Antigravity 的限額">
示範資料。將 Alex 的 Claude Code 限額設為 $60 並儲存該工具列。
</ProductScreenshot>

## 3. 查看成員各工具預算的支出情形 {#3-see-a-members-spend-against-each-tool-budget}

使用歸屬於 Engineering 與 Alex 的金鑰，透過 LiteLLM 傳送流量。重新開啟 Alex 的 **AI tools** 明細，比較各工具的支出與限額。在此範例中，Alex 的 Claude Code 已使用 **$42（共 $60）**、GitHub Copilot 已使用 **$41（共 $50）**、Antigravity 已使用 **$30（共 $40）**。

<ProductScreenshot src="/img/ai-tool-budgets/member-usage-xnapper.png" alt="Alex 的各工具明細顯示 Claude Code 為 $42（共 $60）、GitHub Copilot 為 $41（共 $50）、Antigravity 為 $30（共 $40）">
示範資料。每一列顯示該成員使用一個工具的用量與預算。
</ProductScreenshot>

在 GitHub Copilot 列上選擇 **View usage** 以開啟其 Usage 明細。LiteLLM 會保留 **Engineering** 團隊與 **Alex** 成員篩選條件，讓您可以檢查 Copilot 的 **$41** 支出、請求與 token。

使用成員明細比較支出與限額，並開啟 Usage 檢查工具支出背後的請求。比較總計時，請將 Usage 日期與工具的預算週期對齊。

<ProductScreenshot src="/img/ai-tool-budgets/usage-xnapper.png" alt="已篩選為 Engineering 與 Alex 的 GitHub Copilot Usage 顯示 $41 支出、請求、token 與每日活動">
示範資料。在已設定團隊與成員篩選條件的情況下，檢查 Alex 的 GitHub Copilot 用量。
</ProductScreenshot>

## 4. 執行成員的工具預算 {#4-enforce-the-members-tool-budget}

一旦 Alex 已記錄的支出達到 GitHub Copilot 額度 **$50 中的 $50**，LiteLLM 就會拒絕 Alex 在 Engineering 內的新 Copilot 請求。該列會顯示 **At limit** 與全滿的紅色量表。如果請求通過其餘工具、成員與團隊預算檢查，Alex 仍可繼續使用 Claude Code 與 Antigravity。

<ProductScreenshot src="/img/ai-tool-budgets/enforcement-xnapper.png" alt="Alex 的 GitHub Copilot 列在 $50（共 $50）時顯示 At limit，而 Claude Code 與 Antigravity 仍有剩餘預算">
示範資料。Copilot 已達限額；另外兩個工具仍有剩餘額度。
</ProductScreenshot>

在此範例中，Alex 已花費 **$122（共 $150）**，Engineering 已花費 **$275（共 $500）**。Copilot 限額會在任一整體預算用完之前擋下請求。已在傳輸中的請求仍可能使支出超出上限，而儀表板可能落後於支出更新。

若要使用目前可用的整體團隊與成員預算，請先閱讀[團隊成員預算](/docs/proxy/team_member_budgets)與[團隊預算設定](/docs/proxy/team_budgets)。
