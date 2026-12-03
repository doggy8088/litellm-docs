---
title: 預算保留
description: LiteLLM 會在呼叫提供者之前，將每個請求的預估成本保留在其預算中，因此並行請求無法一起超出預算。
---

# 預算保留 {#budget-reservation}

<SinceVersion v="1.85.0" />

預算檢查會拿已記錄的花費與上限比較，但請求的成本只有在它完成後才會被記錄。若沒有其他機制，一波並行請求可能全都通過一個只有其中部分請求才符合的預算。預算保留可彌補這個缺口。在 LiteLLM 呼叫提供者之前，它會估算該請求可能花費的最高金額，並將該預估值加到該請求所屬每個預算的花費計數器中。這筆保留就是預留額，可讓下一個請求看到這次請求可能使用的空間。回應定價完成後，保留額會被實際成本取代。

保留功能預設開啟，不需要設定。`general_settings.disable_budget_reservation: true` <SinceVersion v="1.90.0" /> 可一次為所有預算關閉它。

## 運作方式 {#how-it-works}

```mermaid
sequenceDiagram
  accTitle: 請求的預估成本保留在其預算中
  accDescr: 用戶端傳送請求。LiteLLM 估算它可能花費的最高金額，並將該預估值加到它所屬每個預算的花費計數器中。若某個預算沒有剩餘空間，LiteLLM 會回傳 budget_exceeded，而不會呼叫提供者。否則它會呼叫提供者，為回應定價，將每個計數器上的預估值以實際成本取代，並回傳回應。
  participant C as 用戶端
  participant L as LiteLLM
  participant S as 花費計數器
  participant P as 提供者
  C->>L: 請求
  L->>L: 估算可能花費的最高金額
  L->>S: 將預估值加到每個預算
  alt 某個預算沒有剩餘空間
    L-->>C: budget_exceeded，未呼叫提供者
  else 已保留
    L->>P: 呼叫提供者
    P-->>L: 回應
    L->>S: 以實際成本取代預估值
    L-->>C: 回應
  end
```

預估值會為請求的輸入 token 加上其輸出上限計價。輸出上限是 `max_tokens`、`max_completion_tokens`、`max_output_tokens` 與提供者自有欄位（例如 `generationConfig.maxOutputTokens`）中最大的一個，以模型的輸出上限為準；若模型未列出輸出上限，則以 16,384 為準。未設定上限的請求會以 16,384 個輸出 token 估算，若模型的輸出上限較低，則以該上限為準。輸出會以模型的輸出費率計價，並在請求要求多個輸出時乘以 `n`。當 LiteLLM 無法計算輸入時，它會使用模型的輸入上限。保留會在路由之前執行，因此對於部署定價不同的模型群組，LiteLLM 會保留其中最貴部署的成本。嵌入、重新排序與審核請求只會依輸入估算。

每個請求結束時都會結算其保留額。成功的請求會以實際成本結算，失敗的請求則以零結算。在提供者呼叫開始後由用戶端取消的請求，會以其輸入 token 的成本結算，因為提供者無論如何都會收取這些費用。LiteLLM 會在長時間請求仍在執行時維持保留額。

當預算因並行請求已保留而沒有剩餘空間時，請求會以一般的 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md) 遭到拒絕，其訊息會依類型與識別碼指出範圍，例如 `Budget has been exceeded! Team=team-research Current cost: 10.2, Max budget: 10.0`。當仍有些許空間但少於預估值時，LiteLLM 會接受該請求，並將其保留額削減至剩餘空間，讓最後這個請求可稍微超出上限。若開啟 [失效時關閉強制執行](./fail_closed_budgets.md)，相同請求會改為事先遭到拒絕，且訊息中會加上 `Estimated request cost`。

## 適用時機 {#when-to-use-it}

對於任何在負載下必須維持在上限內的預算，請保持保留功能開啟，例如會平行發出呼叫的代理程式、由多個工作程序共用一把金鑰的指令碼，或預算較小且成員眾多的團隊。它不需要設定。

只有在從未結算的保留額，於相關請求完成後仍持續拒絕請求時，才可將它暫時關閉作為短期修正，並在問題解決後重新開啟。若沒有保留功能，預算可能因預算用完時正在進行的請求而超支。若要在 Redis 效能降低時仍讓預算維持硬性上限，請保持保留功能開啟，並加上 [失效時關閉預算強制執行](./fail_closed_budgets.md)。若要限制輸送量而非花費，請使用 [速率限制](./rate_limits.md)。

## 支援範圍 {#supported-scopes}

