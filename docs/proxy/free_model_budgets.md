---
title: 免費模型與預算
description: 向每 token 價格恰好為 $0 的模型發出請求時，會跳過預算檢查，因此已用完預算的呼叫者仍可使用免費或自行架設的模型。
---

# 免費模型與預算 {#free-models-and-budgets}

<SinceVersion v="1.81.9" />

模型的 `input_cost_per_token` 與 `output_cost_per_token` 若皆設為 `0`，其成本為零，因此 LiteLLM 會跳過針對該模型的請求所做的預算檢查。已用完預算的金鑰、使用者或團隊，在付費模型上仍會被拒絕，但在免費模型上仍可繼續使用。這讓免費或自行架設的模型成為預算已用完的呼叫者仍可使用的備援。

兩種價格都必須在部署上明確設為 `0`，位置在其 `litellm_params` 或 `model_info` 中。價格未設定或為 `null` 的模型會被視為付費模型，即使 LiteLLM 內建價格表將其列為 $0，預算檢查仍會套用。

## 運作方式 {#how-it-works}

```mermaid
flowchart TD
  accTitle: LiteLLM 如何判斷模型為免費
  accDescr: 對於傳送至模型群組的請求，LiteLLM 會讀取該群組各部署中最高的輸入與輸出 token 價格。若任一價格高於零或未設定，就會執行預算檢查。若兩者皆為零，至少要有一個部署明確設定價格，否則仍會執行預算檢查。若群組路由到的任一部署具有正數 token 價格，或以固定成本計收佈建輸送量，仍會執行預算檢查。否則請求會跳過預算檢查，且其支出以零記錄。
  REQ["請求傳送至<br/>模型群組"] --> P{"最高輸入與<br/>輸出 token 價格<br/>皆為 0？"}
  P -->|"否，或未設定"| RUN["執行預算檢查"]
  P -->|是| E{"有部署明確<br/>設定價格？"}
  E -->|否| RUN
  E -->|是| PAID{"有部署具<br/>正數 token 價格<br/>或 PTU 成本？"}
  PAID -->|是| RUN
  PAID -->|否| SKIP["跳過預算檢查，<br/>支出以 $0 記錄"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM 會依模型群組逐一判斷，依據是該群組路由到的每個部署的價格。群組的價格取其各部署中的最高值，因此混合免費與付費部署的群組會被視為付費群組。以固定每小時成本計收佈建輸送量的部署，若其 `model_info` 中有 `ptu_count` 與 `cost_per_ptu_per_hour`，即使 token 價格為零，也絕不會被視為免費。對於聊天、補全、回應與訊息請求，LiteLLM 會在套用金鑰、團隊與路由器模型別名之後，依實際提供服務的模型判斷，因此指向付費模型的別名並非免費。一次指名多個模型的請求，只有在每個模型皆為免費時，才會跳過預算檢查。

請求仍會被記錄，且其支出會以 $0 記錄，因此絕不會耗用任何預算。速率限制與模型存取規則仍會套用。

## 適用時機 {#when-to-use-it}

當模型每次請求對您而言沒有成本時，就將其價格設為零：例如您以 Ollama 或 vLLM 自行架設的模型、免費方案，或您已依固定合約付費的容量。團隊用完預算後，便可繼續在該模型上工作，而不必停下，這適合應該降級而非失敗的程式撰寫工具與內部助理。

執行起來需要花錢的模型應該保留真實價格，即使您希望它維持可用，因為 $0 價格也會讓其使用量在支出報告中以 $0 記錄。請見[自訂價格](./custom_pricing.md)。若要限制免費模型的使用量，請使用[速率限制](./rate_limits.md)，速率限制仍會套用。若要讓已達上限的金鑰改以較低速度繼續使用付費模型，請改用[節流](./budget_throttling.md)。

## 支援的範圍 {#supported-scopes}

「支援」表示向免費模型發出請求時，會跳過該範圍的預算檢查。各範圍無需個別設定：將模型價格設為零，即可涵蓋所有標示為是的範圍。

| 範圍 | 支援 | 設定方式 |
| --- | --- | --- |
| 整個 Proxy | 是 | `litellm_settings.max_budget` 不會被檢查。 |
| 組織 | 是 | 組織的 `max_budget` 不會被檢查。 |
| 團隊 | 是 | 團隊的 `max_budget`、其 `budget_limits` 區間與其依模型劃分的預算不會被檢查。 |
| 團隊成員 | 是 | 該成員在團隊中的預算，以及團隊為其成員設定的依模型上限，不會被檢查。 |
| 專案 | 是 | 專案的 `max_budget` 不會被檢查。 |
| 虛擬金鑰 | 是 | 金鑰的 `max_budget`、`budget_limits` 區間與 `model_max_budget` 不會被檢查。 |
| 內部使用者 | 是 | 個人的 `max_budget`、`budget_limits` 區間與 `model_max_budget` 不會被檢查。 |
| 客戶 | 是 | 舊版終端使用者預算，包含其依模型劃分的預算，不會被檢查。Customer Management 預算及其區間仍會被檢查。 |
| 標籤 | 是 | 以 `/tag/new` 建立的標籤不會被檢查。`litellm_settings.tag_budget_config` 中的標籤仍由路由器強制執行。 |
| 模型存取群組 | 是 | 該群組的 `max_budget` 不會被檢查。 |
| AI 工具 | 是 | 團隊的每個 AI 工具限額，以及每個成員的限額，不會被檢查。 |
| 代理程式工作階段 | 否 | `max_budget_per_session` 仍會在每次呼叫前檢查。 |

## 使用方式 {#how-to-use-it}

### 將模型價格設為零 {#price-the-model-at-zero}

在 `config.yaml` 中將兩個成本欄位明確設為 `0`：

```yaml title="config.yaml"
model_list:
  - model_name: my-free-model
    litellm_params:
      model: ollama/llama3
      api_base: http://localhost:11434
      input_cost_per_token: 0
      output_cost_per_token: 0
