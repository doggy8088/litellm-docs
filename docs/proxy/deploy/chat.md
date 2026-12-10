---
title: Chat
description: 部署 LiteLLM 儀表板 Chat，支援持久化的 Gateway 對話、模型切換，以及已註冊的 A2A 代理程式。
---

# Chat {#chat}

<SinceVersion v="1.114.0" />

當您希望與 Gateway 模型或已註冊的 Agent-to-Agent（A2A）代理程式之間的對話，在瀏覽器重新整理或 Gateway 重新啟動後仍然保留時，請使用 Chat。

它內建於 LiteLLM 儀表板中。先前的聊天仍可在 `/ui/chat` 使用，並保留其瀏覽器本機歷史記錄。

## 部署並使用 Chat {#deploy-and-use-chat}

執行 [LiteLLM Gateway](./cloud/overview.md)，並使用 PostgreSQL 且套用 Gateway 資料庫遷移。設定一個使用者可存取的模型，或[註冊 A2A 代理程式](../../a2a.md)。對於 A2A，請授予非管理員使用者存取該代理程式的權限。如果金鑰受限於特定路由，請同時允許它所需的 Chat 路由，以及該代理程式的 `/a2a/{agent_id}/message/stream` 路由。

在 `enable_chat_ui` 開啟（預設值）時，登入 `/ui` 並在工作區選擇器中選取 **Chat**，即可開啟 `/ui/conversations`。

在第一則訊息之前先選擇模型或代理程式。在模型聊天中，您可以在各回合之間切換模型。A2A 對話會維持繫結至其原始代理程式，該代理程式提供自己的工具與工具驗證。如果代理程式變得無法使用，或您的存取權限被撤銷，您仍可閱讀現有對話記錄，但無法再傳送訊息。

## 運作方式 {#how-it-works}

Gateway 會串流來自已設定模型或 A2A 代理程式的回覆，並將其儲存在 PostgreSQL 中。`LiteLLM_ChatUIConversation` 儲存擁有權、標題、後端繫結與回合狀態。`LiteLLM_ChatUIMessage` 儲存有序的訊息，因此新回合會附加資料列，而不是重寫對話記錄。清單只讀取對話中繼資料。瀏覽器重新整理或 Gateway 重新啟動都會保留歷史記錄。

Chat 不會從支出記錄重建對話。支出記錄可能會省略或截斷內容、依保留規則到期，且不會追蹤聊天標題或 A2A 上下文。模型回合仍使用 Gateway 的推論管線進行授權、防護欄與支出追蹤。對話 ID 透過 `session_id` 連結模型支出記錄。

## 從您自己的用戶端傳送回合 {#send-a-turn-from-your-own-client}

使用 Gateway 的 `/v1/litellm-chat/conversations` 端點來管理對話並載入歷史記錄。若要傳送一個回合，請將對話 `id` 傳給 `POST /v1/litellm-chat/vercel-ai/chat`。回覆使用 [Vercel AI SDK UI 訊息串流](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol)。

將 `LITELLM_BASE_URL` 設為不含尾隨斜線的 Gateway URL，將 `LITELLM_API_KEY` 設為您的 Gateway 金鑰，並將 `LITELLM_MODEL` 設為您可呼叫的已部署模型。此範例使用 `curl` 與 `jq` 建立模型對話並串流其第一則回覆：

```bash
chat_url="$LITELLM_BASE_URL/v1/litellm-chat"
conversation=$(curl --fail-with-body --silent --show-error "$chat_url/conversations" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  --data "$(jq -n --arg model "$LITELLM_MODEL" '{default_model: $model}')")
conversation_id=$(jq -er '.id' <<< "$conversation")

curl --fail-with-body --no-buffer --silent --show-error "$chat_url/vercel-ai/chat" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  --data "$(jq -n --arg id "$conversation_id" --arg model "$LITELLM_MODEL" \
    '{id: $id, model: $model, message: {id: "turn-1", role: "user", parts: [{type: "text", text: "Hello"}]}}')"
```

成功時，第一個呼叫會回傳 HTTP 201 與對話 ID，第二個呼叫則串流 `data:` 事件，並以 `data: [DONE]` 結尾。

每個以模型為後端的回合都要包含 `model`，即使您使用對話已儲存的預設值也一樣。若省略，Gateway 會回傳 HTTP 422。若要建立 A2A 對話，請傳送 `a2a_agent_id` 而非 `default_model`。在回合中省略 `model`，即可使用繫結的代理程式。

每個回合傳送一則具有唯一訊息 ID 的新文字使用者訊息。Gateway 使用其儲存的歷史記錄，而不是從用戶端重播對話記錄。它會以 HTTP 422 拒絕重新產生請求。
