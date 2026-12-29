import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# 記錄 {#logging}

使用以下方式記錄 Proxy 的輸入、輸出與例外：

- Langfuse
- OpenTelemetry
- GCS、s3、Azure（Blob）Buckets
- AWS SQS
- Lunary
- MLflow
- Deepeval
- 自訂回呼 - 自訂程式碼與 API 端點
- Langsmith
- DataDog
- Azure Sentinel
- DynamoDB
- 等等

<GitHubSourceCard
  title="可觀測性與回呼整合"
  path="litellm/integrations"
  description="查看 Langfuse、OpenTelemetry、Datadog、S3、Prometheus 與自訂回呼的實作。"
  href="https://github.com/BerriAI/litellm/tree/main/litellm/integrations"
/>



## 取得 LiteLLM Call ID {#getting-the-litellm-call-id}

LiteLLM 會為每個請求產生一個唯一的 `call_id`。此 `call_id` 可用於
追蹤系統中的請求。這對於在記錄系統中尋找
特定請求的資訊非常有用，例如本頁所提及的系統之一。

```shell
curl -i -sSL --location 'http://0.0.0.0:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
      "model": "{{openai_small}}",
      "messages": [{"role": "user", "content": "what llm are you"}]
    }' | grep 'x-litellm'
```

其輸出如下：

```output
x-litellm-call-id: b980db26-9512-45cc-b1da-c511a363b83f
x-litellm-model-id: cb41bc03f4c33d310019bae8c5afdb1af0a8f97b36a234405a9807614988457c
x-litellm-model-api-base: https://x-example-1234.openai.azure.com
x-litellm-version: 1.40.21
x-litellm-response-cost: 2.85e-05
x-litellm-key-tpm-limit: None
x-litellm-key-rpm-limit: None
```

其中一些標頭對疑難排解可能有幫助，但
`x-litellm-call-id` 是最適合用來追蹤系統中各元件間請求的標頭，
包括記錄工具。

## 記錄功能 {#logging-features}

### 遮罩訊息、回應內容 {#redact-messages-response-content}

設定 `litellm.turn_off_message_logging=True` 這將防止訊息與回應被記錄到您的記錄提供者，但請求中繼資料（例如支出）仍會被追蹤。當處理敏感資料時，這對隱私／法規遵循很有用。

<Tabs>

<TabItem value="global" label="全域">

**1. 設定 config.yaml**
```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  success_callback: ["langfuse"]
  turn_off_message_logging: True # Key Change
```

**2. 傳送請求**
```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
}'
```


</TabItem>
<TabItem value="dynamic" label="每個請求">

:::info

動態請求訊息遮罩目前為 BETA。 

:::

傳入請求標頭以啟用該請求的訊息遮罩。

```
x-litellm-enable-message-redaction: true
```

範例 config.yaml

**1. 設定 config.yaml **

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
```

**2. 設定每個請求的標頭**

```shell
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer sk-zV5HlSIm8ihj1F9C_ZbB1g' \
-H 'x-litellm-enable-message-redaction: true' \
-d '{
  "model": "{{openai_small}}",
  "messages": [
    {
      "role": "user",
      "content": "Hey, how'\''s it going 1234?"
    }
  ]
}'
```

</TabItem>
</Tabs>

**3. 檢查記錄工具 + 支出記錄**

**記錄工具**

<Image img={require('../../img/message_redaction_logging.png')}/>

**支出記錄**

<Image img={require('../../img/message_redaction_spend_logs.png')} />

### 遮罩 UserAPIKeyInfo {#redacting-userapikeyinfo}

從記錄中遮罩使用者 api key 的資訊（hashed token、user_id、team id 等）。 

目前支援 Langfuse、OpenTelemetry、Logfire、ArizeAI 記錄。

```yaml
litellm_settings: 
  callbacks: ["langfuse"]
  redact_user_api_key_info: true
```

### MCP 工具呼叫 {#mcp-tool-calls}

<SinceVersion v="1.117.0" /> 訊息遮罩也涵蓋 [MCP 工具呼叫](../mcp)。LiteLLM 會將工具的引數與結果排除在記錄的工具呼叫之外，並以 `The MCP tool returned an error` 取代失敗工具回傳的文字來記錄。工具名稱、伺服器、狀態、時間與成本仍會記錄，MCP 伺服器與用戶端取得的資料與之前相同。從 `mcp_tool_call_metadata` 讀取 `arguments` 的自訂回呼必須處理該鍵不存在的情況。

### 停用訊息遮罩 {#disable-message-redaction}

如果您已啟用 `litellm.turn_off_message_logging`，可透過
設定請求標頭 `LiteLLM-Disable-Message-Redaction: true` 來針對特定請求覆寫它。

Proxy 只會對其 metadata 含有 `allow_client_message_redaction_opt_out: true` 的金鑰或團隊接受這個標頭。對其他任何金鑰，該標頭都會被捨棄，而訊息仍會維持遮罩

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
    --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
    --header 'Content-Type: application/json' \
    --data '{"metadata": {"allow_client_message_redaction_opt_out": true}}'
```

然後將該標頭與該金鑰一起傳送

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Authorization: Bearer <key-from-above>' \
    --header 'Content-Type: application/json' \
    --header 'LiteLLM-Disable-Message-Redaction: true' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
}'
```

### 從記錄中移除檔案、影像與音訊 {#drop-files-images-and-audio-from-logs}

<SinceVersion v="1.116.0" />

設定 `strip_base64_files_from_logs`，即可從記錄 payload 的請求訊息中移除檔案、影像、音訊與影片部分。文字部分會保留，傳送給提供者的請求則不變。

```yaml
litellm_settings:
  strip_base64_files_from_logs: true
```

`true` 請勿加引號寫入，因為加了引號的 `"true"` 會讓此設定保持關閉。config.yaml 中的值優先於 Admin UI。

您也可以從 Admin UI 的 **Settings > Router Settings > General** 開啟它。其他 worker 會在下次重新載入設定時跟進。若要到處關閉它，請將它切換為關閉，而不是重設它，因為重設只會傳到處理它的 worker，直到其他 worker 重新啟動為止。

記錄為以下形式的訊息

```json
{"role": "user", "content": [
  {"type": "text", "text": "What is in this scan?"},
  {"type": "image_url", "image_url": {"url": "data:image/png;base64,[base64_data truncated: 1.2MB]"}},
  {"type": "file", "file": {"filename": "scan.pdf", "file_data": "data:application/pdf;base64,[base64_data truncated: 3.4MB]"}}
]}
```

會變成

```json
{"role": "user", "content": [{"type": "text", "text": "What is in this scan?"}]}
```

涵蓋範圍：

- Chat Completions 部分（`image_url`、`file`、`input_audio`、`video_url`）、Responses API 部分（`input_image`、`input_file`），以及 Anthropic `/v1/messages` 區塊（`image`、`document`、`container_upload`），包括位於 `tool_result` 區塊、重播的 web fetch 結果或 Responses API `function_call_output` 內的部分
- Responses API computer use 截圖、重播的 `image_generation_call` 項目，以及重播的 `code_interpreter_call` 中的影像
- 在助理訊息的 `images` 欄位中重播的影像，以及重播的 `audio` 回覆的音訊資料（其逐字稿會保留）
- 指向 URL 或檔案 id 的部分，以及 inline base64
- 成功與失敗記錄
- 工具呼叫、工具結果與 thinking 區塊會保留
- 只包含附件的訊息，會以空的 `content` 清單記錄
- Anthropic `document` 區塊即使其來源是純文字也會被移除

它適用於 [StandardLoggingPayload](./logging_spec) 的 `messages` 欄位，這是大多數記錄回呼所傳送的內容，例如 S3、SQS、Datadog、GCS、Azure Blob Storage、LangSmith、ClickHouse、generic API 回呼，以及讀取 `standard_logging_object` 的自訂回呼。它也適用於從請求訊息建構輸入的回呼：Langfuse、Langfuse OTel、OpenTelemetry（`callbacks: ["otel"]`）、Arize、Weave、Logfire、Langtrace、Galileo、Lunary、Helicone、Weights & Biases、MLflow、DeepEval、Braintrust、DynamoDB、PromptLayer、New Relic、Rubrik 對被封鎖請求的記錄、Athina 的 `prompt` 與 `request` 欄位、Sentry breadcrumbs，以及 `datadog_use_v1` 與 `generic_api_use_v1` 路徑。

內建回呼也會停止記錄提供者自有格式的請求副本，適用於設定開啟期間的每個請求。OpenTelemetry raw request span 會保留其回應屬性，並省略請求本文；來自 `log_raw_request_response` 的 `raw_request` 中繼資料會被遮蔽；Athina、Weights & Biases 與 Sentry breadcrumbs 會省略該副本。

當 auto-router 使用 LLM 分類器時，分類器呼叫自身的記錄會從其呼叫者請求副本中移除附件，並省略分類器輸入，因此 Logs 頁面不會為這些列顯示分類器輸入。

不適用於：

- 寫在文字部分或嵌入輸入內的 base64 資料
- 在 `messages` 與 `input` 之外傳入的附件，例如工具中的 `input_image_mask`、提示變數，以及 Gemini 原生 `contents`
- 引用請求的錯誤訊息
- LiteLLM 不認識類型的內容部分，這些會完整記錄
- `batch_line_item_callbacks` 寫入的請求行
- 模型回應，例如模型回傳的音訊
- 傳送至 Langfuse 或 Galileo 的 realtime 音訊事件
- 自訂回呼中的 `kwargs["messages"]`，它會保留原始請求
- pass-through 端點
- `store_prompts_in_spend_logs` 開啟時為 Admin UI Logs 頁面儲存的請求，`gcs_pub_sub_use_v1` 也會傳送它

使用 `cold_storage_custom_logger` 時，傳送 `previous_response_id` 的 Responses API 呼叫會從儲存的記錄重建先前的回合。從該記錄移除的附件會在重建的回合中缺失，因此模型將不再看到它們。`s3_strip_base64_files` 對 `s3_v2` 冷儲存也有相同影響。

若沒有此設定，`MAX_BASE64_LENGTH_FOR_LOGGING`（預設 `64`）已會將這些部分中的 base64 資料縮短為大小佔位符，並保留該部分。`sqs_strip_base64_files` 與 `s3_strip_base64_files` 仍可用於為這些回呼進行移除。

### 關閉所有追蹤/記錄 {#turn-off-all-trackinglogging}

對於某些用途，您可能會想關閉所有追蹤／記錄。您可以在請求本文中傳入 `no-log=True` 來做到這點。

:::info

可在您的 config.yaml 檔案中設定 `global_disable_no_log_param:true` 來停用此功能。

```yaml
litellm_settings:
  global_disable_no_log_param: True
