---
title: 預算重設時間與時區
description: 選擇 LiteLLM 預算重設的時間，讓重設與您所在時區的行事曆日、週、月以及您指定的時刻對齊，並調整重設工作。
---

# 預算重設時間與時區 {#budget-reset-times-and-timezones}

<SinceVersion v="1.67.7" />

設有 `budget_duration` 的預算會在行事曆邊界重設，而不是從建立當下開始計數。`1d` 每天重設，`7d` 每週一重設，`30d` 每月 1 日重設，預設為 UTC 午夜。`litellm_settings.timezone` <SinceVersion v="1.82.0" /> 會把這些邊界移到您的時區，`litellm_settings.budget_reset_time` <SinceVersion v="1.95.0" /> 則會把重設從午夜移到一天中的另一個時刻。這兩項設定適用於整個 proxy，涵蓋所有依行事曆重設的預算。

背景重設工作會執行這些重設。它約每 10 分鐘執行一次，找出所有 `budget_reset_at` 已過的預算，將其花費歸零，並排定下一次重設。

## 運作方式 {#how-budget-resets-work}

```mermaid
flowchart LR
  accTitle: LiteLLM 如何排程並執行預算重設
  accDescr: 當預算取得 budget_duration 時，LiteLLM 會把 budget_reset_at 設為已設定時區內、已設定重設時刻的下一個行事曆邊界。重設工作約每 10 分鐘執行一次。當它發現 budget_reset_at 已過，就會重設花費，並把 budget_reset_at 移到下一個邊界。否則就等待下一次執行。
  SET["budget_duration<br/>已設定"] --> AT["budget_reset_at =<br/>時區內的下一個邊界，<br/>在重設時刻"]
  AT --> JOB{"重設工作執行：<br/>budget_reset_at<br/>是否已過？"}
  JOB -->|否| WAIT["等待約<br/>10 分鐘"]
  WAIT --> JOB
  JOB -->|是| RESET["花費歸零，<br/>或超支遞轉"]
  RESET --> NEXT["budget_reset_at 移至<br/>下一個邊界"]
  NEXT --> JOB
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會在您設定或變更 `budget_duration` 時，依據當下生效的時區與重設時刻計算 `budget_reset_at`，並在每次重設後再次計算。用完的預算會維持封鎖，直到重設工作在 `budget_reset_at` 之後執行，因此使用預設設定時，重設可能落在邊界之後最多約 10 分鐘。AI 工具預算與客戶管理 `budget_limits` 期間不會等待重設工作，而是在邊界後的第一個請求時遞轉。開啟[預算遞轉](./budget_rollover.md)後，重設會把超支帶入下一個期間，而不是將花費歸零。[`budget_limits`](./budget_windows.md) 清單中的每個期間都遵循相同規則，各自有自己的 `reset_at`。

## 適用時機 {#when-to-use-it}

當您的預算應該遵循自己的行事曆時，請設定 `timezone`，這樣紐約的團隊就能在當地午夜取得新的每日額度，而不是在前一天晚上 19:00 或 20:00。請設定 `budget_reset_time`，讓重設對齊午夜以外的時刻，例如工作日的開始時間，這樣夜間用完的每日上限會在大家 09:00 就座時恢復；也可以對齊上游提供者的計費截止時間，讓 LiteLLM 的每月花費與帳單相符。當預算必須在比 10 分鐘更接近邊界的時間重新開啟，或有非常多預算在同一時刻重設時，請調整重設工作。

這兩項設定都適用於整個 proxy，因此一個 proxy 無法讓一個團隊在一個時區重設、另一個團隊在另一個時區重設。如果您需要的期間是從每位呼叫者的第一個請求開始，而不是從行事曆邊界開始，[依模型預算](./per_model_budgets.md)會改為從第一個請求起算期間。若要在下一次重設前給某人一些額度，請使用[暫時提高預算](./temporary_budget_increase.md)，而不是移動重設時間。

## 支援的範圍 {#supported-scopes}

| 範圍 | 支援 | 設定方式 |
| --- | --- | --- |
| 整個 proxy | 是 | 在 `litellm_settings.max_budget` 旁邊設定 `litellm_settings.budget_duration`。 |
| 組織 | 是 | 在 `/organization/new` 或 `/organization/update` 上設定 `budget_duration`。 |
| 團隊 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `budget_duration`，並設定其 `budget_limits` 中的每個期間。 |
| 團隊成員 | 是 | 在團隊上設定 `team_member_budget_duration`，或在 `/team/member_add` 或 `/team/member_update` 上設定 `budget_duration`。 |
| 專案 | 是 | 在 `/project/new` 或 `/project/update` 上設定 `budget_duration`。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `budget_duration`，並設定其 `budget_limits` 中的每個期間。金鑰上的依模型預算從第一個請求起算期間，並忽略這兩項設定。 |
| 內部使用者 | 是 | 在 `/user/new` 或 `/user/update` 上設定 `budget_duration`、`litellm_settings.internal_user_budget_duration`，並設定其 `budget_limits` 中的每個期間。 |
| 客戶 | 是 | 在 `/customer/new` 上，或在以其 `budget_id` 指名的預算列上，或在客戶管理預算上設定 `budget_duration`，包含其 `budget_limits` 期間。 |
| 標籤 | 是 | 在 `/tag/new` 或 `/tag/update` 上設定 `budget_duration`。`litellm_settings.tag_budget_config` 中的標籤預算從第一個請求起算期間，並忽略這兩項設定。 |
| 模型存取群組 | 是 | 在 `PUT /access_group/{access_group}/budget` 上設定 `budget_duration`。 |
| AI 工具 | 是 | 在 `PUT /team/{team_id}/ai_tool_budgets` 上設定 `1d`、`7d` 或 `30d` 的 `budget_duration`。期間會在邊界後的第一個請求時遞轉，而不是透過重設工作。 |
| 代理程式工作階段 | 否 | `max_budget_per_session` 沒有 `budget_duration`。其計數器會在工作階段首次花費後 `LITELLM_MAX_BUDGET_PER_SESSION_TTL` 秒到期，預設為 3600 秒。 |

## 使用方式 {#how-to-use-it}

### 選擇期間 {#duration-formats}

`budget_duration` 是一個整數加上單位，`s` 代表秒，`m` 代表分鐘，`h` 代表小時，`d` 代表天，`w` 代表週，`mo` 代表月。`hourly`、`daily`、`weekly` 與 `monthly` 也適用，分別代表 `1h`、`24h`、`7d` 與 `30d`。下表顯示每種期間的重設時間，全程使用已設定的時區。

| `budget_duration` | 重設時間 | 是否遵循 `budget_reset_time` |
| --- | --- | --- |
| `1d` | 每天 | 是 |
| `24h`、`daily` 以及其他以小時表示的整天數，例如 `48h` | 在午夜，每 1 天或每 N/24 天 | 否，一律為午夜 |
| `7d`、`1w`、`weekly` | 每週一 | 是 |
| `30d`、`1mo`、`monthly` | 每月 1 日 | 是 |
| `12mo` | 每年 1 月 1 日 | 是 |
| 其他天數或週數，例如 `2d`、`14d` 或 `2w` | 自預算設定或上次重設當日開始起算，經過該天數後 | 是 |
| 其他小時數，例如 `1h`、`6h` 或 `hourly` | 每 N 小時，第一個期間與午夜對齊 | 否 |
| 分鐘數，例如 `30m` | 每 N 分鐘，第一個期間與整點對齊 | 否 |
| 秒數，例如 `10s` | 每 N 秒，第一個期間與每分鐘的開始對齊 | 否 |

`1mo` 與 `12mo` 以外的月數，例如 `2mo`，以及為零的期間都會遭到拒絕。沒有 `budget_duration` 的預算永不重設。

### 設定時區 {#configuring-the-timezone}

<SinceVersion v="1.82.0" />

請在 `config.yaml` 中設定所有預算重設的時區。若未設定，重設會遵循 UTC。

```yaml title="config.yaml"
litellm_settings:
  max_budget: 100
  budget_duration: 30d
  timezone: "US/Eastern"
