import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 逾時 {#timeouts}

在 router 中設定的逾時是針對整個呼叫的完整長度，且也會傳遞到 completion() 呼叫層級。

### 全域逾時 {#global-timeouts}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

model_list = [{...}]

router = Router(model_list=model_list, 
                timeout=30) # raise timeout error if call takes > 30s 

print(response)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
router_settings:
    timeout: 30 # sets a 30s timeout for the entire call
```

**啟動 Proxy**

```shell
$ litellm --config /path/to/config.yaml
```

</TabItem>
</Tabs>

`litellm_settings.request_timeout`（或 `REQUEST_TIMEOUT` 環境變數）是在未設定路由器或部署逾時時，整個 proxy 的預設值。它也適用於原生 `/v1/responses` 和 `/v1/messages` 串流，在這些情況下，它會限制等待下一個 chunk 的每次等待時間，因此上游若停滯，串流就會以錯誤結束，而不是卡住。完整優先順序請參閱 [pass-through 路由上的請求逾時](./pass_through#request-timeouts)。

### 自訂逾時與串流逾時（每個模型） {#custom-timeouts--stream-timeouts-per-model}

對於每個模型，您可以在 `litellm_params` 下設定 `timeout` 和 `stream_timeout`：

- **`timeout`** → 完整回應的最長時間。  
  用於限制長時間執行的 completions。

- **`stream_timeout`** 是等待串流回應每個區塊（包含第一個區塊）的最長時間。若要限制到第一個模型輸出的時間，請參閱[串流的首個輸出時間](#time-to-first-output-on-streams)。  
  用於中止「卡住」的提供者（例如 Bedrock 啟動緩慢），並改用另一個模型重試。

有些請求無法由提供者串流，例如在不具備原生結構化輸出的 Bedrock 模型上使用 `json_schema` 回應格式。LiteLLM 此時會進行一次非串流呼叫，待整個答案寫完後再以區塊形式回傳，因此在答案完成之前不會有任何區塊送達。這類請求會使用 `timeout` 與 `stream_timeout` 中較長的一個，因此為停滯串流設定的短 `stream_timeout` 不會中斷較慢的結構化答案。

當您不透過 Router 直接呼叫 `litellm.completion()`、`litellm.acompletion()` 或 `litellm.aresponses()` 時，也適用相同規則。請將 `stream_timeout` 與 `timeout` 並列傳入；即時串流受 `stream_timeout` 限制，未串流的呼叫受 `timeout` 限制，偽串流則取兩者中較長的一個。舊版在直接 SDK 呼叫時會忽略 `stream_timeout`，因此您在該處設定的短值，現在會中斷傳送一個區塊所需時間超過該值的即時串流。
<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 
import asyncio

model_list = [{
    "model_name": "{{openai_small}}",
    "litellm_params": {
        "model": "azure/chatgpt-v-2",
        "api_key": os.getenv("AZURE_API_KEY"),
        "api_version": os.getenv("AZURE_API_VERSION"),
        "api_base": os.getenv("AZURE_API_BASE"),
        "timeout": 300, # sets a 5 minute timeout
        "stream_timeout": 30, # sets a 30s timeout for streaming calls
    }
}]

# init router
router = Router(model_list=model_list, routing_strategy="least-busy")
async def router_acompletion():
    response = await router.acompletion(
        model="{{openai_small}}", 
        messages=[{"role": "user", "content": "Hey, how's it going?"}]
    )
    print(response)
    return response

asyncio.run(router_acompletion())
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-eu
      api_base: https://my-endpoint-europe-berri-992.openai.azure.com/
      api_key: <your-key>
      timeout: 0.1                      # timeout in (seconds)
      stream_timeout: 0.01              # timeout for stream requests (seconds)
      max_retries: 5
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: 
      timeout: 0.1                      # timeout in (seconds)
      stream_timeout: 0.01              # timeout for stream requests (seconds)
      max_retries: 5

```


**啟動 Proxy**

```shell
$ litellm --config /path/to/config.yaml
```


</TabItem>
</Tabs>

:::note

等待提供者回覆時逾時的建立請求，在任何情況下都不會重新傳送（不論 LiteLLM 的 `num_retries` 或 `max_retries` 如何設定），因為提供者可能已經收到它。這適用於檔案上傳與批次建立 <SinceVersion v="1.113.0" />，以及影片與容器建立 <SinceVersion v="1.116.0" />（首次出現在 `v1.116.0-rc.1`）。連線逾時仍會重試，因為請求從未真正到達提供者。當然，若您自己用戶端的逾時比 proxy 短，它仍可重新傳送建立請求。請參閱[逾時的建立請求只傳送一次](./reliability.md#creates-that-time-out-are-sent-once)。

:::

### 依服務層級設定逾時 {#per-service-tier-timeouts}

部署可以為要求特定 `service_tier` 的請求設定專屬的逾時。例如，OpenAI 的 `flex` 層級比預設層級慢，因此依標準流量大小設定的 `timeout` 會過早中斷 flex 請求。請在 `litellm_params` 下設定 `timeout_by_service_tier` 與 `stream_timeout_by_service_tier`，並以層級名稱作為鍵：

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/gpt-5.1
      api_key: os.environ/OPENAI_API_KEY
      timeout: 610
      stream_timeout: 610
      timeout_by_service_tier:
        flex: 900
      stream_timeout_by_service_tier:
        flex: 900
```

主體中帶有 `"service_tier": "flex"` 的請求，現在在 `/v1/chat/completions`、`/v1/responses` 以及其他所有接受 `service_tier` 的路由上，最多可等待 900 秒。沒有 `service_tier` 的請求，或其層級在對照表中沒有項目的請求，會維持該部署的 `timeout` 與 `stream_timeout`，因此新增這些對照表不會改變既有流量。

在每次嘗試時，LiteLLM 會取第一個有設定的值：隨請求送出的逾時（`timeout` 參數或 `x-litellm-timeout` 標頭），接著是該請求層級的 `timeout_by_service_tier`，然後是該部署的 `timeout`，最後是上述的 router 與全域預設值。串流請求依相同順序使用 `stream_timeout_by_service_tier` 與 `stream_timeout`；只列在 `timeout_by_service_tier` 中的層級，其串流會維持該部署的 `stream_timeout`。值必須是以秒為單位的數字；若為其他值，proxy 將拒絕啟動。層級名稱不會與提供者核對，因此拼錯的鍵只會永遠無法比對成功。

### 串流的首個輸出時間 {#time-to-first-output-on-streams}

<SinceVersion v="1.114.0" />

`stream_timeout` 限制等待串流每個片段的時間，因此傳送 keepalive ping 或空事件的提供者，即使沒有答案送達，也能讓它不觸發。推理內容被隱藏的模型可以藉此讓串流保持開啟數分鐘，而備援永遠不會被呼叫。請在部署上設定 `stream_ttft_timeout`，改為限制到其第一個模型輸出的時間：

```yaml
model_list:
  - model_name: claude-thinker
    litellm_params:
      model: anthropic/claude-sonnet-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
      stream_ttft_timeout: 10 # seconds until the first text, tool call or visible thinking
  - model_name: claude-quick
    litellm_params:
      model: anthropic/claude-haiku-5-5
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - claude-thinker: ["claude-quick"]
```

```shell
curl -N http://localhost:4000/v1/messages \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "claude-thinker", "max_tokens": 32000, "stream": true, "messages": [{"role": "user", "content": "Plan a three-day trip to Rome"}]}'
```

若 `claude-thinker` 在 10 秒內未傳送任何文字、工具呼叫或可見思考，LiteLLM 就會中止該次嘗試，並從 `claude-quick` 串流回應。

計時器隨嘗試一起啟動，因此也包含 LiteLLM 本身的設定時間（例如取得 Vertex 或 Bedrock 憑證），以及提供者回傳回應標頭所需的時間。它會在第一個模型輸出時停止（因此不會在串流中途切斷長答案）。提供者自行執行的工具呼叫（例如 Anthropic 網頁搜尋）視為輸出，因此緩慢的搜尋不會觸發它。Ping、keepalive、空的開頭區塊、空的 `/v1/responses` 項目公告，以及任何隱藏的推理項目，都不計為輸出。未在期限內輸出會產生 `litellm.Timeout`（408），並經過一般的重試與備援流程，每次重試都會啟動自己的計時器。因此，使用 `num_retries: 2` 時，停滯的部署最多可能花上 3 倍期限，備援才會觸發。LiteLLM 以一次一般呼叫再重播回應來串流的部署（例如設定 `fake_stream: true` 者），在整個回應就緒前不會傳送任何輸出，因此其期限會涵蓋完整答案。此設定適用於透過 Router 與 proxy 在 `/v1/chat/completions`、`/v1/messages` 與 `/v1/responses` 上的非同步串流，且 LiteLLM 永遠不會將它傳送給提供者。

請求可以在本文中傳送自己的 `"stream_ttft_timeout": <seconds>`。只有正數能取代部署的值。若部署值不是以秒為單位的正數（例如 `"10s"`），其串流將不設期限，LiteLLM 會就此記錄一次警告。在 proxy 上，未達成部署自身的值會計入該部署的冷卻時間（如同未達成其 `timeout`），而未達成請求所設定的值則不會。每次未達成也會觸發 proxy 對該次嘗試的失敗記錄，因此會出現在您的記錄回呼中，以及 Prometheus 的 `litellm_deployment_failure_responses` 中。

### 閒置串流連線的 keepalive ping {#keepalive-pings-for-idle-streaming-connections}

`timeout` 和 `stream_timeout` 會限制請求可執行的最長時間。另一個問題是，proxy 前方的負載平衡器與反向 proxy 經常會關閉看起來處於閒置狀態的連線，即使客戶端確實正在等待回應。針對在第一個 token 之前有很長靜默間隔的模型（例如延長式或自適應思考模型），或其他較慢的提供者所發出的串流請求，可能會在任何內容到達前就觸發這些閒置連線逾時。

請在部署的 `litellm_params` 下設定 `keepalive_seconds`，以便在這些間隔期間維持連線存活。當串流靜默時間超過 `keepalive_seconds` 時，proxy 會沿著連線送出一個 SSE 註解框架（`: ping`），之後每隔 `keepalive_seconds` 重複一次，直到有真正的內容恢復。註解框架是 SSE 規格的一部分，且客戶端與中介 proxy 預期會忽略它們，因此不會改變您的應用程式所看到的內容。它們確實會改變失敗的送達方式。一旦 ping 已經送出，回應就已經以狀態 200 開始，因此該時間點之後的錯誤會以 SSE 框架而非 HTTP 錯誤狀態送達。關於各路由傳送的框架，請參閱[串流錯誤](/docs/proxy/error_reference#streaming-errors)。

```yaml
model_list:
  - model_name: claude-opus
    litellm_params:
      model: anthropic/{{anthropic_large}}
      api_key: os.environ/ANTHROPIC_API_KEY
      keepalive_seconds: 15
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true
  }'
```

`keepalive_seconds` 預設僅限操作人員使用。除非部署也設定了 `allow_client_keepalive_override: true`，否則客戶端的請求層級 `keepalive_seconds` 不會產生任何作用，因為若允許任何客戶端隨意啟用 heartbeat，它就能讓看起來閒置的串流無限期地在負載平衡器逾時後仍保持存活，讓一個 `max_parallel_requests` 配額槽被占用的時間比預期更久。

```yaml
model_list:
  - model_name: claude-opus
    litellm_params:
      model: anthropic/{{anthropic_large}}
      api_key: os.environ/ANTHROPIC_API_KEY
      keepalive_seconds: 15
      allow_client_keepalive_override: true
```

在允許覆寫的情況下，請求可以變更部署的預設值，包括以明確的 `0` 將其停用：

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true,
    "keepalive_seconds": 1
  }'
```

如果未設定 `allow_client_keepalive_override`，則相同的請求本文會被靜默忽略，並改用部署本身設定的值。部署層級的 `keepalive_seconds: 0` 是硬性停用，且優先於一切，包括授予覆寫權限：無論如何，請求都無法將其重新啟用。有效值會被限制在 1-300 秒的範圍內。

`keepalive_seconds` 也可以改用 `x-litellm-keepalive-seconds` 標頭來設定，而不是請求本文欄位，適合比起額外本文欄位更容易設定自訂標頭的客戶端：

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'x-litellm-keepalive-seconds: 1' \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true
  }'
