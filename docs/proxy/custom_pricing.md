---
keywords: [設定模型價格, 自訂模型定價, 自訂定價]
---

import Image from '@theme/IdealImage';

# 自訂 LLM 定價 {#custom-llm-pricing}

## 概覽 {#overview}

LiteLLM 為所有 LLM 提供者提供彈性的成本追蹤與定價自訂功能：

- **自訂定價** - 覆寫預設模型成本或為自訂模型設定定價
- **每 token 成本** - 根據輸入/輸出 token 追蹤成本（最常見）
- **每秒成本** - 根據執行時間追蹤成本（例如，Sagemaker）
- **零成本模型** - 透過將成本設為 0，讓免費或內部部署模型略過預算檢查
- **[提供者折扣](./provider_discounts.md)** - 對特定提供者套用百分比折扣
- **[提供者毛利](./provider_margins.md)** - 為 LLM 成本加上費用/毛利，用於內部計費
- **基礎模型對應** - 確保 Azure 部署的成本追蹤準確

預設情況下，回應成本可在成功（同步 + 非同步）時透過記錄物件中的 `kwargs["response_cost"]` 存取。[**了解更多**](../observability/custom_callback.md)

:::info

LiteLLM 的 [模型成本對照表](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 已經包含 100+ 個模型的定價。 

:::

## 實際以哪個價格計費 {#which-price-bills}

一個請求可能同時有多個價格來源：請求本文、提供者回傳的成本、部署上的價格，以及模型成本對照表。本節說明當這些來源不一致時，LiteLLM 目前的處理方式。除非標示為「依程式碼」（from code，表示讀自原始碼、未實際執行），以下每項敘述都是在實際運作的 proxy 上觀察到的（chat completions、非串流、OpenAI 與 OpenRouter 上游、Postgres）。

### 來源順序 {#order-of-sources}

LiteLLM 會使用下表中第一個適用於該請求的來源。

| 順序 | 來源 | 適用情況 |
|---|---|---|
| 1 | 快取命中 | 回應來自 LiteLLM 快取。成本為 0。（依程式碼） |
| 2 | 請求本文中的價格 | 呼叫端送出了 `input_cost_per_token` 或 `output_cost_per_token`，且 proxy 放行。請參閱[請求中送出的價格](#prices-sent-in-the-request)，以及其中關於服務層級呼叫的已知缺口。 |
| 3 | 提供者回傳的成本 | 上游明示了該次呼叫的成本，且不存在第 2 列的價格。 |
| 4 | 部署上的價格 | 部署在 `litellm_params` 或 `model_info` 中有價格，包括價格為 0 的情況。設定 `custom_pricing_overrides_provider_returned_cost: true` 時，此列排在第 3 列之前。在 `flex` 或 `priority` 等服務層級呼叫上，部署未設定的層級費率會在成本對照表列有該層級費率時，以該列的該層級費率計費，請參閱[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)。 |
| 5 | 模型成本對照表 | 該模型的列；若有設定 `base_model` 與 `pricing_provider`，則為對應的列。 |

在成本對照表的同一列內，分級費率（context window 分級、service tier）會取代固定費率，[提供者折扣](./provider_discounts.md)與[提供者毛利](./provider_margins.md)則套用在結果上（依程式碼）。

預設情況下，提供者回傳的成本優先於部署上的價格。一個設定了 `input_cost_per_token: 0.001` 與 `output_cost_per_token: 0.002` 的 OpenRouter 部署，收取的是 OpenRouter 回報的 $0.00000495（13 個輸入 token 與 5 個輸出 token），而定價為 0 的部署同樣收取 OpenRouter 的金額。`model_info` 中的價格、以及以 LiteLLM proxy 作為上游時，情況相同。

提供者回傳的成本也優先於 `base_model` 與 `pricing_provider`。同一個 OpenRouter 模型設定 `base_model: gpt-4o`，無論是否設定 `pricing_provider: openai`，也無論下述設定開關與否，收取的都是 OpenRouter 回報的金額。`base_model` 本身不是價格。

### 讓部署價格優先於提供者的成本 {#making-a-deployment-price-beat-the-providers-cost}

設定 `custom_pricing_overrides_provider_returned_cost`，可讓部署上的價格優先於提供者回傳的成本。此設定預設關閉。

```yaml
litellm_settings:
  custom_pricing_overrides_provider_returned_cost: true
```

在 SDK 中，請設定 `litellm.custom_pricing_overrides_provider_returned_cost = True`。

開啟此設定後，上述 OpenRouter 部署收取 $0.023（13 個 token 以 0.001 計、5 個以 0.002 計），定價為 0 的部署收取 $0，[單邊價格](#one-sided-prices)也會生效。此設定不改變其他列的順序：無論開關與否，請求中的價格都優先於提供者的成本；只有 `base_model` 或 `pricing_provider` 的部署，無論開關與否都收取提供者的成本。圖片與影片請求維持其自身的規則：無論此設定開關與否，部署價格都優先於提供者回報的成本，且未實際執行驗證（依程式碼）。

在 SDK 中，若某次呼叫沒有任何 Router 部署提供服務，傳給 `litellm.completion` 的價格視為請求中的價格。`litellm.completion(model="openrouter/openai/gpt-4o-mini", input_cost_per_token=0.001, output_cost_per_token=0.002)` 在設定關閉與開啟時都以該費率計費；同一呼叫若不帶這些價格，則收取 OpenRouter 回報的金額。

與部署自身價格相同的請求價格，會被視為未送出。一個送出 `input_cost_per_token: 0.001` 與 `output_cost_per_token: 0.002` 給上述部署（其費率相同）的請求，在設定關閉時收取 OpenRouter 回報的 $0.00000495，開啟時收取 $0.023。送出不同費率的請求，在兩種情況下都以其送出的費率計費。

:::info 升級注意事項

在此設定出現之前，部署上的價格一律優先於提供者回傳的成本。升級之後，有價格且其提供者會回傳成本的部署（OpenRouter、作為上游的 LiteLLM proxy，以及依程式碼所見的 Fireworks AI、xAI 與 Perplexity），將改為收取提供者的成本。若要維持以您自己的價格計費，請開啟此設定。這對定價為 0 的部署影響最大，因為它會開始收取提供者的金額。

:::

### 提供者回傳的成本 {#cost-returned-by-the-provider}

實際觀察到兩種上游成本。OpenRouter 在回應本文中回傳 `usage.cost`，對於成本對照表中沒有對應列的模型，LiteLLM 收取的正是該金額。作為上游的 LiteLLM proxy 在回應標頭中回傳 `x-litellm-response-cost`，下游 proxy 收取該金額。兩種情況下，給用戶端的回應都在 `x-litellm-response-cost` 中帶有 LiteLLM 的計費金額，而即使 LiteLLM 以部署或請求價格收取了不同金額，`usage.cost` 仍保留上游的數字。

其他會回報成本的提供者，以及將回報總額拆分為輸入與輸出成本以供花費明細使用的方式，未實際執行驗證（依程式碼）。

### 部署上的價格 {#prices-on-the-deployment}

部署價格可設定在 `litellm_params` 或 `model_info` 中。兩者依欄位合併，兩邊都設定的欄位以 `litellm_params` 為準。

| 價格在 `config.yaml` 中的設定位置 | 計費依據 |
|---|---|
| 僅 `litellm_params` | `litellm_params` |
| 僅 `model_info` | `model_info` |
| 兩者都有，值不同 | `litellm_params` |
| 輸入價格在 `litellm_params`、輸出價格在 `model_info` | 輸入以 `litellm_params` 費率計、輸出以 `model_info` 費率計 |

`POST /model/new`、`PATCH /model/{id}/update` 與 `POST /model/update` 接受任一物件中的價格，將其保留在送出的物件中，並據以計費 <SinceVersion v="1.116.0" />（依程式碼）。例外是 `PATCH` 的 `model_info` 價格指明了該列已在 `litellm_params` 中定價的欄位時，會更新 `litellm_params`（依程式碼）。相同的逐欄位規則也適用於這些端點：`litellm_params` 只在兩邊都設定同一欄位時才優先。

:::note

`/model/info` 只會在 `litellm_params` 之下列出送在 `litellm_params` 中的價格，而送在 `model_info` 中的價格仍會計費 <SinceVersion v="1.116.0" />。輸入價格在 `litellm_params`、輸出價格在 `model_info` 時，輸入與輸出會以那兩個價格計費。

:::

| 端點請求 | 已儲存的價格 | 計費依據 |
|---|---|---|
| 價格僅在 `model_info` | `model_info` 的價格 | `model_info` 的價格 |
| 兩者都有，值不同 | `litellm_params` 的價格 | `litellm_params` |
| 僅輸入價格在 `model_info` | 僅輸入價格 | 輸入以該價格計、輸出以成本對照表費率計 |
| `model_info` 價格等於成本對照表費率 | 不儲存 | 成本對照表 |
| `model_info` 帶有 `key` 欄位與價格（`/model/info` 回應的副本） | 不儲存 | 成本對照表 |
| 對已有 `litellm_params` 價格的列，以 `model_info` 價格做 `PATCH` | 新價格（僅送出的欄位）；其他欄位不變 | 已儲存的價格 |
| 以 `litellm_params` 價格設為 `null` 做 `PATCH` | 價格移除 | 成本對照表 |

`POST /model/update` 要求本文中必須有 `litellm_params`，缺少時回傳 400。

資料庫中既有的列保留其原有內容，因此舊版本寫入的列，計費方式可能與新列不同。

| 已儲存的列 | 計費依據 |
|---|---|
| 僅 `model_info` 有價格，且 `model_info` 中沒有 `key` 欄位 | `model_info` |
| 兩者都有價格，沒有 `key` 欄位 | `litellm_params` |
| `model_info` 有 `key` 欄位與價格（`/model/info` 回應的副本） | 成本對照表；`model_info` 的價格在載入時被忽略 |
| 同一列另有 `litellm_params` 價格 | `litellm_params` |

之後對無關的 `model_info` 欄位做 `PATCH`，會保留無 `key` 列上的價格，並刪除有 `key` 列上已儲存的價格。這些列是透過編輯資料庫建立的，並非由舊版 LiteLLM 執行產生。

### 單邊價格 {#one-sided-prices}

只設定 `input_cost_per_token` 與 `output_cost_per_token` 其中一邊的部署，另一邊會以成本對照表該邊的費率計費，或在模型的成本對照表列沒有該費率時以 $0 計費 <SinceVersion v="1.116.0" />。這適用於 `litellm_params`、`model_info`，以及透過模型管理端點以任一物件寫入的價格。在會回傳成本的上游上，預設收取提供者的成本，單邊價格不會被使用。設定 `custom_pricing_overrides_provider_returned_cost: true` 時，一個只有輸入價格的 OpenRouter `openai/gpt-4o-mini` 部署，輸入以該價格計費、輸出以 $0 計費，因為成本對照表沒有該模型的費率。

| 部署上設定的價格 | 結果 |
|---|---|
| 僅輸入 | 輸出 token 以成本對照表的輸出費率計費。快取的輸入 token 以成本對照表的快取讀取費率計費（依程式碼）。 |
| 僅輸出 | 輸入 token 以成本對照表的輸入費率計費。快取的輸入 token 以其快取讀取費率計費，reasoning token 以輸出價格計費（依程式碼）。 |

只要設定其中一邊，請兩邊都設定。

### 已定價部署上的服務層級 {#service-tiers-on-a-priced-deployment}

部署的 `input_cost_per_token` 與 `output_cost_per_token` 為供應商預設服務層級上的輸入與輸出 token 定價。快取的 token 與快取寫入有其自身定價。在預設層級上，它們會在部署設定時以部署的 `cache_read_input_token_cost` 與 `cache_creation_input_token_cost` 計費（依程式碼），未設定時以成本對照表的費率計費。

當部署設定了 `input_cost_per_token` 或 `output_cost_per_token`，且未為某個層級設定價格時，`flex` 或 `priority` 呼叫會以成本對照表該層級的費率計費，而非部署的價格，包括部署已定價的那一邊。價格為 0 也算，因此定價為 0 的部署會以成本對照表的層級費率為那些呼叫計費。零成本預算略過只讀取兩個固定價格，因此那些呼叫會略過預算檢查，但仍會增加支出（依程式碼）。這也適用於成本對照表列有定價的任何其他層級（例如 `ultrafast`），而該列沒有費率的層級會以部署的價格計費（依程式碼）。這適用於 `/v1/chat/completions` 與 `/v1/responses`，無論是否串流。計費的層級是供應商在其回應中回報的層級，或在回應未指明或指明 LiteLLM 不認識的層級時，請求送出的層級（依程式碼）。

呼叫以此方式計費 <SinceVersion v="1.105.0" />（也已回移植到 `v1.103.7` 與 `v1.104.6`）。{/* keep-version-note */} 較早版本會以部署的價格為它們計費（依程式碼）。

層級的每個費率都各自定價。部署未設定的層級費率來自成本對照表列，這涵蓋該層級的快取讀取與快取寫入費率及其長上下文費率，以及輸入與輸出。若要以您自己的價格為層級計費，請設定模型列所擁有的每個費率的層級形式，例如 `input_cost_per_token_<tier>`、`output_cost_per_token_<tier>`、`cache_read_input_token_cost_<tier>`、`cache_creation_input_token_cost_<tier>`、`cache_creation_input_token_cost_above_12hr_<tier>`，以及每個費率的長上下文形式（`_above_272k_tokens_<tier>` 或 `_above_200k_tokens_<tier>`，視該列使用哪一種而定）。模型成本對照表中的模型列會列出層級擁有的每個費率。只設定 `input_cost_per_token_priority` 的部署，會以成本對照表的 priority 輸出費率為 priority 輸出計費。若要讓定價為 0 的部署在每個層級都免費，請也將那些層級費率及其 `cache_read_input_token_cost` 與 `cache_creation_input_token_cost` 設為 0（依程式碼）。請求中送出的價格也不會用在這些呼叫上，請參閱[服務層級呼叫上的請求價格](#request-prices-on-service-tier-calls)。

```yaml keep-model-ids
model_list:
  - model_name: gpt-6-luna
    litellm_params:
      model: openai/gpt-6-luna
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      input_cost_per_token: 0.000001
      output_cost_per_token: 0.000004
      # 未快取的 flex 與 priority 輸入與輸出以下方四個價格計費。快取的 token、快取寫入，
      # 以及那些層級上的長提示，除非您也為其定價，否則以成本對照表的層級費率計費
      input_cost_per_token_flex: 0.0000005
      output_cost_per_token_flex: 0.000002
      input_cost_per_token_priority: 0.000002
      output_cost_per_token_priority: 0.000008
```

```shell keep-model-ids
curl -i http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-6-luna", "service_tier": "flex", "messages": [{"role": "user", "content": "Say hi"}]}'
```

有 8 個輸入 token 與 5 個輸出 token 的呼叫，其 `x-litellm-response-cost` 標頭如下。OpenAI 以 `fast` 提供 `priority` 請求，LiteLLM 以 priority 費率為它們計費。當時成本對照表的 `gpt-6-luna` 費率為 flex 每百萬 token 輸入 $0.05、輸出 $0.25，priority 輸入 $0.20、輸出 $1.00。

| 送出的 `service_tier` | 沒有層級價格時 | 有層級價格時 |
|---|---|---|
| 無 | $0.000028，部署的價格 | $0.000028，部署的價格 |
| `flex` | $0.00000165，成本對照表的 flex 費率 | $0.000014，部署的 flex 價格 |
| `priority` | $0.0000066，成本對照表的 priority 費率 | $0.000056，部署的 priority 價格 |

只設定上述四個層級價格、其他都不設定時，一次 4,093 token 提示命中快取的 `priority` 呼叫，會以成本對照表每百萬 $0.02 的 priority 快取讀取費率為其 4,090 個快取 token 計費，而一次 450,013 token 提示的 `flex` 呼叫會以成本對照表的長上下文 flex 費率計費。在部署上也設定該層級的快取價格及其 `_above_272k_tokens_flex` 價格後，同類呼叫會以部署的價格計費。


### base_model 與 pricing_provider {#base_model-and-pricing_provider}

`base_model` 與 `pricing_provider` 決定以成本對照表的哪一列為部署定價，兩者可組合使用：`pricing_provider: kyma` 加上 `base_model: gpt-5.6-terra`，會以 `kyma/gpt-5.6-terra` 列計費。兩者都會從 `config.yaml` 與三個模型管理端點儲存，存放在 `model_info` 中（`base_model` 也可放在 `litellm_params`）。部署上的價格（任一物件中）優先於兩者，但它未設定的[服務層級費率](#service-tiers-on-a-priced-deployment)除外，那些費率來自 `base_model` 與 `pricing_provider` 所選擇的列（依程式碼）。如上所述，提供者回傳的成本也優先於兩者。

### 請求中送出的價格 {#prices-sent-in-the-request}

呼叫端可在請求本文中送出 `input_cost_per_token` 與 `output_cost_per_token`。只有在兩個設定同時就緒時，它們才會生效計費。

| 部署在 `configurable_clientside_auth_params` 中列出這些欄位 | 金鑰或團隊的 metadata 有 `allow_client_pricing_override: true` | 結果 |
|---|---|---|
| 否 | 任一 | 請求被拒絕，回傳指出該欄位的 401 |
| 是 | 否 | 欄位被移除，請求如同未送出這些欄位般計費 |
| 是 | 是 | 以請求價格計費 |

master key 沒有例外：沒有 metadata 旗標時，其價格欄位與其他金鑰一樣會被移除。proxy 全域的 `general_settings.allow_client_side_credentials` 在 401 中被提及為通過第一項檢查的另一種方式；未實際執行驗證（依程式碼）。

```yaml
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY
      configurable_clientside_auth_params: ["input_cost_per_token", "output_cost_per_token"]
```

```bash
curl -X POST http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"metadata": {"allow_client_pricing_override": true}}'
```

兩者都就緒後，請求價格優先於部署上的價格，也優先於提供者回傳的成本。兩邊請求價格都是 0 時，收取 $0。

只送出一邊的請求，會像單邊部署價格一樣退回，只是先嘗試部署的價格。未送出的那一邊，在部署有價格時以部署價格計費，否則以成本對照表費率計費，只有在模型兩者皆無時才以 $0 計費。

請求本文中的 `base_model` 只需要 metadata 旗標。沒有旗標時它會被移除。有旗標時，請求以該模型的成本對照表列計費，除非部署有價格，部署價格仍優先。請求中以 `metadata.model_info` 送出的價格，無論有無旗標都沒有效果。

#### 服務層級呼叫上的請求價格 {#request-prices-on-service-tier-calls}

:::note

一個已知缺口：在模型的成本對照表列有定價的服務層級呼叫上（例如 `gpt-6-luna` 上的 `flex` 或 `priority`），請求中送出的價格不會被使用，無論是一邊或兩邊，呼叫會以請求未送出任何價格的方式計費，如[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)所述。在該列沒有費率的層級上，請求價格會照常計費（依程式碼）。修復正在進行中。

:::

## 每秒成本（例如：Sagemaker） {#cost-per-second-eg-sagemaker}

對於聊天、補全、嵌入和回應模型，請設定 `cost_per_second`。LiteLLM 會將其乘以完整請求
持續時間，包括串流直到最後一個區塊，且在已設定每 token 定價時會忽略它

對於聊天、補全、嵌入和回應，`input_cost_per_second` 和 `output_cost_per_second` 仍可作為
舊版別名接受。`cost_per_second` 優先，其次是 `input_cost_per_second`，然後
是 `output_cost_per_second`；解析後的費率只會收取一次，不會累加。轉錄、語音和影片仍繼續使用
`input_cost_per_second` 和 `output_cost_per_second`

`cost_per_second` 可用於 <SinceVersion v="1.105.0" />。較早版本請使用 `input_cost_per_second`

#### 搭配 LiteLLM Proxy Server 使用 {#usage-with-litellm-proxy-server}

**步驟 1：將定價加入 config.yaml**
```yaml
model_list:
  - model_name: sagemaker-completion-model
    litellm_params:
      model: sagemaker/berri-benchmarking-Llama-2-70b-chat-hf-4
    model_info:
      cost_per_second: 0.000420
  - model_name: sagemaker-embedding-model
    litellm_params:
      model: sagemaker/berri-benchmarking-gpt-j-6b-fp16
    model_info:
      cost_per_second: 0.000420
```

**步驟 2：啟動 proxy**

```bash
litellm --config /path/to/config.yaml
```

**步驟 3：檢視支出記錄**

<Image img={require('../../img/spend_logs_table.png')} />

## 每 token 成本（例如：Azure） {#cost-per-token-eg-azure}

#### 搭配 LiteLLM Proxy Server 使用 {#usage-with-litellm-proxy-server-1}

```yaml
model_list:
  - model_name: azure-model
    litellm_params:
      model: azure/<your_deployment_name>
      api_key: os.environ/AZURE_API_KEY
      api_base: os.environ/AZURE_API_BASE
      api_version: os.environ/AZURE_API_VERSION
    model_info:
      input_cost_per_token: 0.000421 # ONLY to track cost per token
      output_cost_per_token: 0.000520 # ONLY to track cost per token
```

這些價格涵蓋預設服務層級。對於 `flex`、`priority` 與其他層級呼叫，請參閱[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)。

## 覆寫模型成本對照表 {#override-model-cost-map}

您可以使用自己的自訂定價，覆寫對應模型的 [模型成本對照表](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)。

只要在設定中為您的模型加入 `model_info` 鍵，並覆寫所需的鍵即可。

範例：為 `prod/{{anthropic}}` 模型覆寫 Anthropic 的模型成本對照表。

```yaml
model_list:
  - model_name: "prod/{{anthropic}}"
    litellm_params:
      model: "anthropic/{{anthropic}}"
      api_key: os.environ/ANTHROPIC_PROD_API_KEY
    model_info:
      input_cost_per_token: 0.000006
      output_cost_per_token: 0.00003
      cache_creation_input_token_cost: 0.0000075
      cache_read_input_token_cost: 0.0000006
```

您省略的服務層級費率會以成本對照表的層級費率計費，請參閱[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)。

### 額外成本鍵 {#additional-cost-keys}

您可以使用其他鍵來指定不同情境與模態的成本：

- `input_cost_per_token_above_200k_tokens` - 當上下文超過 200k token 時，輸入 token 的成本
- `output_cost_per_token_above_200k_tokens` - 當上下文超過 200k token 時，輸出 token 的成本  
- `cache_creation_input_token_cost_above_200k_tokens` - 大型上下文的快取建立成本
- `cache_read_input_token_cost_above_200k_tokens` - 大型上下文的快取讀取成本
- `cache_creation_input_token_cost_above_1hr` - 1 小時提示快取寫入的成本。當此鍵與成本對照表都未設定它時，1 小時寫入會以 `input_cost_per_token` 的兩倍與 `cache_creation_input_token_cost` 的 1.6 倍兩者中較高者計費，而當 `cache_creation_input_token_cost` 為 0 時以 0 計費
- `input_cost_per_image` - 多模態請求中每張圖片的成本
- `output_cost_per_reasoning_token` - 推理 token 的成本（例如，OpenAI o1 models）
- `input_cost_per_audio_token` - 音訊輸入 token 的成本
- `output_cost_per_audio_token` - 音訊輸出 token 的成本
- `input_cost_per_video_per_second` - 影片輸入每秒的成本
- `input_cost_per_video_per_second_above_128k_tokens` - 大型上下文的影片成本
- `input_cost_per_character` - 部分提供者的按字元定價
- `input_cost_per_token_priority` / `output_cost_per_token_priority` - 優先／PayGo 定價（Vertex AI Gemini、Bedrock）
- `input_cost_per_token_flex` / `output_cost_per_token_flex` - 批次／彈性定價
- `ocr_cost_per_page` / `annotation_cost_per_page` - `/v1/ocr` 呼叫的按頁定價（Mistral OCR）
- `ocr_cost_per_page_batches` / `annotation_cost_per_page_batches` - 透過 `/v1/batches` 處理的 OCR 頁面之按頁定價；若未設定，則回退至同步的按頁金鑰。請參閱 [批次 OCR 成本追蹤](../providers/mistral_batches#batch-ocr-cost-tracking)
- `ocr_add_on_cost_per_page` / `ocr_query_fields_cost_per_page` - `/v1/ocr` 上 Azure Document Intelligence 付費附加功能與 Query Fields 的定價（在 `ocr_cost_per_page` 之外）。附加功能按頁計，Query Fields 在 `prebuilt-layout` 上按頁計，在其他模型上按擷取的文件計。請參閱 [Azure Document Intelligence 成本追蹤](../providers/azure_document_intelligence#cost-tracking) <SinceVersion v="1.118.0" />

這些鍵會隨著新模型處理多模態的方式而演進。最新版本可在 [https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 找到。

### 服務層級 / PayGo 定價（Vertex AI、Bedrock） {#service-tier--paygo-pricing-vertex-ai-bedrock}

對於支援多種定價層級的提供者（例如：Vertex AI PayGo、Bedrock 服務層級），LiteLLM 會根據回應自動套用正確成本：

- **Vertex AI Gemini**：使用回應中的 `usageMetadata.trafficType`（`ON_DEMAND_PRIORITY` → priority，`FLEX`/`BATCH` → flex）。請參閱 [Vertex AI - PayGo / Priority 成本追蹤](../providers/vertex.md#paygo--priority-cost-tracking)。
- **Bedrock**：使用回應中的 `serviceTier`。請參閱 [Bedrock - 用量 - 服務層級](../providers/bedrock.md#usage---service-tier)。

## 零成本模型（略過預算檢查） {#zero-cost-models-bypass-budget-checks}

**使用情境**：您有內部部署或免費模型，即使使用者超出預算上限，也應該可以存取。

**解決方案** ✅：將 `input_cost_per_token` 與 `output_cost_per_token` 都設為 `0`（明確設定），即可略過該模型的所有預算檢查。

:::info

當模型設定為零成本時，LiteLLM 會自動略過該模型請求的所有預算檢查（使用者、團隊、團隊成員、終端使用者、組織，以及全域 Proxy 預算）。

**重要**：兩項成本都必須**明確設為 0**。如果成本為 `null` 或未定義，模型將被視為有成本，預算檢查仍會套用。

:::

### 設定範例 {#configuration-example}

```yaml
model_list:
  # On-premises model - free to use
  - model_name: on-prem-llama
    litellm_params:
      model: ollama/llama3
      api_base: http://localhost:11434
    model_info:
      input_cost_per_token: 0   # Explicitly set to 0
      output_cost_per_token: 0  # Explicitly set to 0
  
  # Paid cloud model - budget checks apply
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    # No model_info - uses default pricing from cost map
```

### 行為 {#behavior}

使用上述設定時：

- **使用者超出預算** → 仍可使用 `on-prem-llama` ✅，但無法使用 `{{openai_large}}` ❌
- **團隊超出預算** → 仍可使用 `on-prem-llama` ✅，但無法使用 `{{openai_large}}` ❌
- **終端使用者超出預算** → 仍可使用 `on-prem-llama` ✅，但無法使用 `{{openai_large}}` ❌

如此可確保您的免費／內部部署模型不受預算限制影響、始終可以存取，同時付費模型仍受到適當管控。

:::note

一個已知缺口：定價為 0 的模型，在其成本對照表列有層級費率時，仍會以成本對照表的層級費率為 `flex` 與 `priority` 呼叫計費 <SinceVersion v="1.105.0" />（也已回移植到 `v1.103.7` 與 `v1.104.6`），{/* keep-version-note */} 且會在每個層級以成本對照表的快取費率為快取的提示 token 計費（依程式碼）。那些呼叫仍會略過預算檢查，因為略過只讀取兩個固定價格（依程式碼）。在修復之前，請也將其層級價格及其 `cache_read_input_token_cost` 與 `cache_creation_input_token_cost` 設為 0（依程式碼），請參閱[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)。

:::

## 設定 'base_model' 以進行成本追蹤（例如：Azure deployments） {#set-base_model-for-cost-tracking-eg-azure-deployments}

**問題**：當使用 `gpt-4` 時，Azure 會在回應中傳回 `azure/gpt-4-1106-preview`。這會導致成本追蹤不準確

**解決方案** ✅：在設定中設定 `base_model`，讓 litellm 使用正確的模型來計算 azure 成本

請從[這裡](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)取得 base model 名稱

包含 `base_model` 的設定範例
```yaml
model_list:
  - model_name: azure-gpt-3.5
    litellm_params:
      model: azure/chatgpt-v-2
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2023-07-01-preview"
    model_info:
      base_model: azure/{{openai_large}}
```

### 具有日期版本的 OpenAI 模型 {#openai-models-with-dated-versions}

OpenAI 會在回應中傳回日期版模型名稱，例如 `gpt-5.5` 對應的 `gpt-5.5-2026-04-23`。部署上的自訂價格仍會套用到這些回應，因為 LiteLLM 會以該部署自身的 `model_info` 為其定價，而非以回應中的模型名稱。`flex` 或 `priority` 回應遵循[已定價部署上的服務層級](#service-tiers-on-a-priced-deployment)。您不需要為此設定 `base_model`。

```yaml
model_list:
  - model_name: my-gpt-5.5
    litellm_params:
      model: openai/gpt-5.5
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      input_cost_per_token: 0.0000006
      output_cost_per_token: 0.0000024
```

## 當路由提供者與定價提供者不同時，設定 'pricing_provider' {#set-pricing_provider-when-the-routing-provider-and-the-pricing-provider-differ}

**問題**：您透過 OpenAI 相容端點（`custom_llm_provider: openai` 搭配自訂 `api_base`）路由到第三方主機，但該模型在 LiteLLM 的成本對照表中是以該主機自己的提供者定價的。成本查找會以路由提供者執行，在該處找不到對應列，並將請求以 $0 計費。`model_info.id` 等於該提供者某個成本對照表鍵的部署，也會遇到同樣的 $0 問題。

**解決方案** ✅：在 `model_info` 下設定 `pricing_provider`，指定應以哪個提供者的成本對照表列為該部署定價。未設定時，會使用路由提供者（`custom_llm_provider`），這是先前的行為。

```yaml
model_list:
  - model_name: glm-5.2
    litellm_params:
      model: zai-org/GLM-5.2
      api_base: https://inference.baseten.co/v1
      api_key: os.environ/BASETEN_API_KEY
      custom_llm_provider: openai
    model_info:
      pricing_provider: baseten            # price from the baseten/zai-org/GLM-5.2 cost-map row
      input_cost_per_token: 0.00000096     # optional, overrides that row's rate
      output_cost_per_token: 0.00000302
```

您在部署上設定的費率優先。您未設定的費率（例如 `cache_read_input_token_cost`）會取自定價提供者對該模型的對應列，而不是預設為 0。完全未設定任何費率時，請求會以該列的費率計費。

## 疑難排解 {#debugging}

如果您的自訂定價沒有被使用，或您看到錯誤，請檢查以下項目：

1. 使用 `LITELLM_LOG="DEBUG"` 或 `--detailed_debug` cli 標誌執行 proxy

```bash
litellm --config /path/to/config.yaml --detailed_debug
```

2. 檢查是否有這一行記錄：

```
LiteLLM:DEBUG: utils.py:263 - litellm.acompletion
```

3. 檢查 'input_cost_per_token' 和 'output_cost_per_token' 是否為 acompletion 函式中的頂層鍵。 

```bash
acompletion(
  ...,
  input_cost_per_token: my-custom-price, 
  output_cost_per_token: my-custom-price,
)
```

如果這些鍵不存在，LiteLLM 將不會使用您的自訂定價。

如果問題仍然存在，請在 [GitHub](https://github.com/BerriAI/litellm/issues) 提交 issue。
