---
title: "Antigravity：LiteLLM AI Gateway"
description: 將 Antigravity CLI 連接到 LiteLLM AI Gateway 上的 Gemini 模型、傳送提示詞，並在 Logs 中驗證隨用隨付用量。
---

# 透過 LiteLLM AI Gateway 路由 Antigravity {#route-antigravity-through-litellm-ai-gateway}

<SinceVersion v="1.114.0" />

針對您 LiteLLM 閘道上的 Gemini 模型執行 Antigravity 提示詞。該請求採用隨用隨付計費，不會消耗 Google 訂閱配額。

## 先決條件 {#prerequisites}

安裝 Antigravity（`agy`）與 [Lite CLI](../proxy/management_cli.md#quick-start)。使用 HTTPS LiteLLM 閘道，該閘道須有您可存取的 [Gemini 模型](../proxy/model_management.md)，並具備以資料庫為後盾的請求記錄。您需要 [CLI 登入](../proxy/cli_sso.md)，或一把有權存取該模型的 [LiteLLM 虛擬金鑰](../proxy/virtual_keys.md)。

## 1. 登入 LiteLLM {#1-sign-in-to-litellm}

以您的閘道 URL 取代範例：

```bash
lite --base-url https://gateway.example.com login
```

完成瀏覽器登入。終端機會顯示 **Choose an AI tool**。如果您使用虛擬金鑰，請跳至[使用虛擬金鑰](#use-a-virtual-key)。

## 2. 將 Antigravity 連接到閘道 {#2-connect-antigravity-to-the-gateway}

選取 **Antigravity**，再選取 **Route through LiteLLM**。Lite 會顯示您的金鑰可用的模型。選取一個 Gemini 模型，透過閘道啟動 `agy`。

![Lite CLI 選取 Route through LiteLLM，並開啟 Gemini 模型選擇器。](/img/antigravity/lite-gateway.gif)

## 3. 傳送提示詞 {#3-send-a-prompt}

在 Antigravity 中貼上此提示詞：

```text
Reply with ANTIGRAVITY-OK.
```

Antigravity 會顯示閘道模型的回覆。

## 4. 在 Logs 中檢視結果 {#4-view-the-result-in-logs}

在 LiteLLM 儀表板開啟 **Logs**，並選取您提示詞的請求。確認模型與您選取的 Gemini 模型相符。請求詳細資料會顯示您 LiteLLM 金鑰的 token 用量與支出。

## 使用虛擬金鑰 {#use-a-virtual-key}

在您的環境中設定 `LITELLM_PROXY_API_KEY`，將 URL 與模型別名換成您的，然後執行：

```bash
lite configure antigravity --auth gateway --gateway-url https://gateway.example.com \
  --model gemini-team -- --print "Reply with ANTIGRAVITY-OK."
```

Lite 會把虛擬金鑰傳給 Antigravity 程序，不會將它寫入 Antigravity 設定檔。該命令會列印模型的回覆。您可以使用步驟 4 驗證該請求。

## 後續步驟 {#next-steps}

如果 Lite 已儲存設定，請在新的 Bash 或 Zsh 終端機執行 `agy` 以重複使用。執行 `lite unconfigure antigravity` 可移除已儲存的路由。若要改用您現有的 Google 配額，請參閱[將您的 Google 訂閱與 Antigravity 搭配使用](./antigravity_subscription.md)。

此快速入門使用 [Google 的企業閘道模式](https://docs.cloud.google.com/gemini/enterprise/docs/ai-developer-tools/connect-enterprise-gateway)，該模式不使用 Google 帳戶登入。