```

該標頭會通過與本文欄位相同的 `allow_client_keepalive_override` 閘門，因此若部署未選擇啟用，該標頭也不會產生作用。

#### 整個 proxy 的預設 {#a-proxy-wide-default}

`keepalive_seconds` 是每個部署各自設定。若要讓所有部署、以及每條 pass-through 路由都使用同一個間隔，請在 `litellm_settings` 下設定 `sse_keepalive_ping_interval_seconds`：

```yaml
litellm_settings:
  sse_keepalive_ping_interval_seconds: 15
```

部署本身的 `keepalive_seconds` 仍會在已設定的地方勝出，而部署層級的 `0` 仍會硬性停用。全域值只會在沒有更具體設定時才套用。

在上游尚未回應之前，會先適用一個細節，因為此時尚無部署已為該請求提供服務：只有當請求模型名稱背後的所有部署都具有相同值時，才會使用每個部署的值。若它們不一致，則會先套用全域值，直到知道是哪個部署在提供服務；之後，該部署本身的設定會接手並適用於串流的其餘部分。

#### 在上游完全回應之前的靜默 {#silence-before-the-upstream-answers-at-all}

有些提供者會等到第一個 token 才送出回應標頭，因此在這類情況下，模型整段思考時間都會先經過，proxy 才有任何內容可轉送。`sse_keepalive_ping_interval_seconds` 也涵蓋這段窗口：當上游請求在一個間隔內尚未返回時，proxy 會開啟 SSE 回應並開始送出 `: ping` 註解，然後在真正回應抵達後，將其重播到同一條連線上。

提前開啟回應會帶來兩個結果，而這兩點也正是為什麼在您設定間隔之前它會保持關閉：

- 狀態列會在結果尚未明朗時就被提交，因此第一個 ping 之後才失敗的請求，會以 `200` 下的 SSE 錯誤框架返回，而不是 HTTP 錯誤狀態。任何回呼套用的錯誤轉換仍然會套用到該框架
- LiteLLM 的 `x-litellm-*` 回應標頭此時尚未知曉，因此在有 ping 的串流上會缺少這些標頭

### 上游連線 Keep-Alive 逾時 {#upstream-connection-keep-alive-timeout}

`AIOHTTP_KEEPALIVE_TIMEOUT`（預設 `15` 秒）設定 LiteLLM 在整個 proxy 中保持與上游 LLM 提供者的閒置集區 TCP 連線開啟多久。當某個提供者或自架閘道比其他提供者更積極地關閉閒置連線時，降低全域變數會使其他每個提供者承受額外的 TCP 與 TLS 交握，而提高它則可能對較嚴格的上游觸發過時連線錯誤。

<SinceVersion v="1.115.0" /> 在部署的 `litellm_params` 下設定 `keepalive_timeout`，即可僅覆寫該部署的上游閒置 keep-alive 逾時。省略 `keepalive_timeout` 的部署會繼續使用 `AIOHTTP_KEEPALIVE_TIMEOUT`。此設定控制對上游提供者的對外連線集區，與 `keepalive_seconds` 不同；後者在無聲的串流間隔期間向用戶端傳送下游 SSE `: ping` 註解。

```yaml
model_list:
  - model_name: self-hosted-vllm
    litellm_params:
      model: hosted_vllm/meta-llama/Llama-3.3-70B-Instruct
      api_base: http://vllm-gateway.internal:8000/v1
      api_key: os.environ/VLLM_API_KEY
      keepalive_timeout: 5
  - model_name: openai-default
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

