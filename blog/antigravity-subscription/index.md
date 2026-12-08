---
slug: antigravity-subscription
title: "透過 LiteLLM 使用您的 Google Antigravity 訂閱"
date: 2026-12-08
authors: [ishaan]
description: "保留您的 Google Antigravity 訂閱，並在 LiteLLM Usage 與 Request Logs 中查看 Antigravity 請求與 token 用量。"
tags: [ai-gateway, spend-tracking, tutorial]
image: /img/antigravity-launch/antigravity-cover.png
hide_table_of_contents: true
custom_hero: true
---

import {AntigravityHero, LaunchBody} from './AntigravityHero';

<AntigravityHero />

<LaunchBody>

當 CLI 直接連接到 Google 時，平台團隊看不到開發人員使用了多少 Antigravity 請求或 token。將這些請求透過 LiteLLM 路由，即可在 **Usage** 中將 Antigravity 與其他工具並列查看，並在 **Request Logs** 中將個別請求追蹤到一把 LiteLLM 金鑰。Google 仍會管理訂閱計費與配額。

Antigravity 訂閱路由今天已在 LiteLLM main 上提供，並將隨即將推出的 LiteLLM 版本發佈。

</LaunchBody>

{/* truncate */}

<LaunchBody>

## 連接 Antigravity 並驗證請求 {#connect-antigravity-and-verify-a-request}

安裝 Lite CLI 與 Antigravity（`agy`）。您需要一個具有 Antigravity 訂閱的 Google 帳戶，以及執行支援此整合之版本的 HTTPS LiteLLM 閘道，並具備 CLI 登入與以資料庫為後盾的請求記錄。

### 1. 登入 LiteLLM {#1-sign-in-to-litellm}

將範例 URL 換成您的閘道 URL。執行該命令，然後登入 LiteLLM 並在瀏覽器中核准 CLI。

```bash
lite --base-url https://gateway.example.com login
```

![Lite CLI 等待瀏覽器核准，並確認登入成功](/img/antigravity-launch/lite-login.gif)

### 2. 保留您的 Google 訂閱 {#2-keep-your-google-subscription}

在 **Choose an AI tool** 中，選取 **Antigravity**，再選取 **Keep my Google subscription**。Lite 會啟動 `agy`。如果 Antigravity 要求您登入，請使用持有您訂閱的 Google 帳戶。

![Lite CLI 選取 Antigravity 與 Keep my Google subscription](/img/antigravity-launch/lite-picker.gif)

### 3. 在 Antigravity 中傳送提示詞 {#3-send-a-prompt-in-antigravity}

在 `agy` 中輸入 `Reply with exactly: ANTIGRAVITY-GUIDE-OK` 並按 Enter。在示範中，Antigravity 透過閘道回傳 `ANTIGRAVITY-GUIDE-OK`。

![Antigravity CLI 傳送提示詞並顯示回覆](/img/antigravity-launch/agy-prompt.gif)

### 4. 在 Usage 中找到 Antigravity {#4-find-antigravity-in-usage}

在 LiteLLM 儀表板開啟 **Usage**。在 **Top agents** 下，按一下 **Antigravity**，以查看它在所選日期範圍內的請求與 token 總數。請求數可能包含設定呼叫與模型生成。

![LiteLLM Usage 在 Top agents 中顯示 Antigravity，並開啟其活動](/img/antigravity-launch/usage-top-agents.gif)

### 5. 在 Request Logs 中開啟請求 {#5-open-the-request-in-request-logs}

開啟 **Logs** → **Request Logs**。依其 **Time** 與 **Key Alias** 找到該生成，然後按一下其 **Session ID**。示範列顯示 **Dec 8, 05:52:02 UTC** 與 CLI 核發的別名 `cli-session-antigravity-step-guide-1c0bb51d`。詳細資料顯示 Antigravity User-Agent 與 **Metrics**：10,477 個 token，LiteLLM 成本為 $0。

![LiteLLM 從 Request Logs 開啟 Antigravity 生成，並顯示其 Metrics](/img/antigravity-launch/request-log-metrics.gif)

## 與其他工具並列查看用量 {#read-usage-alongside-other-tools}

這兩次登入用途不同。LiteLLM 驗證閘道請求，並將它歸屬至 LiteLLM 金鑰。Google Code Assist 接收開發人員的 Google 憑證，並套用其訂閱配額。LiteLLM 金鑰永遠不會傳給 Google。

預設情況下，即使 LiteLLM 記錄了 token 用量，訂閱請求仍會顯示 $0 支出。如果您啟用 `litellm_settings.price_subscriptions_at_api_rates` 且模型定價可用，LiteLLM 會記錄 Gemini API 費率估算值。該估算值不反映您的 Google 帳單。

如果您的團隊想要改用隨用隨付 Gemini 計費，請在 Antigravity 設定選擇器中選取 **Route through LiteLLM**。該模式使用在閘道上設定的 Gemini 模型，而不是您的 Google 訂閱。

如需完整的設定與登入詳細資料，請參閱 [Antigravity 訂閱指南](/docs/integrations/antigravity_subscription)。

</LaunchBody>