```
:::

<Tabs>
<TabItem value="Curl" label="Curl 請求">

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer <litellm-api-key>' \
-d '{
    "model": "openai/{{openai_small}}",
    "messages": [
      {
        "role": "user",
        "content": [
          {
            "type": "text",
            "text": "What'\''s in this image?"
          }
        ]
      }
    ],
    "max_tokens": 300,
    "no-log": true # Key Change
}'
```

</TabItem>
<TabItem value="OpenAI" label="OpenAI">

```python
import openai
client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.create(
    model="{{openai_small}}",
    messages = [
        {
            "role": "user",
            "content": "this is a test request, write a short poem"
        }
    ],
    extra_body={
      "no-log": True # Key Change
    }
)

print(response)
```

</TabItem>
</Tabs>

**預期的主控台記錄**

```
LiteLLM.Info: "no-log request, skipping logging"
```

#### 為 `no-log` 請求保留指標與支出 {#keep-metrics-and-spend-for-no-log-requests}

預設情況下，以 `"no-log": true` 送出的請求會略過每個記錄 callback，因此它不會出現在指標、追蹤與您的其他記錄工具中。設定 `no_log_mode: redact`，即可在隱藏提示詞與回應的同時，繼續回報這些請求。

```yaml
litellm_settings:
  no_log_mode: redact  # default is "skip"
```

使用 `redact` 時，`no-log` 請求會像開啟[訊息遮罩](#redact-messages-response-content)的請求一樣被記錄。Token、成本、延遲、模型、金鑰與團隊仍會回報，請求會計入預算與速率限制，其支出記錄列不儲存請求或回應。用戶端無法關閉此遮罩。

遮罩並不涵蓋一切。工具定義、`/v1/messages` 請求的 `system` 提示詞、MCP 工具呼叫引數與結果、呼叫者送出的 metadata 與標籤、提供者錯誤文字、自訂 callback 收到的原始回應或例外，以及 LiteLLM 自己進行的模型呼叫（例如 LLM-as-a-judge 防護欄），仍可能把提示詞內容帶到您的 logger。防護欄仍會看到提示詞。

`s3_v2` logger 與 pass-through 路由（例如 `/bedrock` 與 `/vertex_ai`）在兩種模式下都繼續略過 `no-log` 請求。`global_disable_no_log_param: true` 優先於 `no_log_mode`，並讓 proxy 忽略 `no-log`。

### 動態停用特定 callback {#dynamically-disable-specific-callbacks}

<EnterpriseFeature />

在某些使用情境中，您可能會希望為某個請求停用特定回呼。您可以在請求標頭中傳入 `x-litellm-disable-callbacks: <callback_name>` 來達成。

在請求標頭 `x-litellm-disable-callbacks` 中傳送要停用的回呼清單。

<Tabs>
<TabItem value="Curl" label="Curl 請求">

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'x-litellm-disable-callbacks: langfuse' \
    --data '{
    "model": "{{anthropic}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
}'
```

</TabItem>
<TabItem value="OpenAI" label="OpenAI Python SDK">

```python
import openai

client = openai.OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="{{anthropic}}",
    messages=[
        {
            "role": "user",
            "content": "what llm are you"
        }
    ],
    extra_headers={
        "x-litellm-disable-callbacks": "langfuse"
    }
)

print(response)
```

</TabItem>
</Tabs>

### 依虛擬金鑰、團隊進行條件式記錄 {#conditional-logging-by-virtual-keys-teams}

可用於：
1. 依條件為某些虛擬金鑰／團隊啟用記錄
2. 為不同的虛擬金鑰／團隊設定不同的記錄提供者

[**開始使用** - 依團隊／金鑰的記錄](team_logging)

## 會記錄哪些內容？ {#what-gets-logged}

終端成功與失敗回呼事件會包含 `kwargs["standard_logging_object"]`，當 LiteLLM 完成建構標準 payload 時。中間的串流事件，以及在 payload 建構失敗時的回呼，可以省略它。

[**標準記錄負載規格**](./logging_spec)

## Langfuse {#langfuse}

我們將使用 `--config` 來設定 `litellm.success_callback = ["langfuse"]`，這會將所有成功的 LLM 呼叫記錄到 langfuse。請務必在您的環境中設定 `LANGFUSE_PUBLIC_KEY` 和 `LANGFUSE_SECRET_KEY`

**步驟 1** 安裝 langfuse

```shell
uv add "langfuse>=4.7,<5"
```

**步驟 2**：建立 `config.yaml` 檔案並設定 `litellm_settings`：`success_callback`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  success_callback: ["langfuse"]
```

**步驟 3**：設定記錄到 langfuse 所需的環境變數

```shell
export LANGFUSE_PUBLIC_KEY="pk_kk"
export LANGFUSE_SECRET_KEY="sk_ss"
# Optional, defaults to https://cloud.langfuse.com
export LANGFUSE_HOST="https://xxx.langfuse.com"
```

**步驟 4**：啟動 proxy，送出測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```
litellm --test
```

Langfuse 上的預期輸出

<Image img={require('../../img/langfuse_small.png')} />

### 將記錄中繼資料寫入 Langfuse {#logging-metadata-to-langfuse}

<Tabs>

<TabItem value="Curl" label="Curl 請求">

將 `metadata` 作為請求本文的一部分傳入

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ],
    "metadata": {
        "generation_name": "ishaan-test-generation",
        "generation_id": "gen-id22",
        "trace_id": "trace-id22",
        "trace_user_id": "user-id2"
    }
}'
```

</TabItem>
<TabItem value="openai" label="OpenAI v1.0.0+">

將您要傳入的 `extra_body={"metadata": { }}` 設為 `metadata`

```python
import openai
client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.create(
    model="{{openai_small}}",
    messages = [
        {
            "role": "user",
            "content": "this is a test request, write a short poem"
        }
    ],
    extra_body={
        "metadata": {
            "generation_name": "ishaan-generation-openai-client",
            "generation_id": "openai-client-gen-id22",
            "trace_id": "openai-client-trace-id22",
            "trace_user_id": "openai-client-user-id2"
        }
    }
)

print(response)
```

</TabItem>
<TabItem value="langchain" label="Langchain">

```python
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

chat = ChatOpenAI(
    openai_api_base="http://0.0.0.0:4000",
    model = "{{openai_small}}",
    extra_body={
        "metadata": {
            "generation_name": "ishaan-generation-langchain-client",
            "generation_id": "langchain-client-gen-id22",
            "trace_id": "langchain-client-trace-id22",
            "trace_user_id": "langchain-client-user-id2"
        }
    }
)

messages = [
    SystemMessage(
        content="You are a helpful assistant that im using to make a test request to."
    ),
    HumanMessage(
        content="test from litellm. tell me why it's amazing in 1 sentence"
    ),
]
response = chat.invoke(messages)

print(response)
```

</TabItem>
</Tabs>

:::info
Langfuse v4 需要 W3C trace ID（32 個小寫十六進位字元）。LiteLLM 會先將自訂 `trace_id` 轉成小寫並移除連字號，因此 UUID 在正規化後會原樣使用。任何仍然不是 32 個十六進位字元的值（例如上方的 `trace-id22`）都會以確定性雜湊轉成一個；相同的 `trace_id` 永遠會對應到相同的 Langfuse trace，但在 Langfuse 中可見的 ID 會是正規化或雜湊後的形式，而不是原始字串。
:::

### 自訂標籤 {#custom-tags}

將 `tags` 作為請求本文的一部分傳入

<Tabs>

<TabItem value="openai" label="OpenAI Python v1.0.0+">

```python
import openai
client = openai.OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="llama3",
    messages = [
        {
            "role": "user",
            "content": "this is a test request, write a short poem"
        }
    ],
    user="palantir",
    extra_body={
        "metadata": {
            "tags": ["jobID:214590dsff09fds", "taskName:run_page_classification"]
        }
    }
)

print(response)
```
</TabItem>

<TabItem value="Curl" label="Curl 請求">

將 `metadata` 作為請求本文的一部分傳入

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --data '{
    "model": "llama3",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ],
    "user": "palantir",
    "metadata": {
        "tags": ["jobID:214590dsff09fds", "taskName:run_page_classification"]
    }
}'
```
</TabItem>
<TabItem value="langchain" label="Langchain">

```python
from langchain.chat_models import ChatOpenAI
from langchain.prompts.chat import (
    ChatPromptTemplate,
    HumanMessagePromptTemplate,
    SystemMessagePromptTemplate,
)
from langchain.schema import HumanMessage, SystemMessage
import os

os.environ["OPENAI_API_KEY"] = "sk-<your-api-key>"

chat = ChatOpenAI(
    openai_api_base="http://0.0.0.0:4000",
    model = "llama3",
    user="palantir",
    extra_body={
        "metadata": {
            "tags": ["jobID:214590dsff09fds", "taskName:run_page_classification"]
        }
    }
)

messages = [
    SystemMessage(
        content="You are a helpful assistant that im using to make a test request to."
    ),
    HumanMessage(
        content="test from litellm. tell me why it's amazing in 1 sentence"
    ),
]
response = chat(messages)

print(response)
```

</TabItem>
</Tabs>

### LiteLLM 標籤 - `cache_hit`, `cache_key` {#litellm-tags---cache_hit-cache_key}

如果您想控制由 LiteLLM proxy 將哪些 LiteLLM 特定欄位以標籤形式記錄，請使用此功能。預設情況下，LiteLLM Proxy 不會記錄任何 LiteLLM 特定欄位

| LiteLLM 特定欄位    | 說明                                                                             | 範例值                           |
| ------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------- |
| `cache_hit`               | 表示是否發生快取命中（True）或未發生（False）                            | `true`, `false`                         |
| `cache_key`               | 此請求使用的快取金鑰                                                     | `d2b758c****`                           |
| `proxy_base_url`          | 代理伺服器的基礎 URL，其值為您伺服器上的環境變數 `PROXY_BASE_URL` | `https://proxy.example.com`             |
| `user_api_key_alias`      | LiteLLM Virtual Key 的別名。                                                   | `prod-app1`                             |
| `user_api_key_user_id`    | 與使用者 API 金鑰相關聯的唯一 ID。                                         | `user_123`, `user_456`                  |
| `user_api_key_user_email` | 與使用者 API 金鑰相關聯的電子郵件。                                             | `user@example.com`, `admin@example.com` |
| `user_api_key_team_alias` | 與 API 金鑰相關聯之團隊的別名。                                         | `team_alpha`, `dev_team`                |

**使用方式**

指定 `langfuse_default_tags` 以控制會記錄到 Langfuse 的 litellm 欄位

範例 config.yaml 
```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

litellm_settings:
  success_callback: ["langfuse"]

  # Key Change
  langfuse_default_tags: ["cache_hit", "cache_key", "proxy_base_url", "user_api_key_alias", "user_api_key_user_id", "user_api_key_user_email", "user_api_key_team_alias", "semantic-similarity", "proxy_base_url"]
```

