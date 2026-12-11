---
title: 節流超額金鑰
description: 讓超額的虛擬金鑰以其 TPM 與 RPM 限制的一部分繼續服務，而非拒絕它，並瞭解誰可以開啟節流。
---

# 節流超額金鑰 {#throttle-over-budget-keys}

<SinceVersion v="1.93.0" />

節流可讓虛擬金鑰在其 `max_budget` 用完後，以其 TPM 與 RPM 限制的一部分繼續服務，而非以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md) 拒絕它。Proxy 管理員會逐把金鑰開啟它，並為整個 proxy 設定比例。

## 運作方式 {#how-it-works}

LiteLLM 在驗證每個請求時做出決定。低於其 `max_budget` 的金鑰會以正常限制運作。達到或超過上限的金鑰，只有在該金鑰的 `throttle_on_budget_exceeded` 已開啟、`budget_exceeded_throttle_percentage` 高於 0 且至多為 1，而且金鑰有 `tpm_limit` 或 `rpm_limit` 時，才會被節流。否則，請求會照常被拒絕。

受節流的請求會以金鑰的 `tpm_limit` 與 `rpm_limit` 乘以該百分比後運作，向下取整且永不低於 1。LiteLLM 會為每個請求調整儲存在金鑰上的限制，因此縮減永不累積，而超過縮減後限制的請求會收到通常的 [速率限制](./rate_limits.md) 429。花費會持續計算，因此金鑰可能在預算期間結束時高於 `max_budget`。對於符合上述條件的金鑰，當保留額度會跨過 `max_budget` 時，[預算預留](./budget_reservation.md) 會捨棄金鑰自身預算上的保留額度，即使金鑰仍低於上限也一樣，而非縮減保留額度或拒絕請求。當金鑰的花費在 `budget_duration` 時重設，或其 `max_budget` 調高至花費之上時，節流會解除。

只有 proxy 管理員可以開啟此旗標。當其他任何人嘗試時，`/key/generate` 與 `/key/update` 會回傳 403，`/key/regenerate` 以及在 `metadata` 內傳送的旗標也是如此 <SinceVersion v="1.114.0-rc.1" />。`/user/new` 在建立金鑰時會拒絕 `metadata` 內的旗標 <SinceVersion v="1.115.0" />。大量金鑰端點會在 200 回應內逐把金鑰回報拒絕。任何可以更新金鑰的人都可以將它關閉。

## 支援的範圍 {#supported-scopes}

僅限虛擬金鑰，而且僅限金鑰自身的 `max_budget`。金鑰的 [預算時間窗](./budget_windows.md) 與 [個別模型預算](./per_model_budgets.md) 仍會拒絕請求，請求所屬的每一項其他預算也是如此，例如其團隊或使用者的預算。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `throttle_on_budget_exceeded` | 金鑰，透過 `/key/generate` 或 `/key/update`，儲存在其 `metadata` 中。在 Admin UI 中，建立金鑰時位於 **Optional Settings** > **Rate Limit Settings** 下的 **Throttle on budget exceeded**，以及金鑰的編輯頁面上 | 讓金鑰加入節流 |
| `budget_exceeded_throttle_percentage` | `config.yaml` 中的 `litellm_settings`、`/config/field/update`，或 Admin UI 中的 **Router Settings** > **General** | 超額金鑰保留的 `tpm_limit` 與 `rpm_limit` 比例。未設定、0、負值或高於 1 會關閉節流 |
| `tpm_limit`、`rpm_limit` | 金鑰 | 會被調整的限制。兩者皆無的金鑰會被拒絕，而非節流 |

## 範例 {#example}

當 `litellm_settings` 中有 `budget_exceeded_throttle_percentage: 0.1` 時，這把金鑰在其每月 $500 花完後，每分鐘仍保留 60 個請求與 20,000 個 token。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "key_alias": "support-bot",
    "max_budget": 500,
    "budget_duration": "1mo",
    "rpm_limit": 600,
    "tpm_limit": 200000,
    "throttle_on_budget_exceeded": true
  }'
```

## 限制 {#limits}

只有金鑰自身的 `tpm_limit` 與 `rpm_limit` 會被調整。只有其中一項的金鑰，只會在該項上被減速。`max_parallel_requests`、金鑰的個別模型速率限制，以及團隊、使用者與客戶速率限制維持不變。百分比為 1 會讓超額金鑰以全速運作，只受其其他預算限制，因此請選擇遠低於 1 的值。
