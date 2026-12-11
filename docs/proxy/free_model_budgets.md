---
title: 免費模型與預算
description: 對每個 token 定價恰好為 $0 的模型發出的請求會略過預算檢查，讓已用完預算的呼叫者仍能使用免費或自行託管的模型。
---

# 免費模型與預算 {#free-models-and-budgets}

<SinceVersion v="1.81.9" />

對輸入與輸出 token 價格都設為 `0` 的模型發出的請求會略過預算檢查，因此已花完預算的金鑰、使用者或團隊，仍能使用免費或自行託管的模型，而付費模型會拒絕它。由管理該模型價格的人（在 `config.yaml` 中，或透過 `/model/new` 與 `/model/update`）決定哪些模型是免費的。

## 運作方式 {#how-it-works}

LiteLLM 依模型群組判斷，依據該群組路由到的部署。一個群組只有在輸入與輸出 token 價格都為 0、至少一個部署在其 `litellm_params` 或 `model_info` 中明確設定了價格、沒有任何部署有正的 token 價格，且沒有任何部署以 `ptu_count` 與 `cost_per_ptu_per_hour` 以固定成本計費佈建輸送量（provisioned throughput）時，才算是免費 <SinceVersion v="1.98.0" />。部署全都未設定價格的群組視為付費，但未定價的部署若與明確免費的部署同組，則視為免費。對於 chat completions、completions、Responses 與 Messages 請求，LiteLLM 會在套用團隊、金鑰與路由器別名之後，判斷實際服務該請求的模型 <SinceVersion v="1.111.0" />。指定多個模型的請求，只有在每個模型都免費時才略過預算檢查。

免費請求仍會被記錄，花費記錄為 $0，且不佔用[預算預留](./budget_reservation.md)。速率限制與模型存取規則仍適用。

## 支援的範圍 {#supported-scopes}

除了[代理程式工作階段](../a2a_iteration_budgets.md)預算、Customer Management 預算，以及路由器透過[預算路由](./provider_budget_routing.md)強制執行的預算仍會檢查之外，其餘每個預算範圍都會被略過。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `input_cost_per_token`、`output_cost_per_token` | 部署的 `litellm_params` 或 `model_info`，在 `config.yaml` 中，或在 `/model/new` 與 `/model/update` 上 | 兩者都設為 `0` 即標記該部署為免費。請給群組中的每個部署都設定零價格，因為一個付費部署就會讓整個群組變成付費 |

## 範例 {#example}

```yaml title="config.yaml"
model_list:
  - model_name: my-free-model
    litellm_params:
      model: ollama/llama3
      api_base: http://localhost:11434
      input_cost_per_token: 0
      output_cost_per_token: 0
```

## 限制 {#limits}

預算檢查只執行一次，在路由器挑選備援之前。當免費模型透過路由器 `fallbacks` 備援到付費模型時，`general_settings.enforce_fallback_budget` <SinceVersion v="1.103.0" />（預設開啟）會在付費模型執行前，重新檢查金鑰的 `max_budget`、涵蓋該金鑰時擁有者的 [`max_budget`](./internal_user_budgets.md)，以及團隊成員 <SinceVersion v="1.107.0" /> 與組織、專案和標籤 <SinceVersion v="1.114.0-rc.1" /> 上的每模型上限。其他預算不會重新檢查。請參閱[在備援時強制執行預算](./reliability.md#enforce-budget-on-fallbacks)。token 價格為零、但以其他單位計費（例如 `input_cost_per_second`）的部署也視為免費，因此請讓其 token 價格保持未設定。