### 檢視 LiteLLM 傳送給提供者的 POST {#view-post-sent-from-litellm-to-provider}

當您想查看從 LiteLLM 傳送到 LLM API 的原始 curl 請求時，請使用這個設定

請在 `litellm_settings` 中設定 `log_raw_request_response: true`。LiteLLM 接著會將其傳送給提供者的 curl 指令作為 `raw_request` 附加到每個請求的 Langfuse metadata 中。這是全域設定，沒有每個請求的切換

```yaml
litellm_settings:
  callbacks: ["langfuse"]
  log_raw_request_response: true
```

**Langfuse 上的預期輸出**

您會在 Langfuse 的 Metadata 中看到 `raw_request`。這是從 LiteLLM 傳送到您的 LLM API 提供者的原始 CURL 命令

<Image img={require('../../img/debug_langfuse.png')} />

## OpenTelemetry {#opentelemetry}

:::tip

完整的 OpenTelemetry 參考文件（span 階層、所有發出的 span 與屬性、metrics、semconv 模式，以及疑難排解）位於 [可觀測性 → OpenTelemetry 整合](/docs/observability/opentelemetry_integration)。下方章節是以 proxy 為重點的快速入門。

:::

:::info

[選用] 透過在您的環境中設定下列變數，自訂 OTEL Service Name 與 OTEL TRACER NAME

```shell
OTEL_TRACER_NAME=<your-trace-name>     # default="litellm"
OTEL_SERVICE_NAME=<your-service-name>` # default="litellm"
```

:::

<Tabs>

<TabItem value="Console Exporter" label="記錄到主控台">

**步驟 1：** 設定 callbacks 與環境變數

將下列內容加入您的環境中

```shell
OTEL_EXPORTER="console"
```

將 `otel` 加為您的 `litellm_config.yaml` 的 callback

```shell
litellm_settings:
  callbacks: ["otel"]
```

**步驟 2**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --detailed_debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

**步驟 3**：**預期會在您的伺服器記錄 / 主控台中看到下列內容**

這是來自 OTEL Logging 的 Span

```json
{
    "name": "litellm-acompletion",
    "context": {
        "trace_id": "0x8d354e2346060032703637a0843b20a3",
        "span_id": "0xd8d3476a2eb12724",
        "trace_state": "[]"
    },
    "kind": "SpanKind.INTERNAL",
    "parent_id": null,
    "start_time": "2024-06-04T19:46:56.415888Z",
    "end_time": "2024-06-04T19:46:56.790278Z",
    "status": {
        "status_code": "OK"
    },
    "attributes": {
        "model": "llama3-8b-8192"
    },
    "events": [],
    "links": [],
    "resource": {
        "attributes": {
            "service.name": "litellm"
        },
        "schema_url": ""
    }
}
```

</TabItem>

<TabItem value="Honeycomb" label="記錄到 Honeycomb">

#### 快速入門 - 記錄到 Honeycomb {#quick-start---log-to-honeycomb}

**步驟 1：** 設定 callbacks 與環境變數

將下列內容加入您的環境中

```shell
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="https://api.honeycomb.io/v1/traces"
OTEL_HEADERS="x-honeycomb-team=<your-api-key>"
```

將 `otel` 加為您的 `litellm_config.yaml` 的 callback

```shell
litellm_settings:
  callbacks: ["otel"]
```

**步驟 2**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --detailed_debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

</TabItem>

<TabItem value="traceloop" label="記錄到 Traceloop Cloud">

#### 快速入門 - 記錄到 Traceloop {#quick-start---log-to-traceloop}

**步驟 1：**
將下列內容加入您的環境中

```shell
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="https://api.traceloop.com"
OTEL_HEADERS="Authorization=Bearer%20<your-api-key>"
```

**步驟 2：** 將 `otel` 加為 callbacks

```shell
litellm_settings:
  callbacks: ["otel"]
```

**步驟 3**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --detailed_debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

</TabItem>

<TabItem value="otel-col" label="記錄到 OTEL HTTP Collector">

#### 快速入門 - 記錄到 OTEL Collector {#quick-start---log-to-otel-collector}

**步驟 1：** 設定 callbacks 與環境變數

將下列內容加入您的環境中

```shell
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="http://0.0.0.0:4317"
OTEL_HEADERS="x-honeycomb-team=<your-api-key>" # Optional
```

將 `otel` 加為您的 `litellm_config.yaml` 的 callback

```shell
litellm_settings:
  callbacks: ["otel"]
```

**步驟 2**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --detailed_debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

</TabItem>

<TabItem value="otel-col-grpc" label="記錄到 OTEL GRPC Collector">

#### 快速入門 - 記錄到 OTEL GRPC Collector {#quick-start---log-to-otel-grpc-collector}

**步驟 1：** 設定 callbacks 與環境變數

將下列內容加入您的環境中

```shell
OTEL_EXPORTER="otlp_grpc"
OTEL_ENDPOINT="http:/0.0.0.0:4317"
OTEL_HEADERS="x-honeycomb-team=<your-api-key>" # Optional
```

> 注意：OTLP gRPC 需要 `grpcio`。可透過 `uv add "litellm[grpc]"`（或 `grpcio`）安裝。

將 `otel` 加為您的 `litellm_config.yaml` 的 callback

```shell
litellm_settings:
  callbacks: ["otel"]
```

**步驟 2**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --detailed_debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

</TabItem>

</Tabs>

** 預期會在您的 OTEL collector 中看到這個 trace 被記錄**

### 遮罩訊息、回應內容 {#redacting-messages-response-content}

將 `message_logging=False` 設為 `otel`，將不會記錄任何訊息 / 回應

```yaml
litellm_settings:
  callbacks: ["otel"]

## Key Change
callback_settings:
  otel:
    message_logging: False
```

### Traceparent 標頭 {#traceparent-header}

##### 跨服務的內容傳遞 `Traceparent HTTP Header` {#context-propagation-across-services-traceparent-http-header}

當您想要在分散式追蹤系統中 **傳遞關於傳入請求的資訊** 時，請使用這個

✅ 主要變更：在您的請求中傳遞 **`traceparent` 標頭**。[在此閱讀更多關於 traceparent 標頭的資訊](https://uptrace.dev/opentelemetry/opentelemetry-traceparent.html#what-is-traceparent-header)

```curl
traceparent: 00-80e1afed08e019fc1110464cfa66635c-7a085853722dc6d2-01
```

使用範例

1. 向 LiteLLM Proxy 發出帶有 `traceparent` 標頭的請求

```python
import openai
import uuid

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")
example_traceparent = f"00-80e1afed08e019fc1110464cfa66635c-02e80198930058d4-01"
extra_headers = {
    "traceparent": example_traceparent
}
_trace_id = example_traceparent.split("-")[1]

print("EXTRA HEADERS: ", extra_headers)
print("Trace ID: ", _trace_id)

response = client.chat.completions.create(
    model="llama3",
    messages=[
        {"role": "user", "content": "this is a test request, write a short poem"}
    ],
    extra_headers=extra_headers,
)

print(response)
```

```shell
# EXTRA HEADERS:  {'traceparent': '00-80e1afed08e019fc1110464cfa66635c-02e80198930058d4-01'}
# Trace ID:  80e1afed08e019fc1110464cfa66635c
```

2. 在 OTEL Logger 上查詢 Trace ID

在您的 OTEL Collector 上搜尋 Trace=`80e1afed08e019fc1110464cfa66635c`

<Image img={require('../../img/otel_parent.png')} />

##### 轉送 `Traceparent HTTP Header` 至 LLM API {#forwarding-traceparent-http-header-to-llm-apis}

如果您想將 traceparent 標頭轉送到您自架的 LLM，例如 vLLM，請使用這個

在您的 `forward_traceparent_to_llm_provider: True` 中設定 `config.yaml`。這會將 `traceparent` 標頭轉送到您的 LLM API

:::warning

僅可用於自架 LLM，這可能會導致 Bedrock、VertexAI 呼叫失敗

:::

```yaml
litellm_settings:
  forward_traceparent_to_llm_provider: True
```

## Google Cloud Storage Bucket {#google-cloud-storage-buckets}

將 LLM 記錄寫入 [Google Cloud Storage Buckets](https://cloud.google.com/storage?hl=en)

<EnterpriseFeature />

| 屬性                     | 詳細資訊                                                     |
| ------------------------ | ------------------------------------------------------------ |
| 說明                     | 將 LLM 輸入/輸出記錄到雲端儲存 bucket                  |
| 壓力測試基準             | [基準](https://docs.litellm.ai/docs/benchmarks)          |
| Google Cloud Storage 文件 | [Google Cloud Storage](https://cloud.google.com/storage?hl=en) |

#### 使用方式 {#usage}

1. 將 `gcs_bucket` 加到 LiteLLM Config.yaml
```yaml
model_list:
- litellm_params:
    api_base: https://exampleopenaiendpoint-production.up.railway.app/
    api_key: my-fake-key
    model: openai/my-fake-model
  model_name: fake-openai-endpoint

litellm_settings:
  callbacks: ["gcs_bucket"] # KEY CHANGE # KEY CHANGE
```

2. 設定必要的環境變數

```shell
GCS_BUCKET_NAME="<your-gcs-bucket-name>"
GCS_PATH_SERVICE_ACCOUNT="/Users/ishaanjaffer/Downloads/adroit-crow-413218-a956eef1a2a8.json" # Add path to service account.json
```

3. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

4. 測試一下！ 

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ],
    }
'
```

#### GCS Bucket 上預期的記錄 {#expected-logs-on-gcs-buckets}

<Image img={require('../../img/gcs_bucket.png')} />

#### GCS Bucket 上記錄的欄位 {#fields-logged-on-gcs-buckets}

[**標準 logging 物件會記錄到 GCS Bucket**](../proxy/logging_spec)

#### 從 Google Cloud Console 取得 `service_account.json` {#getting-service_accountjson-from-google-cloud-console}

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 搜尋 IAM & Admin
3. 點選 Service Accounts
4. 選取一個 Service Account
5. 點選 'Keys' -> Add Key -> Create New Key -> JSON
6. 儲存 JSON 檔案並將路徑加入 `GCS_PATH_SERVICE_ACCOUNT`

#### 批次逐行項目 {#batch-line-items}

