---
title: 預算備援
description: 當虛擬金鑰對所請求模型的依模型預算用完時，將其請求重新路由到備援鏈中的下一個模型。
---

# 預算備援 {#budget-fallbacks}

<SinceVersion v="1.92.0" />

虛擬金鑰上的 `budget_fallbacks` 會在金鑰對所請求模型的[依模型設定預算](./per_model_budgets.md)用完時，將請求重新路由到備援模型，而不是回傳 `budget_exceeded` 錯誤。每個項目會將一個模型對應到一條有序的備援鏈，LiteLLM 會將請求傳送給鏈中第一個在該金鑰上仍有預算的備援。支出會歸屬於備援模型，而不是已耗盡的模型。

這是虛擬金鑰設定，因此不需要變更 `config.yaml` 或路由器層級的備援。它只作用於金鑰本身的 `model_max_budget`，而這需要 Enterprise 授權。

## 運作方式 {#when-it-triggers}

```mermaid
flowchart TD
  accTitle: 預算備援如何選擇模型
  accDescr: 請求會指定一個模型。如果金鑰對該模型的依模型預算仍有餘額，請求會在該模型上執行。如果預算已用完，且金鑰對該模型沒有 budget_fallbacks 鏈，請求會以 budget_exceeded 失敗。否則 LiteLLM 會依序走訪備援鏈，取第一個在金鑰上本身依模型預算仍有餘額的備援。如果沒有備援有餘額，或所選備援是金鑰或其團隊無法呼叫的模型，請求會以 budget_exceeded 失敗。否則請求會改寫為該備援。
  REQ["模型 A 的<br/>請求"] --> CAP{"金鑰對 A 的上限<br/>已用完？"}
  CAP -->|否| RUNA["在 A 上執行"]
  CAP -->|是| CHAIN{"budget_fallbacks<br/>有 A 的項目？"}
  CHAIN -->|否| ERR["budget_exceeded"]
  CHAIN -->|是| PICK{"有餘額的備援<br/>在金鑰上？"}
  PICK -->|否| ERR
  PICK -->|"是，第一個"| AUTH{"金鑰與團隊<br/>可以呼叫它？"}
  AUTH -->|否| ERR
  AUTH -->|是| RUNF["將請求改寫<br/>為該備援"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

當金鑰有涵蓋所請求模型的 `model_max_budget` 項目、該項目的金鑰支出已達到其 `budget_limit`，且 `budget_fallbacks` 有該請求模型的備援鏈時，就會套用備援。LiteLLM 會依序嘗試備援鏈，並挑選第一個在金鑰本身依模型預算內的備援，可能是因為沒有項目涵蓋它，也可能是因為其項目仍有餘額。如果每個備援都超出預算，就會回傳原始的 `budget_exceeded` 錯誤。

路由器層級的備援（`config.yaml` 中的 `fallbacks: [{model: [...]}]`）不受影響，仍會在提供者發生錯誤時運作。`budget_fallbacks` 僅適用於金鑰的依模型預算檢查，該檢查會在 LiteLLM 驗證請求時執行。

## 適用時機 {#when-to-use-it}

當依模型上限用完時應降低品質而非讓用戶端中斷，請使用預算備援。金鑰上有每日 `{{anthropic_large}}` 上限的程式設計工具，當天剩餘時間可以繼續在 `{{anthropic}}` 上運作；應用程式可以在每個每日上限用完時，沿著較便宜模型組成的分層鏈逐步降級；價格為 $0 的免費或自行託管模型可以作為最後一環，讓請求永遠不會因為依模型上限而失敗。

當上限用完時應停止請求，請保持未設定，這是預設行為。若要承受提供者錯誤與服務中斷，請改用路由器的[備援](./reliability.md)。團隊成員上限方面，LiteLLM 已經會透過路由器備援重新路由，如[改為重新路由](./per_model_budgets.md#reroute)所述。金鑰的整體 `max_budget` 用完後，預算備援就幫不上忙，因為該預算會拒絕每一個付費模型。

## 支援範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 否 | `config.yaml` 中的路由器 `fallbacks` 處理提供者錯誤，而非預算。 |
| 組織 | 否 | - |
| 團隊 | 否 | 團隊的依模型上限一律拒絕請求。 |
| 團隊成員 | 否 | 成員的依模型上限改為透過路由器的 `fallbacks` 重新路由。請參閱[改為重新路由](./per_model_budgets.md#reroute)。 |
| 專案 | 否 | - |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `budget_fallbacks`。它作用於金鑰本身的 `model_max_budget`，包括金鑰透過 `budget_id` 資料列取得的預算。 |
| 內部使用者 | 否 | 使用者的依模型上限一律拒絕請求。`/user/new` 會將 `budget_fallbacks` 複製到它建立的金鑰上，並在該金鑰的上限上發揮作用。 |
| 客戶 | 否 | - |
| 標籤 | 否 | - |
| 模型存取群組 | 否 | - |
| AI 工具 | 否 | - |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

### 快速開始 {#quick-start}

#### 1. 建立一個具有每模型預算與備援鏈的金鑰 {#1-generate-a-key-with-a-per-model-budget-and-a-fallback-chain}

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "{{anthropic_large}}": {"budget_limit": 0.01, "time_period": "1d"}
    },
    "budget_fallbacks": {
      "{{anthropic_large}}": ["{{openai_large}}"]
    }
  }'
```

