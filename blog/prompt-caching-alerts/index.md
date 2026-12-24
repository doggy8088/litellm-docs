---
slug: prompt-caching-alerts
title: "LiteLLM 中的提示快取警示"
date: 2026-11-30T09:00:00-08:00
authors: [ishaan]
description: "在 LiteLLM AI Gateway 中找出各模型偏低的提示快取命中率。檢視每日趨勢與可用金鑰，調查未快取輸入的花費。"
tags: [ai-gateway, observability, spend-tracking]
hide_table_of_contents: true
custom_hero: true
image: /img/prompt-caching-alerts/hero.png
---

import PromptCachingHero, {ProductScreenshot} from './PromptCachingHero';
import {PostByline} from '@theme/BlogPostPage';
import styles from './launch.module.css';

<PromptCachingHero />
<PostByline horizontal className={styles.byline} />

您的代理程式可以持續回傳答案，而您卻要為重複處理其共用提示前置內容付費。在多個模型中，健康的整體平均值可能掩蓋了某個快取重用率偏低的部署。

LiteLLM 的 **Prompt Caching Alerts** 會在使用量頁面呈現模型快取命中率、每日趨勢與低快取警告。開啟被標示的模型，檢視其記錄的使用量與可用的虛擬金鑰，再確認您的提供者的快取需求。

:::note 發布資訊
儀表板首次隨 [LiteLLM 1.114.0 版本](/release_notes/v1.114.0/v1-114-0) 推出。<SinceVersion v="1.114.2" /> 在 proxy 上設定 `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true`，即可看到 Prompt Caching 分頁與 Overview 上的低快取命中橫幅。旗標關閉時，即使設定了 `general_settings.prompt_cache_alerts: true`，proxy 也會略過註冊警示回呼。
:::

{/* truncate */}

## 適用對象 {#who-is-this-for}

在多個模型與提供者上營運 LiteLLM AI Gateway 的 AI 平台團隊。如果您維護的代理程式使用共用的系統提示或工具定義，請使用這個檢視來檢查其快取重用率。

## 問題 {#the-problem}

您發布新的提示範本、將代理程式移至另一個模型，或在共用前置內容之前加入動態上下文。請求仍然成功，但快取重用率可能下降，而未快取的輸入量卻上升。

請用個別回應來偵錯請求。若要比較某個模型在兩週流量中的表現，您需要一個能呈現其快取讀取占比隨時間變化的檢視。

在下方的示範中，`document-agent` 自開始活躍的前幾天起重用率就偏低。`support-agent` 的每日快取占比則從 82% 下降到 14%。它在所選期間的平均值為 48.1%，但後半段的命中率比前半段低 65.7 個百分點。請檢查該模型的呼叫端來調查這項變化。

<ProductScreenshot src="/img/prompt-caching-alerts/overview-xnapper.png" alt="提示快取分頁，顯示低命中率模型、新上線的模型、衰退情形與每日快取趨勢">
實際的 LiteLLM 元件，搭配 14 天的合成使用量。模型別名與金額皆為範例。以 Xnapper 框住呈現。
</ProductScreenshot>

## 使用 LiteLLM AI Gateway 找出快取衰退 {#use-litellm-ai-gateway-to-find-cache-regressions}

### 開啟使用量並選擇日期範圍 {#open-usage-and-choose-a-date-range}

從 **Usage → Overview** 開始。警告清單列出低於低快取門檻或命中率下降的模型。選擇 **Open Prompt Caching** 來比較它們。

**Prompt Caching** 分頁會顯示快取輸入占比、被標示的模型、未快取的提示 token，以及預估錯失的節省金額。請在模型群組與模型之間切換，以符合您營運閘道時使用的檢視。

命中率是指**快取讀取的輸入 token 除以提示 token 總數**。一個模型若在 100 萬個提示 token 中有 80 萬個快取輸入 token，命中率就是 80%。這是依 token 加權的量測，而非有任何快取命中的請求占比。

### 設定門檻並比較模型 {#set-a-threshold-and-compare-models}

低快取門檻預設為 **20%**。請拖曳模型圖表上的門檻控制項，或選擇分頁上方提供的預設值。圖表顏色、警告標籤與被標示數量會一起更新。門檻僅適用於目前的頁面工作階段，重新載入後會重設。