若要同時保留您受管理批次的每個請求與回應，作為每個批次底下 `batch_line_items/` 的 part 物件，請將 `gcs_bucket` 加入 `litellm_settings.batch_line_item_callbacks`。請參閱[儲存每一行的請求與回應](./managed_batches#storing-every-lines-request-and-response)

## Google Cloud Storage - PubSub 主題 {#google-cloud-storage---pubsub-topic}

將 LLM 記錄/SpendLogs 寫入 [Google Cloud Storage PubSub Topic](https://cloud.google.com/pubsub/docs/reference/rest)

<EnterpriseFeature />

| 屬性        | 詳細資訊                                                            |
| ----------- | ------------------------------------------------------------------ |
| 說明        | 將 LiteLLM `SpendLogs Table` 記錄到 Google Cloud Storage PubSub Topic |

何時使用 `gcs_pubsub`？

- 如果您的 LiteLLM 資料庫中已超過 1M+ 筆支出記錄，且您想將 `SpendLogs` 傳送到可由 GCS BigQuery 消費的 PubSub Topic

#### 使用方式 {#usage-1}

1. 將 `gcs_pubsub` 新增到 LiteLLM Config.yaml
```yaml
model_list:
- litellm_params:
    api_base: https://exampleopenaiendpoint-production.up.railway.app/
    api_key: my-fake-key
    model: openai/my-fake-model
  model_name: fake-openai-endpoint

litellm_settings:
  callbacks: ["gcs_pubsub"] # KEY CHANGE # KEY CHANGE
```

2. 設定必要的環境變數

```shell
GCS_PUBSUB_TOPIC_ID="litellmDB"
GCS_PUBSUB_PROJECT_ID="reliableKeys"
```

3. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

4. 測試它！ 

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ],
    }
'
```

## Deepeval {#deepeval}
LiteLLM 支援在 [Confidential AI](https://documentation.confident-ai.com/)（Deepeval 平台）上記錄：

### 使用方式： {#usage-2}
1. 在 LiteLLM `deepeval` 中新增 `config.yaml`

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
litellm_settings:
  success_callback: ["deepeval"]
  failure_callback: ["deepeval"]
```

2. 在 `.env` 檔案中設定您的環境變數。 
```shell
CONFIDENT_API_KEY=<your-api-key>
```
:::info
您可以透過登入 [Confident AI](https://app.confident-ai.com/project) 平台來取得您的 `CONFIDENT_API_KEY`。 
:::

3. 啟動您的 proxy server：
```shell
litellm --config config.yaml --debug
```

4. 發送請求：
```shell
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
    "model": "{{openai_small}}",
    "messages": [
      {
        "role": "system",
        "content": "You are a helpful math tutor. Guide the user through the solution step by step."
      },
      {
        "role": "user",
        "content": "how can I solve 8x + 7 = -23"
      }
    ]
}'
```

5. 在平台上檢查 trace： 

<Image img={require('../../img/deepeval_visible_trace.png')} />

## s3 儲存貯體 {#s3-buckets}

我們將使用 `--config` 來設定

- `litellm.success_callback = ["s3"]`

這會將所有成功的 LLM 呼叫記錄到 s3 Bucket

**步驟 1** 在 .env 中設定 AWS 憑證

```shell
AWS_ACCESS_KEY_ID = ""
AWS_SECRET_ACCESS_KEY = ""
AWS_REGION_NAME = ""
```

**步驟 2**：建立 `config.yaml` 檔案並設定 `litellm_settings`：`success_callback`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  success_callback: ["s3_v2"]
  s3_callback_params:
    s3_bucket_name: logs-bucket-litellm   # AWS Bucket Name for S3
    s3_region_name: us-west-2              # AWS Region Name for S3
    s3_aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID  # us os.environ/<variable name> to pass environment variables. This is AWS Access Key ID for S3
    s3_aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY  # AWS Secret Access Key for S3
    s3_path: my-test-path # [OPTIONAL] set path in bucket you want to write logs to
    s3_endpoint_url: https://s3.amazonaws.com  # [OPTIONAL] S3 endpoint URL, if you want to use Backblaze/cloudflare s3 buckets
    s3_use_virtual_hosted_style: false # [OPTIONAL] use virtual-hosted-style URLs (bucket.endpoint/key) instead of path-style (endpoint/bucket/key). Useful for S3-compatible services like MinIO
    s3_strip_base64_files: false # [OPTIONAL] remove base64 files before storing in s3. To drop them from every logging callback, use litellm_settings.strip_base64_files_from_logs
    s3_server_side_encryption: aws:kms # [OPTIONAL] server-side encryption algorithm for log objects: AES256 or aws:kms
    s3_sse_kms_key_id: arn:aws:kms:us-west-2:111122223333:key/my-key-id # [OPTIONAL] KMS key id or ARN to encrypt log objects with; requires s3_server_side_encryption: aws:kms (inferred automatically if only the key id is set)
    s3_max_concurrent_uploads: 16 # [OPTIONAL] cap on simultaneous PUTs per flush; values below 1 or non integers fall back to 16 with a warning
    s3_adaptive_concurrency: false # [OPTIONAL] grow the PUT concurrency bound above s3_max_concurrent_uploads while uploads succeed and halve it on throttling (429, 503, SlowDown, transport errors)
    s3_max_adaptive_concurrency: 200 # [OPTIONAL] ceiling for s3_adaptive_concurrency; values below 1 or non integers fall back to 200 with a warning
    s3_max_retry_age_seconds: 3600 # [OPTIONAL] drop a failed upload once it has been retrying longer than this many seconds, measured from the first flush where a sibling upload delivered; set 0 to retry forever, non integers fall back to 3600 with a warning
    s3_drop_on_terminal_error: true # [OPTIONAL] drop an object after a terminal, object-specific S3 rejection (400/403 with a code like EntityTooLarge or InvalidArgument) once a sibling delivered, instead of retrying it every flush; set false to keep retrying
    s3_max_queue_size: 50000 # [OPTIONAL] cap on queued log events applied after a failed flush; the oldest events are dropped once the queue exceeds this size
    s3_batch_file_upload: false # [OPTIONAL] write each flush as one NDJSON .jsonl file per object key prefix instead of one object per request
    s3_partition_granularity: day # [OPTIONAL] date folder layout for log objects: day (default) or hour, see Hourly Folders below
```

`s3_max_concurrent_uploads` 的預設值 16 來自 flush 預算，而不是來自 S3 限制：滿載 `DEFAULT_S3_BATCH_SIZE`（512）筆的 queue 必須在 `DEFAULT_S3_FLUSH_INTERVAL_SECONDS`（10 秒）內排空，而以每次 PUT 最悲觀 300ms 計算，這需要 `512 * 0.3 / 10 = 15.4` 個同時進行中的 uploads，因此 16 是符合條件的最小整數。這也比 [每個 prefix 每秒 3,500 次 PUT](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html) 的 S3 支援量級低一個數量級，且與 boto3 建議的 `max_concurrency` 10 或 Fluentd 建議的 8 個 flush threads 處於相近範圍。此限制是每個 uvicorn worker 各自套用，因此整個程序的並發數為 `workers * 16`

這個上限是滑動視窗，不是批次大小：第 17 個 upload 會在前 16 個其中之一完成後立即開始，因此一個 worker 每秒大約送出 `s3_max_concurrent_uploads / PUT latency` 個物件。以 us-east-1 bucket 實測，一次小型 PUT 的往返時間約 100ms，因此 16 大約可每個 worker 每秒維持 160 筆 logs、32 約 320、64 約 610。跨區域或在 `503 SlowDown` 下，延遲會接近 300ms，這些數字會降為三分之一。請用 `s3_max_concurrent_uploads >= peak requests per second per worker * PUT latency in seconds` 進行調整，並向上取整到下一個 2 的冪次方。每秒處理 250 次請求、延遲 100ms 的 worker 需要 25，因此設定為 32

當上限對流量來說太低時，不會遺失任何資料，但傳送會延遲：一次 flush 會花比 `DEFAULT_S3_FLUSH_INTERVAL_SECONDS` 更久，物件出現在 bucket 的時間會晚於 flush 間隔，而且 `log_queue` 會在記憶體中增加，直到流量下降。如果您看到物件延遲數分鐘才到達，而 proxy log 沒有任何 `Error uploading to s3` 行，這就是要提高上限的訊號。如果您計算出的數字高於 64，請改為啟用 `s3_batch_file_upload`：此時每次 flush 都會變成每個 key prefix 一個物件，因此上限不再重要，而 bucket 每個 tick 只會看到少量 PUT。把上限提高到遠高於公式所得，會讓行為回到 S3 容易節流的突發形狀：8 個 workers、每個 worker 同時處理數百個請求，實測在一個新的每日 prefix 中達到每秒約 4,500 次 PUT，其中 11% 到 18% 遭到 `503 SlowDown`，而同樣 8 個 workers 但上限為 16 時只有 0.08%，且全部都在第一次重試時恢復

啟用 `s3_batch_file_upload` 後，每次 flush 都會為每個物件 key prefix 產生一個 `batch_<HH-MM-SS>_<uuid>.jsonl` 物件，因此批次檔會放在它們所取代的每請求物件旁邊，而團隊或 API key 的 prefix 也會保留。失敗的上傳會留在 queue 中，並在下一次 flush 時重試。當 `cold_storage_custom_logger: s3_v2` 已設定時，該旗標會被忽略並記錄警告，因為 spend log 查詢需要每請求物件

失敗的上傳會重試，但不會無限重試。每次 flush 會先上傳新的事件，再處理正在重試的那些；403、500 與 503 會在同一次 flush 內重試最多三次，backoff 先 1 秒再 2 秒；任何其他失敗則等到下一次 flush。S3 因該物件本身的特定原因而拒絕的物件（400 或 403，且代碼如 `EntityTooLarge`、`InvalidArgument`、`MalformedXML`、`InvalidDigest` 或 `KeyTooLongError`）會在該次 flush 結束時於其中另一個物件已送達後被捨棄，因為重試它永遠不可能成功；`AccessDenied`、憑證與 KMS 錯誤、404、429 與 5xx 則視為可恢復，會持續重試。當某個物件在其同伴已送達時仍持續失敗，會在 `s3_max_retry_age_seconds`（預設 1 小時）後被捨棄；計時器只會在有同伴送達後才開始，因此整個 bucket 停擺、沒有任何物件送達的情況不會啟動它，但已在計時中的物件會在之後的停擺期間持續累積時間。這是兩個彼此獨立的捨棄規則：`s3_drop_on_terminal_error: false` 只會關閉終端捨棄，而 `s3_max_retry_age_seconds: 0` 只會關閉年齡上限，因此請同時設定兩者以讓每個失敗的物件持續重試。無論上述哪一個，失敗的 flush 之後 queue 都會透過捨棄最舊的事件而被裁切到 `s3_max_queue_size`，因此如果 queue 必須撐過長時間停擺，請提高該上限；每次捨棄都會記錄為 `s3 logging: N uploads dropped`

**步驟 3**：啟動 proxy，發送測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "Azure OpenAI GPT-4 East",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

您的記錄應該會出現在指定的 s3 Bucket 中

### 每小時資料夾 {#hourly-folders}

預設情況下，`s3_v2` 會把某一天的每一筆 log 寫入同一個日期資料夾 `my-test-path/2026-10-01/time-14-05-09-123456_chatcmpl-abc.json`。請設定 `s3_partition_granularity: hour` 以在日期底下加上一個小時資料夾，如此同一個物件就會落在 `my-test-path/2026-10-01/14/time-14-05-09-123456_chatcmpl-abc.json`，而時間範圍查詢只需要列出它需要的小時

```yaml
litellm_settings:
  callbacks: ["s3_v2"]
  s3_callback_params:
    s3_bucket_name: logs-bucket-litellm
    s3_region_name: us-west-2
    s3_path: my-test-path
    s3_partition_granularity: hour
```

您也可以透過 `S3_PARTITION_GRANULARITY` 環境變數設定，而 `s3_callback_params` 中的值會優先於它。日期與小時都來自請求開始時間，也就是每日版面配置已經使用的同一個時鐘，而團隊或金鑰別名的 prefix 會保留在日期資料夾前方。若不設定此項，或將其設為 `day` 或空值，則會維持每日版面配置不變；任何其他值都會記錄警告並回退到 `day`

相同的設定也會套用於 audit log 物件、`s3_batch_file_upload` 檔案以及 cold storage 物件 key，因此 `cold_storage_custom_logger: s3_v2` 仍可找到其寫入的物件。當 audit logs 透過 `s3_audit_callback_params` 進入不同的 bucket 時，其版面配置會改由該區塊中的 `s3_partition_granularity` 取得，否則回退到環境變數，因此 request logs 與 audit logs 可以使用不同的版面配置。開啟 batch uploads 後，跨越小時邊界的 flush 會為每個小時資料夾寫入一個 `.jsonl` 檔案。在 Admin UI 中，這個選項會以 Folder Partitioning 的名稱出現在 `s3_v2` callback 表單上。只有 `s3_v2` 支援它。舊版的 `s3` callback 與 `gcs_bucket` logger 一律寫入每日資料夾

### 團隊別名在物件鍵中的前綴 {#team-alias-prefix-in-object-key}

您可以在 `team_alias` 檔案中設定 `config.yaml`，將團隊別名加入物件鍵。 
這會在物件鍵前加上團隊別名作為前綴。

```yaml
litellm_settings:
  callbacks: ["s3_v2"]
  s3_callback_params:
    s3_bucket_name: logs-bucket-litellm
    s3_region_name: us-west-2
    s3_aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    s3_aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    s3_path: my-test-path
    s3_endpoint_url: https://s3.amazonaws.com
    s3_use_team_prefix: true
```

在 s3 bucket 中，您會看到物件鍵為 `my-test-path/my-team-alias/...`

### 鍵別名在物件鍵中的前綴 {#key-alias-prefix-in-object-key}

您可以透過啟用 s3_use_key_prefix，將使用者 API 金鑰別名加入 s3 物件鍵。

```yaml
litellm_settings:
  callbacks: ["s3_v2"]
  s3_callback_params:
    s3_bucket_name: logs-bucket-litellm
    s3_region_name: us-west-2
    s3_aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    s3_aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    s3_path: my-test-path
    s3_endpoint_url: https://s3.amazonaws.com
    s3_use_key_prefix: true
```

在 s3 bucket 中，您會看到物件鍵為 `my-test-path/my-key-alias/...`

如果團隊別名和金鑰別名都已啟用，則路徑會變成
`my-test-path/my-team-alias/my-key-alias/...`

#### 批次逐行項目 {#batch-line-items-1}

若要同時保留您受管理批次的每個請求與回應，作為每個批次底下 `<s3_path>/batch_line_items/` 的 part 物件，請將 `s3_v2` 加入 `litellm_settings.batch_line_item_callbacks`。它會使用相同的 `s3_callback_params` 寫入。請參閱[儲存每一行的請求與回應](./managed_batches#storing-every-lines-request-and-response)

## AWS SQS {#aws-sqs}

| 屬性             | 詳細資料                                                                              |
| -------------------- | ------------------------------------------------------------------------------------- |
| 說明          | 將 LLM 輸入/輸出記錄到 AWS SQS Queue                                                 |
| SQS 的 AWS 文件      | [AWS SQS](https://aws.amazon.com/sqs/)                                                |
| 記錄到 SQS 的欄位 | LiteLLM [每次 LLM 呼叫都會記錄標準記錄負載](../proxy/logging_spec) |

將 LLM 記錄寫入 [AWS Simple Queue Service (SQS)](https://aws.amazon.com/sqs/)

我們將使用 litellm `--config` 來設定

- `litellm.callbacks = ["aws_sqs"]`

這會將所有成功的 LLM 請求記錄到 AWS SQS Queue

**步驟 1** 在 .env 中設定 AWS 憑證

```shell
AWS_ACCESS_KEY_ID = ""
AWS_SECRET_ACCESS_KEY = ""
AWS_REGION_NAME = ""
```

**步驟 2**：建立一個 `config.yaml` 檔案，並設定 `litellm_settings`：`callbacks`

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}

litellm_settings:
  callbacks: ["aws_sqs"]

  aws_sqs_callback_params:
    # --- Required Parameters ---
    sqs_queue_url: https://sqs.us-west-2.amazonaws.com/123456789012/my-queue
    # The AWS SQS Queue URL to which LiteLLM will send log events.

    sqs_region_name: us-west-2
    # AWS Region for your SQS queue (e.g., us-east-1, eu-central-1, etc.)
    
    # --- Logging Controls ---
    sqs_strip_base64_files: false
    # If true, LiteLLM will remove or redact base64-encoded binary data (e.g., PDFs, images, audio)
    # from logged messages to avoid large payloads. SQS has a 1 MB payload size limit.
    # To drop attachments from every logging callback, set litellm_settings.strip_base64_files_from_logs instead.

```

**步驟 3**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_large}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