```

使用此設定時，整個 proxy 的預算以及所有其他每月預算，都會在每月 1 日的東部時間午夜重設。變更時區後請重新啟動 proxy。預算會保留既有的 `budget_reset_at`，並從下一次重設起改用新時區。

### 設定重設時刻 {#configuring-the-reset-time-of-day}

<SinceVersion v="1.95.0" />

日、週與月預算預設會在午夜重設。請將 `budget_reset_time` 設定為實際時鐘時間（在已設定的 `timezone` 中），讓重設改為落在該時間。

```yaml title="config.yaml"
litellm_settings:
  max_budget: 100
  budget_duration: 1d
  timezone: "US/Eastern"
  budget_reset_time: "09:00"
```

使用此設定時，`1d` 預算會在每天東部時間 09:00 重設，`7d` 預算在週一 09:00 重設，`30d` 預算在每月 1 日 09:00 重設。此值為 24 小時制的 `"HH:MM"` 或 `"HH:MM:SS"` 字串，請加上引號，因為 YAML 會把 `12:00` 或 `17:30` 這類未加引號的值讀成數字。格式錯誤的值會讓 proxy 在啟動時停止，而不是悄悄回退到午夜，因此拼字錯誤會立即顯示。以小時、分鐘或秒表示的期間會忽略 `budget_reset_time`，包含 `24h` 與 `daily`，因此若每日預算應在此時刻重設，請使用 `1d`。

重設會遵循已設定時區的日光節約時間。落在時鐘撥快時被跳過的那一小時內的重設時刻，會延後一小時；在時鐘撥慢時出現兩次的重設時刻，則使用第一次出現的時間。

### 支援的時區 {#supported-timezones}

任何 [IANA 時區名稱](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)都適用，透過 Python 的 `zoneinfo` 模組讀取。以下是常見的時區。

| 時區 | 說明 |
| --- | --- |
| `UTC` | 世界協調時間 |
| `US/Eastern` | 東部時間 |
| `US/Pacific` | 太平洋時間 |
| `Europe/London` | 英國時間 |
| `Asia/Kolkata` | 印度標準時間（IST） |
| `Asia/Bangkok` | 中南半島時間（ICT） |
| `Asia/Tokyo` | 日本標準時間 |
| `Australia/Sydney` | 澳洲東部時間 |

### 調整重設工作 {#reset-job}

每個 proxy 執行個體會在啟動時排定重設工作，間隔固定在 `general_settings.proxy_budget_rescheduler_min_time` 至 `general_settings.proxy_budget_rescheduler_max_time` 秒之間。預設值為 597 與 605，兩者之間的隨機差距至多 30 秒。`PROXY_BUDGET_RESCHEDULER_MIN_TIME` 與 `PROXY_BUDGET_RESCHEDULER_MAX_TIME` 環境變數會變更預設值，而 `general_settings` 的值優先於環境變數。此設定每分鐘檢查一次到期的重設。

```yaml title="config.yaml"
general_settings:
  proxy_budget_rescheduler_min_time: 60
  proxy_budget_rescheduler_max_time: 60
