---
title: "LiteLLM Proxy 的 ClickHouse 支出記錄與指標"
sidebar_label: "ClickHouse"
description: "使用 clickhouse 回呼，將每個 LiteLLM 請求的一列支出記錄寫入您自己的 ClickHouse，並透過 OTLP 將 proxy 的 litellm_ 指標推送到該處。"
---

# ClickHouse {#clickhouse}

`clickhouse` 回呼會將每個 proxy 請求的一列寫入您所執行 ClickHouse 伺服器中的 `spend_logs` 資料表 <SinceVersion v="1.108.0" />。它會記錄成功與失敗，支出、tokens、金鑰、團隊與模型都與 Postgres 支出記錄相同，因此您可以在 ClickHouse 中查詢大量請求，同時讓 Postgres 繼續服務金鑰、團隊與預算。proxy 的 `litellm_` 指標可以透過 OpenTelemetry Collector 落入同一個 ClickHouse，詳見[指標](#metrics)。

此回呼與 [LiteLLM Lens](../proxy/lens/index.md) 是分開的，後者執行自己的 ClickHouse。

## 支出記錄 {#spend-logs}

### 1. 建立資料表 {#1-create-the-table}

proxy 不會建立資料庫或資料表，在它們存在之前，每次插入都會以 HTTP 404 失敗，列也會被捨棄。請在 ClickHouse 中執行一次下列內容，若您使用其他資料庫名稱，請變更 `litellm`

```sql title="spend_logs.sql"
CREATE DATABASE IF NOT EXISTS litellm;

CREATE TABLE IF NOT EXISTS litellm.spend_logs
(
    request_id            String,
    response_id           String,
    provider_request_id   String DEFAULT '',
    litellm_call_id       String DEFAULT '',
    call_type             LowCardinality(String),
    api_key               String,
    key_alias             String,
    team_id               LowCardinality(String),
    team_alias            String,
    organization_id       String,
    user                  String,
    end_user              String,
    model                 LowCardinality(String),
    model_group           LowCardinality(String),
    model_id              String,
    custom_llm_provider   LowCardinality(String),
    api_base              String,
    spend                 Nullable(Float64) DEFAULT NULL,
    prompt_tokens         UInt32,
    completion_tokens     UInt32,
    total_tokens          UInt32,
    cache_read_tokens     UInt32,
    cache_write_tokens    UInt32,
    start_time            DateTime64(3),
    end_time              DateTime64(3),
    completion_start_time Nullable(DateTime64(3)),
    status                LowCardinality(String),
    error_str             String,
    cache_hit             Bool,
    session_id            String,
    trace_id              String,
    span_id               String,
    request_tags          Array(String),
    metadata              String CODEC(ZSTD(3)),
    messages              String CODEC(ZSTD(3)),
    response              String CODEC(ZSTD(3)),
    EngineReceivedMs      UInt64 DEFAULT 0,
    INDEX idx_response_id         response_id         TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_trace_id            trace_id            TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_litellm_call_id     litellm_call_id     TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_request_id          request_id          TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_provider_request_id provider_request_id TYPE bloom_filter(0.001) GRANULARITY 1
)
ENGINE = ReplacingMergeTree(end_time)
PARTITION BY toYYYYMM(start_time)
ORDER BY (team_id, start_time, request_id);
```

資料表會保留列，直到您刪除它們為止。若要讓舊列到期，請加入 TTL，例如 `ALTER TABLE litellm.spend_logs MODIFY TTL toDateTime(start_time) + INTERVAL 365 DAY`。當資料表缺少 proxy 傳送的欄位時，插入會被拒絕，因此請以以上每個欄位建立它。

### 2. 開啟回呼 {#2-turn-on-the-callback}

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["clickhouse"]
```

```shell title=".env"
CLICKHOUSE_URL="https://<user>:<password>@<host>:8443"
CLICKHOUSE_DATABASE="litellm"
```

`callbacks` 會記錄成功與失敗。`success_callback: ["clickhouse"]` 只記錄成功。proxy 透過 ClickHouse 的 HTTP 介面與它通訊，因此 `CLICKHOUSE_URL` 是 `http` 或 `https` URL，其中包含使用者與密碼。列會依每個 worker 緩衝，並批次插入

| 變數 | 預設值 | 意義 |
|---|---|---|
| `CLICKHOUSE_URL` | 無，必填 | ClickHouse HTTP 端點，例如 `https://<user>:<password>@<host>:8443` |
| `CLICKHOUSE_DATABASE` | `litellm` | 保存 `spend_logs` 的資料庫。只能使用字母、數字與 `_` |
| `CLICKHOUSE_BATCH_SIZE` | `10000` | 每次插入的列數。完整批次會在 flush 間隔之前傳送 |
| `CLICKHOUSE_FLUSH_INTERVAL_SECONDS` | `1.0` | 緩衝列 flush 之間的秒數 |
| `CLICKHOUSE_MAX_RETRIES` | `3` | 捨棄正在重試的批次之前，連續失敗插入的次數 |

連續 `CLICKHOUSE_MAX_RETRIES` 次插入失敗後，正在重試的批次會被捨棄，並記錄為 `ClickHouse: dropped <n> rows for spend_logs after <attempts> attempts: <error>`。請留意 proxy 記錄中的該行，因為捨棄不會計入 `litellm_callback_logging_failures_metric`。請求永遠不會因 ClickHouse 錯誤而失敗。

### 一列包含什麼 {#what-a-row-holds}

`request_id`、`call_type`、`model_group`、`status`、`spend` 與 token 計數都與同一請求的 Postgres 支出記錄列相符，而 `key_alias`、`team_id` 與 `team_alias` 會指出發出請求的金鑰與團隊。當成功呼叫的成本未知時，`spend` 為 `NULL`。`error_str` 保存失敗呼叫的錯誤，對於由 proxy 快取提供的答案，`cache_hit` 為 `true`，而 `request_tags` 保存請求的標籤。`metadata` 是以 JSON 字串呈現的請求記錄中繼資料。

`messages` 與 `response` 以 JSON 字串保存請求訊息與模型的答案，即使 Postgres 支出記錄在 `store_prompts_in_spend_logs` 未開啟時會將它們留空。若要讓提示與答案不進入 ClickHouse，請設定 `litellm_settings.turn_off_message_logging: true`，這會將兩者留空，並保留支出與 token 計數。

### 讓支出記錄不進入 Postgres {#keep-spend-logs-out-of-postgres}

若要停止將支出記錄列寫入 Postgres，只將它們保留在 ClickHouse 中，請設定 `disable_spend_logs`

```yaml title="config.yaml"
general_settings:
  disable_spend_logs: true

litellm_settings:
  callbacks: ["clickhouse"]
```

ClickHouse 列仍會落入，金鑰支出、預算，以及 Usage 頁面背後的每日支出資料表仍會更新。Admin UI 的 Logs 頁面讀取 Postgres 支出記錄，因此不會顯示新請求。

## 指標 {#metrics}

使用 `prometheus_metrics_export_mode: otlp` <SinceVersion v="1.116.0" /> 時，每個 proxy worker 會透過 OTLP 推送 `litellm_` 指標，而不是提供 `/metrics`，而帶有 [`clickhouse` exporter](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/exporter/clickhouseexporter) 的 OpenTelemetry Collector 會將它們寫入 ClickHouse。指標與標籤名稱與 [Prometheus 頁面](../proxy/prometheus)上的相同，而[透過 OTLP 推送指標](../proxy/prometheus#push-metrics-over-otlp-instead-of-scraping)完整說明了此模式

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["clickhouse", "prometheus"]
  prometheus_metrics_export_mode: otlp
```

```shell title=".env"
OTEL_EXPORTER_OTLP_ENDPOINT="http://otel-collector:4318"
```

Collector 需要 contrib 發行版，其中附帶 `clickhouse` exporter。此設定會接收 proxy 的推送，並在 `litellm_metrics` 資料庫中建立其資料表，透過原生協定在連接埠 `9000` 上連線到 ClickHouse

```yaml title="otel-collector.yaml"
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318

exporters:
  clickhouse:
    endpoint: tcp://<clickhouse-host>:9000
    database: litellm_metrics
    username: <user>
    password: ${env:CLICKHOUSE_PASSWORD}
    create_schema: true

service:
  pipelines:
    metrics:
      receivers: [otlp]
      exporters: [clickhouse]
```

`litellm_spend_metric` 與 `litellm_total_tokens_metric` 等計數器會落入 `otel_metrics_sum`，延遲會落入 `otel_metrics_histogram`，而 `litellm_remaining_team_budget_metric` 等量測值會落入 `otel_metrics_gauge`。標籤位於 `Attributes` 對應中，每個 worker 的 `service.instance.id` 位於 `ResourceAttributes` 中。計數器與直方圖以增量形式到達，因此一段時間範圍內的 `sum(Value)` 會給出該範圍的總計。量測值由每個看過它的 worker 回報，因此請以 `max` 或每個執行個體的最新值讀取它。

## 查詢範例 {#example-queries}

來自支出記錄的每個團隊每日支出與請求數

```sql
SELECT toDate(start_time) AS day, team_alias, round(sum(spend), 4) AS spend, count() AS requests
FROM litellm.spend_logs FINAL
GROUP BY day, team_alias
ORDER BY day, spend DESC;
```

來自指標的過去一天每個模型的支出

```sql
SELECT Attributes['model'] AS model, round(sum(Value), 4) AS spend
FROM litellm_metrics.otel_metrics_sum
WHERE MetricName = 'litellm_spend_metric' AND TimeUnix > now() - INTERVAL 1 DAY
GROUP BY model
ORDER BY spend DESC;
```

`FINAL` 會將每個請求只計算一次，即使在 ClickHouse 合併共用團隊、開始時間與請求 id 的列之前也是如此；否則 `ReplacingMergeTree` 只會在背景中進行合併。