## Azure Blob 儲存體 {#azure-blob-storage}

將 LLM 記錄寫入 [Azure Data Lake Storage](https://learn.microsoft.com/en-us/azure/storage/blobs/data-lake-storage-introduction)

<EnterpriseFeature />

| 屬性                        | 詳細資訊                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 說明                     | 將 LLM 輸入/輸出記錄到 Azure Blob Storage（Bucket）                                                             |
| Azure Data Lake Storage 文件 | [Azure Data Lake Storage](https://learn.microsoft.com/en-us/azure/storage/blobs/data-lake-storage-introduction) |

#### 使用方式 {#usage-3}

1. 將 `azure_storage` 加入 LiteLLM Config.yaml
```yaml
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

litellm_settings:
  callbacks: ["azure_storage"] # KEY CHANGE # KEY CHANGE
```

2. 設定必要的環境變數

```shell
# Required Environment Variables for Azure Storage
AZURE_STORAGE_ACCOUNT_NAME="litellm2" # The name of the Azure Storage Account to use for logging
AZURE_STORAGE_FILE_SYSTEM="litellm-logs" # The name of the Azure Storage File System to use for logging.  (Typically the Container name)

# Authentication Variables
# Option 1: Use Storage Account Key
AZURE_STORAGE_ACCOUNT_KEY="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" # The Azure Storage Account Key to use for Authentication

# Option 2: Use Tenant ID + Client ID + Client Secret
AZURE_STORAGE_TENANT_ID="985efd7cxxxxxxxxxx" # The Application Tenant ID to use for Authentication
AZURE_STORAGE_CLIENT_ID="abe66585xxxxxxxxxx" # The Application Client ID to use for Authentication
AZURE_STORAGE_CLIENT_SECRET="uMS8Qxxxxxxxxxx" # The Application Client Secret to use for Authentication

# Option 3: Use the identity the deployment already runs as
# Leave the AZURE_STORAGE_* service principal variables unset. LiteLLM authenticates with
# Workload Identity Federation or with a managed identity, and with nothing else: a developer
# sign-in such as the Azure CLI is never used, and neither is the AZURE_CLIENT_SECRET service
# principal you may have configured for Azure OpenAI. Assign Storage Blob Data Contributor to
# the identity on the storage account, container, or resource group.
# Workload Identity Federation reads AZURE_CLIENT_ID, AZURE_TENANT_ID and
# AZURE_FEDERATED_TOKEN_FILE, which the AKS webhook injects into the pod. A user assigned
# managed identity reads AZURE_CLIENT_ID. AZURE_AUTHORITY_HOST selects a sovereign cloud.
# AZURE_CLIENT_ID names one identity for the whole proxy, so if the identity that holds Storage
# Blob Data Contributor is not the one you use for Azure OpenAI, or if you authenticate with a
# plain service principal rather than a federated or managed identity, use Option 2 instead

# Sovereign Clouds (optional, defaults to the Azure commercial cloud)
AZURE_STORAGE_ENDPOINT_SUFFIX="core.usgovcloudapi.net" # The storage endpoint suffix to use. Defaults to core.windows.net
AZURE_AUTHORITY_HOST="https://login.microsoftonline.us" # The Entra ID login authority to use. Needed with Option 2 and Option 3
```

3. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

4. 試試看！

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ],
    }
'
```

#### Azure Data Lake Storage 上預期的記錄 {#expected-logs-on-azure-data-lake-storage}

<Image img={require('../../img/azure_blob.png')} />

#### Azure Data Lake Storage 上記錄的欄位 {#fields-logged-on-azure-data-lake-storage}

[**標準 logging 物件會記錄到 Azure Data Lake Storage**](../proxy/logging_spec)

### 在 Logs 頁面檢視請求與回應內容 {#view-request-and-response-content-on-the-logs-page}

<SinceVersion v="1.115.0" />

proxy 可以從 Azure Data Lake Storage 載入 Logs 頁面某一列的請求與回應內容，因此內容不需要儲存在資料庫中。請在 callback 旁邊加上 `cold_storage_custom_logger: azure_storage`

```yaml
litellm_settings:
  callbacks: ["azure_storage"]
  cold_storage_custom_logger: azure_storage
