# [Beta] 分離 ITPM / OTPM 速率限制 {#beta-separate-itpm--otpm-rate-limits}

在路由器部署上分別強制執行 **每分鐘輸入 token 數（ITPM）** 與 **每分鐘輸出 token 數（OTPM）**。

當提供者公布分開的輸入／輸出吞吐量限制時（例如 Bedrock Mantle model cards），請使用此功能，而不是單一合併的 TPM。

:::info
這使用與 [合併 TPM/RPM 強制執行](./load_balancing#enforce-model-rate-limits) 相同的 `enforce_model_rate_limits` 請求前檢查。請在部署上設定 `itpm` / `otpm`，而不是 `tpm` / `rpm`。
:::

## 快速開始 {#quick-start}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: gpt-oss-120b
    litellm_params:
      model: bedrock_mantle/openai.gpt-oss-120b
      aws_region_name: us-east-1
      itpm: 500000   # 500K input tokens per minute
      otpm: 100000   # 100K output tokens per minute

router_settings:
  optional_pre_call_checks:
    - enforce_model_rate_limits
```

啟動 proxy：

```bash
litellm --config /path/to/config.yaml
```

將 `itpm` / `otpm` 設為您提供者配額或 model card 中的值（Bedrock Mantle 的 Service Quotas console，或您內部的容量規劃）。

## Mantle 風格保留 {#mantle-style-reservation}

LiteLLM 遵循與 [Bedrock Mantle endpoint](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html) 相同的保留模型：token 限制會在**上游請求前**強制執行，然後在回應後重新對帳。

### 請求前（准入） {#pre-call-admission}

在請求送出給提供者之前：

1. **估算輸入 token 數**，來源為請求本文（`messages`、`prompt`，或 Responses `input`）。
2. **決定輸出保留量**，也就是在回應返回之前，針對 `otpm` 預留的輸出 token 數量：

| 優先順序 | 來源 | 範例 (`openai.gpt-oss-120b`、`otpm: 100000`) |
| --- | --- | --- |
| 1 | 請求 `max_tokens`、`max_completion_tokens` 或 `max_output_tokens` | 用戶端送出 `max_tokens: 1024`，因此保留 `1024` |
| 2 | 部署的 `litellm_params.max_tokens` 或 `max_completion_tokens`，或 Responses 請求的 `max_output_tokens`（當其低於預設值時） | 部署設定 `max_tokens: 2000`，因此保留 `2000` |
| 3 | 預設值，取模型的 `max_output_tokens`（未對應的模型為 `4096`）與 `otpm` 的四分之一兩者中較小者 | 未設定上限，因此保留 `25000`，因為 `otpm` 的四分之一低於 model card 的 `32768` |

3. **ITPM 檢查：** 針對部署 ITPM 限制保留 `estimated_input`。若保留會超出限制，則以 `429` 阻擋。
4. **OTPM 檢查：** 針對部署 OTPM 限制保留輸出保留量。若會超出 OTPM，則回滾 ITPM 保留並回傳 `429`。

請求的上限會全額保留，即使它高於預設值。部署的上限只會降低保留量，因為路由器會在每個沒有自身上限的呼叫中送出它。<SinceVersion v="1.109.0" />

預設值可讓四個沒有輸出上限的請求，在模型最大值高於 `otpm` 四分之一的部署上同時執行。這些請求的冗長回答可能使某一分鐘的實際輸出超過 `otpm`，因為計數器只有在每個回應返回時才會修正。設定 `NO_MAX_TOKENS_TPM_RESERVATION_FRACTION` 可以更改這個四分之一的比例，範圍從 `0.01` 到 `1`。值為 `1` 時會保留最多整個 `otpm`，當模型最大值高於 `otpm` 時，每分鐘大約只能准入一個這樣的請求。<SinceVersion v="1.109.0" />

:::tip
將 `max_tokens`（或 Responses 上的 `max_output_tokens`）設得接近您預期的 completion 大小。LiteLLM 會在回應後修正計數器，但過大的上限仍會在呼叫完成前佔用並行請求的 OTPM 容量。
:::

### 請求後（重新對帳） {#post-call-reconciliation}

在成功回應後：

| 計數器 | 記錄內容 |
| --- | --- |
| **ITPM** | 以可計費輸入 `prompt_tokens - cached_tokens` 取代請求前的保留。Anthropic `/v1/messages` 的用量計算 `input_tokens` 加上快取寫入，不含快取讀取 |
| **OTPM** | 以實際的 `completion_tokens` 取代請求前的保留 |

退還會回到持有該保留的那一分鐘。超出保留的用量會計入回應完成所在的那一分鐘，因此在 12:00:59 開始、12:01:20 完成的呼叫，其額外 token 會計入 12:01。<SinceVersion v="1.109.0" />

如果請求**失敗**，兩項保留都會退還，每次失敗的重試或備援嘗試各退還一次。未回報用量的回應會保留其保留量，直到該分鐘結束。

### 具體範例 {#worked-example}

對 `bedrock_mantle/openai.gpt-oss-120b`（`max_output_tokens: 32768`）發出未提供 `max_tokens` 的請求，`itpm: 500000`、`otpm: 100000`：

| 步驟 | ITPM 使用量 | OTPM 使用量 |
| --- | --- | --- |
| 請求前保留 | `12` 輸入估算 | `25000`，即 `otpm` 的四分之一 |
| 回應 | `prompt_tokens=10`、無快取 | `completion_tokens=150` |
| 請求後重新對帳 | `10` 最終 | `150` 最終 |

若沒有明確的 `max_tokens`，請求前的預留量會遠大於最終扣款。這樣的請求最多可同時有四個納入 `otpm`，且每個完成的請求都會釋放其保留量的其餘部分，供同一分鐘內的下一個請求使用。

## 運作方式 {#how-it-works}

| 階段 | ITPM | OTPM |
| --- | --- | --- |
| **請求前** | 保留 `estimated_input` | 保留輸出保留量 |
| **請求後** | 重新對帳為可計費輸入 | 重新對帳為實際 `completion_tokens` |
| **失敗** | 退還 ITPM 保留 | 退還 OTPM 保留 |

**已快取的 prompt tokens**（`prompt_tokens_details.cached_tokens`，或 Anthropic 用量中的 `cache_read_input_tokens`）在回應後會自 ITPM 計費中排除。

## 回應標頭 {#response-headers}

當某個 model group 已設定 `itpm` 或 `otpm` 時，LiteLLM 會回傳：

| 標頭 | 說明 |
| --- | --- |
| `x-ratelimit-limit-input-tokens` | 該 model group 的 ITPM 限制 |
| `x-ratelimit-remaining-input-tokens` | 本分鐘剩餘的 ITPM 容量 |
| `x-ratelimit-reset-input-tokens` | 直到分鐘視窗重設還有幾秒 |
| `x-ratelimit-limit-output-tokens` | 該 model group 的 OTPM 限制 |
| `x-ratelimit-remaining-output-tokens` | 本分鐘剩餘的 OTPM 容量 |
| `x-ratelimit-reset-output-tokens` | 直到分鐘視窗重設還有幾秒 |

## 錯誤回應 {#error-response}

當上游請求前超出限制時：

```json
{
  "error": {
    "message": "Model rate limit exceeded. ITPM limit=500000, current usage=500120",
    "type": "rate_limit_error",
    "code": 429
  }
}
```

訊息中的 `current usage` 包含被拒絕請求的保留量。回應會包含 `retry-after` 標頭（距離目前分鐘視窗重設還有幾秒）。

## 專案層級限制 {#project-level-limits}

在 proxy 上為 [project](./project_management) 強制執行每個模型的 ITPM / OTPM 配額。建立或更新專案時，設定 `model_itpm_limit` 和 `model_otpm_limit`：每一項都會將模型名稱（`model_name` 用戶端請求的名稱）對應到每分鐘 token 限制。

```bash showLineNumbers
curl -X POST 'http://localhost:4000/project/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "project_alias": "my-project",
    "team_id": "<team-id>",
    "models": ["claude-fable-5"],
    "model_itpm_limit": {"claude-fable-5": 300000},
    "model_otpm_limit": {"claude-fable-5": 100000}
  }'
