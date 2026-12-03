---
title: Fail-closed 預算強制執行
description: 當有預算的請求其支出無法對照 Redis 或資料庫驗證時，以 503 拒絕，讓預算在中斷期間仍維持硬性上限。
---

# Fail-closed 預算強制執行 {#fail-closed-budget-enforcement}

<SinceVersion v="1.90.0" />

預算檢查會從 Redis 中每個 worker 與複本共用的計數器讀取目前支出，資料庫則在背景追趕。當 Redis 從較舊的快照重新啟動或無法連線時，該計數器讀到的數值可能低於實際支出。預設情況下，LiteLLM 仍會放行請求，改用每個 worker 記憶體中持有的支出作為備援；這能讓流量持續流動，但可能讓預算超支。`general_settings.fail_closed_budget_enforcement: true` 會讓每個有預算的請求同時對照資料庫檢查支出，當支出既無法對照 Redis、也無法對照資料庫驗證時，會以 503 拒絕請求。

LiteLLM 也會在呼叫提供者之前，先為每個請求預留其預估費用，以對抗其預算，因此一波並行請求無法全部通過一個只有其中部分請求才符合的預算。無論是否開啟此設定，預留預設都是開啟的。此設定會讓它變得嚴格，因此預估費用不符剩餘預算的請求會預先遭到拒絕 <SinceVersion v="1.101.0" />，無法寫入的預留會以 503 拒絕請求 <SinceVersion v="1.95.0" />。

## 運作方式 {#how-it-works}

```mermaid
flowchart TD
  accTitle: 開啟 fail-closed 強制執行時的預算准入
  accDescr: LiteLLM 會讀取支出計數器。已超過上限的請求會以 budget_exceeded 拒絕。否則會從資料庫讀取已記錄的支出，每個 worker 快取 5 秒。若 Redis 與資料庫皆未驗證支出，請求會以 503 拒絕。若兩者中較高者已達或超過上限，會以 budget_exceeded 拒絕。接著預留預估費用。預留寫入失敗會回傳 503，預估值超過剩餘預算會回傳 budget_exceeded，預留成功則可讓請求到達提供者。
  REQ["有預算的請求"] --> READ["讀取<br/>支出計數器"]
  READ --> CAP1{"已達或超過<br/>上限？"}
  CAP1 -->|是| OVER["以<br/>budget_exceeded 拒絕"]
  CAP1 -->|否| DB["從資料庫讀取已記錄的支出<br/>（每個 worker 快取 5 秒）"]
  DB --> VER{"Redis 或資料庫<br/>是否已驗證？"}
  VER -->|否| DOWN["以 503 拒絕"]
  VER -->|是| CAP2{"兩者中較高者<br/>是否已達或超過上限？"}
  CAP2 -->|是| OVER
  CAP2 -->|否| HOLD{"預留<br/>預估費用"}
  HOLD -->|寫入失敗| DOWN
  HOLD -->|預估值超過<br/>剩餘預算| OVER
  HOLD -->|已預留| CALL["呼叫提供者"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

關閉此設定時，LiteLLM 只有在計數器遺失、讀到的數值低於 LiteLLM 已為該預算快取的支出，或是針對 `budget_limits` 週期時，才會讀取資料庫，因此健康的流量不會碰到資料庫。只有此 worker 記憶體中持有的支出會受到信任，無法寫入的預留會遭到略過，預估值大於剩餘額度的請求會獲准放行，且其預留會縮減為剩餘額度。最後這個請求仍可能稍微超過上限，因為其實際費用可能超過已預留的部分。

## 適用時機 {#when-to-use-it}

當預算屬於硬性支出上限時，請開啟它，例如客戶的預付額度、財務要求團隊遵守的上限，或您據以計費的預算。它也適用於 Redis 在沒有持久化下重新啟動或容錯移轉的部署，因為計數器若以空白或舊快照恢復，在資料庫追趕上來之前都會低報支出。兩種情況下，中斷期間短暫出現一波 503，都比無法收回的支出便宜。

當維持上線比精確的上限更重要時，請保持關閉。預設模式已會在計數器讀到的數值低於 LiteLLM 已知支出時重新檢查資料庫，這能在每次請求都讀取資料庫的情況下，捕捉常見的計數器過期情形。若要在 Redis 中斷期間限制輸送量而非支出，請改用 [`fail_closed_rate_limit_enforcement`](./rate_limits.md#hard-rate-limit-enforcement-fail-closed)。

## 支援的範圍 {#supported-scopes}

標示為「是」的每個範圍在呼叫前也會預留費用，AI 工具與客戶管理的 `max_budget` 除外；請參閱[預算預留](./budget_reservation.md#supported-scopes)。

| 範圍 | 是否支援 | 如何設定 |
| --- | --- | --- |
| 整體代理 | 否 | 代理範圍的支出是從其專屬資料庫列中，透過此設定不會改變的獨立路徑讀取。 |
| 組織 | 是 | `general_settings.fail_closed_budget_enforcement: true`。 |
| 團隊 | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 週期。 |
| 團隊成員 | 是 | `general_settings.fail_closed_budget_enforcement: true`。具有團隊成員預算但沒有成員列的成員會收到 403 拒絕，直到團隊管理員以 `/team/member_add` 將其加入。 |
| 專案 | 是 | `general_settings.fail_closed_budget_enforcement: true`。 |
| 虛擬金鑰 | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 週期。 |
| 內部使用者 | 是 | `general_settings.fail_closed_budget_enforcement: true`。涵蓋 `max_budget` 與 `budget_limits` 週期。 |
| 客戶 | 是 | `general_settings.fail_closed_budget_enforcement: true`。舊版終端使用者預算會對照客戶的資料庫列檢查。客戶管理預算週期在支出無法讀取時一律以 503 拒絕，無論是否開啟此設定。 |
| 標籤 | 是 | `general_settings.fail_closed_budget_enforcement: true`。支出會對照標籤的已記錄支出檢查，該支出會隨標籤本身一起讀取，因此只有預留失敗時才會回傳 503。 |
| 模型存取群組 | 是 | `general_settings.fail_closed_budget_enforcement: true`。與標籤相同。 |
| AI 工具 | 是 | `general_settings.fail_closed_budget_enforcement: true`。支出會對照 AI 工具預算列檢查，但不會預留任何費用，因此並行請求仍可能超支。 |
| 代理程式工作階段 | 否 | 工作階段支出位於其專屬計數器中，此設定不會讀取它。 |

## 使用方式 {#how-to-use-it}

### 開啟設定 {#turn-it-on}

```yaml title="config.yaml"
general_settings:
  fail_closed_budget_enforcement: true