```

啟用此設定後，每個請求都會寫入檔案系統中各自的檔案，路徑為 `<date>/time-<HH-MM-SS-ffffff>_<request id>.json`，例如 `2026-12-13/time-14-05-09-123456_chatcmpl-abc.json`，該路徑會以 `metadata.cold_storage_object_key` 儲存在 spend log 列上。當您在 [Logs 頁面](./ui_logs)開啟該列時，proxy 會讀取該檔案並顯示其請求與回應。同一個檔案也會回應 [Responses API 工作階段管理](../response_api#session-management)的 `previous_response_id` 後續請求

<Image img={require('../../img/azure_storage_logs_page.png')} />

注意事項

- 步驟 2 的身分或金鑰也需要能讀取這些檔案。Storage Blob Data Contributor 與帳戶金鑰都涵蓋此權限
- 只有在設定啟用期間寫入的列才會帶有路徑。較舊的列在 Logs 頁面上仍為空白；當 `metadata` 列在 `standard_logging_payload_excluded_fields` 之下時寫入的列也是如此
- 開啟一列最多會等待 Azure 5 秒。若無法在該時間內讀取檔案，該列會在沒有內容的情況下開啟，proxy 會記錄一則指明該檔案的警告
- 當同時設定 `store_prompts_in_spend_logs: true` 時，Logs 頁面會顯示資料庫中的內容，不會讀取該檔案
- 未設定此項時，callback 會保留先前的檔名，Logs 頁面不會從 Azure 讀取任何內容

### 團隊與金鑰資料夾 {#team-and-key-folders}

<SinceVersion v="1.116.0" />

若要讓每個團隊或金鑰的記錄放在各自的資料夾中，如同 `s3_use_team_prefix` 與 `s3_use_key_prefix` 為 [S3](#team-alias-prefix-in-object-key) 所做的那樣，請在 proxy 上設定以下任一項或兩項

```shell
AZURE_STORAGE_USE_TEAM_PREFIX="true" # a folder named after the key's team alias
AZURE_STORAGE_USE_KEY_PREFIX="true"  # a folder named after the key alias
```

設定任一項後，每筆記錄都會寫入 `<team alias>/<key alias>/<date>/<request id>.json`，例如 `analytics/svc-prod/2026-12-14/chatcmpl-abc.json`，無論 proxy 是以帳戶金鑰還是 Entra ID 進行驗證

- 當其設定關閉，或金鑰沒有團隊別名或金鑰別名時，該資料夾會被省略，因此兩者皆無的金鑰會寫入 `<date>/<request id>.json`
- 在資料夾名稱中，`=` 會被移除，`/`、`\` 與控制字元會變成 `_`，名稱會截斷為 255 個位元組，尾隨的句點會被移除，因此 `svc/prod` 會寫成 `svc_prod`，`Eng.` 會寫成 `Eng`
- 僅由空格或句點組成的別名不會命名任何資料夾，與缺少別名相同
- 成功與失敗記錄都會進入這些資料夾。稽核記錄仍留在 `audit_logs/` 之下
- 使用 `cold_storage_custom_logger: azure_storage` 時，檔案與儲存在 spend log 列上的路徑都在這些資料夾內，因此 Logs 頁面會從那裡讀取檔案
- 資料夾名稱是該已儲存路徑的一部分，因此即使 `spend_logs_metadata_fields` 將團隊與金鑰別名排除在該列之外，它們仍會出現在路徑中
- 未設定任一項時，什麼都不會移動：帳戶金鑰記錄仍留在 `<date>/<request id>.json`，Entra ID 記錄仍留在檔案系統頂層，因此為 Entra ID 啟用一項設定也會開始使用日期資料夾
- 當 `standard_logging_payload_excluded_fields` 移除 `metadata` 時，logger 沒有別名可讀，因此記錄會略過這些資料夾，如同 S3 記錄的做法
- 在設定啟用之前寫入的記錄仍留在原處


## [Datadog](../observability/datadog) {#datadog}

請到這裡使用 [Datadog LLM 可觀測性](../observability/datadog) 搭配 LiteLLM Proxy

## [Azure Sentinel](../observability/azure_sentinel) {#azure-sentinel}

請到這裡使用 [Azure Sentinel](../observability/azure_sentinel) 搭配 LiteLLM Proxy

## Lunary {#lunary}

#### 步驟 1：安裝相依套件並設定環境變數 {#step1-install-dependencies-and-set-your-environment-variables}
安裝依賴項
```shell
uv add litellm lunary
```

從 https://app.lunary.ai/settings 取得您的 Lunary 公開金鑰
```shell
export LUNARY_PUBLIC_KEY="<your-public-key>"
```

#### 步驟 2：建立 `config.yaml` 並設定 `lunary` callback {#step-2-create-a-configyaml-and-set-lunary-callbacks}

```yaml
model_list:
  - model_name: "*"
    litellm_params:
      model: "*"
litellm_settings:
  success_callback: ["lunary"]
  failure_callback: ["lunary"]
```

#### 步驟 3：啟動 LiteLLM proxy {#step-3-start-the-litellm-proxy}
```shell
litellm --config config.yaml
```

#### 步驟 4：發出請求 {#step-4-make-a-request}

```shell
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-d '{
    "model": "{{openai_large}}",
    "messages": [
      {
        "role": "system",
        "content": "You are a helpful math tutor. Guide the user through the solution step by step."
      },
      {
        "role": "user",
        "content": "how can I solve 8x + 7 = -23"
      }
    ]
}'
```

## MLflow {#mlflow}

請依照這裡的教學 [here](../observability/mlflow) 開始在 LiteLLM Proxy Server 上使用 mlflow

## 自訂 Callback 類別 [Async] {#custom-callback-class-async}

當您想在 `python` 中執行自訂回呼時，請使用這個

#### 步驟 1 - 建立您的自訂 `litellm` callback 類別 {#step-1---create-your-custom-litellm-callback-class}

我們為此使用 `litellm.integrations.custom_logger`，**關於 litellm 自訂回呼的更多詳細資訊 [請見這裡](https://docs.litellm.ai/docs/observability/custom_callback)**

在 python 檔案中定義您的自訂回呼類別。

這裡有一個用於追蹤 `key, user, model, prompt, response, tokens, cost` 的自訂記錄器範例。我們建立一個名為 `custom_callbacks.py` 的檔案並初始化 `proxy_handler_instance` 

```python
from litellm.integrations.custom_logger import CustomLogger
import litellm

# This file includes the custom callbacks for LiteLLM Proxy
# Once defined, these can be passed in proxy_config.yaml
class MyCustomHandler(CustomLogger):
    def log_pre_api_call(self, model, messages, kwargs): 
        print(f"Pre-API Call")
    
    def log_post_api_call(self, kwargs, response_obj, start_time, end_time): 
        print(f"Post-API Call")
        
    def log_success_event(self, kwargs, response_obj, start_time, end_time): 
        print("On Success")

    def log_failure_event(self, kwargs, response_obj, start_time, end_time): 
        print(f"On Failure")

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        print(f"On Async Success!")
        # log: key, user, model, prompt, response, tokens, cost
        # Access kwargs passed to litellm.completion()
        model = kwargs.get("model", None)
        messages = kwargs.get("messages", None)
        user = kwargs.get("user", None)

        # Access litellm_params passed to litellm.completion(), example access `metadata`
        litellm_params = kwargs.get("litellm_params", {})
        metadata = litellm_params.get("metadata", {})   # headers passed to LiteLLM proxy, can be found here

        # Calculate cost using  litellm.completion_cost()
        cost = litellm.completion_cost(completion_response=response_obj)
        response = response_obj
        # tokens used in response 
        usage = response_obj["usage"]

        print(
            f"""
                Model: {model},
                Messages: {messages},
                User: {user},
                Usage: {usage},
                Cost: {cost},
                Response: {response}
                Proxy Metadata: {metadata}
            """
        )
        return

    async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time): 
        try:
            print(f"On Async Failure !")
            print("\nkwargs", kwargs)
            # Access kwargs passed to litellm.completion()
            model = kwargs.get("model", None)
            messages = kwargs.get("messages", None)
            user = kwargs.get("user", None)

            # Access litellm_params passed to litellm.completion(), example access `metadata`
            litellm_params = kwargs.get("litellm_params", {})
            metadata = litellm_params.get("metadata", {})   # headers passed to LiteLLM proxy, can be found here

            # Access Exceptions & Traceback
            exception_event = kwargs.get("exception", None)
            traceback_event = kwargs.get("traceback_exception", None)

            # Calculate cost using  litellm.completion_cost()
            cost = litellm.completion_cost(completion_response=response_obj)
            print("now checking response obj")
            
            print(
                f"""
                    Model: {model},
                    Messages: {messages},
                    User: {user},
                    Cost: {cost},
                    Response: {response_obj}
                    Proxy Metadata: {metadata}
                    Exception: {exception_event}
                    Traceback: {traceback_event}
                """
            )
        except Exception as e:
            print(f"Exception: {e}")

proxy_handler_instance = MyCustomHandler()

# Set litellm.callbacks = [proxy_handler_instance] on the proxy
```

#### 步驟 2 - 在 `config.yaml` 中傳入您的自訂 callback 類別 {#step-2---pass-your-custom-callback-class-in-configyaml}

我們將 **Step1** 中定義的自訂回呼類別傳遞給 config.yaml。  
將 `callbacks` 設為 `python_filename.logger_instance_name`

在下面的設定中，我們傳遞：

- python_filename: `custom_callbacks.py`
- logger_instance_name: `proxy_handler_instance`。這是在 Step 1 中定義的

`callbacks: custom_callbacks.proxy_handler_instance`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}

litellm_settings:
  callbacks: custom_callbacks.proxy_handler_instance # sets litellm.callbacks = [proxy_handler_instance]

```

:::warning
點狀路徑必須指向步驟 1 中建立的 instance（`proxy_handler_instance = MyCustomHandler()`），而不是 class。若命名為 class，proxy 會在載入設定時失敗，並以錯誤指出該項目及其解析結果，因為只有 `CustomLogger` instances 會被 dispatch。在此檢查之前的版本中，指向 class 的項目會正常啟動但永遠不會執行，且沒有任何錯誤或 log 行
:::

#### 步驟 2b - 從 S3/GCS 載入自訂 Callback（替代方式） {#step-2b---loading-custom-callbacks-from-s3gcs-alternative}

您也可以不使用本機 Python 檔案，而是直接從 S3 或 GCS bucket 載入自訂回呼。這對於集中管理回呼，或在容器化環境中部署時很有用。

**URL 格式：**
- **S3**: `s3://bucket-name/module_name.instance_name`
- **GCS**: `gcs://bucket-name/module_name.instance_name`

**範例 - 從 S3 載入：**

假設您有一個檔案 `custom_callbacks.py`，儲存在您的 S3 bucket `litellm-proxy` 中，內容如下：

```python
# custom_callbacks.py (stored in S3)
from litellm.integrations.custom_logger import CustomLogger
import litellm

class MyCustomHandler(CustomLogger):
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        print(f"Custom UI SSO callback executed!")
        # Your custom logic here
  
    async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time): 
        print(f"Custom UI SSO failure callback!")
        # Your failure handling logic

# Instance that will be loaded by LiteLLM
custom_handler = MyCustomHandler()
```

**設定：**

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}

litellm_settings:
  callbacks: ["s3://litellm-proxy/custom_callbacks.custom_handler"]
```

**範例 - 從 GCS 載入：**

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}

litellm_settings:
  callbacks: ["gcs://my-gcs-bucket/custom_callbacks.custom_handler"]
```

**運作方式：**
1. LiteLLM 偵測 S3/GCS URL 前綴
2. 將 Python 檔下載到暫存位置
3. 載入模組並擷取指定的實例
4. 清理暫存檔案
5. 使用該回呼實例進行記錄