`keepalive_timeout` 接受任何非負秒數（例如 `5`，或 `0` 以停用該部署的閒置連線重用）。它僅供操作人員使用；API 呼叫者傳送的請求層級 `keepalive_timeout` 值會被移除並忽略。在 proxy 上，LiteLLM 依有效逾時維護獨立的共用 `aiohttp` 連線集區，並且在 `DISABLE_AIOHTTP_TRANSPORT=True` 或啟用 `http2` 時，也會將 `keepalive_expiry` 傳播至原生 `httpx` 用戶端（包含 OpenAI 與 Azure 非同步用戶端）。

您也可以在 Admin UI 的 **Models + Endpoints** 下設定或清除 `keepalive_timeout`：選取模型，按一下 **Edit Settings**，然後更新 **Keep-Alive Timeout (seconds)**。清除該欄位會移除覆寫，使部署回到 `AIOHTTP_KEEPALIVE_TIMEOUT`。

### 設定動態逾時 - 每個請求 {#setting-dynamic-timeouts---per-request}

LiteLLM 支援針對每個請求設定 `timeout` 

**使用範例**
<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

model_list = [{...}]
router = Router(model_list=model_list)

response = router.completion(
    model="{{openai_small}}", 
    messages=[{"role": "user", "content": "what color is red"}],
    timeout=1
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

<Tabs>
<TabItem value="Curl" label="Curl 請求">

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
     --header 'Content-Type: application/json' \
     --data-raw '{
        "model": "{{openai_small}}",
        "messages": [
            {"role": "user", "content": "what color is red"}
        ],
        "timeout": 1
     }'
