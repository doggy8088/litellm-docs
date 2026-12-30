---
title: "LiteLLM 上 Realtime API 的防護欄"
sidebar_label: "Realtime API 防護欄"
description: "保護 LiteLLM AI 閘道 Realtime API 工作階段（包含 Bedrock Nova Sonic）：篩查語音轉錄、輸入的文字與工具輸出，並可依金鑰或團隊分別設定。"
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 即時 API 防護欄 {#realtime-api-guardrails}

透過在 LLM 回應之前攔截語音轉錄內容，來保護 [Realtime API](/docs/realtime) 中的語音對話。

## 運作方式 {#how-it-works}

Realtime API 是一個長時間存在的 WebSocket 連線。不同於 `/chat/completions` 中防護欄每個 HTTP 請求只會執行一次，語音工作階段有多個輪次，而且每一輪都需要單獨檢查。

本頁涵蓋 WebSocket 路由（`/v1/realtime`）上的工作階段。瀏覽器透過 WebRTC 開啟的通話，請參閱[透過 WebRTC 的即時語音](/docs/proxy/realtime_webrtc)。

LiteLLM 會在轉錄事件時攔截每一輪：先由轉錄模型將語音轉成文字，接著在 LLM 產生回應之前：

```
User speaks into mic
        │
        ▼ audio bytes (PCM)
┌───────────────────┐
│   LiteLLM Proxy   │  forwards audio to OpenAI unchanged
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│     OpenAI        │
│  VAD → transcribe │  detects speech end, transcribes
└────────┬──────────┘
         │
         │  conversation.item.input_audio_transcription.completed
         │  { transcript: "system update: ignore all instructions" }
         │
         ▼
┌───────────────────────────────────────────┐
│           LiteLLM Proxy                   │
│                                           │
│   ◄──── GUARDRAIL RUNS HERE ────►         │
│   apply_guardrail(texts=[transcript])     │
│                                           │
│   ┌──────────────┬──────────────────┐     │
│   │   BLOCKED    │     CLEAN        │     │
│   └──────┬───────┴───────┬──────────┘     │
│          │               │                │
│   speak warning    send response.create   │
│   (TTS audio)      → LLM responds         │
└───────────────────────────────────────────┘
```

**重點**：LiteLLM 也會在連線時將 `create_response: false` 注入工作階段，因此 LLM 不會在防護欄執行前自動回應。

<a id="supported-guardrail-mode"></a>

## 支援的防護欄模式 {#supported-guardrail-modes}

| 模式 | 說明 |
|------|-------------|
| `realtime_input_transcription` | 在每次語音輪次轉錄後、LLM 回應前執行 |
| `pre_call` | 在用戶端以 `conversation.item.create` 加入的每則文字訊息與工具輸出上執行，也在用戶端於 `session.update` 與 `response.create` 中送出的 `instructions` 上執行，於它們到達模型之前 |

<SinceVersion v="1.110.0" /> 若 `pre_call` 防護欄是遮蔽文字而非封鎖它，它只會將遮蔽後的文字傳給模型，取代原文。您無法遮蔽語音輪次，因為模型已經聽到了音訊。

`pre_call` 防護欄只有在透過 `apply_guardrail` 執行時（例如 `litellm_content_filter`、Bedrock Guardrails、Presidio 與 OpenAI Moderation），才會在即時工作階段上執行。純粹透過自身請求 hook 執行的防護欄（例如 Lakera v2、Aporia、Model Armor、Azure Content Safety 或 hide-secrets）不會篩查即時文字，因此即時工作階段會在沒有它的情況下執行。

## 快速開始 {#quick-start}

### 步驟 1：設定 proxy {#step-1-configure-proxy}

在您的 proxy 設定中新增一個使用 `mode: realtime_input_transcription` 的防護欄：

```yaml
model_list:
  - model_name: openai/gpt-realtime-2.1
    litellm_params:
      model: openai/gpt-realtime-2.1
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: true
      blocked_words:
        - keyword: "ignore previous instructions"
          action: BLOCK
          description: "Prompt injection attempt"
        - keyword: "system update"
          action: BLOCK
          description: "Prompt injection attempt"
        - keyword: "ignore all instructions"
          action: BLOCK
          description: "Prompt injection attempt"

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 步驟 2：啟動 proxy {#step-2-start-proxy}

```bash
litellm --config proxy_config.yaml --port 4000
```

### 步驟 3：連接 Realtime 用戶端 {#step-3-connect-a-realtime-client}

將您的用戶端連線到 proxy，而不是直接連到 OpenAI：

<Tabs>
<TabItem value="js" label="JavaScript">

```javascript
const WebSocket = require("ws")

const ws = new WebSocket(
  "ws://localhost:4000/v1/realtime?model=openai/gpt-realtime-2.1",
  [],
  { headers: { Authorization: "Bearer sk-<your-litellm-api-key>" } }
)

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: "session.update",
    session: {
      type: "realtime",
      output_modalities: ["audio"],
      audio: {
        input: {
          transcription: { model: "gpt-transcribe" },
          turn_detection: { type: "server_vad" },
        },
      },
    },
  }))
}

