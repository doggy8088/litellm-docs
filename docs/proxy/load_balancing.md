---
sidebar_label: "負載平衡"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Proxy - 負載平衡 {#proxy---load-balancing}
同時負載平衡相同模型的多個執行個體

Proxy 會處理請求路由（使用 LiteLLM 的 Router）。**如果您想要最大化輸送量，請在設定檔中設定 `rpm`**

:::info

如需路由策略／參數的更多詳細資訊，請參閱 [路由](../routing.md)

:::

## 負載平衡如何運作 {#how-load-balancing-works}

LiteLLM 會使用其內建路由器，自動在同一模型的多個部署之間分配請求。Proxy 會路由流量以最佳化效能與可靠性。

預設使用「simple-shuffle」路由策略

### 路由策略 {#routing-strategies}

| 策略 | 說明 | 使用時機 |
|----------|-------------|-------------|
| **simple-shuffle**（推薦） | 隨機分配請求 | 通用，適合均勻分配負載 |
| **least-busy** | 路由至目前作用中請求最少的部署 | 高併發情境 |
| **usage-based-routing**（對效能不佳） | 路由至目前使用量最低（RPM/TPM）的部署 | 當您希望均勻遵守速率限制時 |
| **latency-based-routing** | 路由至回應最快的部署 | 對延遲敏感的應用程式 |
| **cost-based-routing** | 路由至成本最低的部署 | 成本敏感的應用程式 |

:::tip[部署優先順序]
使用 `order` 參數來優先處理特定部署。詳情請參閱 [部署排序](#deployment-ordering-priority)。
:::

## 快速開始 - 負載平衡 {#quick-start---load-balancing}

#### 步驟 1 - 在設定中設定部署 {#step-1---set-deployments-on-config}

**以下為設定範例**。此處帶有 `model={{openai_small}}` 的請求將在 `azure/{{openai_small}}` 的多個執行個體之間路由
```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_base: <your-azure-endpoint>
      api_key: <your-azure-api-key>
      rpm: 6      # Rate limit for this deployment: in requests per minute (rpm)
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: <your-azure-api-key>
      rpm: 6
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-large
      api_base: https://openai-france-1234.openai.azure.com/
      api_key: <your-azure-api-key>
      rpm: 1440

router_settings:
  routing_strategy: simple-shuffle # Literal["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle"
  model_group_alias: {"{{openai_large}}": "{{openai_small}}"} # all requests with `{{openai_large}}` will be routed to models with `{{openai_small}}`
  num_retries: 2
  timeout: 30                                  # 30 seconds
  redis_host: <your redis host>                # set this when using multiple litellm proxy deployments, load balancing state stored in redis
  redis_password: <your redis password>
  redis_port: 1992
```

## Kubernetes Pod 探索 {#kubernetes-pod-discovery}

使用[快取感知路由](./cache_aware_routing.md)探索 Kubernetes headless service 後方的推論 pod，讓來自同一個工作階段的請求留在同一個 pod 上，以利重複使用提示快取。沒有明確工作階段 ID 的請求會使用 round robin。

本指南涵蓋 `kubernetes_pod_discovery` 設定、工作階段 ID、重試行為、探索設定與多叢集路由。

## 強制執行模型速率限制 {#enforce-model-rate-limits}

嚴格強制套用在部署上設定的 RPM/TPM 限制。當超過限制時，請求會在到達 LLM 提供者之前被阻擋，並回傳 `429 Too Many Requests` 錯誤。

:::tip[分開的輸入／輸出限制]
當提供者公布不同的輸入與輸出輸送量限制時，請設定 `itpm` 與 `otpm`，而不是 `tpm`/`rpm`。請參閱 [分開的 ITPM / OTPM 速率限制](./io_token_rate_limits)。
:::

:::info
預設情況下，`rpm` 和 `tpm` 值只用於**路由決策**（挑選有容量的部署）。使用 `enforce_model_rate_limits` 後，它們會變成**硬性限制**。
:::

### 快速開始 {#quick-start}

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    rpm: 60     # 60 requests per minute
    tpm: 90000  # 90k tokens per minute
  - model_name: {{openai_large}}
    litellm_params:
      model: gemini/gemini-2.5-flash
      api_key: os.environ/GEMINI_API_KEY
      rpd: 1500     # 1500 requests per UTC day
      tpd: 1000000  # 1M tokens per UTC day
      daily_reset_time: "08:00"  # counts start over at 08:00 UTC instead of midnight UTC

router_settings:
  optional_pre_call_checks:
    - enforce_model_rate_limits  # Enables strict enforcement
```

`rpm` 和 `tpm` 可以設定在部署的最上層、`litellm_params` 內，或 `model_info` 內。`rpd`、`tpd` 和 `daily_reset_time` 則放在 `litellm_params` 內。

<SinceVersion v="1.115.0" /> 部署 TPM 預設會計入快取的輸入 token。在部署的 `litellm_params` 之下設定 `tpm_counts_cached_tokens: false`，可將提示快取讀取排除在其 TPM 使用量之外。快取寫入與輸出 token 仍會計入。此設定不會變更 proxy 的[呼叫者速率限制](./rate_limits.md)。

### 運作方式 {#how-it-works}

| 限制類型 | 強制方式 | 準確性 |
|------------|-------------|----------|
| **RPM** | 硬性限制－在精確門檻處阻擋 | 100% 準確 |
| **TPM** | 盡力而為－可能略微超出 | 在已超過限制時阻擋 |
| **RPD** | 硬性限制－在精確門檻處阻擋 | 100% 準確 |
| **TPD** | 盡力而為－可能略微超出 | 在已超過限制時阻擋 |

**為什麼 TPM 與 TPD 屬於 best-effort：** 在 LLM 回應之前，Token 數量是未知的。TPM 與 TPD 會在每次請求前檢查（若已超過則阻擋），並在之後追蹤（加入實際使用的 token 數）。

**每日限制會在 UTC 午夜重置，或在 `daily_reset_time` 時重置。** 計數器金鑰帶有目前時間窗的日期，因此新的一天會在同一時刻在每個 proxy 執行個體上開始全新計數。`daily_reset_time` 是 UTC 的 `"HH:MM"`，用來移動該時刻；例如，對於配額在日光節約時間期間於太平洋時間午夜重置的提供者，可設為 `"08:00"`（在日光節約時間之外為 `"07:00"`，此值不會跟隨日光節約時間）。未設定 `daily_reset_time` 時，時間窗即為 UTC 日曆日。

當某個部署超過其每日限制時，請求會由路由器一般的重試與備援邏輯，在同一個模型群組中的另一個部署上重試，或移到該群組的 `fallbacks`。因此，每日配額已耗盡的部署會故障轉移到其群組中的其他部署，直到下一次重置為止。

### 錯誤回應 {#error-response}

```json
{
  "error": {
    "message": "Model rate limit exceeded. RPM limit=60, current usage=60",
    "type": "rate_limit_error",
    "code": 429
  }
}
```

回應包含 `retry-after: 60` 標頭。對於 `rpd` 與 `tpd`，訊息會標明該每日限制（`RPD limit=1500, current usage=1501`），且 `retry-after` 為距離下一次重置（UTC 午夜或 `daily_reset_time`）的秒數。

### 多執行個體部署 {#multi-instance-deployment}

若有多個 LiteLLM proxy 執行個體，請加入 Redis 以共享 rate limit 狀態：

```yaml
router_settings:
  optional_pre_call_checks:
    - enforce_model_rate_limits
  redis_host: redis.example.com
  redis_port: 6379
  redis_password: your-password
```

`router_settings` Redis 保存路由器自身的負載平衡狀態，包括模型層級的速率限制、冷卻，以及以使用量為基礎的路由計數器；金鑰、使用者與團隊的速率限制改用[協調 Redis](./coordination_redis)，當路由器沒有自己的 Redis 時也會備援至它。


:::info
關於 [路由策略的詳細資訊可在此處找到](../routing)
:::

#### 步驟 2：使用設定啟動 Proxy {#step-2-start-proxy-with-config}

```shell
$ litellm --config /path/to/config.yaml
```

### 測試 - 簡單請求 {#test---simple-call}

在這裡，`model=gpt-5.6-luna` 的請求將會分散路由到多個 `azure/gpt-5.6-luna` 執行個體

主要變更：`model="{{openai_small}}"`

**請檢查回應標頭中的 `model_id`，以確認請求已進行負載平衡**

<Tabs>

<TabItem value="openai" label="OpenAI Python v1.0.0+">

```python
import openai
client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages = [
        {
            "role": "user",
            "content": "this is a test request, write a short poem"
        }
    ]
)

print(response)
```
</TabItem>

<TabItem value="Curl" label="Curl 請求">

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

</Tabs>

### 測試 - 負載平衡 {#test---loadbalancing}

在這個請求中，將會發生以下情況：
1. 會引發 rate limit 例外
2. LiteLLM proxy 會在 model group 上重試該請求（預設重試次數為 3）。

```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "model": "{{openai_small}}",
  "messages": [
        {"role": "user", "content": "Hi there!"}
    ],
    "mock_testing_rate_limit_error": true
}'
```

[**查看程式碼**](https://github.com/BerriAI/litellm/blob/6b8806b45f970cb2446654d2c379f8dcaa93ce3c/litellm/router.py#L2535)

## 使用多個 litellm 執行個體進行負載平衡（Kubernetes、自動擴縮） {#load-balancing-using-multiple-litellm-instances-kubernetes-auto-scaling}

LiteLLM Proxy 支援在多個 litellm 執行個體之間共享 rpm/tpm，請傳入 `redis_host`、`redis_password` 和 `redis_port` 以啟用此功能。（LiteLLM 會使用 Redis 追蹤 rpm/tpm 使用量）

這涵蓋路由器部署層級的狀態。虛擬金鑰、使用者與團隊的速率限制會在[協調 Redis](./coordination_redis) 上追蹤，其設定位於 `general_settings.coordination_redis` 之下。

範例設定

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_base: <your-azure-endpoint>
      api_key: <your-azure-api-key>
      rpm: 6      # Rate limit for this deployment: in requests per minute (rpm)
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: <your-azure-api-key>
      rpm: 6
router_settings:
  redis_host: <your redis host>
  redis_password: <your redis password>
  redis_port: 1992
  cache_params:
    type: redis
    max_connections: 100  # maximum Redis connections in the pool; tune based on expected concurrency/load
```