使用 **Flagged** 來縮小表格範圍，再比較每日趨勢。當快取讀取占比在所選資料區間的前半段與後半段之間下降至少 **20 個百分點**，且兩個半段都有使用量時，LiteLLM 就會將其標示為衰退。即使整體命中率高於低快取門檻，衰退仍可能維持標示狀態。

**New** 指的是在所選使用量區間接近尾聲時才首次活躍的模型，並不代表提供者發布了新模型。

<ProductScreenshot src="/img/prompt-caching-alerts/threshold-xnapper.png" alt="將低快取門檻提高到 40% 後的相同提示快取圖表">
門檻為 40% 時，示範中命中率 35% 的 `code-review` 模型會低於門檻。命中率 48.1% 的 `support-agent` 則因衰退而維持標示。
</ProductScreenshot>

### 檢查模型及其呼叫端 {#inspect-a-model-and-its-callers}

選擇模型長條、警告標籤、表格列或 **Inspect**。彈出視窗會顯示快取讀取占比、快取寫入 token、請求數量，以及依未快取輸入量排序的可用虛擬金鑰。

<ProductScreenshot src="/img/prompt-caching-alerts/inspect-xnapper.png" alt="模型彈出視窗，顯示記錄的快取使用量、可用虛擬金鑰別名，以及提示快取設定文件的連結">
變更應用程式或部署前，請先檢查同一個示範模型。每日 API 會將可用金鑰明細限制為花費最高的金鑰，因此這並非完整的呼叫端清單。
</ProductScreenshot>

請使用金鑰別名找出應用程式負責人。檢查應用程式是否重用穩定的前置內容、是否符合提供者的最低輸入長度，以及是否為其模型使用了正確的快取設定。彈出視窗連結到[提示快取設定文件](/docs/completion/prompt_caching)。

變更後，請回到同一個模型，檢查後續的每日使用量。在流量足以反映您工作負載的期間內，比較快取讀取占比與未快取 token 量。

## 結合背景解讀數字 {#read-the-numbers-in-context}

這些是根據所選範圍內記錄的每日使用量所發出的儀表板警告。此功能不會傳送 Slack 或電子郵件通知。LiteLLM 需要已記錄的快取 token 指標才能顯示分析結果；缺少提供者指標可能會限制您看到的內容。

預估錯失的節省金額採用閘道觀察到的混合淨快取節省率。請用它來排定調查優先順序。它不是報價，也不保證每個未快取的 token 都能被快取。

## 重點摘要 {#key-takeaways}

- 請按模型比較快取讀取占比，不要只依賴整體平均值。
- 檢視低快取模型與衰退情形，再檢查可用的呼叫端。
- 變更應用程式或部署前，請先確認提供者的需求。

## 常見問題 {#faq}

### 低命中率能證明快取設定錯誤嗎？ {#does-a-low-hit-rate-prove-caching-is-misconfigured}

不能。提示過短、前置內容變動、流量模式與提供者需求都可能影響重用率。這個分頁顯示的是量測到的使用量，不會檢查部署設定或診斷根本原因。

### 這些警示會變更請求或啟用快取嗎？ {#do-these-alerts-change-requests-or-enable-caching}

這個分頁協助您調查記錄的使用量。它不會變更路由、新增快取指示或修改請求。

### 這需要 LiteLLM Enterprise 嗎？ {#does-this-require-litellm-enterprise}

這個分頁沒有額外的 Enterprise 授權需求。既有的閘道權限決定了您能看到的使用量。升級前請先查看上方的發布資訊。

## 從發生變化的模型開始 {#start-with-a-model-that-changed}

請將下一次提示或模型發布當作檢查點。比較變更前後的快取讀取占比與未快取輸入量。

如需協助營運您的正式環境 AI Gateway，請[聯絡 LiteLLM 團隊](https://www.litellm.ai/contact)。

## 推薦閱讀 {#recommended-reading}

- [提示快取與提供者需求](/docs/completion/prompt_caching)
- [自動快取控制注入](/docs/tutorials/prompt_caching)
- [LiteLLM AI Gateway 中的花費追蹤](/docs/proxy/cost_tracking)
