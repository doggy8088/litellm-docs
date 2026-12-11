---
title: 預算預留
description: LiteLLM 在呼叫提供者之前，會將請求的預估成本保留計入其預算，從而減少並行請求超出預算的幅度。
---

# 預算預留 {#budget-reservation}

<SinceVersion v="1.84.0" />

在 LiteLLM 呼叫提供者之前，它會將請求成本的估計值加入該請求所屬每一項符合資格預算的花費計數器，如 [支援的範圍](#supported-scopes) 所列。對於 LiteLLM 能在呼叫前定價的請求，這可減少並行超支，但它不會使預算成為硬性上限。預設情況下，剩餘空間少於保留額度的請求會以較小的保留額度獲准，LiteLLM 無法定價的請求不會保留額度，而沒有 Redis 時，每個 worker 只能看到自己的保留額度。保留額度預設開啟，proxy 管理員可以在 `config.yaml` 中將它關閉。

## 運作方式 {#how-it-works}

保留額度會依模型的費率，為請求的輸入 token 加上其輸出上限定價。輸出上限是請求傳送的最大上限，例如 `max_tokens`、`max_completion_tokens` 或 `max_output_tokens`，並受模型的輸出限制約束。未傳送上限的請求，或只在該路由不會轉送給提供者的欄位中傳送上限的請求，會以 16,384 個輸出 token 保留額度；若模型的輸出限制較低，則以該限制為準。輸出會乘以 `n`，LiteLLM 無法計算的輸入會以模型的輸入限制保留額度，而 embeddings、rerank 與 moderation 請求只保留輸入額度。保留額度在路由之前取得，因此部署項目價格不同的模型群組會以最昂貴的一項保留額度。

當預算沒有剩餘空間時，請求會以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md) 被拒絕，而且不會呼叫提供者。當仍有一些空間但少於保留額度時，LiteLLM 會准許請求並將保留額度縮減至剩餘空間，因此該請求可能略微超過上限。[封閉式強制執行](./fail_closed_budgets.md) 則會拒絕它。

回應定價完成後，LiteLLM 會以實際成本取代保留額度。失敗的請求以零結算，而用戶端在提供者呼叫開始後取消的請求，會以其輸入成本結算。LiteLLM 會在長時間請求執行期間續延保留額度。保留額度存放在 worker 透過 Redis 共用的花費計數器中，因此沒有 Redis 時，每個 worker 只能看到自己的保留額度。無法寫入的保留額度會被略過，請求會依已記錄的花費檢查，除非封閉式強制執行已開啟。

## 支援的範圍 {#supported-scopes}

除了整個 proxy 的 `litellm_settings.max_budget`、[個別模型預算](./per_model_budgets.md)、Customer Management 客戶的 `max_budget`（其預算時間窗會保留額度）、[代理程式工作階段](../a2a_iteration_budgets.md) 預算，以及路由器透過 [預算路由](./provider_budget_routing.md) 控管的預算之外，每項預算都會保留額度。對 [免費模型](./free_model_budgets.md) 的請求，以及 LiteLLM 無法在呼叫前定價的請求（例如在依影像定價的模型群組上產生影像），不會保留額度。為 [節流](./budget_throttling.md) 設定的金鑰，當保留額度會跨過其自身預算時，不會在該預算上保留額度。

## 設定 {#settings}

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `disable_budget_reservation` <SinceVersion v="1.90.0" /> | `config.yaml` 中的 `general_settings` | `true` 會關閉每項預算的保留額度。之後預算只會依已記錄的花費檢查，因此並行請求可能超出預算。LiteLLM 在載入設定時會記錄此事一次 <SinceVersion v="1.102.0" /> |
| `max_tokens`、`max_completion_tokens`、`max_output_tokens` | 請求主體 | 為保留額度定價的輸出設定上限。請在接近上限運作的呼叫端上設定其中一項，讓保留額度接近實際成本 |

## 停用預算預留 {#disable-budget-reservation}

只有在從未結算的保留額度在請求結束後仍持續拒絕請求時，才將關閉保留額度作為暫時修復。預算花完後，請求仍會被拒絕。若要在 Redis 無法使用或資料過時時讓預算維持硬性上限，請保持保留額度開啟，並加入 [封閉式強制執行](./fail_closed_budgets.md)。

```yaml title="config.yaml"
general_settings:
  disable_budget_reservation: true
```

## 批次請求 {#batch-requests}

`POST /batches` 請求指出的是輸入檔案而非提示，因此 LiteLLM 無法在提交批次時為它定價。為提交而取得的任何保留額度，都會在提交回應後釋放，而 LiteLLM 會在批次完成時記錄批次成本。請使用 [批次速率限制](../batches.md#how-rate-limiting-for-batches-api-works) 控制批次輸送量。