## 設定中的路由器設定 - routing_strategy、model_group_alias {#router-settings-on-config---routing_strategy-model_group_alias}

在 proxy server 上為 'model_name' 公開一個 'alias'。 

```
model_group_alias: {
  "{{openai_large}}": "{{openai_small}}"
}
```

這些別名預設會顯示在 `/v1/models`、`/v1/model/info` 和 `/v1/model_group/info` 上。

可在 `router_settings` 下設定 litellm.Router() 的設定。您可以設定 `model_group_alias`、`routing_strategy`、`num_retries`、`timeout`。請參閱所有 Router 支援的參數 [此處](https://github.com/BerriAI/litellm/blob/1b942568897a48f014fa44618ec3ce54d7570a46/litellm/router.py#L64)

### 用法 {#usage}

含 `router_settings` 的範例設定

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_base: <your-azure-endpoint>
      api_key: <your-azure-api-key>

router_settings:
  model_group_alias: {"{{openai_large}}": "{{openai_small}}"} # all requests with `{{openai_large}}` will be routed to models 
```

### 隱藏別名模型 {#hide-alias-models}

如果您想為以下項目設定別名，請使用此功能：

1. 拼字錯誤
2. 輕微的模型版本變更
3. 版本更新之間的大小寫變更

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_base: <your-azure-endpoint>
      api_key: <your-azure-api-key>

router_settings:
  model_group_alias:
    "GPT-5.6-luna": # alias
      model: "{{openai_small}}"  # Actual model name in 'model_list'
      hidden: true             # Exclude from `/v1/models`, `/v1/model/info`, `/v1/model_group/info`
```

若要隱藏一個 `model_list` 項目本身而非別名，請在其上設定 `model_info.discoverable: false`（[從 `/v1/models` 隱藏模型](./model_discovery#hide-a-model-from-v1models)）

### 完整規格 {#complete-spec}

```python
model_group_alias: Optional[Dict[str, Union[str, RouterModelGroupAliasItem]]] = {}


class RouterModelGroupAliasItem(TypedDict):
    model: str
    hidden: bool  # if 'True', don't return on `/v1/models`, `/v1/model/info`, `/v1/model_group/info`
```

## 部署順序（優先順序） {#deployment-ordering-priority}

在 `order` 中設定 `litellm_params` 以優先處理部署。數值越低 = 優先級越高。當多個部署共用相同的 `order` 時，路由策略會從中挑選。 

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/gpt-4-primary
      api_key: os.environ/AZURE_API_KEY
      order: 1  # Highest priority - always tried first

  - model_name: {{openai_large}}
    litellm_params:
      model: azure/gpt-4-fallback
      api_key: os.environ/AZURE_API_KEY_2
      order: 2  # Used when order=1 fails
```

### 基於順序的備援如何運作 {#how-order-based-fallback-works}

當對 `order=1` 部署的請求失敗（連線錯誤、404、429 等）時，路由器會自動嘗試 `order=2` 部署，接著是 `order=3`，依此類推。每個順序層級在升級到下一層之前，都會先有自己的一組重試。提供者可能已建立的檔案、batch、影片、character 或 container 建立（例如逾時的建立）既不會重試，也不會傳往下一層，請參閱[逾時的建立只傳送一次](./reliability.md#creates-that-time-out-are-sent-once)。

如果所有順序層級都已用盡，路由器會轉而使用任何已設定的[模型層級備援](./reliability.md)。

跳轉至無法解密失敗部署之加密推理內容的部署（另一個提供者，或另一把 API 金鑰）時，會捨棄這些推理項目並保留其摘要，讓該跳轉能回應，而不是以 `invalid_encrypted_content` 失敗；請參閱[備援](./reliability.md#explanation)

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/gpt-4-primary
      api_key: os.environ/AZURE_API_KEY
      order: 1

  - model_name: {{openai_large}}
    litellm_params:
      model: azure/gpt-4-secondary
      api_key: os.environ/AZURE_API_KEY_2
      order: 2

  - model_name: gpt-4-fallback
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  fallbacks:
    - {{openai_large}}:
        - gpt-4-fallback  # tried after all order levels fail
```

上述設定的備援鏈為：`order=1` → `order=2` → `gpt-4-fallback`。

特別針對 429（速率限制）錯誤，失敗的部署會立即進入冷卻。如果所有 `order=1` 部署都處於冷卻狀態，路由器會在重試期間直接選擇 `order=2` 部署，而不等待備援路徑。

### 團隊範圍模型與傳統 `model_aliases` {#team-scoped-models-and-legacy-model_aliases}

團隊範圍的部署由 `model_info.team_id` 和 `model_info.team_public_model_name` 識別。請求應使用**公開**模型名稱；路由器會解析所有同層部署（相同的公開名稱、不同的 `api_base` / `order` 等）以進行路由、故障轉移和部署 `order`。

關於路由器內部：當 `team_id` 在作用範圍內時，最佳化查詢會以 `(team_id, team_public_model_name)` 作為索引鍵。如果程式碼傳入的是內部部署 ID（例如 `model_name_<team_id>_<uuid>`）而不是公開名稱，路由仍可透過一般的部署名稱路徑運作，但團隊專用快速路徑只適用於公開名稱。

**舊版團隊：**較舊的 proxy 版本可能會在團隊列中保留 `model_aliases`，將公開名稱對應到單一內部部署 ID（`model_name_<team_id>_<uuid>`）。在每次請求時，前置呼叫邏輯仍可能在路由之前將 `model` 重新寫入該內部名稱，這會收斂成單一部署，並可能使較新的同層部署無法存取。

**遷移選項：**

1. **升級時建議：**設定環境變數 `LITELLM_ENABLE_TEAM_STALE_ALIAS_BYPASS=true`，如此一來，當公開名稱存在同層團隊部署時，就會略過過時的別名重寫，並套用團隊範圍路由（包含 `order` 和故障轉移）。請參閱 proxy 設定文件中的[環境變數](./config_settings)表格。
2. **資料清理：**從資料庫中的團隊紀錄移除團隊公開名稱的過時 `model_aliases` 項目，如此只有 `team_public_model_name` + 團隊模型清單會驅動存取。

如果偵測到過時別名且未啟用繞過，proxy 可能會在記錄中發出**一次性**警告，說明在設定該旗標或清理別名之前，同層部署可能無法存取。

### 您將在哪些情況下看到負載平衡實際運作 {#when-youll-see-load-balancing-in-action}

**立即效果：**

- 不同的部署會服務後續請求（會顯示在記錄中）
- 在高流量期間有更好的回應時間

**可觀測效益：**
- **更高的吞吐量**：可同時在多個部署上處理更多請求
- **更好的可靠性**：如果某個部署失敗，流量會自動路由到健康的部署
- **更佳的資源利用率**：負載平均分散到所有可用部署

## Responses API 的特殊考量 {#special-considerations-for-responses-api}

當在不同部署之間進行 OpenAI Responses API 的負載平衡，且使用**不同的 API 金鑰**時（例如，不同的 Azure 區域或組織），加密內容項目（如 `rs_...` reasoning 項目）只能由最初的 API 金鑰解密。

**解決方案：** 使用 `encrypted_content_affinity` pre-call 檢查 <SinceVersion v="1.82.3" />，將包含加密項目的後續請求自動路由到正確的部署：

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://eastus.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY_EASTUS
    model_info:
      id: "deployment-eastus"
  
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://westeurope.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY_WESTEUROPE
    model_info:
      id: "deployment-westeurope"

router_settings:
  optional_pre_call_checks:
    - encrypted_content_affinity  # Prevents invalid_encrypted_content errors
```

這可確保包含加密內容的請求會被路由到建立它們的部署，而其他請求則會持續正常進行負載平衡。

當該部署不在後續請求的健康池中（它已經進入冷卻、已被移除，或該回合已路由到另一個模型群組），且沒有任何部署具有相同的 `api_base` 和 `api_key` 時，LiteLLM 會從請求中移除加密的推理內容，保留對話其餘部分，將其轉送到健康的部署，並記錄一則路由器警告，因此該回合會使用新的推理成功完成，而不是失敗。共用同一個提供者組織但 `api_base` 不同的端點，例如同一個 OpenAI 組織的區域端點，在設定相同的 `model_info.encrypted_content_boundary` 時會保留推理內容 <SinceVersion v="1.110.0" />；請參閱[宣告共用的加密邊界](../response_api.md#declaring-a-shared-encryption-boundary)

重試也遵循相同規則：一旦已固定的部署在該請求先前的一次嘗試中失敗，即使停用了冷卻也一樣。在產生推理內容的部署回傳伺服器錯誤、429 或連線錯誤之後，下一次重試會前往同一個加密邊界上的部署，或前往已捨棄加密推理內容的健康部署；而提早失敗的串流重試也會如此 <SinceVersion v="1.110.0" />。只有當請求的 `previous_response_id` 是由該部署核發時，這個固定才會成立，因為儲存的回應就位於該部署上。

備援跳轉也是如此，無論該檢查是否開啟。依順序跳轉到下一個 `order`、已設定的 `fallbacks` 跳轉到另一個模型群組，以及在串流中途失敗的 Responses 串流重試，都會捨棄跳轉目標無法解密的加密推理內容並保留摘要，沒有逐部署的開關。對於由兩個提供者組成的有序群組，還是建議保持開啟此檢查：它會以產生每個推理項目的部署來標記該項目，因此當某個回合在 `order: 1` 冷卻期間直接派送到 `order: 2`（沒有跳轉，也就沒有跳轉時的剝除）時，推理內容也會被捨棄，而跳轉之後的那個回合會保留回應它的部署的推理內容，不必先付出一次失敗呼叫的代價

**[進一步瞭解加密內容親和性 →](../response_api.md#encrypted-content-affinity-multi-region-load-balancing)**
