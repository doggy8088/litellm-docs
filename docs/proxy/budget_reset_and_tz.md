---
title: 預算重設時間與時區
description: LiteLLM 何時重設每個 budget_duration，在您時區的日曆日、週與月於您挑選的時刻，以及重設工作如何執行。
---

# 預算重設時間與時區 {#budget-reset-times-and-timezones}

<SinceVersion v="1.67.7" />

具有 `budget_duration` 的預算在日曆邊界重設，因此 `1d` 每天重設，`7d` 每週一重設，`30d` 在每月 1 日重設，預設為 UTC 午夜。proxy 管理員以 `litellm_settings.timezone` 與 `litellm_settings.budget_reset_time` 為 proxy 上的每個預算移動那些邊界。

## 運作方式 {#how-budget-resets-work}

當 `budget_duration` 被設定或變更時，LiteLLM 使用當時生效的時區與重設時間，將 `budget_reset_at` 設定為下一個邊界。背景重設工作大約每 10 分鐘檢查到期的預算。當它找到過去的 `budget_reset_at` 時，它將該預算的支出設回 0，或以[預算結轉](./budget_rollover.md)結轉超支，並將 `budget_reset_at` 移到下一個邊界。因此耗盡的預算在其邊界後最多約 10 分鐘再次開啟。沒有 `budget_duration` 的預算永遠不會重設。`/key/info`、`/team/info` 與 `/user/info` 以 UTC 回傳 `budget_reset_at`。

| 設定 | 設定位置 | 作用 |
| --- | --- | --- |
| `timezone` | `litellm_settings` | 每個重設邊界的時區。預設 `UTC` |
| `budget_reset_time` <SinceVersion v="1.95.0" /> | `litellm_settings` | 加引號的 `"HH:MM"` 或 `"HH:MM:SS"` 牆鐘時間，日、週與月重設落在該時間。預設午夜 |
| `proxy_budget_rescheduler_min_time`、`proxy_budget_rescheduler_max_time` | `general_settings`，優先於 `PROXY_BUDGET_RESCHEDULER_MIN_TIME` 與 `PROXY_BUDGET_RESCHEDULER_MAX_TIME` 環境變數 | 重設工作執行之間的秒數。預設 597 與 605 |
| `disable_reset_budget` | `general_settings` | `true` 在該執行個體上停止重設工作 |
| `RESET_BUDGET_JOB_BATCH_SIZE`、`RESET_BUDGET_JOB_MAX_CHUNKS_PER_RUN` | 環境變數 | 每批讀取的列數，預設 500，以及金鑰、使用者、團隊與預算列每次執行的批數，預設 100 |

使用此設定，`1d` 預算在東部時間 09:00 重設，`7d` 預算在週一 09:00 重設，`30d` 預算在 1 日 09:00 重設，重設工作每分鐘執行。

```yaml title="config.yaml"
litellm_settings:
  timezone: "US/Eastern"
  budget_reset_time: "09:00"
general_settings:
  proxy_budget_rescheduler_min_time: 60
  proxy_budget_rescheduler_max_time: 60
```

### 持續時間格式 {#duration-formats}

| `budget_duration` | 重設 | 遵循 `budget_reset_time` |
| --- | --- | --- |
| `1d` | 每天 | 是 |
| `24h`、`daily` 與其他以小時表示的整天，例如 `48h` | 在午夜，每 1 或 N/24 天 | 否 |
| `7d`、`1w`、`weekly` | 每週一 | 是 |
| `30d`、`1mo`、`monthly` | 每月 1 日 | 是 |
| `12mo` <SinceVersion v="1.111.0" /> | 1 月 1 日 | 是 |
| 其他天或週，例如 `2d`、`14d` 或 `2w` | 在預算被設定或上次重設之日開始後那麼多天 | 是 |
| 其他小時，例如 `1h`、`6h` 或 `hourly` | 每 N 小時，從午夜計算 | 否 |
| 分鐘或秒，例如 `30m` 或 `10s` | 每 N 分鐘或秒，從小時或分鐘開始計算 | 否 |

其他月份數例如 `2mo`、零持續時間與 LiteLLM 無法解析的值會被拒絕。

### 設定時區 {#configuring-the-timezone}

沒有 `timezone` 時，每個邊界都在 UTC。重設工作在 proxy 啟動時讀取設定，因此變更後重新啟動 proxy。預算保留它們已有的 `budget_reset_at`，並從下次重設使用新時區。

### 設定重設時刻 {#configuring-the-reset-time-of-day}

將 `budget_reset_time` 加引號，因為 YAML 將未加引號的值例如 `12:00` 讀為數字。格式錯誤的值在啟動時停止 proxy，而不是退回午夜。以小時、分鐘或秒寫的持續時間忽略它，包括 `24h` 與 `daily`，因此對於應在此時間重設的每日預算請使用 `1d`。重設遵循日光節約時間，因此跳過小時中的重設時間會延後該小時，重複小時中的重設時間使用其第一次出現。

### 支援的時區 {#supported-timezones}

任何 [IANA 時區名稱](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) 都有效 <SinceVersion v="1.82.0" />，透過 Python 的 `zoneinfo` 讀取，例如 `UTC`、`US/Eastern`、`US/Pacific`、`Europe/London`、`Asia/Kolkata`、`Asia/Bangkok`、`Asia/Tokyo` 或 `Australia/Sydney`。LiteLLM 無法辨識的名稱會在沒有錯誤的情況下退回 UTC，因此設定後請檢查 `budget_reset_at`。

### 重設工作 {#reset-job}

每個執行個體在啟動時排程工作，間隔固定在兩個重新排程設定之間，隨機分散最多 30 秒。較短的間隔使預算更接近其邊界重新開啟，並在每次執行增加資料庫讀取。設定 Redis 時，一個執行個體取得租約並執行每次的掃描，沒有 Redis 時每個執行個體都掃描。一次執行重設金鑰、內部使用者（包括整個 proxy 預算）、團隊，然後是其上有組織、專案、標籤、模型存取群組、團隊成員與客戶的預算列，最後是 `budget_limits` 視窗。剩餘的列等待下次執行。工作需要資料庫，因此沒有資料庫的 proxy 永遠不會重設預算。

## 支援的範圍 {#supported-scopes}

### 重設預算 {#reset-budgets}

這些規則涵蓋每個接受 `budget_duration` 的範圍，即透過 `litellm_settings.budget_duration` 的整個 proxy、組織、團隊、團隊成員、專案、金鑰、內部使用者、客戶、標籤、模型存取群組，以及 [`budget_limits`](./budget_windows.md) 中的每個視窗。每個[範圍頁面](./budgets.md#choose-a-budget-scope)顯示在哪裡設定，[預設預算](./default_budgets.md)可以填入它。[每模型預算](./per_model_budgets.md)、[提供者預算](./provider_budget_routing.md)與 `tag_budget_config` 從其第一個請求計算每個視窗，因此兩個設定都不適用於它們。代理程式工作階段預算沒有 `budget_duration`。

## 限制 {#limits}

`/budget/new` 接受您自己的 `budget_reset_at` 作為列的第一次重設，之後每次重設都遵循上述規則。
