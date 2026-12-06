# 預算重設時間與時區 {#budget-reset-times-and-timezones}

LiteLLM 支援可預期的預算重設時間，與自然的行事曆邊界對齊。

## 預算重設的運作方式 {#how-budget-resets-work}

預設情況下，所有預算都會在已設定時區的午夜（00:00:00）重設，常見的期間有特殊處理。重設落在一日中的哪個時刻，可以透過 `budget_reset_time` 設定（請參閱下方的[設定重設時刻](#configuring-the-reset-time-of-day)）；下表顯示預設的午夜行為。

| 期間 | 重設行為 |
| --- | --- |
| 每日（24h/1d） | 每天午夜重設 |
| 每週（7d） | 每週一午夜重設 |
| 每月（30d） | 每月 1 日午夜重設 |

短於一天的期間（例如 `1h`、`30m`、`10s`）會從目前時間起依其間隔向前遞轉，因此一日中的時刻對它們並不適用。

## 設定時區 {#configuring-the-timezone}

請在設定檔中指定所有預算重設的時區：

```yaml
litellm_settings:
  max_budget: 100 # (float) sets max budget as $100 USD
  budget_duration: 30d # (number)(s/m/h/d)
  timezone: "US/Eastern" # Any valid timezone string
```

如此可確保所有預算重設都發生在您指定時區的午夜，而不是 UTC。若未指定時區，預設會使用 UTC。

## 設定重設時刻 {#configuring-the-reset-time-of-day}

<SinceVersion v="1.95.0" />

日、週與月預算預設會在午夜重設。請設定 `budget_reset_time`，選擇重設應落在哪個實際時鐘時間（以已設定的 `timezone` 為準），例如讓預算遞轉對齊營業日的開始，或上游提供者的計費邊界：

```yaml
litellm_settings:
  max_budget: 100 # (float) sets max budget as $100 USD
  budget_duration: 1d # (number)(s/m/h/d)
  timezone: "US/Eastern" # Any valid timezone string
  budget_reset_time: "09:00" # (string) "HH:MM" or "HH:MM:SS", 24-hour clock
```

使用上述設定時，每日預算會在每天東部時間 09:00 重設，每週預算在週一 09:00 重設，每月預算在每月 1 日 09:00 重設。此值接受 24 小時制的 `"HH:MM"` 或 `"HH:MM:SS"` 字串，且必須加上引號。若省略此值，重設會維持在午夜。格式錯誤的值會在啟動時讓設定載入失敗，而不是悄悄回退到午夜，因此拼字錯誤會立即顯示，而不會悄悄改變預算重設的時間。短於一天的期間會忽略 `budget_reset_time`，因為一日中的時刻對它們沒有意義。

## 支援的時區 {#supported-timezones}

任何有效的 [IANA 時區字串](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)都受支援（由 Python 的 `zoneinfo` 模組提供）。日光節約時間轉換會自動處理。

**常見的時區值：**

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
