---
title: 虛擬金鑰預算
description: 以 max_budget 與 budget_duration 限制一支 LiteLLM 虛擬金鑰可花費的金額，並了解其花費如何同時計入其團隊、擁有者與組織。
---

# 虛擬金鑰預算 {#virtual-key-budgets}

{/* keep-version-note */}

金鑰預算限制一支虛擬金鑰的花費，以美元計。proxy 管理員可在任何金鑰上設定它，而[自助預算變更](./self_serve_budgets.md)說明了其他呼叫者在什麼情況下可以變更它。

## 運作方式 {#how-it-works}

以該金鑰發出的每個請求，都會把成本累加到金鑰的 `spend`。一旦 `spend` 達到 `max_budget`，該金鑰的請求就會失敗，直到預算重設或有人調高它，因此 `max_budget` 為 0 會封鎖每個需要花錢的請求。沒有 `max_budget`（無論是自己的，還是來自其[預算列](./shared_budgets.md)）的金鑰，沒有金鑰層級的上限。

同一筆花費也會計入金鑰上層的範圍，例如其團隊、專案與組織，而它們各自的上限會分別檢查。金鑰本身還有額度時，一旦其團隊用完，仍會被封鎖。[預算優先順序](./access_management/inheritance.md#budgets)列出了每種金鑰適用哪些上限。

在 `/key/generate` 上，非 proxy 管理員的呼叫者不能給金鑰設定高於其呼叫所用金鑰 `max_budget` 的 `max_budget`，否則會收到 400。對於在 Admin UI 中建立的個人金鑰，該天花板是使用者自己的個人 `max_budget`；若使用者沒有個人預算，則為 `litellm_settings.max_ui_session_budget` 中的工作階段上限，預設為 $1。專案中的金鑰不能取得高於該專案的 `max_budget`。

### 重設期間 {#add-budget-duration-to-keys}

`budget_duration` 會在每個期間結束時把金鑰的 `spend` 重設為 0，讓 `max_budget` 變成會更新的額度，例如每月 $50。未設定時，預算是一次性金額，花完即結束。`total_spend` 保留跨重設的終身總額。[預算重設時間與時區](./budget_reset_and_tz.md)說明重設發生的時機。

## 設定預算 {#add-budgets-to-keys}

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "max_budget": 50, "budget_duration": "1mo"}'
```

在 Admin UI 中，於 **Virtual Keys** 頁面選取 **+ Create New Key** 時，在 **Optional Settings** 下設定 **Max Budget (USD)** 與 **Reset Budget**，或之後在該金鑰的 **Settings** 分頁以 **Edit Settings** 變更它們。

## 欄位 {#fields}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `max_budget` | `/key/generate`、`/key/update` | 以美元計的金鑰花費上限。`null` 會移除它。 |
| `budget_duration` | `/key/generate`、`/key/update` | 金鑰 `spend` 重設的頻率，例如 `1mo`。`null` 會停止重設。 |
| `soft_budget` | `/key/generate`、`/key/update` | 永不封鎖的警示門檻。請參閱[軟預算與預算警示](./budget_alerts.md)。 |
| `budget_id` | `/key/generate`、`/key/update` | 將金鑰連結到一個[共用預算](./shared_budgets.md)列。 |
| `spend`、`total_spend`、`budget_reset_at` | `GET /key/info` 回應 | 目前期間的花費、終身花費，以及期間結束的時間。 |
| `x-litellm-key-spend`、`x-litellm-key-max-budget` | [回應標頭](./response_headers.md) | 包含本次回應在內的金鑰花費，以及其上限。 |
| `reset_to` | `POST /key/{key}/reset_spend` | 將 `spend` 設為 0 到目前花費之間、且不高於上限的值，不改變上限。proxy 管理員或該金鑰所屬團隊的管理員可呼叫它。 |

[預算功能](./budgets.md#budget-features)列出了哪些範圍支援視窗、結轉、警示等功能。
