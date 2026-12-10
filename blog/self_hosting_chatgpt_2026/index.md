---
slug: self-hosting-chatgpt-2026
title: "2026 年，您應該自行架設 ChatGPT"
date: 2026-12-09
authors: [alex]
description: "使用 LiteLLM Chat 在 Mac mini 或您自己的伺服器上自行架設 ChatGPT：開放模型與私有聊天歷史記錄，都在您掌控的硬體上。"
tags: [chat, self-hosted, local-models, announcement]
image: ./hero.png
image_alt: "LiteLLM Chat 插圖：標題「2026 年，您應該自行架設 ChatGPT」旁邊是一個執行本機 gpt-oss 20b 模型的聊天視窗。"
hide_table_of_contents: true
---

import {AgentPrompt} from '@site/src/components/Conversion';

此刻，您公司裡有人正將客戶合約貼進 ChatGPT。另一個人正請 Claude 整理下一季的定價。每一則訊息都會離開您的網路、落在您沒有運作的伺服器上，並依一份您沒有撰寫的政策所允許的期間留存在那裡。

在 2026 年，這是一個選擇，而對大多數團隊來說是錯誤的選擇。您應該自行架設公司的 ChatGPT，而 **LiteLLM Chat** 就是做法：一款類似 ChatGPT 的應用程式，在您掌控的硬體上執行開放模型，並將每段對話保存在您擁有的資料庫中。它是開放原始碼 LiteLLM 的一部分，採用 MIT 授權且免費，沒有企業授權或席位數限制，因此您可以在可能已經擁有的閘道上執行它。正在建置自己的前端嗎？閘道使用 Vercel AI SDK 的聊天協定，因此您的 `useChat` 元件可以與它搭配運作。

LiteLLM Chat 目前已在 LiteLLM main 上，並將在即將推出的 v1.115.0 版本中發佈。它預設關閉：管理員在儀表板的 Settings > UI 下開啟 **Use the new Chat**。

{/* truncate */}

## LiteLLM Chat 的新功能 {#whats-new-in-litellm-chat}

LiteLLM 的儀表板早已有一個聊天頁面，但它只是一個遊樂場：歷史記錄存在單一瀏覽器分頁中，並隨分頁消失。新的 Chat 是為團隊日常使用而建置的。

對話現在會儲存在閘道上。每段對話都在您的 Postgres 中保留完整歷史記錄，在頁面重新整理或閘道重新啟動後仍然存在，並跟隨該人員到他們登入的任何瀏覽器。側邊欄會列出他們的對話，讓他們可以接續、重新命名或刪除對話。

介面也是新的。Chat 會以自己的全螢幕工作區開啟，與管理儀表板分開，並有一個選擇器，將每個人可使用的模型與 [A2A 代理程式](/docs/a2a) 分組。模型對話可以在各回合之間切換模型，因此一條對話串可以從本機模型開始，並以 frontier 模型結束。

![LiteLLM Chat，側邊欄中有已儲存的對話。開啟的對話在 gpt-oss-20b 上摘要一份合約，然後在切換至 claude-opus-5-5 後草擬回覆。](./chat-conversation.png)

*在本機閘道上執行的 LiteLLM Chat。對話為範例資料。*

舊的聊天頁面仍在 `/ui/chat`，供任何想使用它的人使用，而未開啟新 Chat 的部署不會看到任何變更。

## 您的聊天歷史記錄是您未持有的負債 {#your-chat-history-is-a-liability-you-dont-hold}

想想一年的團隊聊天歷史記錄包含什麼。客戶名稱。合約條款。董事會簡報草稿。production 中的錯誤。那個將成為明年路線圖的半成形想法。它大概是關於您的公司如何思考的最坦率記錄，而今天它存在於您的人員以工作電子郵件與信用卡開設的帳戶中。