這種做法可讓您：
- 在多個 proxy 實例之間集中管理回呼檔案
- 在不同環境之間共用回呼
- 在雲端儲存空間中為回呼檔案進行版本控制

#### 步驟 2c - 在 Helm/Kubernetes 中掛載自訂 Callback（替代方式） {#step-2c---mounting-custom-callbacks-in-helmkubernetes-alternative}

在使用 Helm 或 Kubernetes 部署時，您可以使用 `config.yaml`，將自訂回呼 Python 檔與您的 `subPath` 一起掛載，以避免覆蓋 config 目錄。

**問題：**
將 volume 掛載到某個目錄（例如 `/app/`）通常會隱藏該目錄中所有既有檔案，包括您的 `config.yaml`。

**解決方案：**
在您的 `subPath` 中使用 `volumeMounts`，即可掛載個別檔案，而不會覆蓋整個目錄。

**範例 - Helm values.yaml：**

```yaml
# values.yaml
volumes:
  - name: callback-files
    configMap:
      name: litellm-callback-files

volumeMounts:
  - name: callback-files
    mountPath: /app/custom_callbacks.py  # Mount to specific FILE path
    subPath: custom_callbacks.py         # Required to avoid overwriting directory
```

**使用您的回呼檔建立 ConfigMap：**

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: litellm-callback-files
data:
  custom_callbacks.py: |
    from litellm.integrations.custom_logger import CustomLogger
    
    class MyCustomHandler(CustomLogger):
        async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
            print(f"Success! Model: {kwargs.get('model')}")
    
    proxy_handler_instance = MyCustomHandler()
```

**在您的 config.yaml 中參照：**

```yaml
litellm_settings:
  callbacks: custom_callbacks.proxy_handler_instance
```

**運作方式：**
1. `subPath` 參數會告訴 Kubernetes 只掛載特定檔案
2. 這會將 `custom_callbacks.py` 放到 `/app/`，並與您既有的 `config.yaml` 一起存放
3. LiteLLM 會自動在與 config 相同的目錄中尋找回呼檔案
4. 不會覆蓋或隱藏任何檔案

**注意：** 您可以透過新增更多 `volumeMounts` 項目來掛載多個回呼檔案，每個項目都各自帶有自己的 `subPath`。

#### 步驟 3 - 啟動 proxy + 測試請求 {#step-3---start-proxy--test-request}

```shell
litellm --config proxy_config.yaml
```

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "good morning good sir"
        }
    ],
    "user": "ishaan-app"
    }'
```

#### proxy 上產生的記錄 {#resulting-log-on-proxy}

```shell
On Success
    Model: {{openai_small}},
    Messages: [{'role': 'user', 'content': 'good morning good sir'}],
    User: ishaan-app,
    Usage: {'completion_tokens': 10, 'prompt_tokens': 11, 'total_tokens': 21},
    Cost: 1.42e-05,
    Response: {'id': 'chatcmpl-8S8avKJ1aVBg941y5xzGMSKrYCMvN', 'choices': [{'finish_reason': 'stop', 'index': 0, 'message': {'content': 'Good morning! How can I assist you today?', 'role': 'assistant'}}], 'created': 1701716913, 'model': '{{openai_small}}', 'object': 'chat.completion', 'system_fingerprint': None, 'usage': {'completion_tokens': 10, 'prompt_tokens': 11, 'total_tokens': 21}}
    Proxy Metadata: {'user_api_key': None, 'headers': Headers({'host': '0.0.0.0:4000', 'user-agent': 'curl/7.88.1', 'accept': '*/*', 'authorization': "Bearer $LITELLM_API_KEY", 'content-length': '199', 'content-type': 'application/x-www-form-urlencoded'}), 'model_group': '{{openai_small}}', 'deployment': 'gpt-5.6-luna-ModelID-gpt-5.6-luna'}
```

#### 記錄 Proxy 請求物件、標頭、URL {#logging-proxy-request-object-header-url}

以下說明如何存取每個請求送往 proxy 的 `url`、`headers`、`request body`

```python
class MyCustomHandler(CustomLogger):
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        print(f"On Async Success!")

        litellm_params = kwargs.get("litellm_params", None)
        proxy_server_request = litellm_params.get("proxy_server_request")
        print(proxy_server_request)
```

**預期輸出**

```shell
{
  "url": "http://testserver/chat/completions",
  "method": "POST",
  "headers": {
    "host": "testserver",
    "accept": "*/*",
    "accept-encoding": "gzip, deflate",
    "connection": "keep-alive",
    "user-agent": "testclient",
    "authorization": "Bearer None",
    "content-length": "105",
    "content-type": "application/json"
  },
  "body": {
    "model": "Azure OpenAI GPT-4 Canada",
    "messages": [
      {
        "role": "user",
        "content": "hi"
      }
    ],
    "max_tokens": 10
  }
}
```

#### 記錄在 config.yaml 中設定的 `model_info` {#logging-model_info-set-in-configyaml}

以下說明如何記錄設定在您的 proxy `model_info` 中的 `config.yaml`。關於在 [config.yaml](https://docs.litellm.ai/docs/proxy/configs) 上設定 `model_info` 的資訊

```python
class MyCustomHandler(CustomLogger):
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        print(f"On Async Success!")

        litellm_params = kwargs.get("litellm_params", None)
        model_info = litellm_params.get("model_info")
        print(model_info)
```

**預期輸出**

```python
{'mode': 'embedding', 'input_cost_per_token': 0.002}
```

##### 記錄來自 proxy 的回應 {#logging-responses-from-proxy}

`/chat/completions` 與 `/embeddings` 回應皆可作為 `response_obj` 取得

**注意：對於 `/chat/completions`，`stream=True` 與 `non stream` 回應皆可作為 `response_obj` 取得**

```python
class MyCustomHandler(CustomLogger):
    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        print(f"On Async Success!")
        print(response_obj)

```

**預期輸出 /chat/completion [適用於 `stream` 與 `non-stream` 回應]**

```python
ModelResponse(
    id='chatcmpl-8Tfu8GoMElwOZuj2JlHBhNHG01PPo',
    choices=[
        Choices(
            finish_reason='stop',
            index=0,
            message=Message(
                content='As an AI language model, I do not have a physical body and therefore do not possess any degree or educational qualifications. My knowledge and abilities come from the programming and algorithms that have been developed by my creators.',
                role='assistant'
            )
        )
    ],
    created=1702083284,
    model='chatgpt-v-2',
    object='chat.completion',
    system_fingerprint=None,
    usage=Usage(
        completion_tokens=42,
        prompt_tokens=5,
        total_tokens=47
    )
)
```

**預期輸出 /embeddings**

```python
{
    'model': 'ada',
    'data': [
        {
            'embedding': [
                -0.035126980394124985, -0.020624293014407158, -0.015343423001468182,
                -0.03980357199907303, -0.02750781551003456, 0.02111034281551838,
                -0.022069307044148445, -0.019442008808255196, -0.00955679826438427,
                -0.013143060728907585, 0.029583381488919258, -0.004725852981209755,
                -0.015198921784758568, -0.014069183729588985, 0.00897879246622324,
                0.01521205808967352,
                # ... (truncated for brevity)
            ]
        }
    ]
}
```

## 自訂 Callback API [Async] {#custom-callback-apis-async}

<Image 
  img={require('../../img/callback_api.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>
<p style={{textAlign: 'left', color: '#666'}}>將 LiteLLM logs 傳送至自訂 API 端點</p>

<EnterpriseFeature />

| 屬性       | 詳細資訊                                                                                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 說明    | 將 LLM 輸入/輸出記錄到自訂 API 端點                                                                                                              |
| Logged Payload | `List[StandardLoggingPayload]` LiteLLM 會將一份 [`StandardLoggingPayload` 物件](https://docs.litellm.ai/docs/proxy/logging_spec) 清單記錄到您的端點 |

如果您有以下需求，請使用此功能：

- 想使用以非 Python 程式語言撰寫的自訂回呼
- 希望回呼在不同的微服務上執行

#### 使用方式 {#usage-4}

1. 在 litellm config.yaml 上設定 `success_callback: ["generic_api"]`

```yaml showLineNumbers title="litellm config.yaml"
model_list:
  - model_name: openai/{{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  success_callback: ["generic_api"]
```

2. 為自訂 API 端點設定環境變數

| 環境變數      | 詳細說明                                                     | 必填             |
| ------------------------- | ----------------------------------------------------------- | -------------------- |
| `GENERIC_LOGGER_ENDPOINT` | 我們應將 callback 記錄傳送到的端點 + 路由        | 是                  |
| `GENERIC_LOGGER_HEADERS`  | 選填：設定要傳送至自訂 API 端點的標頭 | 否，這是選填 |

```shell showLineNumbers title=".env"
GENERIC_LOGGER_ENDPOINT="https://webhook-test.com/30343bc33591bc5e6dc44217ceae3e0a"


# Optional: Set headers to be sent to the custom API endpoint
GENERIC_LOGGER_HEADERS="Authorization=Bearer <your-api-key>"
# if multiple headers, separate by commas
GENERIC_LOGGER_HEADERS="Authorization=Bearer <your-api-key>,X-Custom-Header=custom-header-value"
```

3. 啟動 proxy

```shell
litellm --config /path/to/config.yaml
```

4. 發送測試請求

```shell
curl -i --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --data '{
    "model": "openai/{{openai_large}}",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
}'
```

## Langsmith {#langsmith}

1. 在 litellm config.yaml 上設定 `success_callback: ["langsmith"]`

如果您使用自訂的 LangSmith 執行個體，可以設定
`LANGSMITH_BASE_URL` 環境變數以指向您的執行個體。

```yaml
litellm_settings:
  success_callback: ["langsmith"]

environment_variables:
  LANGSMITH_API_KEY: "lsv2_pt_xxxxxxxx"
  LANGSMITH_PROJECT: "litellm-proxy"

  LANGSMITH_BASE_URL: "https://api.smith.langchain.com" # (Optional - only needed if you have a custom Langsmith instance)
```


2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！ 

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "Hello, Claude gm!"
        }
      ],
    }
'
```
預期會在 Langfuse 上看到您的記錄
<Image img={require('../../img/langsmith_new.png')} />

## Arize AI {#arize-ai}

1. 在 litellm config.yaml 上設定 `success_callback: ["arize"]`

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

litellm_settings:
  callbacks: ["arize"]

environment_variables:
    ARIZE_SPACE_KEY: "d0*****"
    ARIZE_API_KEY: "141a****"
    ARIZE_ENDPOINT: "https://otlp.arize.com/v1" # OPTIONAL - your custom arize GRPC api endpoint
    ARIZE_HTTP_ENDPOINT: "https://otlp.arize.com/v1" # OPTIONAL - your custom arize HTTP api endpoint. Set either this or ARIZE_ENDPOINT
```

2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "Hello, Claude gm!"
        }
      ],
    }