```

較短的間隔能讓預算在更接近邊界的時間重新開啟，但每次執行都會增加資料庫讀取。已設定 Redis 時，每次執行由一個執行個體取得租約並執行掃描；未設定 Redis 時，每個執行個體都會掃描。每次執行會依序重設金鑰、內部使用者（包含整個 proxy 的預算）、團隊，接著重設預算列以及使用這些預算列的組織、專案、標籤、模型存取群組、團隊成員與客戶，最後重設 `budget_limits` 期間。每次讀取 `RESET_BUDGET_JOB_BATCH_SIZE` 列，預設為 500 列。針對金鑰、使用者、團隊與預算列，每類各在 `RESET_BUDGET_JOB_MAX_CHUNKS_PER_RUN` 個批次後停止，預設為 100 個批次，剩餘部分留待下一次執行。

`general_settings.disable_reset_budget: true` 會停止該執行個體上的重設工作。此後除非另一個執行個體執行重設工作，否則預算永不重設。重設工作需要資料庫，因此沒有資料庫的 proxy 永不重設預算。

### 檢查下一次重設 {#check-the-next-reset}

`/key/info`、`/team/info` 與 `/user/info` 會回傳 `budget_reset_at`，也就是目前期間結束的 UTC 時間。`budget_limits` 清單中的每個期間各有自己的 `reset_at`。

```bash
curl 'http://0.0.0.0:4000/key/info?key=sk-...' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## 限制 {#limits}

當 LiteLLM 無法識別 `timezone` 名稱時，會在不報錯的情況下回退到 UTC，因此設定新的時區後，請檢查 `budget_reset_at`。

[依模型預算](./per_model_budgets.md)、[提供者預算](./provider_budget_routing.md)以及 `tag_budget_config` 中的標籤預算，都是從第一個請求開始起算期間，並持續完整的期間，因此這兩項設定不會改變它們的重設時間。

`/budget/new` 與 `/customer/new` 接受您自行指定的 `budget_reset_at`，作為第一次重設的時間。此後的每次重設都遵循上述行事曆規則。

## 相關內容 {#related}

[預算與花費上限](./budgets.md)列出所有接受 `budget_duration` 的範圍，[多個預算期間](./budget_windows.md)說明單一物件上的多個期間，[預算遞轉](./budget_rollover.md)說明重設時會帶入下一個期間的內容，而[設定參考](./config_settings.md)則列出 `budget_reset_time` 與重設工作的設定。