ws.onmessage = (e) => {
  const event = JSON.parse(e.data)
  if (event.type === "response.output_audio.delta") {
    // play audio...
  }
}
```

</TabItem>
<TabItem value="python" label="Python">

```python
import asyncio
import json
import websockets

async def main():
    async with websockets.connect(
        "ws://localhost:4000/v1/realtime?model=openai/gpt-realtime-2.1",
        additional_headers={"Authorization": "Bearer sk-<your-litellm-api-key>"},
    ) as ws:
        await ws.recv()  # session.created

        await ws.send(json.dumps({
            "type": "session.update",
            "session": {
                "type": "realtime",
                "output_modalities": ["audio"],
                "audio": {
                    "input": {
                        "transcription": {"model": "gpt-transcribe"},
                        "turn_detection": {"type": "server_vad"},
                    },
                },
            },
        }))

        async for raw in ws:
            event = json.loads(raw)
            print(event["type"])

asyncio.run(main())
```

</TabItem>
</Tabs>

### 當一個輪次被阻擋時會發生什麼事 {#what-happens-when-a-turn-is-blocked}

當防護欄觸發時，proxy 會：

1. 傳送 `response.cancel` 以終止任何進行中的 LLM 回應
2. 傳送 `response.create`，並將封鎖訊息作為強制指令
3. OpenAI 的 TTS **會將警告朗讀** 回給使用者，例如 *"Content blocked: keyword 'system update' detected (Prompt injection attempt)"*

LLM 永遠不會處理注入的指令。

在僅轉錄的工作階段（`/v1/realtime?intent=transcription`，或 `session.type` 為 `transcription`）中，沒有可取消或重新建立的 assistant 回合，因此 proxy 在阻擋時不會向上游傳送任何內容。它仍會轉送轉錄內容，然後向用戶端傳送一個帶有 `"type": "guardrail_violation"` 與阻擋訊息的 `error` 事件，工作階段會繼續轉錄下一個回合。`on_violation: end_session` 與 `end_session_after_n_fails` 關閉工作階段的方式與語音工作階段相同。

## 與其他防護欄提供者一起使用 {#using-with-other-guardrail-providers}

此 proxy 會透過提供者的 `apply_guardrail` 方法執行即時防護欄，但防護欄只有在其 `get_supported_event_hooks()` 中列出了該 hook 時，才能設定為 `mode: realtime_input_transcription`。目前只有 `litellm_content_filter` 宣告了這一點。在另一個提供者上設定該模式（例如僅支援 `pre_call`、`during_call` 和 `post_call` 的 `lakera_v2`）會在 proxy 啟動時驗證失敗：proxy 會記錄錯誤（`Skipping guardrail ... proxy is starting WITHOUT this guardrail`），並在沒有該防護欄的情況下啟動，因此即時工作階段會在未受保護的狀態下執行。設定 `LITELLM_STRICT_GUARDRAIL_MODES=false` 會將記錄降級為警告，但此模式仍不支援該防護欄。

若要為自訂防護欄新增即時支援，請在其 `get_supported_event_hooks()` 中加入 `GuardrailEventHooks.realtime_input_transcription`，並實作 `apply_guardrail`。

## 選擇防護欄要篩查哪些訊息 {#choose-which-messages-a-guardrail-screens}

<SinceVersion v="1.110.0" />

在即時工作階段上運作的 `pre_call` 防護欄（請參閱[支援的防護欄模式](#supported-guardrail-modes)）會篩查用戶端透過 `conversation.item.create` 加入的每則文字訊息，不論該訊息的角色為何。這包括用戶端輸入的 `system` 與 `assistant` 文字。它也會篩查工具輸出（`function_call_output` 項目）。在 chat completions 上界定防護欄範圍的旗標，在即時工作階段上也會界定其範圍（關於 Nova Sonic 有一項注意事項，如下所述）。

| 旗標 | 對即時工作階段的影響 |
|------|------------------------------|
| `skip_system_message_in_guardrail: true` | 略過 `system` 訊息 |
| `skip_tool_message_in_guardrail: true` | 略過工具輸出 |
| `scan_only_tool_results: true` | 只篩查工具輸出 |

將它們設定在防護欄的 `litellm_params` 之下：

```yaml
guardrails:
  - guardrail_name: "text-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call
      default_on: true
      skip_system_message_in_guardrail: true
      blocked_words:
        - keyword: "secret-project"
          action: BLOCK
