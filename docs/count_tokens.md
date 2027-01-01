import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Token 計數 {#token-counting}

## 概覽 {#overview}

LiteLLM 透過呼叫各提供者特定的 token 計數 API 提供精確的 token 計數。這可讓您在傳送請求前取得準確的 token 數量，協助進行成本估算與上下文視窗管理。

| 功能 | 詳細資訊 |
|---------|---------|
| SDK 方法 | `litellm.acount_tokens()` |
| Proxy 端點 | `/v1/messages/count_tokens`（Anthropic 格式）、`/v1/responses/input_tokens`（OpenAI 格式） |
| 本地計數： | SDK 以及沒有計數 API 的提供者會使用本地計數。在 proxy 上，提供者計數失敗會回傳錯誤。請參閱 [Proxy 錯誤](#proxy-errors-instead-of-local-estimates) |

## 支援的提供者 {#supported-providers}

| 提供者 | Token 計數 API | 格式 |
|----------|-------------------|--------|
| OpenAI | [Responses API `/input_tokens`](https://platform.openai.com/docs/api-reference/responses/input-tokens) | OpenAI Responses |
| Anthropic | [Messages `/count_tokens`](https://docs.anthropic.com/en/docs/build-with-claude/token-counting) | Anthropic Messages |
| Mistral | [Responses API `/v1/responses/input_tokens`](https://docs.mistral.ai/api/endpoint/responses#operation-count_input_tokens_v1_responses_input_tokens_post) | OpenAI Responses |
| Vertex AI (Claude) | Vertex AI Partner Models Token Counter | Anthropic Messages |
| Bedrock (Claude) | AWS Bedrock CountTokens API，之後對它拒絕的 Claude 模型改用 bedrock-mantle（請參閱 [Bedrock Claude 模型](#bedrock-claude-models)） | Anthropic Messages |
| Gemini | Google AI Studio countTokens API | Anthropic Messages |
| Vertex AI (Gemini) | Vertex AI countTokens API | Anthropic Messages |
| Azure AI (Claude) | Azure AI Anthropic Messages `/count_tokens` | Anthropic Messages |
| Claude on Google Cloud | 針對該部署 workspace 的 Claude on Google Cloud `count_tokens` | Anthropic Messages |
| DeepSeek | DeepSeek Anthropic API `count_tokens` | Anthropic Messages |
| xAI (grok)，以及選擇加入的 Azure AI grok | xAI `/v1/tokenize-text`，加上成本對照表中的 framing（請參閱 [xAI grok 模型](#xai-grok-models)） | grok 聊天範本中的文字 |
| 沒有計數 API 的提供者（Groq、Together AI、Fireworks AI、OpenRouter、自我託管的 vLLM，以及其他提供者） | 本地 tiktoken 計數，或您設定的模型 Hugging Face tokenizer | N/A |

## SDK 使用方式 {#sdk-usage}

### 基本用法 {#basic-usage}

```python
import asyncio
import litellm

async def main():
    # OpenAI
    result = await litellm.acount_tokens(
        model="openai/{{openai_large}}",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "openai_api"

    # Anthropic
    result = await litellm.acount_tokens(
        model="anthropic/{{anthropic}}",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "anthropic_api"

    # Mistral
    result = await litellm.acount_tokens(
        model="mistral/mistral-large-4",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "mistral_api"

asyncio.run(main())
```

### 搭配工具與系統訊息 {#with-tools-and-system-message}

```python
import asyncio
import litellm

async def main():
    result = await litellm.acount_tokens(
        model="openai/{{openai_large}}",
        messages=[{"role": "user", "content": "What's the weather in Paris?"}],
        tools=[{
            "type": "function",
            "function": {
                "name": "get_weather",
                "description": "Get weather for a city",
                "parameters": {
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                },
            },
        }],
        system="You are a helpful weather assistant.",
    )
    print(f"Token count (with tools): {result.total_tokens}")

asyncio.run(main())
```

### 回應格式 {#response-format}

`litellm.acount_tokens()` 會回傳一個 `TokenCountResponse`：

```python
TokenCountResponse(
    total_tokens=15,           # Token count
    request_model="openai/{{openai_large}}",  # Model requested
    model_used="{{openai_large}}",      # Model used for counting
    tokenizer_type="openai_api",    # "openai_api", "anthropic_api", "mistral_api", "bedrock_api", "bedrock_mantle_api", "xai_api", "local_tokenizer"
    original_response={"input_tokens": 15},  # Raw API response
    error=False,               # True if counting failed
    error_message=None,        # Error details if failed
)
```

### SDK 備援行為 {#sdk-fallback-behavior}

在 SDK 中，如果提供者沒有計數 API，或 API 金鑰遺失，`acount_tokens()` 會使用本地 tiktoken 計數。Proxy 的計數路由不會這樣做，而是回傳錯誤。請參閱 [Proxy 錯誤而非本地估算](#proxy-errors-instead-of-local-estimates)。

```python
# Unsupported provider → automatic fallback
result = await litellm.acount_tokens(
    model="together_ai/meta-llama/Llama-3-8b-chat-hf",
    messages=[{"role": "user", "content": "Hello"}],
)
print(result.tokenizer_type)  # "local_tokenizer"
```

在 proxy 上，本地計數會在工作執行緒中執行，因此大型負載不會阻塞其他請求。每個 worker process 同時最多會計算 `TOKEN_COUNTER_MAX_CONCURRENT_COUNTS` 個負載（預設 4），其餘會排隊，這可限制大量大型計數突發時所需的記憶體。長度超過 `TOKEN_COUNTER_MAX_EXACT_CHARS` 個字元的字串（預設 4,000,000，約 100 萬個 token）會透過對 16 個平均分布的樣本進行 tokenization 來估算，這些樣本合計達到該字元數，再依字串長度縮放結果，如此可將最大負載的成本限制在可控範圍內。

### Bedrock Claude 模型 {#bedrock-claude-models}

bedrock-runtime 的 CountTokens API 會以 400 拒絕某些 Claude 模型（撰寫本文時為 Claude Opus 4.8、5 與 5.5）。對於它拒絕的 Claude 模型，LiteLLM 會將相同的請求內文傳送到 bedrock-mantle（`https://bedrock-mantle.<region>.api.aws/anthropic/v1/messages/count_tokens`），以該部署的 AWS 憑證簽署，並回報 `tokenizer_type: "bedrock_mantle_api"`。bedrock-runtime 能計數的模型永遠不會送到 Mantle，並維持 `tokenizer_type: "bedrock_api"`。

這些憑證除了 `bedrock:CountTokens` 之外，還需要 IAM 動作 `bedrock-mantle:CountTokens`。缺少它時，Mantle 會回傳 403。SDK 接著會使用本地 tokenizer。Proxy 的計數路由則會回傳該 403。Bedrock API 金鑰（`AWS_BEARER_TOKEN_BEDROCK`）會作為 bearer token 傳送到 Mantle，因此相同的政策也適用於它。

設定 `BEDROCK_MANTLE_API_BASE` 可將 Mantle 呼叫傳送到另一台主機，例如 VPC 端點。部署的 `api_base` 與 `aws_bedrock_runtime_endpoint` 僅適用於 bedrock-runtime。對於非 Claude 模型（例如 Amazon Nova），或 Mantle 在該區域未提供的 Claude 模型，SDK 會使用本地計數。Proxy 會回傳 AWS 的 400 或 404。如果部署設定了 [`token_count_framing` 或其他 framing 鍵](#local-estimates-for-models-without-a-count-api)，proxy 會回傳本地估算值。如果該區域沒有 Mantle 主機，proxy 會回傳 500。

## Proxy 使用方式 {#proxy-usage}

### OpenAI 格式：`/v1/responses/input_tokens` {#openai-format-v1responsesinput_tokens}

<Tabs>
<TabItem value="curl" label="curl">

```bash
curl -X POST "http://localhost:4000/v1/responses/input_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "input": "Hello, how are you?"
  }'
```

</TabItem>
<TabItem value="python" label="Python (httpx)">

```python
import httpx

response = httpx.post(
    "http://localhost:4000/v1/responses/input_tokens",
    headers={
        "Content-Type": "application/json",
        "Authorization": "Bearer sk-<your-litellm-api-key>"
    },
    json={
        "model": "{{openai_large}}",
        "input": "Hello, how are you?"
    }
)

print(response.json())
# {"object": "response.input_tokens", "input_tokens": 13}
```

</TabItem>
</Tabs>

**回應：**
```json
{"object": "response.input_tokens", "input_tokens": 13}
```

OpenAI 的 `access_programs` 欄位會隨計數請求一併轉送 <SinceVersion v="1.118.0" />，因此需要 access program 的模型，其計數結果會與您傳送到 `/v1/responses` 的請求一致。較早的版本會移除它。

```bash
curl -X POST "http://localhost:4000/v1/responses/input_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "input": "Hello, how are you?"
  }'
```

### Anthropic 格式：`/v1/messages/count_tokens` {#anthropic-format-v1messagescount_tokens}

請參閱 [Anthropic Token Counting](./anthropic_count_tokens.md) 取得完整文件。

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{anthropic}}",
    "messages": [
      {"role": "user", "content": "Hello, how are you?"}
    ]
  }'
```

### Proxy 錯誤而非本地估算 {#proxy-errors-instead-of-local-estimates}

從 v1.108.0 起，當 proxy 計數路由無法使用提供者的計數時，不會回傳本地 tiktoken 估算值。在 v1.108.0 之前，這些路由會以 200 回傳此估算值。對某些模型而言，此估算值與正確計數相差甚大。Proxy 計數路由包括：

- `/v1/messages/count_tokens`
- `/v1/responses/input_tokens`
- Google `:countTokens`
- `/utils/token_counter?call_endpoint=true`

每個錯誤都使用您所用 API 的錯誤格式：Anthropic、OpenAI 或 Google。

| 情況 | 回應 |
|-----------|----------|
| 提供者的計數 API 失敗，例如金鑰錯誤、服務中斷或 429 | 提供者回傳的狀態與訊息 |
| OpenAI、Anthropic 或 Azure AI 部署沒有 API 金鑰 | 指明缺少哪個金鑰的 401 |
| Bedrock 部署沒有 AWS 憑證 | 帶有憑證錯誤的 500 |
| Gemini 部署沒有 API 金鑰 | Google 回傳的錯誤 |
| Vertex AI 合作夥伴模型（例如 GLM）沒有計數 API | 指明該模型的 400 |
| 非 Claude 的 Bedrock 模型（例如 Amazon Nova）沒有計數 API | AWS 回傳的 400 或 404 |
| 已設定 `litellm.disable_token_counter`，且提供者沒有計數 API | 503 |
| Anthropic、OpenAI、Azure AI Claude、Mistral 或 Claude on Google Cloud 部署的計數 API 未能在逾時前回傳 | 408 <SinceVersion v="1.111.0" /> |

如果部署設定了 `token_count_framing` 或其他 framing 鍵，proxy 會以本地估算值取代提供者的 400 或 404。請參閱[沒有計數 API 之模型的本地估算](#local-estimates-for-models-without-a-count-api)。在 `model_info` 中設有 `custom_tokenizer` 的 Vertex AI 合作夥伴模型會繼續使用本地計數，不會回傳 400。除非設定了 `litellm.disable_token_counter`，否則 `xai/` 部署會以本地估算值取代 xAI 的任何錯誤。請參閱 [xAI grok 模型](#xai-grok-models)。`deepseek/` 部署會以本地估算值取代 DeepSeek 回傳的 400、404、405、408、422、429 或 5xx，並在設定 `litellm.disable_token_counter` 時回傳 503。`bedrock_mantle/` 部署會以本地估算值取代 Mantle 的任何錯誤，並在設定 `litellm.disable_token_counter` 時回傳該錯誤本身。<SinceVersion v="1.117.0" />

這項變更不適用於沒有計數 API 的提供者，例如 Groq。它們會繼續使用本地計數。SDK 函式 `litellm.acount_tokens()` 也會繼續使用本地計數。

只帶 `prompt` 的 `/utils/token_counter?call_endpoint=true` 請求，會以單一使用者訊息的形式送往提供者的計數 API（與帶該文字的 `messages` 相同）。因此它會回傳相同的計數或相同的錯誤。在 v1.111.0 之前，只有 Gemini 與 Vertex AI 部署會把 prompt 送往其計數 API。`mode` 不是 `chat` 或 `responses` 的部署（例如 OpenAI 嵌入模型）會把 prompt 當作原始文字計數。Gemini 與 Vertex AI 是例外，不論 `mode` 為何都會把 prompt 送往其計數 API。因此 Vertex AI 嵌入模型（例如 `text-embedding-005`）對於帶 `call_endpoint=true` 的 prompt，會回傳 Vertex 的 404。若要取得本地計數，請不要加上 `call_endpoint=true`。沒有部署、且提供者沒有計數 API 的模型（例如 `groq/` 部署）也會把 prompt 當作原始文字計數。Proxy 從部署的 `model_info` 或其成本對照表項目讀取 `mode`。兩個地方都沒有 `mode` 的部署會以 `chat` 計數，因此對於未列在成本對照表中的嵌入模型，您需要在 `model_info` 中設定 `mode: embedding`。<SinceVersion v="1.111.0" />

Proxy 依模型的提供者前綴選擇計數 API。因此 `api_base` 指向另一個 OpenAI 相容伺服器（例如 Groq）的 `openai/` 部署，會把 prompt 送往該伺服器的 `/responses/input_tokens` 路由；若該伺服器沒有該路由，就回傳它的錯誤。請在部署的 `model_info` 中設定 `token_count_framing`，以本地估算值取代該伺服器的 400 或 404。回傳 405 的伺服器（例如 Fireworks AI）仍會回傳 405，因此請給該部署提供者自己的前綴（例如 `fireworks_ai/`），它會在本地計數。

對於 Anthropic、OpenAI、Azure AI Claude 與 Mistral 部署，proxy 會等待計數 API 的時間依序為：部署的 `timeout`、其 `request_timeout`、`litellm_settings` 中的 `request_timeout` 或 `REQUEST_TIMEOUT` 環境變數、`router_settings` 中的 `timeout`，否則為 6000 秒。`stream_timeout` 不適用於計數呼叫。若計數 API 未在該時間內回應，proxy 會回傳 408。這適用於 `/utils/token_counter?call_endpoint=true`、`/v1/messages/count_tokens`、`/v1/responses/input_tokens` 與 Google `:countTokens`。DeepSeek 部署使用相同的設定，但最多等待 10 秒；若計數逾時，會以本地估算值取代 408。<SinceVersion v="1.111.0" /> 金鑰或團隊的 `router_settings` 中的 `timeout` 適用於聊天呼叫，但不適用於計數呼叫。

Claude on Google Cloud 部署亦然，首次出現於 `v1.116.0-rc.1`。<SinceVersion v="1.116.0" /> Bedrock Mantle（`bedrock_mantle/`）部署使用相同的設定，只是逾時最多 30 秒，超過逾時則以本地估算值取代 408。<SinceVersion v="1.117.0" /> 對 `bedrock/`、Vertex AI Claude、xAI 與 Azure AI grok 部署的計數呼叫不使用上述任何設定，一律固定等待 30 秒。Gemini 與 Vertex AI Gemini 的計數呼叫忽略上述所有設定，僅 `litellm_settings` 中的 `request_timeout` 與 `REQUEST_TIMEOUT` 除外。兩者皆未設定時等待 600 秒，等待到期則回傳 500。

```yaml
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      timeout: 10  # seconds for chat and count calls to this deployment

router_settings:
  timeout: 30  # for deployments with no timeout
```

### 沒有計數 API 之模型的本地估算 {#local-estimates-for-models-without-a-count-api}

若要為提供者無法計數的模型取得本地估算值，請在部署的 `model_info` 中設定 `token_count_framing`。其值是一個 token 數量。Proxy 會將此數字加到本地估算值中，補上本地 tokenizer 看不到的聊天範本 token。Proxy 也會將它加到沒有計數 API 之提供者的每個本地估算值中。對於有範圍較窄的 framing 鍵涵蓋的請求，proxy 會改加該鍵的值。

framing 鍵只會將提供者的 400 或 404 轉換成本地估算值。Framing 鍵包括 `token_count_framing` 以及[工具請求與 Responses API 的 framing](#framing-for-tool-requests-and-the-responses-api) 中的三個鍵。其中任何一個都會為該部署的每個請求開啟本地估算，即使是該鍵不適用的請求也一樣。在 v1.107.0 到 v1.109.x，只有 `token_count_framing` 會開啟它。例如，從 v1.110.0 起，如果只設定了 `token_count_tool_framing`，沒有函式工具的聊天請求會取得一個本地估算值，其中加上成本對照表項目中 `token_count_framing` 的值；如果該項目沒有此值，則不加任何 framing。因此請同時設定 `token_count_framing`。對於 401、403、429 或 5xx 錯誤，proxy 會回傳該錯誤。請在模型群組的每個部署上都設定 framing 鍵。沒有設定它們的部署會繼續回傳 400。

另一個做法是設定 `token_count_model`，改用提供者可以計數的另一個模型來計數。使用 `model`、`region` 與 `litellm_provider` 這三個鍵。`region` 與 `litellm_provider` 是選填的。`litellm_provider` 指名計算 `model` 的提供者（例如 `xai`）。以 `xai/` 開頭的 `model` 即表示 `litellm_provider: xai`。xAI 的情況請見 [Azure AI grok](#azure-ai-grok)。如果您設定了 `token_count_model`，提供者的 400 或 404 會改以該模型計數，取代本地估算值。如果以 `token_count_model` 計數失敗，proxy 會回傳該錯誤。每個本地估算值仍會加上 framing 鍵，例如對於沒有計數 API 的提供者，或沒有 `call_endpoint=true` 的 `/utils/token_counter` 請求。

```yaml
model_list:
  - model_name: glm
    litellm_params:
      model: vertex_ai/zai-org/glm-5-maas
    model_info:
      token_count_framing: 8  # tokens added to the local estimate

  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-5-5
    model_info:
      token_count_model:
        model: us.anthropic.claude-opus-5-5
        region: us-west-2  # replaces the built-in us-east-1 value
```

內建的成本對照表為某些模型設定了這些值。例如 Bedrock 與 Databricks 上的 Kimi K3，以及 Bedrock 上的 Claude Sonnet 5.5 與 Haiku 5.5。這些模型不需要 `model_info` 就能提供計數。`model_info` 中的值會取代內建值。

`/v1/messages/count_tokens`、`/v1/responses/input_tokens` 與 `:countTokens` 的回應會在 `litellm_count_source` 中顯示計數的來源。在 `/utils/token_counter` 上，此欄位是 `count_source`。其值如下：

- `provider`：該部署之提供者的計數 API
- `token_count_model`：`token_count_model` 中模型的計數 API。`litellm_count_model` 欄位會給出此模型的名稱。
- `local_estimate`：本地計數

### 工具請求與 Responses API 的 framing {#framing-for-tool-requests-and-the-responses-api}

某些主機在請求帶有工具時，或請求送往它們自己的 Responses API 時，會加入不同的隱藏提示。另外三個 `model_info` 鍵為這些請求設定 framing。<SinceVersion v="1.110.0" />

| 鍵 | 適用對象 |
|-----|------------|
| `token_count_framing` | 每個沒有被範圍較窄的鍵涵蓋的請求 |
| `token_count_tool_framing` | 帶有函式工具的請求 |
| `token_count_responses_framing` | 原生 Responses 請求 |
| `token_count_responses_tool_framing` | 帶有函式工具的原生 Responses 請求 |

Proxy 會為每個本地估算值加上一個 framing 值。來自提供者計數 API 的計數不會加上 framing。唯一的例外是來自 xAI 的計數：xAI 會加上 framing，因為它只計算文字，不計算隱藏提示。請參閱 [xAI grok 模型](#xai-grok-models)。只有 `prompt` 的 `/utils/token_counter` 請求不會加上 framing，除非它為提供者有計數 API 的聊天部署設定了 `call_endpoint=true`；在該情況下，prompt 以一則使用者訊息計數，並以與 `messages` 相同的方式加上 framing。範圍較窄的鍵會取代 `token_count_framing`，而不是與它相加。例如，當 `token_count_framing: 149` 且 `token_count_tool_framing: 302` 時，帶有一個函式工具的請求會加上 302 個 token，而不是 451 個。

函式工具是指具有名稱的工具，但 Anthropic 的 `web_search` 工具除外。這包括 OpenAI 函式工具、Anthropic 自訂工具，以及 Anthropic 內建工具，例如 `web_fetch` 與 `code_execution`。如果一個請求的工具只有 Anthropic 的 `web_search` 工具，或沒有名稱的工具（例如 Responses 的 `web_search` 與 `file_search` 工具），則使用無函式工具請求所用的鍵。

原生 Responses 請求是指送往某個部署的 `/v1/responses/input_tokens` 請求，且 proxy 對該部署呼叫的是提供者自己的 Responses API。當 proxy 將部署橋接到 chat completions 時，主機會加入它的聊天提示，因此計數會使用聊天鍵。例如，當 Azure AI 部署的 `api_base` 不在 `.services.ai.azure.com` 或 `.openai.azure.com` 上，或部署或請求設定了 `use_chat_completions_api: true` 時，該部署會使用橋接。如果 `router_settings` 中的 `default_litellm_params` 設定了 `api_base` 或 `use_chat_completions_api`，proxy 會使用該值取代部署的值。`/v1/messages/count_tokens` 與 `/utils/token_counter` 一律使用聊天鍵。

當某個鍵未設定時，proxy 會為該請求使用清單中的下一個鍵。聊天請求是指所有非原生 Responses 請求的計數請求：

| 請求 | 鍵（依序） |
|---------|----------------|
| 聊天，無函式工具 | `token_count_framing` |
| 聊天，函式工具 | `token_count_tool_framing`、`token_count_framing` |
| 原生 Responses，無函式工具 | `token_count_responses_framing`、`token_count_framing` |
| 原生 Responses，函式工具 | `token_count_responses_tool_framing`、`token_count_responses_framing`、`token_count_tool_framing`、`token_count_framing` |

如果 `model_info` 為某個請求設定了清單中的一個或多個鍵，proxy 對該請求只會使用 `model_info` 的鍵。否則，它會使用成本對照表中的內建值。因此，在 `model_info` 中單獨設定 `token_count_framing` 會適用於每個請求，並取代所有內建值。單獨設定 `token_count_tool_framing` 會適用於兩個 API 上的工具請求，而沒有函式工具的請求則保留內建值。每個值都是零或以上的整數 token 數量。Proxy 會忽略任何其他值。

本地估算會以模型的聊天範本呈現工具的方式來呈現工具，例如 Grok 4.1、Grok 4.3 與 DeepSeek V4.1。當部署在 `model_info` 或 `litellm_params` 中設定了 `base_model` 時，proxy 會從它找尋模型；否則從 `litellm_params.model` 找尋。內建的 framing 值來自同名的成本對照表項目，因此撰寫 `base_model` 時請帶上提供者前綴，例如 `azure_ai/grok-4-1-fast-reasoning`。若使用 `base_model: grok-4-1-fast-reasoning`，proxy 仍會以 Grok 4.1 的方式呈現工具，但它找不到成本對照表項目，也就不會加上任何 framing。因此，使用自訂名稱的部署需要帶前綴的 `base_model` 才能取得內建的 framing 值：

```yaml
model_list:
  - model_name: prod-grok
    litellm_params:
      model: azure_ai/prod-grok
      api_base: https://my-resource.services.ai.azure.com
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/grok-4-1-fast-reasoning
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "prod-grok",
    "messages": [{"role": "user", "content": "What is the weather in Paris?"}],
    "tools": [{
      "name": "get_weather",
      "description": "Get the current weather for a city",
      "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]}
    }]
  }'
# {"input_tokens": 352, "litellm_count_source": "local_estimate"}
```

沒有 `base_model` 時，同一個請求會計數為 54 個 token，因為 proxy 使用通用的工具呈現方式且不加 framing。仍使用已棄用的 `grok-4-1` 名稱的 xAI 部署沒有成本對照表項目，因為 xAI 對這些名稱提供的是 Grok 4.3。若要像 Grok 4.3 一樣計數，請設定 `base_model: xai/grok-4.3`。`base_model` 也會改變 proxy 從成本對照表為該部署讀取的其他值，例如支出追蹤所使用的價格。請參閱[自訂定價](./proxy/custom_pricing.md)。

成本對照表為這些項目以及其他項目備有實測的 framing 值：

| 成本對照表項目 | 已設定的鍵 |
|----------------|----------|
| `azure_ai/grok-4-1-fast-reasoning` | 全部四個鍵 |
| `azure_ai/grok-4-1-fast-non-reasoning` | 全部四個鍵 |
| `xai/grok-4.7` | `token_count_framing`、`token_count_tool_framing` |
| `xai/grok-4.20` | `token_count_framing`、`token_count_tool_framing` |
| `xai/grok-4.3` | `token_count_framing`、`token_count_tool_framing` |
| `deepseek/deepseek-v4-flash` | `token_count_framing`、`token_count_tool_framing` |
| `deepseek/deepseek-v4-pro` | `token_count_framing`、`token_count_tool_framing` |
| `fireworks_ai/deepseek-v4p1-flash` | `token_count_framing` |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash` | `token_count_framing` |

Proxy 會在啟動時以及呼叫 `/reload/model_cost_map` 時從 GitHub 載入成本對照表，因此這些值也會送達較舊的 proxy。v1.107.0 到 v1.109.x，以及 v1.104.4、v1.105.2 與 v1.106.1 的修補版本，會將該項目的 `token_count_framing` 值加到每個本地估算值中（包括工具請求），且不會讀取三個較新的鍵。若要在那些版本使用不同的值，請在 `model_info` 中設定 `token_count_framing`，它會取代內建值。更舊的版本不會讀取任何 framing 鍵。[`LITELLM_LOCAL_MODEL_COST_MAP=True`](./proxy/config_settings.md) 會保留已安裝版本的成本對照表，但也會保留該版本的模型價格。

### 自訂名稱部署的 tokenizer {#tokenizer-for-a-custom-named-deployment}

本地計數會使用該部署所提供之模型的 tokenizer。如果 `litellm_params.model` 中的名稱無法對應到本地 tokenizer（例如名為 `azure_ai/my-flash` 的 Azure AI Foundry 部署），proxy 會先從 `model_info`、再從 `litellm_params` 讀取 `base_model`，並使用該模型的 tokenizer 進行計數。在 v1.112.0 之前，只有 OpenAI 或 Kimi K3 的 `base_model` 才會改變 tokenizer，因此該類型的部署會使用 tiktoken 計數。<SinceVersion v="1.112.0" /> 這適用於 `/utils/token_counter`、`/v1/messages/count_tokens`、`/v1/responses/input_tokens` 與 Google `:countTokens` 上的每一次本地計數。

proxy 會移除 `base_model` 中第一個 `/` 之前的全部內容，並比對名稱的其餘部分：

| 名稱的其餘部分 | `base_model` 範例 | Tokenizer | 下載 |
|------------------|----------------------|-----------|----------|
| 包含 `deepseek-v3` 或 `deepseek-v4`（任何大小寫）（`.` 或 `_` 也可以取代 `-`，`deepseek-chat-v3` 也可以），或是 `deepseek-chat`、`deepseek-reasoner` 或 `deepseek-flash`（含或不含 `:free`） | `azure_ai/deepseek-v4-flash` | DeepSeek | 無，隨 LiteLLM 附帶 |
| 成本對照表列為 `anthropic` 模型的 Claude 名稱（Claude 3.x 除外），位於一個提供者前綴之後 | `anthropic/claude-sonnet-5-5`、`vertex_ai/claude-opus-5-5` | Anthropic | 無，隨 LiteLLM 附帶 |
| 包含 `llama-2` 或 `llama-3` | `hosted_vllm/meta-llama/Llama-3.3-70B-Instruct` | Llama | 從 `huggingface.co` 下載 |
| OpenAI 或 Azure OpenAI 模型 | `azure/gpt-4o` | 該模型的 tiktoken 編碼 | 無 |

任何其他名稱都會讓部署維持使用 tiktoken。這涵蓋所有未在成本對照表中列為 `anthropic` 模型的 Claude 名稱（例如 `anthropic/claude-opus-4-1`、`bedrock/us.anthropic.claude-sonnet-5-5` 或 `vertex_ai/claude-opus-5-5@default`）、名稱中帶有兩個前綴者（例如 `openrouter/anthropic/claude-sonnet-5-5`）、Claude 3.x、Bedrock Llama ID（例如 `bedrock/meta.llama3-3-70b-instruct-v1:0`）、DeepSeek R1 與 Cohere 模型。無論如何都請以包含提供者前綴的方式撰寫 `base_model`，因為內建 framing 值來自完整名稱的成本對照表項目。Bedrock Kimi K3 的 `base_model`（例如 `bedrock/us.moonshotai.kimi-k3`）也會透過其成本對照表項目使用 Kimi K3 tokenizer 計數（如同 v1.112.0 之前），而該 tokenizer 仍會從 `huggingface.co` 下載。

如果部署自身的模型是表格中的 DeepSeek、Claude 或 Llama 名稱之一，proxy 會保留該 tokenizer，且只有在 `base_model` 是 OpenAI 模型之一時才會改用 `base_model`。以 OpenAI 模型命名的部署（例如 `openai/gpt-4o`）仍會採用 DeepSeek、Claude 或 Llama 的 `base_model`。如果該 tokenizer 無法載入，或設定了 `disable_hf_tokenizer_download`，它會使用 `base_model` 名稱的 tiktoken 編碼計數，而不是自身的編碼（兩者可能相差幾個 token）。`model_info` 中的 `custom_tokenizer` 優先於這兩個名稱。

```yaml
model_list:
  - model_name: my-flash
    litellm_params:
      model: azure_ai/my-flash
      api_base: os.environ/AZURE_AI_API_BASE
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/deepseek-v4-flash
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "my-flash",
    "messages": [{"role": "user", "content": "東京で一番おいしいラーメン屋はどこですか？"}]
  }'
# {"input_tokens": 22, "litellm_count_source": "local_estimate"}
```

名為 `azure_ai/deepseek-v4-flash` 的部署會給出相同的計數。沒有 `base_model` 時，相同的請求會是 29 個 token，因為 proxy 會使用 tiktoken 計數。

Llama 的 `base_model` 會讓 proxy 在第一次需要它的計數時，從 `huggingface.co` 將 tokenizer 下載到 Hugging Face 快取中。接著每個 worker 會在第一次計數時載入它。第一次計數最多會等待 5 秒。如果下載在該時間內尚未完成，它會直接退回使用 tiktoken（如同 v1.112.0 之前），而下載會在背景繼續，供後續計數使用。在每個 worker 上，`base_model` 對應到相同 tokenizer 的部署會共用一次載入。如果下載失敗，計數會使用 tiktoken，proxy 會在 60 秒後再次嘗試下載（這可以透過 `HUGGINGFACE_TOKENIZER_LOAD_RETRY_SECONDS` 變更）。

因此，Llama 的 `base_model` 會對 `huggingface.co` 發出 proxy 在 v1.112.0 之前不會發出的請求，所以您需要在受限網路上將這點納入考量。以下每一項設定都會阻擋該請求。proxy 環境中的 `HF_HUB_OFFLINE=1` 只會阻擋 Hugging Face 下載，並保留 DeepSeek 與 Claude tokenizer 完整可用。屆時，Llama 的 `base_model` 只有在其 tokenizer 已在 Hugging Face 快取中時才會使用 Llama 計數；否則會使用 tiktoken 計數。`custom_tokenizer` 不在快取中的部署，屆時每次計數都會回傳 500。`litellm_settings.disable_hf_tokenizer_download: true` 會讓 Llama 的 `base_model` 使用 tiktoken 計數，也會將 DeepSeek 與 Claude tokenizer 改為 tiktoken。`LITELLM_OFFLINE_MODE=true` 會讓 Llama 的 `base_model` 使用 tiktoken 計數（即使有快取的 tokenizer 也一樣），並保留 DeepSeek 與 Claude tokenizer，但也會凍結成本對照表，並停止[外送請求](./proxy/outbound_requests.md)中的其他請求。

### xAI grok 模型 {#xai-grok-models}

xAI 沒有能計算聊天請求 token 數的 API，不過他們的 `/v1/tokenize-text` API 會回傳文字的 token。對於 `xai/` 部署，proxy 會以 Grok 的聊天範本呈現請求，並將該文字傳給 `tokenize-text`。接著它會加上該部署的 framing，因為傳給 `tokenize-text` 的文字不包含 xAI 加到每個請求的隱藏提示。計數來源為 `provider`。在 v1.114.0 之前，這些部署使用的是本地估算值。<SinceVersion v="1.114.0" />

```yaml
model_list:
  - model_name: grok-4.7
    litellm_params:
      model: xai/grok-4.7
      api_key: os.environ/XAI_API_KEY
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "grok-4.7",
    "messages": [{"role": "user", "content": "What is the capital of France?"}]
  }'
# {"input_tokens": 1222, "litellm_count_source": "provider"}
```

xAI 對同一個送往 `/v1/messages` 的請求收取 1222 個輸入 token（包含快取的 token）。`/v1/responses/input_tokens` 與 `/utils/token_counter?call_endpoint=true` 以相同方式計數。在 SDK 中，`litellm.acount_tokens(model="xai/grok-4.7", ...)` 也以 `tokenize-text` 計數，加上成本對照表中的 framing，並回傳 `tokenizer_type: "xai_api"`。

framing 來自成本對照表項目中的 [`token_count_framing`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 與 `token_count_tool_framing` 欄位。`model_info` 中的值優先於這些值，如[工具請求與 Responses API 的 framing](#framing-for-tool-requests-and-the-responses-api)所述。xAI 可能變更其隱藏提示，因此內建值可能過時。如果成本對照表與 `model_info` 都沒有為該模型設定 `token_count_framing`，proxy 就不會呼叫 xAI，而會回傳本地估算值（例如 `xai/grok-4.20-multi-agent`）。若要透過 xAI 計算該模型，請在 `model_info` 中設定 `token_count_framing`。

proxy 使用部署中的 `api_key` 與 `api_base` 呼叫 xAI。如果部署沒有設定這些值，則使用 `XAI_API_KEY` 與 `XAI_API_BASE`。沒有金鑰且沒有 `XAI_API_KEY` 的部署會得到本地估算值。

如果 xAI 呼叫因任何原因失敗（金鑰錯誤、429、5xx、30 秒內無回應等），proxy 會回傳本地估算值加上 framing，來源為 `local_estimate`。這與其他提供者直接回傳錯誤不同。設定 `litellm.disable_token_counter` 時，proxy 會回傳 xAI 的錯誤。帶有圖片的請求、Google `:countTokens` 請求，以及 proxy 無法轉換為聊天訊息的 Anthropic 請求，都會得到本地估算值加上 framing。

`response_format` JSON 結構描述、Anthropic `output_format` 或 Responses `text.format` 結構描述會連同提示一起傳給 xAI。計數包含主機對結構描述或 `json_object` 收費的指令 token。

GitHub 上的成本對照表在 2026 年 12 月為多個 `xai/` Grok 模型加入了 `token_count_framing` 值（例如 `xai/grok-4.7`、`xai/grok-4.20`）。讀取 framing 鍵的較舊 proxy 會將這些值加到其本地 `xai/` 計數中，因此未升級時總數會不同。`LITELLM_LOCAL_MODEL_COST_MAP=True` 會保留舊的計數。

#### Azure AI grok {#azure-ai-grok}

Azure AI 沒有 Grok 模型的計數 API，proxy 只有在您選擇加入時才會將 Azure 提示傳給 xAI。若要透過 xAI 計算 Azure AI Grok 部署，請在部署的 `model_info` 中將 `token_count_model` 設定為 xAI 模型，帶上 `litellm_provider: xai`，並在 proxy 的環境中設定 `XAI_API_KEY`。成本對照表中的 `token_count_model` 不構成選擇加入，只有 `model_info` 才算。

```yaml
model_list:
  - model_name: prod-grok
    litellm_params:
      model: azure_ai/prod-grok
      api_base: https://my-resource.services.ai.azure.com
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/grok-4-1-fast-reasoning
      token_count_model:
        model: grok-4-1-fast-reasoning  # or xai/grok-4-1-fast-reasoning, which needs no litellm_provider
        litellm_provider: xai
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "prod-grok",
    "messages": [{"role": "user", "content": "请用三句话介绍一下长城的历史，以及它为什么被列为世界文化遗产。"}]
  }'
# {"input_tokens": 174, "litellm_count_source": "token_count_model", "litellm_count_model": "grok-4-1-fast-reasoning"}
```

Azure 對同一個請求收取 174 個輸入 token（包含快取的 token）。沒有 `token_count_model` 時，proxy 會回傳 195 個 token 的本地估算值。

proxy 絕不會將 Azure 部署的 `api_key` 或 `api_base` 傳給 xAI，而是使用 `XAI_API_KEY` 與 `XAI_API_BASE`。如果未設定 `XAI_API_KEY`，它會回傳一個指名 `XAI_API_KEY` 的 401。如果呼叫 xAI 失敗，由於是您要求 xAI 計數，proxy 會直接回傳錯誤（而非估算值）。該錯誤會帶有 xAI 的狀態與訊息；若 xAI 逾時、無法連線或回應中沒有 token id，則為 502。

計數包含 Azure 部署的 framing，因為 Azure 有自己的隱藏提示。proxy 依[工具請求與 Responses API 的 framing](#framing-for-tool-requests-and-the-responses-api)所述，從 `base_model` 取得成本對照表項目。撰寫本文時，只有 `azure_ai/grok-4-1-fast-reasoning` 與 `azure_ai/grok-4-1-fast-non-reasoning` 項目（及其 `eu/` 與 `us/` 副本）有實測的 `token_count_framing`。對於其他 Azure AI Grok 模型，請在 `model_info` 中設定 `token_count_framing`，並為工具請求設定 `token_count_tool_framing`。如果 `token_count_framing` 未知，proxy 會記錄警告，並將該部署視為未設定 `token_count_model` 來計數。

## Proxy 設定 {#proxy-configuration}

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: mistral-large-4
    litellm_params:
      model: mistral/mistral-large-4
      api_key: os.environ/MISTRAL_API_KEY
```
