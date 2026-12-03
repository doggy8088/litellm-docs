---
title: 節流超支金鑰
description: 讓超支的虛擬金鑰以其 TPM 與 RPM 上限的一小部分繼續提供服務，而不是直接拒絕，讓工作負載變慢而非停擺。
---

# 節流超支金鑰 {#throttle-over-budget-keys}

<SinceVersion v="1.93.0" />

金鑰達到 `max_budget` 時，通常會收到 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)，直到預算重設或有人提高預算為止。開啟節流後，金鑰在預算用完後仍會繼續提供服務，但只能使用其 TPM 與 RPM 上限的一小部分，因此其背後的工作負載會變慢而非停擺。

兩項設定會搭配運作。金鑰上的 `throttle_on_budget_exceeded: true` 表示該金鑰加入節流，且只有代理管理員才能開啟。`litellm_settings.budget_exceeded_throttle_percentage` 是超支金鑰保留的 `tpm_limit` 與 `rpm_limit` 比例，大於 0 且至多為 1。金鑰受到節流期間，支出仍會繼續計入，因此金鑰可能在預算週期結束時超出 `max_budget`。

## 運作方式 {#how-it-works}

```mermaid
flowchart TD
  accTitle: LiteLLM 如何決定要節流還是拒絕超支金鑰
  accDescr: 金鑰支出低於預算上限時，以正常上限提供服務。金鑰支出達到或超過預算上限時，只有在已加入節流、已設定有效的全域百分比，且金鑰具有 TPM 或 RPM 上限時才會節流，否則予以拒絕。請求所屬的其他所有預算仍會檢查，也可能拒絕請求。
  REQ["帶有金鑰的請求"] --> OVER{"金鑰支出達到或超過<br/>其 max_budget？"}
  OVER -->|否| NORMAL["正常 TPM 與 RPM"]
  OVER -->|是| OPT{"金鑰上的 throttle_on_budget_exceeded<br/>是否開啟？"}
  OPT -->|否| REJECT["以<br/>budget_exceeded 拒絕"]
  OPT -->|是| PCT{"百分比已設定，<br/>大於 0 且至多為 1？"}
  PCT -->|否| REJECT
  PCT -->|是| LIM{"金鑰具有 TPM<br/>或 RPM 上限？"}
  LIM -->|否| REJECT
  LIM -->|是| SLOW["TPM 與 RPM 按百分比縮放，至少為 1"]
  NORMAL --> OTHER{"其他預算<br/>是否用完？"}
  SLOW --> OTHER
  OTHER -->|是| REJECT
  OTHER -->|否| CALL["呼叫提供者"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會在驗證每個請求時做出這項決定。低於上限時一切不變，因此節流絕不會在金鑰預算用完前拖慢它。超過上限後，金鑰的上限會針對該次請求，依金鑰上儲存的值進行縮放，因此重複請求不會讓縮減效果累加。縮放後若會向下取整為 0，則改為 1。團隊、組織、使用者以及請求所屬的其他所有預算都會照常檢查，其中任何一項用完仍會拒絕請求。

## 適用時機 {#when-to-use-it}

對於預算每月用完時寧願降級也不願中斷的金鑰，請開啟節流。面對客戶的支援聊天機器人可以在正常速率的 10% 下繼續回覆，直到有人核准更多預算；若直接停止，功能就會離線。共用的程式設計助理金鑰可以在月底放慢速度，而不是讓整個團隊在任務進行到一半時被鎖在門外。節流也能爭取時間回應[預算警示](./budget_alerts.md)，因為擁有者可以在流量仍緩慢通過時得知超支情形。

預算屬於真正的支出上限時，請保持關閉，例如客戶的預付額度或財務要求您遵守的上限，因為受到節流的金鑰仍會繼續花費，超出 `max_budget`。若要暫時給某個金鑰更多空間，請使用[臨時提高預算](./temporary_budget_increase.md)。若要在逐模型上限用完後把金鑰移往較便宜的模型，請使用[預算備援](./budget_fallbacks.md)。若要讓金鑰在任何時候都放慢速度，請在金鑰上設定[速率限制](./rate_limits.md#set-rate-limits)。

## 支援的範圍 {#supported-scopes}

| 範圍 | 是否支援 | 如何設定 |
| --- | --- | --- |
| 整體代理 | 否 | 代理範圍的 `max_budget` 用完後仍會拒絕每個請求。 |
| 組織 | 否 | 組織預算超支時會拒絕請求，即使金鑰本身受到節流。 |
| 團隊 | 否 | 團隊預算超支時會拒絕請求。團隊速率限制絕不會縮放。 |
| 團隊成員 | 否 | 成員在團隊內的預算超支時會遭到拒絕。 |
| 專案 | 否 | 專案預算超支時會拒絕請求。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `throttle_on_budget_exceeded: true`，再加上 `litellm_settings.budget_exceeded_throttle_percentage`。僅涵蓋金鑰本身的 `max_budget`。金鑰上的 `budget_limits` 週期或逐模型預算仍會拒絕請求。 |
| 內部使用者 | 否 | 使用者個人預算超支時會遭到拒絕。 |
| 客戶 | 否 | 客戶預算超支時會遭到拒絕。 |
| 標籤 | 否 | 標籤預算超支時會拒絕請求。 |
| 模型存取群組 | 否 | 模型存取群組預算超支時會拒絕請求。 |
| AI 工具 | 否 | AI 工具預算超支時會拒絕請求。 |
| 代理程式工作階段 | 否 | 工作階段超過 `max_budget_per_session` 時會回傳其專屬的 429。 |

## 使用方式 {#how-to-use-it}

### 設定百分比 {#set-the-percentage}

百分比是單一的代理範圍值，適用於每個加入節流的金鑰。請在 `litellm_settings` 下設定：

```yaml title="config.yaml"
litellm_settings:
  budget_exceeded_throttle_percentage: 0.1