ChatGPT 與 Claude 都是出色的產品。重要的是資料存在哪裡，以及由誰制定規則。保留期限、訓練預設值與服務條款都由廠商依廠商的時程決定。在消費者方案上，[OpenAI](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance) 與 [Anthropic](https://www.anthropic.com/news/updates-to-our-consumer-terms) 都可以在使用者未關閉該設定時，以對話進行訓練。您的資安團隊通常無法看到每個人使用哪個方案，更不用說他們貼上了什麼。

自行架設翻轉了預設值。使用本機模型時，對話會留在您運作的硬體上。切換至 frontier 模型時，該對話（包括其先前的回合）會傳送至該提供者，因為是您選擇傳送它。

## 為什麼 2026 年是時機 {#why-2026-is-the-year}

有三件事改變了。

模型已追上日常工作的需求。開放權重模型現在能處理構成人們在聊天視窗中所做大多數事情的草擬、摘要、改寫與問答。連 OpenAI 現在都發佈開放權重；`gpt-oss` 可以在桌上型電腦上執行。

硬體變得平凡無奇。搭載 Apple Silicon 的 Mac mini 在 CPU 與 GPU 之間共用記憶體，因此一台能放在桌下的機器就能為團隊提供功能強大的模型。當您超越它時，相同的設定會移至 GPU 伺服器或您自己的雲端帳戶，而不改變使用者看到的任何內容。

設定變得容易，主要是因為您不再需要自己做。您的程式碼代理程式會做。詳見下文。

## 預設本機，依選擇使用 frontier {#local-by-default-frontier-by-choice}

這裡有一個誠實的反對意見：有些工作仍然需要 frontier 模型。沒問題。自行架設並不意味著放棄它。

LiteLLM 起初是通往 100 多個模型提供者的閘道，而這正是其聊天與眾不同之處。本機模型是預設值。以您自己的 API 金鑰加入 OpenAI、Anthropic 或任何其他提供者，這些模型就會出現在同一個選擇器中。人們可以在同一段對話的各回合之間切換模型，而閘道會依該人員可使用的內容檢查每次切換。

![LiteLLM Chat 模型選擇器在新對話上開啟，列出 gpt-oss-20b、qwen3-30b、claude-opus-5-5 與 gpt-5.6-sol。](./chat-model-picker.png) 敏感工作留在機器上。需要最大模型的工作，透過一扇受控且有記錄的門出去，而不是一百個瀏覽器分頁。

## 保留您的 Vercel 技術堆疊。換掉後端。 {#keep-your-vercel-stack-swap-the-backend}

今天大多數建置聊天產品的團隊都會使用 Vercel AI SDK：前端使用 `useChat`、元件使用 AI Elements，以及一個以環境中的金鑰呼叫模型提供者的路由處理常式。前端很棒。後端才是麻煩開始的地方，因為您的提供者金鑰、使用者對話與模型選擇最終會依別人的條件存在那裡。

您可以保留前端，並以 LiteLLM 取代後端。在開啟新 Chat（`enable_new_chat_ui`）的情況下，閘道會在 `/v1/litellm-chat/vercel-ai/chat` 提供 AI SDK UI 訊息串流，因此 `useChat` 可以直接與它溝通。建立一段對話，然後將傳輸指向閘道：

```ts
const res = await fetch(`${GATEWAY}/v1/litellm-chat/conversations`, {
  method: "POST",
  headers: { Authorization: `Bearer ${userKey}`, "Content-Type": "application/json" },
  body: JSON.stringify({ default_model: "local-gpt-oss" }),
});
const { id } = await res.json();
```

```tsx
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

const { messages, sendMessage } = useChat({
  id,
  transport: new DefaultChatTransport({
    api: `${GATEWAY}/v1/litellm-chat/vercel-ai/chat`,
    headers: { Authorization: `Bearer ${userKey}` },
  }),
});

// Call this from your submit handler, not during render.
const summarize = () =>
  sendMessage({ text: "Summarize this contract" }, { body: { model: "local-gpt-oss" } });
```

您的元件、串流 UI 與 React 程式碼保持不變。變更很小：先建立對話、將其 `id` 傳給 `useChat`，並在每個回合傳送 `model`。它們背後的一切才是改變之處。提供者金鑰留在閘道中，絕不會到達您的應用程式或其代管環境。每位使用者都會取得自己的 LiteLLM virtual key，範圍限定為他們可使用的模型，並受預算上限約束。對話會持久化在您的 Postgres 中，無需您自己的儲存層：`GET /v1/litellm-chat/conversations` 列出使用者的聊天，而 `GET /v1/litellm-chat/conversations/{id}` 回傳一段聊天的訊息，以便在重新載入時傳給 `useChat`。每個回合都會進入 LiteLLM 的支出記錄。而 `local-gpt-oss` 背後的模型可以是您桌上的 Mac mini、您 VPC 中的 GPU 伺服器，或 frontier 模型，只需在設定中交換，無需觸碰前端。

這就是我們建置 LiteLLM Chat 本身的方式：儀表板中的頁面就是在這些相同端點上的 `useChat` 應用程式。如果您的後端是 Python，相同的元件會以 `litellm.chat` 形式隨開放原始碼 SDK 一併提供，儲存方式可交換，並有一個 FastAPI 路由器，可在您自己的應用程式中掛載相同的 `useChat` 相容路由：

```python
from fastapi import FastAPI, HTTPException
from litellm.chat import Chat
from litellm.chat.adapters.vercel_ai import create_chat_router
from litellm.chat.stores import SQLiteChatStore

ALLOWED_MODELS = {"ollama_chat/gpt-oss:20b"}

async def allow_model(user_id: str, model: str) -> None:
    if model not in ALLOWED_MODELS:
        raise HTTPException(status_code=403, detail=f"model {model} not allowed")

# current_user_id is your app's FastAPI auth dependency; it returns the signed-in user's id.
chat = Chat(default_model="ollama_chat/gpt-oss:20b", store=SQLiteChatStore("chats.db"))
app = FastAPI()
app.include_router(
    create_chat_router(chat=chat, principal=current_user_id, authorize_model=allow_model),
    prefix="/api/chat",
)
```

## Open WebUI 與 LibreChat 呢？ {#what-about-open-webui-and-librechat}

它們是很好的專案，而且許多 LiteLLM 使用者已經在我們的閘道前方執行其中之一。LibreChat 甚至將 LiteLLM 記錄為一個端點。該設定可行，但意味著兩個系統：一個用於聊天，有其自己的使用者與權限；另一個用於模型，有另一套使用者與權限。

LiteLLM Chat 移除了第二個系統。您已在 LiteLLM 中管理的金鑰、團隊、預算與模型存取權，就是聊天使用的那些。每個模型回合都會出現在與公司中每個其他應用程式相同的支出記錄中。聊天中的 MCP 工具遵循相同的每把金鑰權限。當團隊需要的不只是模型時，人們可以從閘道的代理程式註冊表與 [A2A 代理程式](/docs/a2a) 開始對話，該代理程式帶來自己的工具與認證。

授權對公司推出也很重要。LiteLLM Chat 與開放原始碼 LiteLLM 的其餘部分一樣採用 MIT 授權，沒有與使用者數綁定的條件。[Open WebUI 的授權](https://docs.openwebui.com/license/)僅允許在任何 30 天期間內使用者不超過 50 人的部署中變更其品牌，除非您擁有企業授權。

## 讓您的代理程式來設定 {#let-your-agent-set-it-up}

建立這一切最快的方式，是將它交給您已在使用的代理程式。將以下內容貼進將代管它的機器上的 Claude Code、Codex、Cursor 或 OpenClaw：

<AgentPrompt
  id="chat-self-host"
  title="在這台機器上自行架設 LiteLLM Chat"
  text={`協助我使用本機模型在這台機器上自行架設 LiteLLM Chat。首先閱讀 https://docs.litellm.ai/docs/proxy/docker_quick_start.md 與 https://docs.litellm.ai/docs/providers/ollama.md。
1. 檢查 Docker 與 Ollama 是否已安裝並執行。如果缺少 Ollama，告訴我如何安裝它並停止。
2. 詢問我要使用哪個開放模型，建議一個適合這台機器記憶體的模型，然後為它執行 ollama pull。
3. 執行 LiteLLM 快速開始：curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.sh | sh
4. 在快速開始建立的 docker-compose.quickstart.yml 中，在 litellm 服務的 environment 下加入 LITELLM_OFFLINE_MODE: "true"，然後以 docker compose -f docker-compose.quickstart.yml up -d 重新建立該服務。告訴我 litellm-gateway update 會下載一份新的 compose 檔案，因此更新後需要重複此編輯。絕不要印出 .env 中的金鑰。
5. 如果這台機器執行的是 Linux 上的原生 Docker Engine 而非 Docker Desktop，host.docker.internal 在容器內無法解析，且 Ollama 只在 127.0.0.1 上監聽。在這種情況下，也在同一份 compose 檔案中為 litellm 服務加入 extra_hosts: ["host.docker.internal:host-gateway"]，將 Ollama systemd 服務中的 OLLAMA_HOST 設為 docker0 橋接位址加上連接埠 11434（絕不要用 0.0.0.0），重新啟動 Ollama，並重新建立 litellm 服務。在繼續之前，從 litellm 容器內確認 http://host.docker.internal:11434 有回應。然後告訴我您選擇的橋接位址，以及之後主機上的 ollama 命令需要將 OLLAMA_HOST 設為該位址，例如 OLLAMA_HOST=172.17.0.1:11434 ollama pull <model>。
6. 使用 .env 中的 master key，以 POST /model/new 加入模型：model ollama_chat/<model>、api_base http://host.docker.internal:11434。
7. 驗證 POST /v1/chat/completions 會回傳來自本機模型的回覆。
8. 使用 master key，以 PATCH /update/ui_settings 開啟新 Chat，內文為 {"enable_new_chat_ui": true}。
9. 告訴我開啟 http://localhost:4000/ui、登入，並在頂部的切換器中選擇 Chat。`}
/>

在底層，它是一個用於閘道、Postgres 與管理 UI 的安裝命令，加上一個模型：

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.sh | sh
```

快速開始預設只在機器本身上監聽。若要向您的團隊開放，請將它放在您網路上的 TLS 後方；[Chat 設定指南](/docs/proxy/deploy/chat)涵蓋了這一點與其餘內容。`LITELLM_OFFLINE_MODE=true` 會關閉 LiteLLM 自行發出的少數請求，例如擷取模型價格，而[對外請求與離線模式](/docs/proxy/outbound_requests)為您的稽核人員列出了每一項。已經在 Mac mini 上執行 OpenClaw 了嗎？[將它指向同一個閘道](/docs/tutorials/openclaw_integration)，您的代理程式與聊天就能共用一組本機模型。

如需更多為代理程式格式化的設定提示詞、技能與文件，請參閱[代理程式資源](/docs/agent_resources)。

## 擁有聊天 {#own-the-chat}

對話存在您自己的 Postgres 中，依您已在執行的備份與保留規則管理。歷史記錄跟隨每個人跨裝置移動，而每次讀取與寫入都會依對話擁有者進行檢查，無論他們使用內建的 Chat 頁面還是您撰寫的前端。

聊天視窗很容易建置。擁有人們輸入其中的一切過去很困難。在 2026 年，它只需要一個下午，所以您應該這麼做。

如果您同意，[在 GitHub 上為 LiteLLM 加星](https://github.com/BerriAI/litellm)，並告訴我們您在它之上建置了什麼。