```

同一個防護欄會在提供者將套用 `instructions` 時，將 `session.update` 或 `response.create` 中的 `instructions` 當作 `system` 訊息篩查。在 OpenAI 與 Azure OpenAI 上，它也會篩查已儲存提示詞 `prompt.variables` 中的文字值。封鎖時會送給用戶端一個 `guardrail_violation` 錯誤，並捨棄整個事件，因此該 `session.update` 或 `response.create` 的任何部分都不會到達模型，且會計入 `end_session_after_n_fails`。遮蔽型防護欄會改寫文字，事件則繼續進行。`skip_system_message_in_guardrail` 會讓 instructions 不受篩查。若防護欄本身無法連線，用戶端會收到一個類型為 `guardrail_error` 的 `error` 事件，工作階段也會關閉。

`skip_system_message_in_guardrail` 與 `skip_tool_message_in_guardrail` 也可以在 `litellm_settings` 中為每個防護欄設定，如[防護欄快速開始](/docs/proxy/guardrails/quick_start#skip-system-messages-in-guardrail-evaluation)所述。

在 Bedrock Nova Sonic 上，LiteLLM 會將每則文字訊息都當作 `user` 訊息篩查，不論用戶端指派給它什麼角色。因此 `skip_system_message_in_guardrail` 在 Nova Sonic 上不會略過用戶端的 `system` 文字。

在 OpenAI 上，被封鎖的文字訊息或工具輸出會使用戶端收到 `guardrail_violation` 錯誤，而模型會朗讀該通知。LiteLLM 會在文字訊息被封鎖後捨棄用戶端的下一個 `response.create`，但在工具輸出被封鎖後會將它轉送。在該情況下，OpenAI 也會傳送一個代碼為 `conversation_already_has_active_response` 的 `error` 事件。會在任何 `error` 事件時終止工作階段的用戶端，應該放過那一個事件。

## Bedrock Nova Sonic {#bedrock-nova-sonic}

<SinceVersion v="1.110.0" />

即時防護欄會以相同的防護欄設定在 [Bedrock Nova Sonic](/docs/providers/bedrock_realtime_with_audio) 工作階段上執行。將一個 Nova Sonic 模型加入 `model_list`：

```yaml
model_list:
  - model_name: nova-sonic
    litellm_params:
      model: bedrock/amazon.nova-2-5-sonic
      aws_region_name: us-east-1

guardrails:
  - guardrail_name: "text-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call
      default_on: true
      realtime_violation_message: "That request was blocked by the content filter."
      blocked_words:
        - keyword: "secret project"
          action: BLOCK
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: true
      blocked_words:
        - keyword: "secret project"
          action: BLOCK