'
```
預期會在 Arize 中看到您的 logs。

## Langtrace {#langtrace}

`langtrace` 回呼會直接將 span 發送至 `https://app.langtrace.ai/api/trace`，並在 `x-api-key` 標頭中帶上 `LANGTRACE_API_KEY`。對於自架的 Langtrace，請將 `LANGTRACE_API_HOST` 設為其基礎 URL（例如 `https://langtrace.example.com`），回呼就會發送至 `<host>/api/trace`。[Langtrace 頁面](../observability/langtrace_integration) 說明了 OpenTelemetry v2 exporter，其改為透過 collector 路由

1. 在 litellm config.yaml 上設定 `callbacks: ["langtrace"]`

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

litellm_settings:
  callbacks: ["langtrace"]

environment_variables:
    LANGTRACE_API_KEY: "141a****"
```

2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "Hello, Claude gm!"
        }
      ],
    }
'
```

## Galileo {#galileo}

[BETA]

使用 [www.rungalileo.io](https://www.rungalileo.io/) 記錄 LLM I/O

:::info

Beta 整合

:::

**必要環境變數**

Galileo Cloud (app.galileo.ai):

```bash
export GALILEO_API_KEY=""
export GALILEO_PROJECT_ID=""
export GALILEO_LOG_STREAM_ID=""  # optional
export GALILEO_BASE_URL="https://api.galileo.ai"  # optional, defaults when GALILEO_API_KEY is set
```

Enterprise / self-hosted Observe:

```bash
export GALILEO_BASE_URL=""  # Replace 'console' with 'api' in your console URL (e.g. https://api.galileo.myenterprise.com)
export GALILEO_PROJECT_ID=""
export GALILEO_USERNAME=""
export GALILEO_PASSWORD=""
```

#### 快速入門 {#quick-start}

1. 新增至 Config.yaml

```yaml
model_list:
- litellm_params:
    api_base: https://exampleopenaiendpoint-production.up.railway.app/
    api_key: my-fake-key
    model: openai/my-fake-model
  model_name: fake-openai-endpoint

environment_variables:
  GALILEO_API_KEY: "os.environ/GALILEO_API_KEY"
  GALILEO_PROJECT_ID: "your-project-id"
  GALILEO_LOG_STREAM_ID: "your-log-stream-id"  # optional

litellm_settings:
  success_callback: ["galileo"] # KEY CHANGE
```

2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！ 

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ],
    }
'
```

就這樣 - 預期會在您的 Galileo 儀表板上看到您的記錄

## OpenMeter {#openmeter}

使用 [OpenMeter](../observability/openmeter.md) 根據客戶的 LLM API 用量向其計費

**必要環境變數**

```bash
# from https://openmeter.cloud
export OPENMETER_API_ENDPOINT="" # defaults to https://openmeter.cloud
export OPENMETER_API_KEY=""
```

##### 快速入門 {#quick-start-1}

1. 新增至 Config.yaml

```yaml
model_list:
- litellm_params:
    api_base: https://openai-function-calling-workers.tasslexyz.workers.dev/
    api_key: my-fake-key
    model: openai/my-fake-model
  model_name: fake-openai-endpoint

litellm_settings:
  success_callback: ["openmeter"] # KEY CHANGE
```

2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！ 

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "fake-openai-endpoint",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ],
    }
'
```

<Image img={require('../../img/openmeter_img_2.png')} />

## DynamoDB {#dynamodb}

我們將使用 `--config` 來設定 

- `litellm.success_callback = ["dynamodb"]` 
- `litellm.dynamodb_table_name = "your-table-name"`

這會將所有成功的 LLM 呼叫記錄到 DynamoDB

**步驟 1** 在 .env 中設定 AWS 憑證

```shell
AWS_ACCESS_KEY_ID = ""
AWS_SECRET_ACCESS_KEY = ""
AWS_REGION_NAME = ""
```

**步驟 2**：建立 `config.yaml` 檔案並設定 `litellm_settings`：`success_callback`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  success_callback: ["dynamodb"]
  dynamodb_table_name: your-table-name
```

**步驟 3**：啟動 proxy，發送測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "Azure OpenAI GPT-4 East",
    "messages": [
        {
        "role": "user",
        "content": "what llm are you"
        }
    ]
    }'
```

您的記錄應可在 DynamoDB 上取得

#### 記錄到 DynamoDB 的 /chat/completions 資料 {#data-logged-to-dynamodb-chatcompletions}

```json
{
  "id": {
    "S": "chatcmpl-8W15J4480a3fAQ1yQaMgtsKJAicen"
  },
  "call_type": {
    "S": "acompletion"
  },
  "endTime": {
    "S": "2023-12-15 17:25:58.424118"
  },
  "messages": {
    "S": "[{'role': 'user', 'content': 'This is a test'}]"
  },
  "metadata": {
    "S": "{}"
  },
  "model": {
    "S": "{{openai_small}}"
  },
  "modelParameters": {
    "S": "{'max_tokens': 100, 'user': 'ishaan-2'}"
  },
  "response": {
    "S": "ModelResponse(id='chatcmpl-8W15J4480a3fAQ1yQaMgtsKJAicen', choices=[Choices(finish_reason='stop', index=0, message=Message(content='Great! What can I assist you with?', role='assistant'))], created=1702641357, model='{{openai_small}}', object='chat.completion', system_fingerprint=None, usage=Usage(completion_tokens=9, prompt_tokens=11, total_tokens=20))"
  },
  "startTime": {
    "S": "2023-12-15 17:25:56.047035"
  },
  "usage": {
    "S": "Usage(completion_tokens=9, prompt_tokens=11, total_tokens=20)"
  },
  "user": {
    "S": "ishaan-2"
  }
}
```

#### 記錄到 DynamoDB 的 /embeddings 資料 {#data-logged-to-dynamodb-embeddings}

```json
{
  "id": {
    "S": "4dec8d4d-4817-472d-9fc6-c7a6153eb2ca"
  },
  "call_type": {
    "S": "aembedding"
  },
  "endTime": {
    "S": "2023-12-15 17:25:59.890261"
  },
  "messages": {
    "S": "['hi']"
  },
  "metadata": {
    "S": "{}"
  },
  "model": {
    "S": "text-embedding-ada-002"
  },
  "modelParameters": {
    "S": "{'user': 'ishaan-2'}"
  },
  "response": {
    "S": "EmbeddingResponse(model='text-embedding-ada-002-v2', data=[{'embedding': [-0.03503197431564331, -0.020601635798811913, -0.015375726856291294,"
  }
}
```

## Sentry {#sentry}

如果 API 請求失敗（llm/database），您可以將它們記錄到 Sentry：

**步驟 1** 安裝 Sentry

```shell
uv add --upgrade sentry-sdk
```

**步驟 2**：儲存您的 Sentry_DSN，並新增 `litellm_settings`：`failure_callback`

```shell
export SENTRY_DSN="your-sentry-dsn"
# Optional: Configure Sentry sampling rates
export SENTRY_API_SAMPLE_RATE="1.0"  # Controls what percentage of errors are sent (default: 1.0 = 100%)
export SENTRY_API_TRACE_RATE="1.0"   # Controls what percentage of transactions are sampled for performance monitoring (default: 1.0 = 100%)
export SENTRY_ENVIRONMENT="development" # Controls the Sentry Environment (default: production)
export SENTRY_SEND_DEFAULT_PII="true" # Sends user ids, emails, and key hashes to Sentry; secrets stay filtered (default: false, see /observability/sentry)
```

```yaml 
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  # other settings
  failure_callback: ["sentry"]
general_settings: 
  database_url: "my-bad-url" # set a fake url to trigger a sentry exception
```

**步驟 3**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```
litellm --test
```

## Athina {#athina}

[Athina](https://athina.ai/) 可讓您記錄 LLM 輸入/輸出，以進行監控、分析與可觀測性。

我們將使用 `--config` 來設定 `litellm.success_callback = ["athina"]`；這會將所有成功的 LLM 請求記錄到 athina

**步驟 1** 設定 Athina API 金鑰

```shell
ATHINA_API_KEY = "your-athina-api-key"
```

**步驟 2**：建立 `config.yaml` 檔案，並設定 `litellm_settings`：`success_callback`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  success_callback: ["athina"]
```

**步驟 3**：啟動 proxy，發出測試請求

啟動 proxy

```shell
litellm --config config.yaml --debug
```

測試請求

```
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "which llm are you"
        }
    ]
    }'
```

{/* ## (BETA) Moderation with Azure Content Safety

Note: This page is for logging callbacks and this is a moderation service. Commenting until we found a better location for this.

[Azure Content-Safety](https://azure.microsoft.com/en-us/products/ai-services/ai-content-safety) is a Microsoft Azure service that provides content moderation APIs to detect potential offensive, harmful, or risky content in text.

We will use the `--config` to set `litellm.success_callback = ["azure_content_safety"]` this will moderate all LLM calls using Azure Content Safety.

**Step 0** Deploy Azure Content Safety

Deploy an Azure Content-Safety instance from the Azure Portal and get the `endpoint` and `key`.

**Step 1** Set Athina API key

```shell
AZURE_CONTENT_SAFETY_KEY = "<your-azure-content-safety-key>"
```

**Step 2**: Create a `config.yaml` file and set `litellm_settings`: `success_callback`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  callbacks: ["azure_content_safety"]
  azure_content_safety_params:
    endpoint: "<your-azure-content-safety-endpoint>"
    key: "os.environ/AZURE_CONTENT_SAFETY_KEY"
```

**Step 3**: Start the proxy, make a test request

Start proxy

```shell
litellm --config config.yaml --debug
```

Test Request

```
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Content-Type: application/json' \
    --data ' {
        "model": "{{openai_small}}",
        "messages": [
            {
                "role": "user",
                "content": "Hi, how are you?"
            }
        ]
    }'
```

An HTTP 400 error will be returned if the content is detected with a value greater than the threshold set in the `config.yaml`.
The details of the response will describe:

- The `source` : input text or llm generated text
- The `category` : the category of the content that triggered the moderation
- The `severity` : the severity from 0 to 10

**Step 4**: Customizing Azure Content Safety Thresholds

You can customize the thresholds for each category by setting the `thresholds` in the `config.yaml`

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
litellm_settings:
  callbacks: ["azure_content_safety"]
  azure_content_safety_params:
    endpoint: "<your-azure-content-safety-endpoint>"
    key: "os.environ/AZURE_CONTENT_SAFETY_KEY"
    thresholds:
      Hate: 6
      SelfHarm: 8
      Sexual: 6
      Violence: 4
```

:::info
`thresholds` are not required by default, but you can tune the values to your needs.
Default values is `4` for all categories
::: */}
