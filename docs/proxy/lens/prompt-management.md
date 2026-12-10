---
title: Prompt Management
description: 在 Lens 中發佈具型別的提示詞，並透過 LiteLLM 使用目前啟用的版本，無需重新部署您的應用程式。
---

# Lens 中的 Prompt Management {#prompt-management-in-lens}

使用 Lens 為提示詞建立版本，並變更您的應用程式所使用的修訂版，無需重新部署應用程式。您的應用程式必須在執行階段解析並使用該提示詞或設定。

:::note 預覽
Prompt Management 尚未在 LiteLLM 或 Lens 的任何版本中發佈。若要試用，請使用以 [LiteLLM PR #57389](https://github.com/BerriAI/litellm/pull/57389) 建置的 LiteLLM Gateway 與 Python SDK，並搭配以 [Lens PR #352](https://github.com/BerriAI/lens/pull/352) 建置的 Lens。{/* keep-version-note: No released versions include Prompt Management yet. */}
:::

請先[將您的 LiteLLM 閘道連線至 Lens](./deployment/litellm.md)。您不需要追蹤記錄或已連結的代理程式。proxy 管理員可以編輯、儲存並提升提示詞。proxy 管理員檢視者可以檢視提示詞。團隊範圍的開發者金鑰可以透過 API 為其所屬團隊編輯並儲存提示詞。請選擇一個您的應用程式金鑰可使用的閘道模型。

## 建立提示詞 {#create-a-prompt}

以 proxy 管理員身分登入閘道儀表板。在 **Developer** 檢視中開啟 Lens，選取 **Prompt Management**，然後選擇 **New prompt**。在本指南中，將提示詞名稱輸入為 `card-status`。若要從頭開始，請將 **Linked agent** 留空；或選取一個已觀察到的代理程式，以使用其追蹤上下文。選取擁有執行階段閘道金鑰的團隊，然後選擇 **Open editor**。

選擇一個閘道模型，並設定您的應用程式使用的任何執行階段參數。在 **Prompts** 下，編輯 `system` 範本。例如：

```text
Tell {{customer_name}} the current status of their {{card_tier}} card. Use one sentence.
```

將 `customer_name` 宣告為 `str`，並將 `card_tier` 宣告為包含 `gold` 與 `standard` 的 `enum`。在本指南中，兩個變數都保持為必填。未使用的宣告或未宣告的變數會阻擋儲存。其他型別有 `int`、`float` 與 `bool`。選填變數在省略時會呈現為空文字。在 **Prompt settings** 下，使用 **Output JSON schema** 為相容的模型或框架儲存結構描述。

## 使用草稿助理編輯 {#edit-with-the-draft-assistant}

選取一個 **Assistant model** 並描述要變更的內容，例如：「Set max tokens to 384 and make the system prompt ask for the last status update. Keep both variables.」工具呼叫會在結構化編輯器旁顯示其變更前後的值。如果您連結了代理程式，可以請助理檢視最近的追蹤記錄與發現，或在新草稿上使用 **Import detected system prompt**。助理無法儲存或提升變更。

## 儲存、提升與復原 {#save-promote-and-roll-back}

輸入 **Version message** 並選取 **Save as v1**。儲存會建立一個不可變的版本，不會移動任一標籤。選取 **staging**，選擇 **Promote latest**，檢閱差異，輸入 **Deployment reason**，然後選取 **Confirm deployment**。如果該提示詞需要核准，請改選 **Request approval**。由另一位既未要求發佈、也未撰寫該版本的 proxy 管理員選取 **Approve release**。

在為 **production** 重複提升流程之前，先從 Python 驗證 staging 版本。若要提升不同的修訂版，請在 **Versions** 下選取它，並選擇修訂版標頭中的動作。例如，提升 v2 之後，選取 v1 並選擇 **Roll back to v1**。再次檢閱差異並輸入原因。**Deployment history** 會記錄誰移動了標籤、何時移動、變更了哪些版本，以及原因。

## 從 Python 驗證 staging 版本 {#verify-the-staging-version-from-python}

安裝上述預覽版 LiteLLM Python SDK。將 `LITELLM_PROXY_API_BASE` 設為不含 `/v1` 的閘道 URL，並將 `LITELLM_PROXY_API_KEY` 設為提示詞所屬團隊中的閘道金鑰。將此範例儲存為 `verify_prompt.py` 並執行 `python verify_prompt.py`：

```python
import litellm

config = litellm.get_agent_config(name="card-status", label="staging", refresh=True)
variables = {"customer_name": "Sam", "card_tier": "gold"}
print(f"v{config.version}: {config.prompt('system').render(**variables)}")
```

將範例提升至 staging 之後，如果您未變更範本，預期會看到 `v1: Tell Sam the current status of their gold card. Use one sentence.`。此擷取會在本機呈現，不會呼叫模型。如果您收到 HTTP 404，請檢查金鑰所屬團隊、提示詞名稱，以及 staging 標籤是否已啟用。

## 透過您的閘道使用 production 提示詞 {#use-the-production-prompt-through-your-gateway}

提升至 production 之後，開啟 **Use in code** 查看包含您的提示詞名稱與具型別變數的範例。保持相同的閘道 URL 與金鑰。使用 `pip install openai` 安裝 OpenAI SDK。此範例會發出一個可計費的模型請求並印出其回覆。

```python
import os

from openai import OpenAI

client = OpenAI(
    base_url=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
    api_key=os.environ["LITELLM_PROXY_API_KEY"],
)
response = client.chat.completions.create(
    model="<GATEWAY_MODEL_ALIAS>",
    messages=[{"role": "user", "content": "Where is my card?"}],
    extra_body={
        "metadata": {
            "lens_prompt": "card-status",
            "lens_prompt_variables": {"customer_name": "Sam", "card_tier": "gold"},
        },
    },
)
print(response.choices[0].message.content)
```

將 `<GATEWAY_MODEL_ALIAS>` 替換為您閘道中的模型別名。對於 `POST /v1/chat/completions`，LiteLLM 會解析已驗證團隊的提示詞 production 修訂版。它會將請求的模型替換為已儲存的模型，在前面加上呈現後的 system 訊息，並套用任何已儲存的參數與輸出結構描述。該金鑰必須有權使用已儲存的模型。請勿將 `metadata.lens_prompt` 與 `prompt_id` 結合使用。此路徑不使用 Python SDK 擷取或其快取。

### 閘道快取與發佈擷取 {#gateway-cache-and-release-pickup}

若要為團隊範圍的請求啟用閘道快取，請在 Lens 與每個閘道 worker 上將 `LENS_PROMPT_REDIS_URL` 設為同一個私有 Redis 資料庫。每個受管理的請求都會檢查 Redis 世代標記，然後從記憶體或 Redis 讀取已解析的設定。酬載會快取五秒，之後需要重新整理。對於同一個提示詞與世代的並行冷請求，會在每個 worker 內共用一次 Lens 擷取。

Lens 會在提升或復原提交後寫入新的標記。如果標記寫入成功，任何已連線 worker 上的下一個請求都會看到新的世代。如果寫入失敗，現有的新鮮項目會在五秒內到期。如果 Lens 無法連線或回傳伺服器錯誤，閘道可以使用目前世代的快取修訂版，最長可達自原始擷取起 60 秒。它絕不會在提示詞缺失或授權失敗時備援。如果未設定 Redis，或閘道無法讀取標記，閘道會直接讀取 Lens。

## 從 Python 解析版本 {#resolve-a-version-from-python}

使用 SDK 選擇 staging、釘選版本，或為閘道 chat-completions 路徑之外的整合呈現提示詞。

查詢預設使用閘道金鑰所屬團隊。如果金鑰有存取權，請使用 `team="your-team-id"` 明確選取團隊。省略 `label` 會選取 production。傳入 `label="staging"` 可測試已暫存的版本，或傳入 `version=2` 釘選已儲存的修訂版。攔截 `litellm.AgentConfigError`，以在 HTTP 或傳輸失敗後檢視 `status_code` 與 `reason`。

SDK 會在應用程式程序中將成功擷取的結果快取五秒，獨立於閘道快取。在提升或復原之後，使用 `refresh=True` 略過新鮮的 SDK 快取項目。預設 HTTP 逾時為十秒。傳入以秒為單位的 `timeout` 可覆寫它。使用 `fallback=True` 可選擇在網路錯誤或 5xx 回應時提供上次成功擷取的結果。只要仍在快取中，即使超過五秒的新鮮期，它仍可使用。

```python
import litellm

config = litellm.get_agent_config(name="card-status")
variables = {"customer_name": "Sam", "card_tier": "gold"}
system_prompt = config.prompt("system").render(**variables)
print(config.model, config.version)
```

在非同步程式碼中使用 `await litellm.aget_agent_config(name="card-status")`。SDK 會在回傳呈現文字之前檢查已宣告的變數型別。在請求或執行邊界進行解析，以擷取標籤變更。對於以代理程式為鍵的設定，請傳入代理程式名稱作為位置引數，而非 `name`。

### LiteLLM completion {#litellm-completion}

將以下內容加入前面的 production SDK 範例。它會在一個可計費的模型請求中套用已儲存的提示詞、模型與 completion 設定：

```python
import os

kwargs = config.completion_kwargs("system", **variables)
kwargs["messages"].append({"role": "user", "content": "Where is my card?"})
kwargs["model"] = f"openai/{kwargs['model']}"
response = litellm.completion(
    **kwargs, api_base=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
    api_key=os.environ["LITELLM_PROXY_API_KEY"],
)
print(response.choices[0].message.content)
```

`openai/` 前綴會告訴 SDK 使用閘道的 OpenAI 相容端點。當提示詞有已儲存的輸出結構描述時，輔助函式會將其以 `response_format` 包含進來。請使用支援您已儲存設定與結構描述的模型。

### LangGraph {#langgraph}

在相同的閘道環境變數與預覽版 LiteLLM SDK 下，安裝 `langgraph`、`langchain-core` 與 `langchain-openai`。這個獨立範例會建立一個單節點圖並印出回覆。它只套用已儲存的模型與 system 提示詞：

```python
import os

import litellm
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, MessagesState, StateGraph


def answer(state: MessagesState):
    config = litellm.get_agent_config(name="card-status")
    system_messages = config.to_langchain_messages("system", customer_name="Sam", card_tier="gold")
    model = ChatOpenAI(
        model=config.model,
        base_url=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
        api_key=os.environ["LITELLM_PROXY_API_KEY"],
    )
    return {"messages": [model.invoke([*system_messages, *state["messages"]])]}


builder = StateGraph(MessagesState)
builder.add_node("answer", answer)
builder.add_edge(START, "answer")
builder.add_edge("answer", END)
graph = builder.compile()
result = graph.invoke({"messages": [("user", "Where is my card?")]})
print(result["messages"][-1].content)
```

此範例透過閘道傳送模型請求，而不是透過您程序中的 LiteLLM completion SDK。閘道回呼會觀察該模型請求。若要一併擷取圖與其工具，請使用 [LangGraph 檢測](./imported/integrations/langgraph.md)，並將執行的 OpenTelemetry 上下文傳播至模型呼叫。

### Claude Agent SDK {#claude-agent-sdk}

在相同的閘道環境變數與預覽版 LiteLLM SDK 下，安裝 `claude-agent-sdk`。請使用支援 Anthropic Messages 端點的已儲存閘道模型。這個獨立範例會為每次執行解析模型與 system 提示詞。它不套用其他已儲存設定或輸出結構描述：

```python
import asyncio
import os

import litellm
from claude_agent_sdk import ClaudeAgentOptions, query


async def main():
    config = await litellm.aget_agent_config(name="card-status")
    options = ClaudeAgentOptions(
        model=config.model,
        system_prompt=config.prompt("system").render(customer_name="Sam", card_tier="gold"),
        env={
            "ANTHROPIC_BASE_URL": os.environ["LITELLM_PROXY_API_BASE"],
            "ANTHROPIC_AUTH_TOKEN": os.environ["LITELLM_PROXY_API_KEY"],
            "ANTHROPIC_CUSTOM_HEADERS": (
                f"x-litellm-lens-config-id: {config.id}\n"
                f"x-litellm-lens-config-version: {config.version}"
            ),
        },
    )
    async for message in query(prompt="Where is my card?", options=options):
        print(message)


asyncio.run(main())
```

## 檢查哪個修訂版處理了請求 {#check-which-revision-served-a-request}

僅傳送閘道請求並不會啟用追蹤。對於閘道套用或 Claude Agent SDK 範例，請在閘道上啟用 Lens 回呼。請求之後，在 Lens 中開啟 **Traces**，並檢視模型 span 中的 `lens.config.id` 與 `lens.config.version`。對於閘道套用，提示詞頁面也會顯示目前啟用的修訂版上次被看到的時間。

若要從呼叫 `litellm.completion()` 的程序進行追蹤，請將 `LENS_TRACING_KEY` 設為 [Lens 追蹤設定](./first-trace.md) 中的專用金鑰。將 `LENS_URL` 設為不含最後 `/v1/traces` 的 OTLP traces URL，並保留任何 `/lens-ingest` 前綴。在 completion 呼叫之前設定 `litellm.callbacks = ["lens"]`。輔助函式已包含 `config.metadata`，因此您不需要自訂標頭。連結欄位可識別設定與修訂版，而不攜帶提示詞內容或變數值。

以模型訊息形式傳送的呈現後提示詞，遵循與其他請求相同的記錄設定。對於受監管的部署，請以 `litellm_settings.turn_off_message_logging: true` [啟用訊息遮蔽](../logging.md#redact-messages-response-content)，並在不使用 `--detailed_debug` 的情況下執行 production 閘道。詳細的除錯記錄可能包含完整的請求酬載。
