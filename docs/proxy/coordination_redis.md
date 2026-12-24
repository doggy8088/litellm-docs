import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Coordination Redis {#coordination-redis}

<SinceVersion v="1.93.0" />

proxy 使用一個 Redis 執行個體在 pod 和 worker 之間共用狀態。這就是 **coordination Redis**，它設定在 `general_settings.coordination_redis` 底下，與 LLM 回應快取彼此獨立。

所有必須在複本之間達成一致的狀態都透過它運作：

- 金鑰、使用者、團隊和終端使用者跨 pod 的 **tpm/rpm 速率限制**
- **平行請求限制**（`max_parallel_requests` 及其團隊／金鑰對應設定）
- 透過 Redis 交易緩衝區進行的**支出追蹤**（`general_settings.use_redis_transaction_buffer`）
- **pod 鎖定管理員**，負責選出唯一可將支出更新寫入資料庫的 pod
- **共用健康檢查**（`general_settings.use_shared_health_check`）
- **虛擬金鑰驗證快取**，透過 `litellm_settings.enable_redis_auth_cache` 選擇啟用，讓 worker 和複本共用已快取的金鑰查詢結果，而不是各自預熱自己的快取

沒有它時，每個 pod 都會在自己的程序記憶體中計算 token、請求和支出，因此限制為 100 RPM 的金鑰實際上會得到每個 pod 100 RPM。

:::info

coordination Redis 與[回應快取](./caching)是分開的。回應快取只設定在 `litellm_settings.cache`／`cache_params` 底下，它可以是語意快取、S3 bucket，或完全沒有，而 coordination 仍在 Redis 上運作。

:::

## 快速開始 {#quick-start}

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
```

每個值都支援 `os.environ/` 參照。連線 URL 也可以用來取代 host／port／password：

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    url: os.environ/REDIS_URL
```

:::tip

在正式環境中，優先使用 `host`、`port` 和 `password`，而不是 `url`。如需效能差異，請參閱 [Redis 與 Valkey 快取頁面](./caching_redis.md)。

:::

## coordination Redis 如何解析 {#how-the-coordination-redis-is-resolved}

proxy 會選取以下第一個能產生連線的來源：

1. 明確的 `general_settings.coordination_redis` 區塊
2. 回應快取，當 `litellm_settings.cache_params.type` 為 `redis`（或 Redis Cluster）時。其用戶端會被借用來做 coordination
3. `REDIS_*` 環境變數，它們會建立獨立的用戶端：`REDIS_HOST`／`REDIS_PORT`／`REDIS_PASSWORD`，或 `REDIS_URL`。`REDIS_CLUSTER_NODES` 會建立叢集用戶端，`REDIS_SENTINEL_NODES` 會建立由 sentinel 管理的用戶端，因此環境涵蓋與設定區塊相同的拓撲。TLS 來自 `REDIS_SSL` 及其相關變數

如果這三者都無法產生連線，coordination 會退回每個 pod 各自的記憶體內狀態，這只對單一複本部署才正確。

第 2 步和第 3 步表示既有部署無需變更即可繼續運作。第 3 步還彌補了一個缺口：設定了語意回應快取或沒有回應快取的 proxy，以前即使環境中已設定 `REDIS_HOST`，也沒有 coordination Redis。

:::warning

在 `coordination_redis` 區塊中設定的 `host`，優先順序高於環境中匯出的 `REDIS_URL`。舊版本會讓環境的 url 勝出，並默默捨棄明確設定的 host 和 port，因此同時帶有全域 `REDIS_URL` 和 `coordination_redis.host` 的部署，現在會連線到區塊中命名的 host。

:::

## TLS、Cluster 與 Sentinel {#tls-cluster-and-sentinel}

<Tabs>

<TabItem value="tls" label="TLS">

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
    ssl: true
```

</TabItem>

<TabItem value="cluster" label="Redis Cluster">

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    startup_nodes:
      - host: os.environ/REDIS_CLUSTER_NODE_1_HOST
        port: os.environ/REDIS_CLUSTER_NODE_1_PORT
      - host: os.environ/REDIS_CLUSTER_NODE_2_HOST
        port: os.environ/REDIS_CLUSTER_NODE_2_PORT
    password: os.environ/REDIS_PASSWORD
```

</TabItem>

<TabItem value="sentinel" label="Redis Sentinel">

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    sentinel_nodes:
      - ["os.environ/REDIS_SENTINEL_1_HOST", 26379]
      - ["os.environ/REDIS_SENTINEL_2_HOST", 26379]
    service_name: mymaster
    sentinel_password: os.environ/REDIS_SENTINEL_PASSWORD
```

</TabItem>

</Tabs>

## 與語意回應快取共存 {#coexisting-with-a-semantic-response-cache}

由於兩者是分開設定的，語意回應快取和一般的 coordination Redis 可以並行運作。將它們指向您喜歡的任何執行個體；語意快取需要支援向量的 Redis，coordination Redis 則不需要。

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD

litellm_settings:
  cache: true
  cache_params:
    type: redis-semantic
    similarity_threshold: 0.8
    redis_semantic_cache_embedding_model: text-embedding-ada-002
```

## Coordination Redis 與 router Redis 的差別 {#coordination-redis-vs-router-redis}

`router_settings.redis_host`／`redis_port`／`redis_password` 設定的是 **router 的** Redis，它保存負載平衡狀態：部署冷卻、依使用量路由的計數器，以及模型層級的 rpm/tpm 追蹤。

金鑰、使用者、團隊和終端使用者的速率限制、平行請求限制、支出、pod 鎖定和共用健康檢查，則都位於 coordination Redis。當 router 沒有自己的 Redis 時，proxy 會將 coordination Redis 附加到它，因此單一 `coordination_redis` 區塊對大多數部署就足夠了。附加只會在這種情況下發生：明確設定的 `router_settings.redis_host` 對 router 狀態永遠優先，因此當您想將路由狀態放在不同的執行個體上時，請設定它。

## 從 Admin UI 設定 {#configure-from-the-admin-ui}

前往 Admin UI 的 **Caching** 頁面，並開啟 **Coordination Redis** 索引標籤。填入連線詳細資訊，使用 **Test Connection** 確認 proxy 能連到該執行個體，然後按 **Save Changes**。設定會保存到資料庫，並在下次 proxy 重新啟動時生效，因此沒有設定檔區塊、也沒有 `REDIS_*` 環境變數的 proxy，可以完全從 UI 指向一個 Redis。

相同的設定也可以透過 API 使用 `GET` 和 `POST /coordination_redis/settings`，連線檢查則使用 `POST /coordination_redis/settings/test`。

## 從 `cache: true` 加上 `supported_call_types: []` 遷移 {#migrating-from-cache-true-with-supported_call_types-}

舊指南建議啟用回應快取，然後為每一種呼叫類型停用它：

```yaml showLineNumbers title="config.yaml"
litellm_settings:
  cache: true
  cache_params:
    type: redis
    supported_call_types: [] # Optional: Set cache for proxy, but not on the actual llm api call
```

這種模式存在的唯一目的是讓 Redis 用戶端進入 proxy；回應快取隨即被關閉。請將它換成 `coordination_redis` 區塊，它名實相符，並讓 `litellm_settings.cache` 能自由用於真正的回應快取：

```yaml showLineNumbers title="config.yaml"
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
```

舊形式仍可繼續運作。如果您將它保留原樣，不會有任何東西損壞。