```

同樣的兩個欄位也適用於部署的 `model_info`，以及資料庫中儲存的模型在 `/model/new` 或 `/model/update` 請求中的 `litellm_params` 或 `model_info`。請為模型群組中的每個部署都設定零價格，因為只要有一個付費部署，整個群組就會被視為付費群組。

### 檢查 {#check-it}

使用已用完預算的金鑰向免費模型發出請求。請求會成功，且其 `x-litellm-response-cost` 標頭會顯示成本為 0；同一把金鑰向付費模型發出的請求，則會因 `budget_exceeded` 而失敗。

```bash
curl 'http://0.0.0.0:4000/v1/chat/completions' \
  -H 'Authorization: Bearer sk-...' \
  -H 'Content-Type: application/json' \
  -d '{"model": "my-free-model", "messages": [{"role": "user", "content": "hello"}]}'
```

## 限制 {#limits}

模型是否免費，取決於其每 token 價格。`input_cost_per_token` 與 `output_cost_per_token` 為 0，但以其他單位計費的部署，例如 `input_cost_per_second`，仍會被視為免費，因此其請求會跳過預算檢查，同時記錄支出。請讓這類部署的每 token 欄位保持未設定。

預算檢查只會在驗證時執行一次，於路由器選擇備援之前。當免費模型透過路由器的 `fallbacks` 備援至付費模型時，`general_settings.enforce_fallback_budget` <SinceVersion v="1.103.0" />，預設為開啟，會在付費備援執行前，只重新檢查金鑰的 `max_budget`、適用時擁有者的個人 `max_budget`，以及團隊成員的依模型上限。團隊、組織、專案與其他預算不會重新檢查，因此當這些預算重要時，請避免在免費模型上使用付費備援。當 LiteLLM 自身的速率限制在呼叫前拒絕向免費模型發出的請求時，Proxy 只會嘗試其備援中的免費模型。請見[在備援上強制執行預算](./reliability.md#enforce-budget-on-fallbacks)。

免費請求不會取得任何[預算保留](./budget_reservation.md)，因為它們無法移動計數器。

## 相關內容 {#related}

[自訂價格](./custom_pricing.md)說明如何設定模型價格，[預算已用完錯誤](./budget_exceeded_errors.md)說明被拒絕的請求會收到什麼，[預算與支出上限](./budgets.md)則說明請求會對照哪些範圍進行檢查。
