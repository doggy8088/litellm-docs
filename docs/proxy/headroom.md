import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 提示壓縮（Headroom） {#prompt-compression-headroom}

Headroom 是 LLM 應用程式的上下文最佳化層。它會在工具輸出、資料庫結果、檔案讀取與 RAG 負載到達模型之前先進行壓縮，因此請求只使用一小部分的 token。它可能會從大型工具輸出中省略項目，這可能會改變答案。

這可在 `/v1/chat/completions` 與 `/v1/messages`（Anthropic 格式）上使用。

## 示範 {#demo}

<iframe width="840" height="500" src="https://www.loom.com/embed/6cb57484c5444c9aa0585db1a1b17bb5" frameBorder="0" allowFullScreen></iframe>

## 架構 {#architecture}

Headroom 以 sidecar 服務的方式與 LiteLLM 並行執行。用戶端流量會照常送到 LiteLLM 閘道；LiteLLM 會在 `pre_call` 步驟中以 in-process 方式呼叫 Headroom 來重寫訊息，接著將壓縮後的負載轉送給上游 LLM。用戶端與上游 LLM 提供者不會直接與 Headroom 互相通訊。

![用戶端到 LiteLLM 到 LLM，Headroom 以 sidecar 方式附加到 LiteLLM](/img/headroom_architecture.png)

## 需求 {#requirements}

<SinceVersion v="1.92.0" />

您需要可連線的 Headroom proxy。請參閱下方的 [部署 Headroom](#deploy-headroom) 以取得單一檔案的 Dockerfile。

若要在穩定版發布前進行測試，請使用 [v1.92.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.92.0-dev.1) 開發版。

## 快速開始 {#quick-start}

### 1. 在您的設定中定義防護欄 {#1-define-the-guardrail-in-your-config}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: https://your-headroom-service
      api_key: os.environ/HEADROOM_API_KEY  # the HEADROOM_PROXY_TOKEN Headroom was started with
      ccr_retrieval: false  # leave on only when LiteLLM reaches Headroom over loopback
#     default_on: true [OPTIONAL]
```

只有 `pre_call` 有意義；guardrail 對回應不執行任何操作。

如果您希望透過 proxy 的每個請求都經過壓縮，請加入 `default_on: true`。若您希望壓縮採用 opt-in，請保持關閉（在逐步推廣給部分使用者或工作負載時建議如此）。

### 2. 啟動 LiteLLM 閘道 {#2-start-the-litellm-gateway}

```shell
litellm --config config.yaml
```

### 3. 發送請求 {#3-send-a-request}

<Tabs>
<TabItem label="OpenAI 格式" value="openai">

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "{{anthropic}}",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Summarize the prior conversation..."}
    ],
    "guardrails": ["headroom-compression"]
  }'
```

</TabItem>
<TabItem label="Anthropic 格式" value="anthropic">

```shell
curl -i http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "{{anthropic}}",
    "max_tokens": 1024,
    "messages": [
      {"role": "user", "content": "Summarize the prior conversation..."}
    ],
    "litellm_metadata": {"guardrails": ["headroom-compression"]}
  }'
```

</TabItem>
</Tabs>

訊息會以 JSON 主體 `{"messages": [...], "model": "<model>"}` 傳送至位於 `{api_base}/v1/compress` 的 headroom 服務。回傳的 `messages` 清單會在 LLM 呼叫前取代請求負載。使用 [`gateway_turn: true`](#keep-the-prompt-cache-warm-gateway-turn) 時，防護欄改為在一次呼叫中傳送訊息、系統提示、工具與工具選擇，並套用 Headroom 回傳的內容。

## 依金鑰啟用壓縮 {#enabling-compression-per-key}

當未設定 `default_on` 時，壓縮只會對 opt-in 的請求執行。典型的管理員模式是將 guardrail 附加到虛擬金鑰，讓使用該金鑰的開發者可自動獲得壓縮，而不需要變更其用戶端程式碼。

建立一個已附加 Headroom 的金鑰：

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
        "guardrails": ["headroom-compression"]
      }'
```

使用回傳金鑰所提出的每個請求，都會在到達 LLM 之前先經過 `headroom-compression`。若要附加到既有金鑰，請使用 `/key/update` 與相同的 `guardrails` 欄位。

## 依請求啟用壓縮 {#enabling-compression-per-request}

用戶端可在單次呼叫中 opt-in，而不需要管理員介入。

<Tabs>
<TabItem label="OpenAI 格式" value="openai-perreq">

在請求主體中傳入 `guardrails` 陣列：

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-..." \
  -d '{
    "model": "{{anthropic}}",
    "messages": [...],
    "guardrails": ["headroom-compression"]
  }'
```

</TabItem>
<TabItem label="Anthropic 格式" value="anthropic-perreq">

`/v1/messages` 沒有頂層 `guardrails` 欄位，因此請透過 `litellm_metadata` 進行 opt-in：

```shell
curl -i http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-..." \
  -d '{
    "model": "{{anthropic}}",
    "max_tokens": 1024,
    "messages": [...],
    "litellm_metadata": {"guardrails": ["headroom-compression"]}
  }'
```

</TabItem>
</Tabs>

回應會包含 `x-litellm-applied-guardrails: headroom-compression` 標頭，只要防護欄有附加就會包含，即使是略過 Headroom 的請求也一樣，因此請檢查支出記錄列上的 `guardrail_information` 以確認壓縮確實有執行。

### `x-headroom-bypass` 僅會關閉壓縮 {#x-headroom-bypass-only-ever-switches-compression-off}

LiteLLM 會在 guardrail 本身的程式碼看到任何標頭之前，先決定 `headroom-compression` 是否會在特定請求上執行：該決定來自 `default_on` 中的 `config.yaml`、guardrail 是否附加到呼叫端的金鑰或團隊，或前面所示的每請求 `guardrails` / `litellm_metadata.guardrails` opt-in。只有在該決定回傳「執行它」之後，guardrail 才會檢查 `x-headroom-bypass`，而它唯一視為繞過的值是字面字串 `true`，並以不區分大小寫方式比對。任何其他值，包括 `false`、空白標頭，或完全沒有標頭，都不會產生影響，且會讓 guardrail 如既定排程般繼續執行。

具體而言：在 `default_on: false` 且呼叫端的金鑰未附加 `headroom-compression` 的情況下，送出 `x-headroom-bypass: false` 不會為該請求開啟壓縮，而且也沒有任何每請求標頭可以做到這件事。每請求跳過壓縮是可行的（`x-headroom-bypass: true`，如上方 Claude Code 章節所述）；若要在沒有管理員介入的情況下啟用它，則需要 `guardrails` / `litellm_metadata.guardrails` 欄位，而不是標頭。

## 讓提示快取保持熱狀態（gateway turn） {#keep-the-prompt-cache-warm-gateway-turn}

<SinceVersion v="1.116.0" />

若要在穩定版發布前進行測試，請使用 [v1.116.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.116.0-dev.1) 開發版。

預設情況下，防護欄只會將它可以壓縮的訊息傳送給 Headroom，而 Headroom 會各自獨立壓縮每個請求。在長時間的代理程式工作階段中，這樣做的成本可能高於節省的金額。提供者的提示快取會從開頭逐位元組比對請求，因此當較早的回合以與上次不同的形式從 Headroom 回來時，快取的前綴就不再相符，提供者會以完整的輸入費率再次向您收費。

`gateway_turn: true` 會在一次呼叫中將請求的訊息、系統提示、工具與工具選擇傳送給 Headroom，並附上 LiteLLM 從呼叫端工作階段衍生出的工作階段 id。Headroom 會記住它為該工作階段每個較早回合回傳的內容，並原封不動地回傳那些回合，只壓縮新的部分，因此提供者在上一個回合快取的前綴仍會相符。接著 LiteLLM 會轉送 Headroom 回傳的請求。請將它用於長時間、大量使用工具的工作階段，例如透過 LiteLLM 傳送的 Claude Code 或 Codex。對於一次性提示與簡短對話，預設的逐訊息壓縮較為合適。

```yaml showLineNumbers title="config.yaml"
guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: http://headroom:8787
      api_key: os.environ/HEADROOM_API_KEY
      gateway_turn: true
      compression_mode: lossless   # or lossy_inline
      ccr_retrieval: false
```

gateway turn 需要 headroom-ai 0.44.0 或更新版本。比本節開頭版本更舊的 LiteLLM 會接受 `gateway_turn: true` 而不報錯，並忽略它。`ccr_retrieval: false` 可避免退回逐訊息壓縮的請求取得模型無法解析的標記，如 [部署 Headroom](#deploy-headroom) 所述。當 Headroom 拒絕 gateway turn 時（例如較舊的 Headroom），LiteLLM 會記錄一則警告，指出 Headroom 傳送的 HTTP 狀態，並在接下來 5 分鐘使用逐訊息壓縮，之後再重試 gateway turn。

傳送一個帶有工具與工作階段標頭的請求：

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -H "x-litellm-session-id: incident-42" \
  -d '{
    "model": "{{openai_small}}",
    "reasoning_effort": "none",
    "guardrails": ["headroom-compression"],
    "messages": [{"role": "user", "content": "Did the api service log any errors? Use the tool."}],
    "tools": [{"type": "function", "function": {
      "name": "read_logs",
      "description": "Read the service logs.",
      "parameters": {"type": "object", "title": "ReadLogsArgs",
        "properties": {"service": {"type": "string", "title": "Service", "examples": ["api"]}},
        "required": ["service"]}}}]
  }'
```

回應會帶有 `x-litellm-applied-guardrails: headroom-compression`，而提供者收到的 `read_logs` 不含其 `title` 與 `examples` 欄位。以相同的 `x-litellm-session-id` 傳送下一個回合，一旦工作階段的提示長到足以讓提供者快取，`usage.prompt_tokens_details.cached_tokens` 就會涵蓋較早的回合。

`compression_mode` 決定 Headroom 可以變更多少：

| `compression_mode` | Headroom 變更的內容 | 取捨 |
| ------------------ | --------------------- | --------- |
| `lossless`（預設） | 主要是工具定義。它會移除範例、標題與棄用旗標等註解，並摺疊說明中的空白。工具輸出保留相同資訊，但形式可能改變。Headroom 會去除終端機顏色代碼、將一長串相同的行替換為重複次數、將 grep 相符結果依檔案或目錄標題分組、從 diff 中移除 `index` 行，並依目錄將長檔案清單分組。 | 除了 diff `index` 行中的雜湊與檔案模式，以及下方的結構描述問題之外，模型取得的資訊相同，因此答案不應改變。它在對話上節省很少，在 grep、diff 與重複的工具輸出上節省較多，而主要收益是提示快取持續有效。在 Headroom 容器上設定 `HEADROOM_LOSSLESS_COMPACTION=0` 可讓工具輸出保持原樣。 |
| `lossy_inline` | 還會就地縮短大型工具輸出，例如以更精簡的形式寫入大型 JSON 陣列或從中移除項目，並移除它判斷為較不重要的記錄行。節省多少取決於內容。 | 節省的 token 多得多，但可能移除模型需要的細節，進而改變答案，而且在此路徑上模型無法取回原始內容。當 token 成本比確切的工具輸出更重要時，請選擇它。 |

headroom-ai 0.46.0 也會在 `title`、`example` 與 `deprecated` 等鍵是資料而非註解時將其移除，因為它會在除了直接位於 `properties` 之下以外的所有地方移除它們。工具的 `enum`、`const` 與 `default` 值內的物件會失去這些鍵，因此遵循結構描述的模型可能傳送工具會拒絕的值。`$defs`、`definitions`、`patternProperties`、`dependentSchemas`、`dependentRequired` 或 `dependencies` 之下同名的項目也會消失，因此針對具有其中一個名稱的屬性的相依性規則會消失，每個 `$id` 也一樣，這會破壞任何指向它們的 `$ref`（[headroom#5340](https://github.com/headroomlabs-ai/headroom/pull/5340) 追蹤此修復）。如果您的工具使用這類鍵與項目，請將其重新命名。

在任一模式下，當 Headroom 容器上設定了 `HEADROOM_TOOL_DESC_MAX_CHARS` 時，Headroom 也會縮短工具說明，而安裝在 Headroom 上的任何 turn hook 都會在請求上執行。LiteLLM 只套用 Headroom 回覆中的這些欄位：`messages`（或 `/v1/responses` 上的 `input`）、`system`、`instructions`、`tools` 與 `tool_choice`，以及 Headroom 加入的任何 `anthropic-beta` 值。其他每個欄位都會以用戶端傳送的原樣送往提供者。

LiteLLM 會從用戶端自己的工作階段標頭讀取工作階段 id。Claude Code 與 Codex 已經會傳送一個。其他用戶端可以傳送 `x-litellm-session-id`。若沒有工作階段 id，gateway turn 仍會執行，但 Headroom 沒有可重播的工作階段，因此它會各自獨立壓縮每個請求。

開啟前應了解的幾種行為：

- **工作階段的第一個請求可能錯失快取。** Headroom 會重寫工具定義，因此第一個請求無法重用未使用 gateway turn 傳送的請求所寫入的提示快取。非常短的工作階段因此可能花費更多。
- **緩慢的 Headroom 會延遲請求。** 每個帶有工具或歷史記錄的請求都會先呼叫 Headroom，因此卡住的 Headroom 會將請求延遲最多 `timeout`（預設 60 秒）；當 Headroom 先以 503 回覆（例如工作階段忙碌）而 LiteLLM 再詢問一次時，則為兩倍。逾時、錯誤或 413 以外的 4xx 之後，該 LiteLLM worker 會在接下來 5 分鐘使用逐訊息壓縮，之後再重試 gateway turn。每個 worker 與每個防護欄各自保留自己的暫停。暫停只對逐訊息壓縮不會傳送給 Headroom 的請求有幫助，例如帶有工具的單一使用者訊息。帶有較早回合的請求在暫停期間仍會呼叫 Headroom，因此卡住的 Headroom 仍會將它們延遲最多 `timeout`，而在 `fail_closed` 時它們接著會以 502 失敗。逐訊息壓縮可能以與 gateway turn 不同的形式回傳較早回合，因此該 worker 上的長時間工作階段會在暫停開始時錯失一次提示快取，在暫停結束時再錯失一次。
- **失敗的 gateway turn。** 當呼叫失敗或逾時時，如果請求有逐訊息壓縮會傳送給 Headroom 的訊息，它會遵循 `unreachable_fallback`，因此 `fail_closed` 會以 502 拒絕它。否則它會未經壓縮地送往提供者。當 Headroom 連續兩次回覆 `compression_timeout` 時，請求也會未經壓縮地繼續，無論 `unreachable_fallback` 的設定為何。
- **多個 Headroom 複本。** 在任一模式下，只有服務過工作階段上一個回合的複本持有它在較早回合回傳的內容，因此另一個複本可能以不同方式壓縮那些回合並破壞快取。請將每個工作階段路由到相同的複本，或在每個複本上設定 `HEADROOM_COMPRESS_SESSION_STORE=redis://...`，讓任何複本都能服務下一個回合。LiteLLM 會在每個具有工作階段 id、且可與金鑰、使用者、團隊、組織或代理程式連結的呼叫上傳送 `x-headroom-affinity` 標頭。請使用負載平衡器的標頭雜湊或黏性工作階段設定依它進行路由。
- **LiteLLM 改用逐訊息壓縮的情況。** LiteLLM 無法與金鑰、使用者、團隊、組織或代理程式連結的請求永遠不會走 gateway turn。工具帶有 `authorization` 或 `headers` 欄位的請求，以及送往已開啟 `skip_system_message_in_guardrail`、`skip_tool_message_in_guardrail` 或 `scan_only_tool_results` 的防護欄的請求（包括透過前兩者的 `litellm_settings` 預設值），也會停留在逐訊息壓縮，因為否則 Headroom 會看到防護欄被告知不要碰的資料。
- **原生 Gemini 與 Bedrock Converse 不會被壓縮。** Gemini 原生 `generateContent` 格式的請求，以及透過 Bedrock Converse pass-through 傳送的請求，完全不會獲得 Headroom 壓縮，無論是否有 gateway turn，即使回應仍在 `x-litellm-applied-guardrails` 中列出 `headroom-compression`。請透過 `/v1/chat/completions` 呼叫相同的模型以使其被壓縮。
- **此路徑上沒有擷取功能。** gateway turn 不會加入 `headroom_retrieve` 工具，因此 `ccr_retrieval` 對它沒有效果。

### 與提示快取搭配使用 {#pair-it-with-prompt-caching}

gateway turn 可保持前綴穩定。OpenAI 會自行快取長提示，但 Claude 模型只有在請求以 `cache_control` 要求時才會快取。如果您的用戶端已經以 `cache_control` 標記其提示，就不需要再做任何事。對於沒有這樣做的用戶端，LiteLLM 可以用 [`cache_control_injection_points`](../tutorials/prompt_caching) 加入標記，或對於 Claude 模型使用 `enable_anthropic_prompt_caching`。LiteLLM 會在 Headroom 執行後加入它們，因此它們不會影響 Headroom 壓縮的內容。

兩者都是 opt-in，gateway turn 不會開啟它們。快取寫入的成本高於一般的輸入 token（Anthropic 5 分鐘快取為 1.25 倍），因此永遠不會再傳送的一次性提示會支付寫入溢價，卻沒有之後的快取讀取來彌補。請為服務長時間工作階段的部署開啟它們，讓每次寫入都在下一個回合被讀回。提供者會依傳送它的上游憑證快取前綴，而不是依終端使用者，因此開啟它們會讓該共用帳戶上每個呼叫端的提示都可快取，如 [`enable_anthropic_prompt_caching`](./config_settings.md) 所述。

## 自動路由器後方的壓縮 {#compression-behind-an-auto-router}

[auto router](./auto_routing.md) 所服務的請求會進行兩次呼叫，一次用於分類請求，另一次則是送往它所路由到的模型。預設情況下，兩者都會看到相同的壓縮文字。從 v1.101.0 起，router 可以為每個 hop 指定一個 compression guardrail，或將任一者設為 `none`，並搭配 `auto_router_routing_compression` 與 `auto_router_model_compression`。設定任一欄位都會讓 router 負責其自身請求的壓縮，並停用上述對這些請求的 guardrail，無論這些 guardrail 是附加到金鑰、團隊，還是請求主體。請參閱 [壓縮](./auto_routing.md#compression)。

## Claude Code 使用方式 {#claude-code-usage}

這是最常見的推廣方式：平台管理員希望為一個透過 Claude Code 處理大量流量的團隊降低輸入 token 成本，而不需要每位開發者都變更其設定。

流程分為三個步驟。

**管理員：在 `config.yaml` 中註冊 Headroom。** 如 Quick Start 所示定義 `headroom-compression`，並設定 `gateway_turn: true` <SinceVersion v="1.116.0" />，讓提示快取在整個工作階段保持熱狀態；較舊的 LiteLLM 會忽略它（請參閱 [讓提示快取保持熱狀態](#keep-the-prompt-cache-warm-gateway-turn)）。關閉 `default_on`，如此只有 opt-in 的金鑰才會獲得壓縮。

```yaml showLineNumbers title="config.yaml"
guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: http://headroom:8787
      api_key: os.environ/HEADROOM_API_KEY
      gateway_turn: true
      ccr_retrieval: false
```

**管理員：發行一個附加 Headroom 的每位開發者金鑰。** 每位開發者都會取得一個綁定了 guardrail 的虛擬金鑰。

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
        "key_alias": "claude-code-alice",
        "guardrails": ["headroom-compression"],
        "models": ["{{anthropic}}"],
        "metadata": {"team": "claude-code-rollout"}
      }'
```

**開發者：將 Claude Code 指向 proxy。** 不需要變更程式碼；Claude Code 會從環境中讀取 `ANTHROPIC_BASE_URL` 與 `ANTHROPIC_AUTH_TOKEN`。

```shell
export ANTHROPIC_BASE_URL="https://your-litellm-proxy.example.com"
export ANTHROPIC_AUTH_TOKEN="sk-the-key-the-admin-issued"

claude --model {{anthropic}}
```

從這裡開始，防護欄會在 Claude Code 的 `/v1/messages` 請求送往 Anthropic 之前先在其上執行。沒有工具也沒有較早回合的請求（例如 Claude Code 的簡短背景呼叫）會略過 Headroom。開發者保留其平常的 Claude Code 設定，不過 [讓提示快取保持熱狀態](#keep-the-prompt-cache-warm-gateway-turn) 下列出的行為（例如 Headroom 緩慢時的延遲）仍適用於他們。若要驗證壓縮確實有執行，管理員可檢查對應支出記錄列上的 `guardrail_information`。對於略過 Headroom 的請求，它沒有 Headroom 項目。逾時後未經壓縮繼續的請求，當 LiteLLM 停止等待時會顯示 `guardrail_failed_to_respond`；當 Headroom 回報其自己的壓縮逾時時，則顯示 `success` 且沒有 token 計數。`x-litellm-applied-guardrails: headroom-compression` 回應標頭無法區分它們，因為 LiteLLM 也會在略過的請求上設定它。

若要確認執行的是 gateway turn 而非逐訊息壓縮，請在 `general_settings` 下設定 `store_prompts_in_spend_logs: true`，因為若沒有它，支出記錄只保留 Headroom 回覆中的 token 計數。該設定會將每個請求的提示與回應儲存在支出記錄中，因此檢查完畢後請再將它關閉。使用 `spend_logs_prompt_storage: latest_turn`，或在選擇不儲存提示的金鑰或團隊上，支出記錄仍只保留 token 計數。設定它之後，當 gateway turn 修剪了工具定義時，`guardrail_information` 中的 `transforms_applied` 會列出 `tool_schema_compaction`，而逐訊息壓縮永遠不會這樣做。工作階段第二個回合起的高快取讀取 token 顯示快取保持熱狀態，但逐訊息壓縮也可能顯示它們，因此它們無法告訴您執行的是哪一種。

如果 LiteLLM 記錄顯示 `answered the gateway turn with HTTP`，表示 gateway turn 並未執行。該行中的狀態說明了原因。200 或 400 通常表示 Headroom 比 0.44.0 更舊，而請求仍會獲得逐訊息壓縮。401 表示 `api_key` 與 `HEADROOM_PROXY_TOKEN` 不相符，404 表示 Headroom 啟動時沒有設定 `HEADROOM_COMPRESS_ALLOW_REMOTE=1`。在後兩種情況下，逐訊息壓縮也會失敗，因此在使用預設的 `unreachable_fallback: fail_closed` 時，有較早回合需要壓縮的請求會取得 502，直到設定修復為止。

如果開發者想針對單一請求略過壓縮，可在該次呼叫上設定 `x-headroom-bypass: true` 標頭。

## 驗證 Headroom 已執行 {#validate-headroom-ran}

在 Admin UI 中，打開 **Logs** 內一個經過 Headroom 的請求，捲動到 **Guardrails & Policy Compliance** 面板，您會看到 `headroom-compression` 列在 **Request Lifecycle** 下方，作為一個具有延遲時間的 `pre-call` 步驟，並且在 **Evaluation Details** 下方也有一筆項目。 

![LiteLLM Logs UI 中的 Headroom guardrail](/img/headroom_logs.png)

## 部署 Headroom {#deploy-headroom}

Headroom 是開放原始碼（PyPI 上的 [headroom-ai](https://github.com/headroomlabs-ai/headroom)，Apache-2.0）。以下是部署 headroom proxy 的 dockerfile

```Dockerfile
FROM python:{{python_version}}-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential \
    && pip install --no-cache-dir "headroom-ai[proxy]==0.46.0" \
    && apt-get purge -y build-essential \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

EXPOSE 8787
ENV HEADROOM_TELEMETRY=off
ENV HEADROOM_COMPRESS_ALLOW_REMOTE=1
CMD ["headroom", "proxy", "--host", "0.0.0.0", "--port", "8787"]
```

以輸入 token 執行它，並將相同的值作為防護欄的 `api_key` 提供給 LiteLLM：

```shell
docker build -t headroom-proxy .
export HEADROOM_API_KEY="$(openssl rand -hex 32)"
docker network create litellm
docker run -d --name headroom --network litellm -p 127.0.0.1:8787:8787 -e HEADROOM_PROXY_TOKEN="$HEADROOM_API_KEY" headroom-proxy
```

在相同的 `litellm` 網路上執行 LiteLLM，讓 `http://headroom:8787` 可以解析。Docker 的預設網路無法解析容器名稱。`-p 127.0.0.1:8787:8787` 只讓您從主機本身連線 Headroom，因為 LiteLLM 是透過網路連線它。

Headroom 在沒有 `HEADROOM_PROXY_TOKEN` 的情況下拒絕在 `0.0.0.0` 上接聽，接著每個不在 loopback 上的呼叫端都必須將它作為 bearer token 傳送，LiteLLM 會從 `api_key` 這樣做。預設情況下，Headroom 也只回覆其自己機器上的呼叫端對 `/v1/compress` 的呼叫，透過 loopback 或透過主機 `localhost` 上發佈的埠，因此另一個容器或另一台主機上的 LiteLLM 會取得 404，直到設定 `HEADROOM_COMPRESS_ALLOW_REMOTE=1` 為止。gateway turn 需要 headroom-ai 0.44.0 或更新版本。

Headroom 只向 loopback 呼叫端提供 `/v1/retrieve`，`ccr_retrieval` 用它來擷取原始內容。當 Headroom 以獨立容器或服務執行時，請設定 `ccr_retrieval: false`，讓逐訊息壓縮不會留下模型無法解析的標記。只有當 LiteLLM 透過 loopback 連線 Headroom 時才保持開啟，例如在相同容器或 pod 中作為 sidecar，或兩者都直接在相同主機上執行。在主機 `localhost` 上發佈的容器埠不算，因為 Headroom 不會將那些呼叫視為 loopback。

### 為什麼 `requests_compressed` 可以是 0 {#why-requests_compressed-can-be-0}

Headroom 預設會保護兩種訊息類型，這是設定在 Headroom 容器本身，而不是 LiteLLM 的 `config.yaml` 中：

- `user`/`system` 訊息，除非設定了 `ENV HEADROOM_COMPRESS_USER_MESSAGES=1`。大多數 Claude Code 流量屬於 `user` 角色，因此預設部署不會壓縮其中任何內容。
- 帶有 Anthropic `cache_control` 標記的訊息，永遠如此。壓縮它們會破壞 prompt-cache 的位元組比對。沒有任何覆寫機制。

使用 `gateway_turn: true` 與 `compression_mode: lossless` 時，Headroom 主要是修剪工具定義，並將一些工具輸出重寫為資訊相同的較短形式。因此 `tokens_saved` 通常很小，在沒有工具的請求上常常為 0，並隨 grep、diff、檔案清單與重複的工具輸出而增加。這是預期的。在該模式下，節省來自提供者帳單上的快取讀取，而壓縮統計不計算這部分。

## 組態參考 {#configuration-reference}

| 參數        | 型別   | 描述                                                                                          |
| ------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| `guardrail`  | str    | 必須為 `headroom`。                                                                                  |
| `mode`       | str    | 使用 `pre_call`。此防護欄對回應不會有任何作用。                                                |
| `api_base`   | str    | headroom 服務的基礎 URL。若無設定，則回退至 `HEADROOM_API_BASE` 環境變數。必填。            |
| `api_key`    | str    | headroom 服務的 Bearer token。若無設定，則回退至 `HEADROOM_API_KEY`。當 Headroom 以 `HEADROOM_PROXY_TOKEN` 啟動時為必填，而它需要該 token 才能在 loopback 以外的位置接聽。 |
| `model`      | str    | 傳遞給 `/v1/compress` 的模型名稱。預設為請求的 `model` 欄位。                      |
| `default_on` | bool   | 對每個請求執行此防護欄，而不需要每次呼叫時個別啟用。預設為 `false`。           |
| `unreachable_fallback` | str | `fail_closed`（預設）會在 Headroom 無法連線或發生錯誤時拒絕請求。`fail_open` 會記錄嚴重錯誤並未經壓縮地轉送請求。 |
| `timeout` | float | <SinceVersion v="1.101.0" /> 等待一次 Headroom 呼叫的秒數。預設為 `60`。 |
| `ccr_retrieval` | bool | <SinceVersion v="1.102.0" /> 僅限逐訊息壓縮。加入 `headroom_retrieve` 工具，讓模型可以擷取 Headroom 壓縮的原始內容，透過 loopback 上的 `/v1/retrieve` 提供。預設為 `true`。除非 LiteLLM 透過 loopback 連線 Headroom，否則請設為 `false`。對 gateway turn 沒有效果。 |
| `gateway_turn` | bool | <SinceVersion v="1.116.0" /> 在一次呼叫中將請求的訊息、系統提示、工具與工具選擇傳送給 Headroom，並套用它回傳的內容，讓提示快取在工作階段內保持熱狀態。需要 headroom-ai 0.44.0 或更新版本。預設為 `false`。請參閱 [讓提示快取保持熱狀態](#keep-the-prompt-cache-warm-gateway-turn)。 |
| `compression_mode` | str | <SinceVersion v="1.116.0" /> 僅限 gateway turn。`lossless`（預設）會修剪工具定義，並將一些工具輸出重寫為資訊幾乎相同的較短形式。`lossy_inline` 還會就地縮短大型工具輸出，且無法取回原始內容。 |

## 環境變數 {#environment-variables}

| 變數             | 描述                                                          |
| -------------------- | -------------------------------------------------------------------- |
| `HEADROOM_API_BASE`  | 當未在防護欄設定中設定 `api_base` 時的後備值。        |
| `HEADROOM_API_KEY`   | 當未在防護欄設定中設定 `api_key` 時的後備值。         |

## 壓縮節省的計算方式 {#how-compression-savings-are-calculated}

Admin UI 中的 Cost Optimization 頁面會顯示一個 **Compression savings** 磚塊，包含一個金額與被壓縮的 token 數量。兩者都來自 Headroom 回傳的逐請求統計數據。

每次壓縮成功時，`/v1/compress` 回應會回報 `tokens_before` 與 `tokens_after`，由 Headroom 自己的 tokenizer 就傳送給它的訊息計算而得。LiteLLM 會將這些統計數據儲存在該請求支出記錄的 `guardrail_information` 中，連同 `tokens_saved` 一併保存；當 Headroom 服務未傳送 `tokens_saved` 時，其值為 `tokens_before - tokens_after`。當支出記錄彙總至每日支出表格時，`tokens_saved` 會寫入該請求的 `compression_saved_tokens`，而 `compression_savings_spend` 則是 `tokens_saved` 乘以該請求所傳送模型的 `input_cost_per_token`。該費率在 `model_list` 有設定時，採用部署設定的輸入價格；否則採用 LiteLLM 內建的模型價格。該磚塊會就所選日期範圍加總這兩個欄位。

這個金額是被移除的 token 若以一般輸入費率計費的估算值，因此不會套用 prompt 快取折扣與服務層級。壓縮失敗或被略過的請求不計入；沒有已知價格的模型只貢獻其 token 數量，金額為零。

使用 `gateway_turn: true` 時，只要 Headroom 修剪了工具定義，`tokens_before` 與 `tokens_after` 也會計算工具定義，因此 `tokens_saved` 包含從工具定義修剪掉的 token。該磚塊不計算 gateway turn 的主要效果，也就是在整個工作階段保持熱狀態的提示快取。請比較開啟前後支出記錄上的快取讀取 token 來查看這一點。