```
</TabItem>
<TabItem value="openai" label="OpenAI v1.0.0+">

```python
import openai


client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[
        {"role": "user", "content": "what color is red"}
    ],
    extra_body={"timeout": 1} # KEY CHANGE
)

print(response)
```
</TabItem>
</Tabs>

</TabItem>
</Tabs>

### 總逾時 - 每個請求 {#total-timeout---per-request}

<SinceVersion v="1.110.0" />

本節談的是 proxy。在 Python SDK 中，`Router.acompletion` 不會套用 `total_timeout`，只是把它傳給提供者，而提供者可能會拒絕它。

`timeout` 限制的是對提供者的一次呼叫，因此重試、重試退避、防護欄與內容審核檢查很容易就遠超過這個時間。`total_timeout` 改為限制整個請求：您可以把它放在請求本文中，或在無法變更本文時設定 `x-litellm-total-timeout` 標頭。兩者同時存在時以標頭優先，此時本文的值會被忽略（即使它無效）。此值是秒數（或包含秒數的字串），且必須為正數且有限。任何其他值（包括 `0`、`null` 或 `"ten"`）都會回傳 `400`。

它適用於非串流的 `/v1/chat/completions`、`/v1/messages` 與 `/v1/responses` 請求，以及 proxy 對它們的其他路徑（例如 `/chat/completions`、`/openai/deployments/{model}/chat/completions`、`/responses`、`/openai/v1/responses`、`/cursor/chat/completions`）。`/openai/v1/chat/completions` 的 OpenAI 直通不在此列，會把該欄位傳給 OpenAI。沒有該欄位的請求與先前完全相同，該欄位也不會影響 `timeout`、`stream_timeout` 或部署自己的逾時（這些一如既往，會在總時間內限制每一次個別的提供者呼叫）。

預算從請求通過驗證時開始，到回應準備好傳送時結束。它涵蓋呼叫前 hooks、發生的所有重試與備援、重試之間的等待、呼叫期間進行的內容審核檢查，以及呼叫後 hooks。驗證身分、讀取請求本文與把回應傳送給用戶端都在預算之外。超過預算的呼叫前 hook 會像其他任何步驟一樣被截斷。唯一的例外是預設的速率限制檢查，它會完成已開始的配額保留，以便釋放該保留，而 `408` 會緊接在其後回傳。

當預算耗盡時，proxy 會取消上游呼叫並回應 `408`：

```json
{"error": {"message": "the request did not finish within its total_timeout of 2.0s", "type": "timeout", "param": "total_timeout", "code": "408"}}
```

在 `/v1/messages` 上，`408` 與 `400` 的拒絕會以 Anthropic 的錯誤格式回傳。超過自身 `timeout` 的提供者呼叫在這兩條路由上也會回應 `408`，因此您可以靠訊息中指明的 `total_timeout` 來區分兩者：

```json
{"type": "error", "error": {"type": "api_error", "message": "the request did not finish within its total_timeout of 2.0s"}}
```

必須等到超過預算的重試不會等待。以 `"total_timeout": 10`、`num_retries: 2`，以及只有一個部署、其上游以 `retry-after: 6` 回應 `503` 的模型群組為例。proxy 會在 6 秒時進行第一次重試，發現第二次 6 秒等待會在 10 秒之後才結束，於是立即回傳最後那個 `503`，而不是等到預算耗盡才回傳 `408`。proxy 在備援之前也會等完 `retry-after`，因此當該等待無法容納時，群組的備援也會被略過（`num_retries: 1` 時亦然）。`num_retries: 0` 的群組會立即備援。

逾時之後，proxy 可能需要幾秒鐘來歸還已取消呼叫的速率限制保留與進行中計數、記錄失敗，然後執行任何失敗 hooks。因此 `408` 可能會在預算之後稍晚才到達。該清理時間不計入預算。LiteLLM 在支出追蹤中如何對逾時請求計費，取決於它停在哪裡。若停在呼叫提供者之前（例如在緩慢的呼叫前 hook 中），將不收取任何費用。若停在提供者仍在回應時，將以提示的估計成本計費。若停在提供者已回應之後（即內容審核檢查或呼叫後 hook 仍在進行時），將以提供者為該回應回報的金額計費。提供者對已取消呼叫的帳單可能與 LiteLLM 記錄的不同。

串流與背景請求不受限制。在 `"stream": true` 請求或 `"background": true` 的 Responses 請求本文中帶 `total_timeout` 會回傳 `400`。大多數其他端點不會套用它。有些端點會以 `400` 拒絕它（`/v1/embeddings`），有些會丟棄它（`/v1/moderations`），有些會把它傳給提供者，而提供者可能會拒絕它（`/v1/images/generations` 與提供者直通路由）。因此只把它傳送到上述三個端點。標頭在這些請求上不論其值都會被忽略，因此透過預設標頭在每次呼叫都設定 `x-litellm-total-timeout` 的用戶端，其串流請求仍能不受限制地通過。

<Tabs>
<TabItem value="body" label="請求本文">

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "what color is red"}],
    "total_timeout": 10
  }'
```

