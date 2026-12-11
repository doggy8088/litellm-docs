---
title: 整個 proxy 預算
description: 以 litellm_settings.max_budget 限制透過 LiteLLM proxy 的每個請求的合計花費，並依 budget_duration 設定的排程重設。
---

# 整個 proxy 預算 {#whole-proxy-budget}

{/* keep-version-note */}

`litellm_settings.max_budget` 限制透過 proxy 的每個請求的合計花費，以美元計，無論由哪支金鑰、團隊或使用者發送。由管理 proxy 的 `config.yaml` 的人設定它。

## 運作方式 {#how-it-works}

LiteLLM 把 proxy 花費保留在一筆 ID 為 `litellm-proxy-budget` 的保留使用者記錄上，當 `max_budget` 大於 0 時，它會把每個請求的成本累加進去。在每個 LLM API 請求之前（包括提供者直通路由），LiteLLM 會把該花費與 `max_budget` 比較，一旦花費超過它就拒絕請求。管理路由與 `/v1/models` 不受檢查，以 master key 或 proxy 管理員金鑰發出的請求也不例外。

proxy 預算是最外層的範圍。請求還必須符合其組織、團隊、團隊成員、金鑰與使用者預算，[預算優先順序](./access_management/inheritance.md#budgets)列出了這些預算。

啟動時，LiteLLM 會把 `max_budget` 與 `budget_duration` 寫入該記錄，但保留已計入的花費與目前的重設日期。因此較低的上限可能在 proxy 重新啟動後立即封鎖請求，而新的 `budget_duration` 從下一次重設起適用。

## 設定預算 {#set-a-budget}

```yaml
litellm_settings:
  max_budget: 100
  budget_duration: 30d
```

Admin UI 沒有對應的欄位。

## 欄位 {#fields}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `max_budget` | `litellm_settings` | 以美元計的所有 proxy 花費上限。`0`（預設值）表示沒有上限。 |
| `budget_duration` | `litellm_settings` | proxy 花費重設的頻率，例如 `30d` 或 `1mo`。連接資料庫時必須與 `max_budget` 一起設定，否則 proxy 會啟動失敗，訊息為 `budget_duration not set on Proxy`。 |
| `user_info.spend`、`user_info.budget_reset_at` | `GET /user/info?user_id=litellm-proxy-budget` 回應 | 目前期間的 proxy 花費與其重設時間。`/global/spend` 改為加總過去 30 天的花費記錄，因此不跟隨重設。 |

## 限制 {#limits}

沒有資料庫時，proxy 會在啟動時記錄警告，並在超過 `max_budget` 後繼續服務請求。`/global/spend/reset` 把金鑰與團隊花費設為 0，但不動 proxy 花費，因此 proxy 花費只依 `budget_duration` 重設。

[預算功能](./budgets.md#budget-features)列出了哪些範圍支援視窗、結轉、警示等功能。