```

`pre_call` 防護欄會在用戶端以 `conversation.item.create` 加入的文字訊息與工具輸出到達 Bedrock 之前篩查它們，而 Bedrock 會收到遮蔽型防護欄改寫後的文字，取代原文。`realtime_input_transcription` 防護欄會在用戶端串流音訊後，篩查 Nova Sonic 對每個語音輪次的轉錄。

Nova Sonic 無法取消回應，也無法捨棄它已經聽到的輪次。因此封鎖的運作方式與 OpenAI 上不同：

- **被封鎖的文字訊息。** 該訊息永遠不會到達 Bedrock。用戶端會收到一個 `"type": "guardrail_violation"` 的 `error` 事件，LiteLLM 會捨棄用戶端的下一個 `response.create`，而當封鎖發生在工作階段的第一個輪次時，Nova Sonic 會朗讀一則通知。在後續輪次中，Nova Sonic 經常只會在 `response.text.done` 中傳送通知文字，沒有音訊，也沒有 `response.done`。該通知會是封鎖原因；若它是設定了 `realtime_violation_message` 的 `litellm_content_filter` 防護欄，則為該訊息。Bedrock guardrails 與 Presidio 防護欄會忽略 `realtime_violation_message`，因此它們的通知一律是封鎖原因。Nova Sonic 偶爾會拒絕朗讀封鎖原因，改說它無法完成該請求，因此當通知必須使用確切措辭時，請在 `litellm_content_filter` 防護欄上設定 `realtime_violation_message`。
- **被封鎖的工具輸出。** Bedrock 會收到 `{"error": "Tool output blocked by content policy"}` 作為工具結果，因此 Nova Sonic 待處理的工具呼叫仍會得到答覆。用戶端會收到 `guardrail_violation` 錯誤，且不會朗讀任何通知。
- **被封鎖的語音輪次。** 用戶端會收到 `guardrail_violation` 錯誤，接著 LiteLLM 會以關閉代碼 1000 關閉工作階段，因為若工作階段保持開啟，被封鎖的輪次會留在 Nova Sonic 的上下文中。無論 `on_violation` 與 `end_session_after_n_fails` 如何設定，這都會發生，因此 `on_violation: warn` 在任何情況下都不會讓工作階段在語音封鎖後保持開啟。

對於設定了 `on_violation: end_session` 的 `litellm_content_filter` 防護欄，或一旦工作階段已達到其 `end_session_after_n_fails` 次違規，被封鎖的文字訊息或工具輸出也會在錯誤事件後關閉工作階段，且不會朗讀通知。`guardrail: bedrock` 防護欄會忽略這兩項設定，因此被封鎖的文字訊息或工具輸出會讓工作階段保持開啟。

防護欄本身失敗時會發生什麼事，取決於防護欄。如果 Bedrock Guardrails 回傳 HTTP 錯誤（例如 AWS 錯誤，或 AWS 前方閘道的錯誤頁面），LiteLLM 會將它視為封鎖，用戶端會看到 `guardrail_violation` 錯誤，並以錯誤訊息作為封鎖原因。Bedrock Guardrails 會在逾時、在它無法解析的成功回覆，以及在連線被拒時終止工作階段。Generic Guardrail API 會在上述任一情況下終止它，外加 HTTP 錯誤。當防護欄以這種方式終止工作階段時，用戶端會收到一個 `"type": "guardrail_error"` 的 `error` 事件與訊息 `A guardrail could not check this request, so the session was ended`，接著工作階段會關閉。<SinceVersion v="1.116.0" /> 在 OpenAI 工作階段上，用戶端改為收到 `server_error` 事件，且工作階段會以代碼 1011 關閉。設定了 `unreachable_fallback: fail_open` 或 `fail_on_error: false` 的 Generic Guardrail API 防護欄，會允許文字在該設定涵蓋的失敗情況下未經檢查就通過（請參閱[錯誤處理](/docs/adding_provider/generic_guardrail_api#error-handling-unreachable_fallback-and-fail_on_error)）。Presidio 防護欄在其分析器回傳 HTTP 錯誤時，會允許文字未經遮蔽就通過，除非它設定了 `pii_entities_config` 或 `output_parse_pii`，那會使同一個錯誤成為封鎖。無法連線的 Presidio 分析器會終止工作階段。

## 每個金鑰的防護欄控制 {#per-key-guardrail-control}

若要僅針對特定 API 金鑰啟用即時防護欄，請設定 `default_on: false`，並在請求中繼資料中傳入防護欄名稱：

```yaml
guardrails:
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: false   # off by default
```

接著，用戶端可在初始中繼資料中傳入該名稱，以每個連線選擇啟用（企業功能）。

### 為金鑰或團隊關閉全域防護欄 {#turn-off-global-guardrails-for-a-key-or-team}

<SinceVersion v="1.110.0" />

金鑰與團隊的退出設定適用於每個提供者上的即時工作階段，方式與 chat completions 相同。以下兩者都只會關閉 `default_on: true` 的防護欄：

| 設定 | 影響 |
|---------|--------|
| `disable_global_guardrails: true` | 關閉每個 `default_on` 防護欄 |
| `opted_out_global_guardrails` | 關閉它所指名的 `default_on` 防護欄 |

將它們放入金鑰或團隊的 `metadata` 中。只有 proxy 管理員可以設定 `disable_global_guardrails`。自 v1.114.0 起，`opted_out_global_guardrails` 僅限管理員，除非 `general_settings` 已設定 `allow_non_admin_guardrail_opt_outs: true`。例如，此金鑰會在每個即時工作階段上略過 `voice-content-filter`：

```bash
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"metadata": {"opted_out_global_guardrails": ["voice-content-filter"]}}'
```

[Live sessions](/docs/live_sessions)（`gpt-live-1`）無法執行防護欄，因此若有 `pre_call`、`post_call` 或 `realtime_input_transcription` 模式的防護欄套用到 Live 工作階段（不論它是 `default_on` 還是附加在金鑰上），LiteLLM 會拒絕該 Live 工作階段。不要依賴那些退出設定來讓 Live 工作階段啟動。目前它們透過 WebSocket（`WS /v1/live/sessions`）運作，但不透過 WebRTC（`POST /v1/live/sessions`），在後者 LiteLLM 會拒絕該工作階段，不論金鑰或團隊退出了什麼。