`budget_fallbacks` 會將用戶端在 `model` 中傳送的模型名稱，對應到要改試的模型有序清單。

#### 2. 傳送請求 {#2-send-a-request}

照常將用戶端指向主要模型：

```bash
curl 'http://0.0.0.0:4000/v1/chat/completions' \
  --header 'Authorization: Bearer <sk-generated-key>' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "{{anthropic_large}}",
    "messages": [{"role": "user", "content": "hello"}]
  }'
```

只要金鑰仍在其 `{{anthropic_large}}` 上限之下，請求就會在 `{{anthropic_large}}` 上執行。一旦達到上限，後續請求就會由 `{{openai_large}}` 提供服務，呼叫端不會看到 `budget_exceeded` 錯誤。

#### 3. 確認重新導向 {#3-confirm-the-reroute}

`/spend/logs?api_key=<sk-generated-key>` 會將備援後的用量歸屬於 `{{openai_large}}`（包括部署與 `model_group`），因此成本追蹤、標記與每模型預算仍可保持準確。

### 串聯備援 {#chained-fallbacks}

LiteLLM 會依序嘗試每個項目，第一個仍在自身 `model_max_budget` 內的備援會勝出。這讓您可以定義一條分層鏈，依序降級到較便宜的模型或上限較高的模型：

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "{{openai_large}}": {"budget_limit": 5.0, "time_period": "1d"},
      "{{anthropic}}": {"budget_limit": 2.0, "time_period": "1d"},
      "{{openai_small}}": {"budget_limit": 1.0, "time_period": "1d"}
    },
    "budget_fallbacks": {
      "{{openai_large}}": ["{{anthropic}}", "{{openai_small}}"]
    }
  }'
```

對 `{{openai_large}}` 的請求會停留在 `{{openai_large}}`，直到金鑰當天已在該模型上花費 $5，接著切換到 `{{anthropic}}`，直到該模型的 $2 用完，再切換到 `{{openai_small}}`。一旦 `{{openai_small}}` 也超過其 $1 上限，請求就會回傳 `budget_exceeded`。

金鑰上沒有任何 `model_max_budget` 項目涵蓋的備援，在這項檢查中會被視為無上限，因此走訪一定會停在它上面。

### 更新既有金鑰 {#updating-an-existing-key}

使用 `/key/update` 來變更備援鏈，而不必重新產生金鑰：

```bash
curl 'http://0.0.0.0:4000/key/update' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "key": "sk-generated-key",
    "budget_fallbacks": {"{{anthropic_large}}": ["{{openai_large}}", "{{openai_small}}"]}
  }'
```

### 管理介面 {#admin-ui}

建立金鑰時，請開啟 **Optional Settings**，在 **Per-Model Budgets** 下設定上限，接著在 **Budget Fallbacks** 下新增主要模型及其備援。若要變更既有金鑰，請開啟其編輯頁面，該處的 **Budget Fallbacks** 提供相同的編輯器。

## 限制 {#limits}

備援鏈會以用戶端傳送的確切模型名稱來查閱，因此即使上限來自 `*` 模式或存取群組項目，也請以該名稱作為鍵。LiteLLM 只會在該模型是請求主體最上層的 `model` 時才重新路由。在其他地方指定的模型，例如即時工作階段中的模型，會以 `budget_exceeded` 失敗。

在走訪備援鏈時，LiteLLM 只會檢查金鑰本身的依模型預算。選定備援後，請求會像其他請求一樣通過其餘預算檢查，因此內部使用者、團隊或客戶對備援模型設定的上限仍可能拒絕該請求。

鏈中的每個模型都必須是金鑰及其團隊可以呼叫的模型。如果第一個仍有預算的備援並非如此，請求會以原始的 `budget_exceeded` 錯誤失敗，LiteLLM 也不會繼續嘗試後面的項目。

## 相關 {#related}

請參閱[依模型設定預算](./per_model_budgets.md)以設定觸發備援的上限、[備援管理端點](./fallback_management.md)以了解路由器備援，以及[可靠性與備援](./reliability.md)以了解提供者錯誤時的故障轉移。
