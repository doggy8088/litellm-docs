---
title: Cache Controls
description: 控制 LiteLLM proxy 快取哪些內容以及快取多久，可依請求、依虛擬金鑰，或由 proxy 全域控制。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SinceVersion from '@site/src/components/SinceVersion';

# 快取控制 {#cache-controls}

一旦啟用快取，就會套用到每一種支援的呼叫類型。本頁說明如何縮小範圍：可在每個
請求中使用 body 內的 `cache` 物件、透過金鑰中繼資料依虛擬金鑰設定，或透過
`cache_params` 進行 proxy 全域設定。

## 動態快取控制 {#dynamic-cache-controls}

| 參數   | 類型             | 說明                                                                       |
| ----------- | ---------------- | --------------------------------------------------------------------------------- |
| `ttl`       | _Optional(int)_  | 會將回應快取使用者定義的時間長度（以秒為單位）          |
| `s-maxage`  | _Optional(int)_  | 只會接受在使用者定義範圍內（以秒為單位）的快取回應 |
| `no-cache`  | _Optional(bool)_ | 為 true 時，會略過快取查詢並取得新的回應。該回應仍會寫入快取。 |
| `no-store`  | _Optional(bool)_ | 為 true 時，回應不會寫入快取 |
| `namespace` | _Optional(str)_  | 會將回應快取在使用者定義的命名空間下                            |

每個快取參數都可以依請求層級控制。以下是每個參數的範例：

### `ttl` {#ttl}

