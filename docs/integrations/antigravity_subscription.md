---
title: "Antigravity：Google 訂閱"
description: 以您的 Google 訂閱將 Antigravity CLI 連接到 LiteLLM、執行提示詞，並檢視歸屬至您 LiteLLM 金鑰的 token 用量。
---

# 將您的 Google 訂閱與 Antigravity 搭配使用 {#use-your-google-subscription-with-antigravity}

<SinceVersion v="1.114.0" />

透過 LiteLLM 執行 Antigravity 提示詞，並在 **Logs** 中查看其 token 用量。Google Code Assist 會在您的 Google 訂閱下服務該請求。LiteLLM 會將用量歸屬至您的 LiteLLM 金鑰。

## 先決條件 {#prerequisites}

安裝 Antigravity（`agy`）與 [Lite CLI](../proxy/management_cli.md#quick-start)。您需要一個具有 Antigravity 訂閱的 Google 帳戶，以及支援 Antigravity 訂閱的 HTTPS LiteLLM 閘道，並具備 [CLI 登入](../proxy/cli_sso.md)與以資料庫為後盾的請求記錄。沒有需要啟用的訂閱旗標。

## 1. 登入 LiteLLM {#1-sign-in-to-litellm}

以您的閘道 URL 取代範例：

```bash
lite --base-url https://gateway.example.com login
```

完成瀏覽器登入。終端機會顯示 **Choose an AI tool**。

## 2. 將 Antigravity 連接到您的訂閱 {#2-connect-antigravity-to-your-subscription}

在工具選擇器中，選取 **Antigravity**，再選取 **Keep my Google subscription**。Lite 會啟動 `agy`。如果 Antigravity 要求您登入，請使用持有您訂閱的 Google 帳戶。

![Lite CLI 工具選擇器選取 Antigravity，再選取 Keep my Google subscription。](/img/antigravity/lite-subscription.gif)

## 3. 傳送提示詞 {#3-send-a-prompt}

在 Antigravity 中貼上此提示詞：

```text
Reply with ANTIGRAVITY-OK.
```

Antigravity 會在終端機中顯示模型的回覆。

## 4. 在 Logs 中檢視結果 {#4-view-the-result-in-logs}

在 LiteLLM 儀表板開啟 **Logs**，並選取您提示詞的請求。開啟其詳細資料，以查看模型、token 數量與成本。該項目會歸屬至您的 LiteLLM 金鑰。

![Logs 頁面顯示一筆成功的 Antigravity 訂閱請求。](/img/antigravity/subscription-log.png)

![該請求的 Metrics 面板顯示 token 數量與預估成本。](/img/antigravity/subscription-metrics.png)

預設情況下，即使記錄了 token，訂閱請求仍會顯示 $0。螢幕截圖顯示的閘道已將 `litellm_settings.price_subscriptions_at_api_rates` 設為 `true`，在有定價可用時，它會回報 Gemini API 費率估算值。若要查看您剩餘的 Google 配額，請執行 `agy usage`。

## 後續步驟 {#next-steps}

如果 Lite 已儲存設定，請在新的 Bash 或 Zsh 終端機執行 `agy` 以重複使用。在執行中的訂閱工作階段期間，當已儲存 PKCE 登入的閘道金鑰接近到期時，Lite 會更新它。執行 `lite unconfigure antigravity` 可移除已儲存的路由。

Lite 預設會選取每日 Google Code Assist 主機。若要改用標準主機，請在啟動 Lite 前設定 `CLOUD_CODE_URL=https://cloudcode-pa.googleapis.com`。Lite 會在 `x-litellm-code-assist-upstream` 中傳送所選的主機名稱。閘道只接受標準與每日主機，如果標頭不存在，則使用標準主機。

本機轉送器會在 `x-litellm-api-key` 中傳送 LiteLLM 金鑰，並保留 Antigravity 的 Google `Authorization` 標頭。LiteLLM 會驗證 LiteLLM 金鑰，並在該金鑰下記錄用量。Google 會驗證 Google bearer；LiteLLM 不會將 Google 帳戶與 LiteLLM 使用者比對。LiteLLM 金鑰不會出現在上游請求與已儲存的 shell 設定檔中。

如需透過閘道的模型存取與隨用隨付計費，請參閱[透過 LiteLLM 路由 Antigravity](./antigravity_gateway.md)。
