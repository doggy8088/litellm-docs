---
title: 預算備援
description: 當虛擬金鑰對所請求模型的每模型預算耗盡時，將該金鑰的請求重新導向備援鏈中的下一個模型。
---

# 預算備援 {#budget-fallbacks}

<SinceVersion v="1.92.0" />

虛擬金鑰上的 `budget_fallbacks` 會在金鑰對所請求模型的[每模型預算](./per_model_budgets.md)耗盡時，將請求傳送到另一個模型，而不是以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)拒絕它。它與金鑰的其他欄位一同設定，僅作用於金鑰自己的 `model_max_budget`，而該功能需要 Enterprise 授權。

## 運作方式 {#when-it-triggers}

<span id="chained-fallbacks" />

LiteLLM 在驗證請求時檢查金鑰的每模型預算。當所請求模型的 `model_max_budget` 項目已達到其 `budget_limit`，且 `budget_fallbacks` 有該模型的鏈時，LiteLLM 依序嘗試該鏈。它取第一個仍在金鑰每模型預算內的模型，無論是因為沒有項目涵蓋它，還是因為其項目還有空間，並將請求的 `model` 改寫為它。回應、支出記錄與每模型支出都記錄備援模型。如果鏈中沒有模型有空間，請求會得到原始的 `budget_exceeded` 錯誤。

所選的備援必須是金鑰及其團隊可以呼叫的模型。如果不是，請求會以原始錯誤失敗，LiteLLM 不會嘗試後續項目。`config.yaml` 中的路由器 `fallbacks` 是獨立功能。除了提供者錯誤之外，當[團隊成員的每模型預算](./per_model_budgets.md#limits)耗盡時，它們也會接手。

## 支援的範圍 {#supported-scopes}

僅虛擬金鑰。當 `/user/new` 建立金鑰時，它會將 `budget_fallbacks` 複製到該金鑰上。其他範圍的每模型預算在[每模型預算](./per_model_budgets.md)中說明。

## 設定 {#settings}

<span id="updating-an-existing-key" />

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `budget_fallbacks` | 金鑰，在 `/key/generate`、`/key/update` 或 `/user/new` 上。在 Admin UI 中，建立金鑰時 **Optional Settings** 下的 **Budget Fallbacks**，以及金鑰的編輯頁面 | 將模型名稱對應到金鑰對該模型的上限耗盡後要嘗試的有序模型清單 |
| `model_max_budget` | 金鑰，在 `budget_fallbacks` 旁。在 Admin UI 中為 **Per-Model Budgets** | 觸發備援的每模型上限，格式為 `{"<model>": {"budget_limit": <usd>, "time_period": "<duration>"}}` |

## 快速開始 {#quick-start}

這把金鑰每天可以在 `{{anthropic_large}}` 上花費 $0.01。一旦耗盡，它對 `{{anthropic_large}}` 的請求會在 `{{openai_large}}` 上執行，呼叫者不會看到錯誤。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model_max_budget": {"{{anthropic_large}}": {"budget_limit": 0.01, "time_period": "1d"}},
    "budget_fallbacks": {"{{anthropic_large}}": ["{{openai_large}}"]}
  }'
```

## 限制 {#limits}

LiteLLM 依金鑰或團隊的 `router_settings.model_group_alias` 解析後剩下的模型名稱查找鏈，並且僅當該名稱是請求主體的頂層 `model` 時才重新導向。在請求其他地方指名的模型，例如 `session.model`，會以 `budget_exceeded` 失敗。當它遍歷鏈時，LiteLLM 僅檢查金鑰自己的每模型預算。其他每模型預算，例如擁有者與團隊的預算，隨後會在備援模型上執行，仍可拒絕它。
