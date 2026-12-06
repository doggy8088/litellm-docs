import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 預算備援 {#budget-fallbacks}

<SinceVersion v="1.92.0" />

當金鑰的 [`model_max_budget`](./users#-virtual-key-model-specific) 超出上限時，將請求重新路由到備援模型，而不是回傳 `budget_exceeded` 錯誤。

預設情況下，金鑰在某個模型上的花費一旦超過上限，`model_max_budget` 就會阻擋請求。`budget_fallbacks` 可讓您直接在金鑰上設定依模型的備援鏈，請求會悄悄重新路由到鏈中第一個仍有預算的備援。支出會歸屬於備援模型，而不是已耗盡的模型。

這是虛擬金鑰設定，不需要變更 `config.yaml` 或路由器層級的備援。

## 觸發時機 {#when-it-triggers}

備援會在下列條件全部成立時套用：

金鑰已為所請求的模型設定 `model_max_budget`，且該模型上的累積花費已超過其 `budget_limit`。金鑰在 `budget_fallbacks` 中也有該請求模型的項目。鏈中第一個本身仍在預算內的備援（可能是因為它沒有 `model_max_budget` 項目，也可能是因為其上限尚未達到）會被選中；若每個備援都超出預算，就會引發原始的 `BudgetExceededError`。

路由器層級的備援（`config.yaml` 中的 `fallbacks: [{model: [...]}]`）不受影響，仍會在下游提供者發生錯誤時運作。`budget_fallbacks` 僅適用於驗證層內、針對每個金鑰的 `model_max_budget` 檢查。

## 快速開始 {#quick-start}

### 1. 建立一個具有每模型預算與備援鏈的金鑰 {#1-generate-a-key-with-a-per-model-budget-and-a-fallback-chain}

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_API_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "anthropic-haiku-4-5": {"budget_limit": 0.01, "time_period": "1d"}
    },
    "budget_fallbacks": {
      "anthropic-haiku-4-5": ["{{openai_large}}"]
    }
  }'
```

`budget_fallbacks` 是以主要模型名稱為鍵的 `Dict[str, List[str]]`，其值是該模型的有序備援鏈。

### 2. 傳送請求 {#2-send-a-request}

照常將用戶端指向主要模型：

```bash
curl 'http://0.0.0.0:4000/v1/chat/completions' \
  --header 'Authorization: Bearer <sk-generated-key>' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "anthropic-haiku-4-5",
    "messages": [{"role": "user", "content": "hello"}]
  }'
```

只要金鑰仍在其 `anthropic-haiku-4-5` 上限之下，請求就會在 `anthropic-haiku-4-5` 上執行。一旦超過上限，後續請求就會由 `{{openai_large}}` 透明地提供服務，呼叫端不會看到任何 `budget_exceeded` 錯誤。

### 3. 確認重新導向 {#3-confirm-the-reroute}

`/spend/logs?api_key=<sk-generated-key>` 會將備援後的用量歸屬於 `{{openai_large}}`（包括部署與 `model_group`），因此成本追蹤、標記與每模型預算仍可保持準確。

## 串聯備援 {#chained-fallbacks}

每個清單項目會依序嘗試，第一個仍在自身 `model_max_budget` 內的備援會勝出。也就是說，您可以定義一條分層鏈，依序降級到越來越便宜或上限越來越高的模型：

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_API_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "{{openai_large}}":   {"budget_limit": 5.0,  "time_period": "1d"},
      "{{anthropic}}": {"budget_limit": 2.0,  "time_period": "1d"},
      "{{openai_small}}":    {"budget_limit": 1.0,  "time_period": "1d"}
    },
    "budget_fallbacks": {
      "{{openai_large}}": ["{{anthropic}}", "{{openai_small}}"]
    }
  }'
```

對 `{{openai_large}}` 的請求會停留在 `{{openai_large}}`，直到用完每天 $5，接著切換到 `{{anthropic}}`，直到該金鑰達到每天 $2，再切換到 `{{openai_small}}`。如果 `{{openai_small}}` 也超過每天 $1 的上限，請求最終會回傳 `budget_exceeded`。

金鑰上沒有任何 `model_max_budget` 項目涵蓋的備援，在這項預算檢查中會被視為無上限，因此一旦走訪到它，一定會被選中。

## 更新既有金鑰 {#updating-an-existing-key}

使用 `/key/update` 來變更備援鏈，而不必重新產生金鑰：

```bash
curl 'http://0.0.0.0:4000/key/update' \
  --header "Authorization: Bearer $LITELLM_API_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "key": "sk-generated-key",
    "budget_fallbacks": {"anthropic-haiku-4-5": ["{{openai_large}}", "{{openai_small}}"]}
  }'
```

## 相關內容 {#related}

[虛擬金鑰 model_max_budget](./users#-virtual-key-model-specific)、[備援管理端點](./fallback_management)與[可靠性與備援](./reliability)。