</TabItem>
<TabItem value="header" label="標頭">

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-total-timeout: 10" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "what color is red"}]
  }'
```

</TabItem>
<TabItem value="openai" label="OpenAI v1.0.0+">

```python
import openai

client = openai.OpenAI(api_key="anything", base_url="http://0.0.0.0:4000", max_retries=0)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "what color is red"}],
    extra_body={"total_timeout": 10},
)
```

</TabItem>
</Tabs>

OpenAI 與 Anthropic SDK 預設會將 `408` 重試兩次，而那些重試中的每一次都是新請求，有自己的預算與自己的帳單。設定 `max_retries=0` 可讓呼叫者的整體等待留在預算內。這也會停用 SDK 對 `429` 與 `5xx` 回應的重試，因此當您想讓其他呼叫保留其重試時，只應在帶有預算的呼叫上以 `client.with_options(max_retries=0)` 設定它，或像範例那樣設定在用戶端上。


## 測試逾時處理  {#testing-timeout-handling}

若要測試您的 retry/fallback 邏輯是否能處理逾時，您可以將 `mock_timeout=True` 設為測試用途。 

目前僅支援 `/chat/completions` 和 `/completions` 端點。若您需要其他端點支援，請[告訴我們](https://github.com/BerriAI/litellm/issues)。 

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    --data-raw '{
        "model": "gemini/{{gemini_flash}}",
        "messages": [
        {"role": "user", "content": "hi my email is bob@example.com"}
        ],
        "mock_timeout": true # KEY CHANGE
    }'
```