保留功能預設對每個支援的範圍開啟，而 `general_settings.disable_budget_reservation: true` 會為全部範圍關閉它。

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 否 | `litellm_settings.max_budget` 只會對照已記錄的花費檢查。 |
| 組織 | 是 | 保留組織的 `max_budget`。 |
| 團隊 | 是 | 保留團隊的 `max_budget` 與其每個 `budget_limits` 期間。 |
| 團隊成員 | 是 | 保留團隊中成員的預算，來自 `max_budget_in_team` 或團隊的 `team_member_budget`。 |
| 專案 | 是 | 保留專案的 `max_budget`。 |
| 虛擬金鑰 | 是 | 保留金鑰的 `max_budget` 或其共用預算列的預算，以及每個 `budget_limits` 期間。 |
| 內部使用者 | 是 | 在個人預算涵蓋的請求上，保留個人 `max_budget` 與每個 `budget_limits` 期間。 |
| 客戶 | 是 | 保留舊版終端使用者預算與客戶管理的 `budget_limits` 期間。客戶管理的 `max_budget` 只會對照已記錄的花費檢查。 |
| 標籤 | 是 | 以 `/tag/new` 建立的標籤。`litellm_settings.tag_budget_config` 中的標籤由路由器強制執行，不會保留。 |
| 模型存取群組 | 是 | 保留群組的 `max_budget`。 |
| AI 工具 | 否 | 只會對照 AI 工具預算列檢查，因此並行請求可能超支。 |
| 代理程式工作階段 | 否 | 工作階段花費會在每次呼叫前對照其自有計數器檢查。 |

## 使用方式 {#how-to-use-it}

### 讓預估值接近實際成本 {#keep-the-estimate-close-to-real-cost}

請在接近上限的呼叫者請求上設定 `max_tokens` 或路由的對等參數。未設定上限的請求會以最多 16,384 個輸出 token 保留，在昂貴模型上可能超過小型預算的剩餘空間。若開啟失效時關閉強制執行，即使該請求的實際成本本來符合，該請求仍會遭到拒絕。

### 停用預算保留 {#disable-budget-reservation}

只有在從未結算的保留額，於相關請求完成後造成非預期的 `budget_exceeded` 回應時，才可暫時停用保留功能作為緩解措施：

```yaml title="config.yaml"
general_settings:
  disable_budget_reservation: true
```

:::warning

停用保留功能可能讓並行請求超出已設定的預算，因為每個請求只會對照已記錄的花費進行評估。

:::

預算用完後，請求仍會遭到拒絕。當此設定開啟時，LiteLLM 會在啟動時記錄一次，指出預算強制執行僅依讀取時間進行。

若在 Redis 無法使用或含有過時資料時，預算必須維持硬性上限，請保持保留功能開啟，並同時設定 [`fail_closed_budget_enforcement`](./fail_closed_budgets.md)。

### 批次請求 {#batch-requests}

預算保留無法估算批次工作的完整成本。`POST /batches` 請求包含的是 `input_file_id`，而非檔案中的提示，因此 LiteLLM 無法在提交時為完整工作負載定價。提交保留額會在提交回應之後釋放，而 LiteLLM 會在批次完成時記錄最終成本。

請使用 [批次速率限制](../batches.md#how-rate-limiting-for-batches-api-works) 來控制批次輸送量，並監控已完成批次的成本以供預算報告使用。

## 限制 {#limits}

模型定價無法估算的路由，例如按圖片計價的圖片產生與部分音訊路由，不會獲得保留額，只會對照已記錄的花費檢查。[依模型預算](./per_model_budgets.md) 也不會獲得保留額，而 [免費模型](./free_model_budgets.md) 的請求完全跳過預算檢查，因此也不會保留。

保留額存放在每個工作程序透過 Redis 共用的同一個花費計數器中。沒有 Redis 時，每個工作程序會各自保留計數器，因此不同工作程序上的請求看不到彼此的保留額。當保留額無法寫入時，例如 Redis 停機期間，LiteLLM 會跳過它並對照已記錄的花費檢查請求，除非失效時關閉強制執行已開啟，此時會改為回傳 503。

`throttle_on_budget_exceeded: true` 的金鑰會在保留額將使其超出上限時，捨棄其自有預算上的保留額，因此它會繼續以受節流的速率提供服務。請參閱 [節流超支金鑰](./budget_throttling.md)。

## 相關內容 {#related}

請參閱 [失效時關閉預算強制執行](./fail_closed_budgets.md) 以讓保留額更嚴格，[預算超出錯誤](./budget_exceeded_errors.md) 以了解被拒絕的請求會收到什麼，以及 [預算與花費上限](./budgets.md) 以了解請求會對照哪些範圍進行檢查。
