# 提供者折扣 {#provider-discounts}

將百分比折扣套用至特定提供者或模型（對於與提供者協商企業定價很有幫助）。

## 與 LiteLLM Proxy Server 一起使用 {#usage-with-litellm-proxy-server}

**步驟 1：將折扣設定加入 config.yaml**

```yaml
# Apply 5% discount to all Vertex AI and Gemini costs
litellm_settings:
  cost_discount_config:
    vertex_ai: 0.05  # 5% discount
    gemini: 0.05     # 5% discount
    openrouter: 0.05 # 5% discount
    # openai: 0.10   # 10% discount (example)
```

**步驟 2：啟動 proxy**

```bash
litellm /path/to/config.yaml
```

折扣將自動套用至已設定提供者的所有成本計算，批次工作與 realtime 工作階段除外（請參閱[為單一模型設定折扣](#discount-one-model)）。

## 折扣運作方式 {#how-discounts-work}

- 折扣會在所有其他成本計算（tokens、快取、tools 等）**之後**套用
- 折扣為百分比（0.05 = 5%、0.10 = 10% 等）
- 折扣只會套用至已設定的提供者與模型
- 原始成本、折扣金額與最終成本都會記錄在成本明細 logs 中
- 折扣資訊會在回應標頭中傳回：
  - `x-litellm-response-cost` - 折扣後的最終成本
  - `x-litellm-response-cost-original` - 折扣前的成本
  - `x-litellm-response-cost-discount-amount` - 美元計價的折扣金額

<SinceVersion v="1.113.2" /> 回傳 `usage.cost` 的 Fireworks AI router 呼叫（例如 [FireRouter](../providers/fireworks_ai.md#cost-tracking)）會原樣記錄 Fireworks 回報的成本，並略過 `cost_discount_config`，因此這些回應不會包含 `x-litellm-response-cost-discount-amount`。直接的 Fireworks 模型呼叫仍會套用已設定的折扣。

## 為單一模型設定折扣 {#discount-one-model}

<SinceVersion v="1.108.0" /> 鍵也可以用 `<provider>/<model>` 指定單一模型，或用 `vertex_ai/claude-*` 這類 glob 指定一組模型（首次出現在 `v1.107.0-dev.1`）。模型取自部署的 `litellm_params.model`，因此 `model: openai/gpt-6.2-astra` 的鍵就是 `openai/gpt-6.2-astra`，與其公開的 `model_name` 無關。用公開名稱寫的鍵不會比對到任何東西。LiteLLM 會先用完全相符的模型鍵，再用字面字元最多的相符 glob，最後才用單獨的提供者鍵。因此模型鍵會取代該模型的提供者折扣，而不是與它相加。

```yaml
litellm_settings:
  cost_discount_config:
    openai: 0.05               # 5% off every other OpenAI model
    openai/gpt-6.2-astra: 0.5  # 50% off gpt-6.2-astra
```

LiteLLM 計算批次工作與 realtime 工作階段的價格時不套用 `cost_discount_config`，因此在這兩種情況下，任何鍵都不會改變 LiteLLM 中的成本。

### 有結束日期的帳戶促銷 {#account-promos-with-an-end-date}

提供者偶爾會給部分帳戶某個模型為期數週的折扣。OpenAI 2026 年底 `gpt-6.2-astra` 五折優惠（於 2027 年 1 月 15 日 10:00 PT 結束）就是一例。單用模型鍵，就能讓 LiteLLM 的支出記錄與預算在促銷期間與您的帳單一致。

```yaml
litellm_settings:
  cost_discount_config:
    openai/gpt-6.2-astra: 0.5
```

加入之前，先把該模型一天的 LiteLLM 支出與提供者的用量儀表板或發票比對。LiteLLM 依每個回應的 `usage` 計價，因此提供者已從 `usage` 中扣除的任何折扣都會被重複計算。2026 年 12 月，使用 OpenAI `gpt-6.2-astra` 優惠的帳戶，其回應仍在 `usage` 中回報完整 token 數，而 OpenAI 只收取其中一半費用，因此該情況下需要這個鍵。

此鍵涵蓋以該提供者對該模型的每次呼叫，不論其 `service_tier` 為何。OpenAI 的優惠只涵蓋標準層級請求，因此只要此鍵存在，priority 與 ultrafast 請求就會記錄為 OpenAI 實際收費的一半。此鍵也會把 LiteLLM 在 token 之外加到呼叫上的費用（例如網路搜尋費用）減半，而優惠完全未提及這些費用。此鍵只依提供者與模型區分，不會比對部署或 API 金鑰。因此若一個模型名稱在多個 OpenAI 帳戶之間做負載平衡，到達沒有優惠的帳戶的呼叫也會記錄為一半。此鍵沒有到期日。促銷結束時請移除它，否則 LiteLLM 會繼續以真實成本的一半記錄。

## 支援的提供者 {#supported-providers}

您可以將折扣套用至所有 LiteLLM 支援的提供者。常見範例：

- `vertex_ai` - Google Vertex AI
- `gemini` - Google Gemini
- `openai` - OpenAI
- `anthropic` - Anthropic
- `azure` - Azure OpenAI
- `bedrock` - AWS Bedrock
- `cohere` - Cohere
- `openrouter` - OpenRouter

請參閱 [LlmProviders](https://github.com/BerriAI/litellm/blob/main/litellm/types/utils.py) enum 中的完整提供者清單。