```

請保持預算預留開啟，這是預設值。`general_settings.disable_budget_reservation: true` 會關閉預留，此時即使開啟 fail-closed 強制執行，並行請求仍可能通過一個只有其中部分請求才符合的預算，因為每個請求只會對照已記錄的支出檢查。

### 呼叫端會收到什麼 {#what-callers-get}

支出無法驗證，或預留無法寫入的請求，會回傳 HTTP 503，其 `error.message` 中帶有 `Budget enforcement unavailable`。支出無法讀取的客戶管理預算週期則會回傳 503，訊息改為 `Customer budget window spend is unavailable.`。請將兩者視為其他任何 503，一旦 Redis 或資料庫恢復，請以退避方式重試。不帶預算的請求絕不會以這種方式遭到拒絕。

預估費用不符剩餘預算的請求，會回傳一般的 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)，預設為 422，訊息中會加上預估值：

```text
Budget has been exceeded! Team=team-research Current cost: 9.5, Estimated request cost: 1.0, Max budget: 10.0
```

預估值會計入請求的輸入，加上其 `max_tokens` 或 `max_completion_tokens`，上限為模型的輸出上限。兩者皆未設定的請求，會以 16,384 個輸出 token 估算，或以模型的輸出上限估算（取較低者）。請在接近上限的金鑰所發出的請求上設定 `max_tokens`，讓預估值反映請求實際可能花費的金額。

### 效能 {#performance}

當計數器讀到的數值低於上限時，此設定會為請求所屬的每個預算，最多增加一次資料庫讀取。LiteLLM 會在 worker 中將每次讀取快取 5 秒，因此額外負載至多是每個預算、每個 worker 每 5 秒一次讀取，而非每個請求一次。已超過上限的請求會直接遭到拒絕，不會進行讀取。沒有 Redis 時，每個 worker 都依賴這些資料庫讀取；資料庫無法連線期間，每個低於上限的有預算請求都會回傳 503。

## 限制 {#limits}

代理範圍的 `litellm_settings.max_budget`、[逐模型預算](./per_model_budgets.md)與代理程式工作階段預算，各自以自己的路徑追蹤支出，此設定不會改變它們的讀取方式。

有些請求絕不會預留。模型定價無法估算的路由（例如某些圖片與音訊路由），只會對照已記錄的支出檢查。`POST /batches` 請求指定的是輸入檔案而非其提示詞，因此 LiteLLM 無法在提交時為整個批次定價，會在批次完成時記錄其費用。請參閱[批次請求](./budget_reservation.md#batch-requests)。

## 相關內容 {#related}

請參閱[預算超支錯誤](./budget_exceeded_errors.md)，了解遭到拒絕的請求會收到什麼錯誤；參閱[預算預留](./budget_reservation.md)，了解預留如何估算費用；參閱[預算與支出上限](./budgets.md)，了解請求會對照檢查哪些範圍。