```

設定為 `0.1` 時，`rpm_limit: 600` 且 `tpm_limit: 200000` 的超支金鑰，每分鐘可保留 60 個請求與 20,000 個 token。在管理介面中，請前往 **Settings** 下的 **Router Settings** 設定。未設定，或設定為 0、負數或大於 1 的值時，節流會關閉，且每個超支金鑰都會遭到拒絕。

### 為金鑰開啟節流 {#turn-it-on-for-a-key}

金鑰需要 `max_budget`，以及 `tpm_limit` 或 `rpm_limit` 至少其中一項。只有代理管理員才能開啟 `throttle_on_budget_exceeded`，其他人嘗試開啟會收到 403。

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key_alias": "support-bot",
    "max_budget": 500,
    "budget_duration": "1mo",
    "rpm_limit": 600,
    "tpm_limit": 200000,
    "throttle_on_budget_exceeded": true
  }'
```

若要為現有金鑰開啟，請把相同欄位傳送至 `/key/update`：

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key": "sk-...", "throttle_on_budget_exceeded": true}'
```

傳送 `"throttle_on_budget_exceeded": false` 即可關閉。任何原本可以更新該金鑰的人都可以將其關閉。在管理介面中，建立金鑰時，**Throttle on budget exceeded** 開關位於 **Optional Settings** 下，之後則位於金鑰的編輯表單中。

### 檢查設定 {#check-it}

`/key/info` 會以 `metadata.throttle_on_budget_exceeded` 回傳此旗標，並附上金鑰的 `spend` 與 `max_budget`。金鑰超支後，超過降低後上限的請求會收到一般的速率限制 429，其訊息會回報降低後的上限。`x-litellm-key-rpm-limit` 與 `x-litellm-key-tpm-limit` 回應標頭仍會顯示金鑰上儲存的上限，而非降低後的上限。

## 限制 {#limits}

節流只會縮放金鑰本身的 `tpm_limit` 與 `rpm_limit`。只有其中一項的金鑰，只會在該項上放慢，另一項仍維持無限制。`max_parallel_requests`、金鑰上的逐模型上限（例如 `model_rpm_limit`），以及團隊、使用者與客戶的速率限制都不會縮放。

百分比為 1 時，超支金鑰會以全速運作且完全沒有限制支出，因此請選擇遠低於 1 的值。當金鑰的支出在 `budget_duration` 到期時重設，或您把 `max_budget` 提高到目前支出以上時，節流會自行解除。

超支的支出是真實支出。它會顯示在 `/key/info` 中，並計入金鑰的團隊、組織與其他預算，預算警示也會依平常的排程繼續觸發。

## 相關內容 {#related}

請參閱[預算超支錯誤](./budget_exceeded_errors.md)，了解遭到拒絕的金鑰會收到什麼；參閱[速率限制](./rate_limits.md)，了解節流會縮放哪些上限；參閱[預算與支出上限](./budgets.md)，了解請求會對照檢查哪些範圍。