```

使用專案金鑰發出的請求會計入這些限制。強制執行遵循與部署限制相同的保留模型：LiteLLM 會在上游請求前先保留輸入估算值加上有效的輸出上限，然後在回應後與實際用量對帳。不需要 router 設定。proxy 的速率限制器會自動強制執行專案中繼資料。這需要資料庫，因為專案儲存在 proxy DB 中。

### 專案回應標頭 {#project-response-headers}

對具有專案限制的模型，成功回應會包含：

| 標頭 | 說明 |
| --- | --- |
| `x-ratelimit-model_per_project_itpm-limit-tokens` | 該模型的專案 ITPM 限制 |
| `x-ratelimit-model_per_project_itpm-remaining-tokens` | 這一分鐘剩餘的專案 ITPM |
| `x-ratelimit-model_per_project_otpm-limit-tokens` | 該模型的專案 OTPM 限制 |
| `x-ratelimit-model_per_project_otpm-remaining-tokens` | 這一分鐘剩餘的專案 OTPM |

### 專案錯誤回應 {#project-error-response}

任何會超出專案限制的請求都會在上游請求前被 `429` 阻擋：

```json
{
  "error": {
    "message": "Rate limit exceeded for model_per_project_itpm: <project-id>:claude-fable-5. Limit type: tokens. Current limit: 300000, Remaining: 300000. Limit resets at: 2026-08-18 14:48:49 UTC",
    "type": "throttling_error",
    "code": "429"
  }
}
```

## ITPM 與 TPM {#itpm-vs-tpm}

| 設定 | 限制內容 | 使用時機 |
| --- | --- | --- |
| `tpm` | 每分鐘總 token 數（單一計數器） | 舊版合併吞吐量限制 |
| `itpm` + `otpm` | 分別限制輸入與輸出 | 具有明確輸入／輸出 TPM 的提供者文件（Bedrock Mantle） |

請**不要**在同一個部署上同時設定兩種模式。如果存在 `itpm` 或 `otpm`，LiteLLM 會使用 ITPM/OTPM 路徑，並忽略該部署的合併 TPM 追蹤。

## 多實例部署 {#multi-instance-deployment}

ITPM/OTPM 是部署層級的限制，因此其計數器與路由器負載平衡狀態的其餘部分放在一起；金鑰、使用者與團隊的限制則改用[協調 Redis](./coordination_redis)。使用路由器的 Redis 在 proxy 複本之間共享計數器：

```yaml showLineNumbers title="config.yaml"
router_settings:
  optional_pre_call_checks:
    - enforce_model_rate_limits
  redis_host: redis.example.com
  redis_port: 6379
  redis_password: your-password
```

## SDK 使用方式 {#sdk-usage}

```python showLineNumbers title="example.py"
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "gpt-oss-120b",
            "litellm_params": {
                "model": "bedrock_mantle/openai.gpt-oss-120b",
                "itpm": 500_000,
                "otpm": 100_000,
            },
        }
    ],
    optional_pre_call_checks=["enforce_model_rate_limits"],
)

response = await router.acompletion(
    model="gpt-oss-120b",
    messages=[{"role": "user", "content": "Hello"}],
    max_tokens=1024,  # explicit cap avoids over-reserving model max_output_tokens
)
```

## 相關內容 {#related}

- [負載平衡 + 合併 TPM/RPM 強制執行](./load_balancing#enforce-model-rate-limits)
- [動態 TPM/RPM 配置](./dynamic_rate_limit)
- [Bedrock Mantle 配額（AWS）](https://docs.aws.amazon.com/bedrock/latest/userguide/quotas-mantle.html)