設定回應快取的時間長度（以秒為單位）。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "ttl": 300  # Cache response for 5 minutes
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"ttl": 300},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `s-maxage` {#s-maxage}

只接受在指定年齡內（以秒為單位）的快取回應。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "s-maxage": 600  # Only use cache if less than 10 minutes old
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"s-maxage": 600},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `no-cache` {#no-cache}

略過快取查詢並取得新的回應。新的回應仍會寫入快取，因此也請設定 `no-store`，確保該請求完全不會進入快取。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "no-cache": True  # Skip cache check, get fresh response
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"no-cache": true},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `no-store` {#no-store}

不會將回應儲存在快取中。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "no-store": True  # Don't cache this response
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"no-store": true},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `namespace` {#namespace}

將回應儲存在特定快取命名空間下。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "namespace": "my-custom-namespace"  # Store in custom namespace
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"namespace": "my-custom-namespace"},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `Cache-Control` 請求標頭 {#cache-control-request-header}

無法在 body 中加入 `cache` 欄位的用戶端，可以改為傳送標準 HTTP `Cache-Control` 請求標頭。<SinceVersion v="1.112.0" /> Proxy 會從標頭讀取 `no-cache` 與 `no-store`，並像上述 body 控制項一樣套用。

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_headers={"Cache-Control": "no-cache"}  # Skip the cached response for this request
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Cache-Control: no-cache" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

只有 `no-cache` 與 `no-store` 會從標頭讀取，其他所有指令（`max-age`、`s-maxage` 等）都會直接被忽略。body 內 `cache` 欄位的值優先於標頭。若虛擬金鑰設定了 `allowed_cache_controls`，標頭中不在該清單內的指令會被忽略，而非遭到拒絕。金鑰中繼資料內的快取控制（如下所述）優先於標頭，其方式與優先於 body 相同。對於設定了 `cache` 中繼資料的金鑰，只有在 body 也傳送 `"use-cache": true` 時，標頭才會被接受。因此，只能設定標頭的用戶端，在這類金鑰上其標頭會被忽略。

有些 HTTP 用戶端（例如 Postman）預設會在每個請求傳送 `Cache-Control: no-cache`，因此除非其金鑰依上述方式設定為忽略標頭，否則它們永遠不會取得快取回應。

## 依金鑰的快取控制 {#per-key-cache-controls}

在虛擬金鑰的中繼資料中設定 `cache` 欄位，proxy 就會將其套用到透過該金鑰發出的每個請求，因此用戶端無需變更。這通常是讓某一類流量排除於快取之外，同時讓其他所有地方維持快取啟用的做法。要做到這一點，您需要同時設定 `no-cache` 與 `no-store`。單獨設定 `no-cache` 只會略過快取讀取，該金鑰的回應仍會寫入快取。

```shell
curl http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "metadata": {"cache": {"no-cache": true, "no-store": true}}
  }'
```

支援的金鑰層級快取控制：`ttl`、`s-maxage`、`no-cache`、`no-store`。金鑰也可以設定 `"use-cache": false`，它不會套用到請求上，但會使請求的控制及其 `use-cache` 被捨棄（如下所述）。在 `default_on` proxy 上，該金鑰的請求仍會被快取。金鑰自身的 `"use-cache": true` 會被忽略，因此在 `default_off` proxy 上，每個請求仍須自行傳送它，除非 `cache_params` 設定開啟快取（如下所述）。

若金鑰同時設定 `allowed_cache_controls`，請在清單中列入其 `cache` 所設定的每個控制（在本例中即 `no-cache` 與 `no-store`），或將清單留空。空清單也會解除對用戶端可傳送哪些控制的限制。proxy 目前也會以該清單檢查金鑰自身的控制，因此若其中一項不在清單內，該金鑰的所有請求都會以 403 失敗。

當金鑰設定了 `cache` 時，請求自身的快取控制只有在請求已以 `"use-cache": true` 選擇使用時才有效。<SinceVersion v="1.111.0" /> 接著金鑰的控制會疊加在其上，若兩者設定了相同的控制，以金鑰的為準。未傳送 `"use-cache": true` 的請求，其自身的快取控制會被捨棄，僅套用金鑰的控制。`Cache-Control` 標頭中的控制適用與 body 的 `cache` 欄位相同的規則。設定了 `"no-cache": true` 或 `"use-cache": false` 的金鑰，也會捨棄請求的控制及其 `use-cache`。因此，在 [`default_off`](#set-caching-default-off-opt-in-only) proxy 上，該金鑰的請求永遠不會被快取（下述 `cache_params` 的情況除外）。若金鑰同時設定了 `allowed_cache_controls`，則請求的控制只有在每一個控制（包括 `use-cache`）都在該清單中時才有效。否則它們會被捨棄且不產生錯誤，請求會如同未傳送 `cache` 欄位般獲得回應。

金鑰（或其 user 或 team）中繼資料中設定了 `"enabled": true` 的 `cache_params` 設定，即使在 `default_off` proxy 上，也能在沒有 `use-cache` 的情況下啟用快取。<SinceVersion v="1.113.0" /> 這是由 Admin UI 中金鑰／user／team 頁面上的 Response cache 設定所儲存的中繼資料 `cache_params`，與 `litellm_settings` 下 proxy 層級的 `cache_params` 不同。對於金鑰，它看起來會像這樣：

```json
{"metadata": {"cache_params": {"enabled": true}}}
```

在這類 proxy 上使用精確快取時，設定了 `no-cache` 或 `"use-cache": false` 的金鑰仍會維持在快取之外。使用語意快取時，該設定優先於金鑰的 `"use-cache": false`，而僅設定 `no-cache` 的金鑰仍會寫入其回應。在 `default_on` proxy 上，該設定對這些金鑰沒有影響。同時設定了 `no-cache` 與 `no-store` 的金鑰在所有情況下都會維持在快取之外。

<SinceVersion v="1.113.0" /> 對於設定了 `cache` 中繼資料的金鑰，請求的 `namespace` 一律會被捨棄。

## 依模型的快取控制 {#per-model-cache-controls}

在模型的 `litellm_params` 下設定 `cache`，proxy 便會將其套用至路由到該部署的每個請求，因此用戶端無需變更。它採用與請求本文相同的控制：`ttl`、`s-maxage`、`no-cache`、`no-store`。沒有 `cache` 設定的模型會使用 proxy 層級的快取設定。

```yaml
model_list:
  - model_name: cached-long
    litellm_params:
      model: openai/gpt-4o
      cache: {ttl: 3600}          # cache for 1 hour
  - model_name: cached-short
    litellm_params:
      model: openai/gpt-4o-mini
      cache: {ttl: 60}            # cache for 1 minute
  - model_name: uncached
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      cache: {no-cache: true, no-store: true}   # never read from or write to the cache
      allowed_response_cache_overrides: []   # clients cannot change this
  - model_name: default
    litellm_params:
      model: openai/gpt-4o        # no cache setting, uses litellm_settings

litellm_settings:
  cache: true
```

此設定以部署為單位。當多個部署共用同一個 `model_name` 時，請在每個部署上重複設定。

設定 `allowed_response_cache_overrides` 的模型，同時也決定其備援模型的快取方式。當對該模型的請求由本身沒有 `allowed_response_cache_overrides` 的備援模型提供時，請求模型的 `cache` 控制會優先於備援模型的控制，而備援模型會保留請求模型未設定的任何控制。當備援模型有自己的 `allowed_response_cache_overrides` 時，每個控制以較嚴格的值為準：任一模型設定的 `no-cache` 或 `no-store` 會保持開啟，而較短的存留時間勝出。只有在兩個模型都允許時，請求控制才會被接受。沒有 `allowed_response_cache_overrides` 的模型，會讓每個備援模型維持其自身的設定。

虛擬金鑰自身的 `cache` 控制，在具備 `allowed_response_cache_overrides` 的模型上仍然適用，前提是其嚴格程度至少與模型相同：金鑰的 `no-cache` 或 `no-store`，在清單未包含這些控制的模型上仍會適用；而金鑰的 `ttl` 或 `s-maxage`，在模型對同一控制設定了相等或更長的存留時間時仍然有效。任何會放寬模型規則的金鑰控制都會直接被忽略，並如同其他控制一樣在回應標頭中具名。

### 選擇用戶端可覆寫的控制 {#choose-which-controls-a-client-may-override}

模型的 `cache` 與請求的 `cache` 會逐一控制合併。模型的數值是每個控制的預設值，而依預設，請求會覆寫其傳送的控制，並保留其他控制不變。向上述 `uncached` 模型傳送 `"cache": {"ttl": 600}` 的請求，只會變更 `ttl`；`no-cache` 與 `no-store` 仍保持設定。

在同一個 `litellm_params` 下新增 `allowed_response_cache_overrides`，即可列出請求可在該模型上設定的控制。清單之外的請求控制會被忽略，並改用模型的值。

| `allowed_response_cache_overrides` | 用戶端可在該模型上變更的內容 |
|---|---|
| 未設定 | 其傳送的任何控制 |
| `[]` | 無，模型的 `cache` 已鎖定 |
| `["ttl"]` | 僅限 `ttl` |
| `["no-cache", "no-store"]` | 可選擇退出快取，但無法變更 `ttl` |

被忽略的控制不會被無聲捨棄。回應會帶有 `x-litellm-ignored-cache-controls` 標頭，具名列出每個被忽略的控制，而請求仍會成功。

```shell
curl -i http://localhost:4000/v1/chat/completions   -H "Authorization: Bearer $LITELLM_API_KEY"   -H "Content-Type: application/json"   -d '{
    "model": "uncached",
    "messages": [{"role": "user", "content": "Hello"}],
    "cache": {"ttl": 600, "no-store": false}
  }'

# HTTP/1.1 200 OK
# x-litellm-ignored-cache-controls: ttl,no-store
```

這與虛擬金鑰上的 `allowed_cache_controls` 不同，後者會以 403 拒絕清單之外的控制（設定了 `cache` 中繼資料的金鑰除外，它會依[依金鑰的快取控制](#per-key-cache-controls)所述，直接捨棄請求的控制）。這也與提供者的提示快取無關（例如 Anthropic 在訊息區塊上的 `cache_control`），此設定對它沒有任何影響。

### 優先順序 {#order-of-precedence}

`litellm_settings` 中的 proxy 層級設定決定快取是否整體開啟，並提供預設的 `ttl`。模型的 `cache` 會覆寫這些預設值，適用於該模型的部署。請求的控制接著依此順序解析：虛擬金鑰的中繼資料、body 的 `cache`，然後是 `Cache-Control` 標頭。對於設定了 `cache` 中繼資料的金鑰，body 與標頭的控制只有在請求傳送 `"use-cache": true` 時才適用（如[依金鑰的快取控制](#per-key-cache-controls)所述）。結果會針對模型允許的每個控制覆寫模型的值，因此模型的 `allowed_response_cache_overrides` 也適用於來自虛擬金鑰的控制。若 proxy 完全沒有設定快取，任何請求或金鑰設定都無法將其開啟。在 `default_off` proxy 上，`cache_params` 設定可以開啟快取（如[依金鑰的快取控制](#per-key-cache-controls)所述）。

## 將快取預設關閉（僅 opt in） {#set-caching-default-off-opt-in-only}

1. **將 `mode: default_off` 設為快取**

```yaml
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

# default off mode
litellm_settings:
  set_verbose: True
  cache: True
  cache_params:
    mode: default_off # Key change cache is default_off
```

2. **在快取預設關閉時 opt in 使用快取**

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
import os
from openai import OpenAI

client = OpenAI(api_key="<litellm-api-key>", base_url="http://0.0.0.0:4000")

chat_completion = client.chat.completions.create(
    messages=[
        {
            "role": "user",
            "content": "Say this is a test",
        }
    ],
    model="{{openai_small}}",
    extra_body = {        # OpenAI python accepts extra args in extra_body
        "cache": {"use-cache": True}
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"use-cache": true},
    "messages": [
      {"role": "user", "content": "Say this is a test"}
    ]
  }'
```

</TabItem>

</Tabs>

## 控制啟用快取的呼叫類型 -（`/chat/completion`、`/embeddings` 等） {#control-call-types-caching-is-on-for---chatcompletion-embeddings-etc}

預設情況下，所有呼叫類型都會啟用快取。您可以透過
在 `cache_params` 中設定 `supported_call_types`，來控制哪些呼叫類型啟用快取。

**快取只會對 `supported_call_types` 中指定的呼叫類型啟用**

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    supported_call_types:
      ["acompletion", "atext_completion", "aembedding", "atranscription", "aresponses"]
      # /chat/completions, /completions, /embeddings, /audio/transcriptions, /v1/responses
```


### 從快取中排除呼叫類型 {#exclude-call-types-from-caching}

`excluded_call_types` 已合併至 LiteLLM `main`（[PR #52902](https://github.com/BerriAI/litellm/pull/52902)），尚未包含在任何已標記的版本中。

`excluded_call_types` 會從 `supported_call_types` 中移除呼叫類型；若未設定 `supported_call_types`，則從預設清單中移除，其他呼叫類型仍照常快取。`embedding` 與 `aembedding` 兩者都要列出，因為 proxy 上的 `/embeddings` 是以 `aembedding` 執行，而 SDK 的 `embedding()` 呼叫則以 `embedding` 執行。

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    excluded_call_types: ["embedding", "aembedding"]
```

被排除的呼叫類型會跳過快取讀取與寫入，因此在排除前已快取的項目將不再提供。此設定不會刪除既有項目；它們既有的到期與淘汰規則仍適用。未設定或為空的 `excluded_call_types` 不會改變任何行為，而 `supported_call_types: []` 或 `null` 仍代表完全不快取。Embeddings 預設仍會快取。何時使用此設定，請參閱[避免 embeddings 排擠速率限制與支出](./caching_redis.md#keep-embeddings-from-evicting-rate-limits-and-spend)。

## 為 proxy 設定快取，但不套用於實際的 llm api 呼叫 {#set-cache-for-proxy-but-not-on-the-actual-llm-api-call}

如果您只想啟用像是速率限制與跨多個
執行個體的負載平衡等功能，請使用此項。

將 `supported_call_types: []` 設為停用實際 api 呼叫上的快取。

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    supported_call_types: []
```

## 刪除快取鍵 - `/cache/delete` {#deleting-cache-keys---cachedelete}

若要刪除快取鍵，請將請求送到 `/cache/delete`，並帶上您要刪除的 `keys`

範例

```shell
curl -X POST "http://0.0.0.0:4000/cache/delete" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{"keys": ["586bf3f3c1bf5aecb55bd9996494d3bbc69eb58397163add6d49537762a7548d", "key2"]}'
```

```shell
# {"status":"success"}
```

### 檢視回應中的快取鍵 {#viewing-cache-keys-from-responses}

您可以在回應標頭中查看 cache_key；在快取命中時，快取鍵會以
`x-litellm-cache-key` 回應標頭送出

```shell
curl -i --location 'http://0.0.0.0:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "user": "ishan",
    "messages": [
        {
        "role": "user",
        "content": "what is litellm"
        }
    ],
}'
```

來自 litellm proxy 的回應

```text
date: Thu, 04 Apr 2024 17:37:21 GMT
content-type: application/json
x-litellm-cache-key: 586bf3f3c1bf5aecb55bd9996494d3bbc69eb58397163add6d49537762a7548d

{
    "id": "chatcmpl-9ALJTzsBlXR9zTxPvzfFFtFbFtG6T",
    "choices": [
        {
            "finish_reason": "stop",
            "index": 0,
            "message": {
                "content": "I'm sorr.."
                "role": "assistant"
            }
        }
    ],
    "created": 1712252235,
}

```

## 提供者特定的選用參數快取 {#provider-specific-optional-parameters-caching}

預設情況下，LiteLLM 只會將標準 OpenAI 參數納入快取鍵。不過，有些提供者（例如 Vertex AI）會使用會影響輸出的額外參數，但這些參數不包含在標準快取鍵產生中。

### 啟用提供者特定參數快取 {#enable-provider-specific-parameter-caching}

將此設定加入您的 `config.yaml`，以便將提供者特定的選用參數納入快取鍵：

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: "redis"
  enable_caching_on_provider_specific_optional_params: True  # Include provider-specific params in cache keys
```

## 精確回應快取分割 {#exact-response-cache-partitioning}

<SinceVersion v="1.114.0" />（也已回移植到 `v1.108.32`、`v1.112.8` 與 `v1.113.6`）{/* keep-version-note */}

精確回應快取項目會依呼叫者身分分割，因此一把虛擬金鑰無法讀取另一位呼叫者的快取回應。預設情況下，項目以每把虛擬金鑰為範圍（`exact_cache_scope: "key"`）。由於金鑰預設不再共用快取回應，如果先前有多把金鑰互相命中彼此的快取項目，升級後預期快取命中會減少。請在 `cache_params` 底下設定 `exact_cache_scope: "team"`（或透過快取設定 API），以在同一團隊的金鑰之間共用快取回應：

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: "redis"
    exact_cache_scope: "team"  # "key" (default) or "team"
```

當請求在 `exact_cache_scope: "team"` 下沒有團隊時，會回退到以每把金鑰分割。未驗證的呼叫者，或沒有金鑰或使用者身分的呼叫者，不會共用全域快取分割。
