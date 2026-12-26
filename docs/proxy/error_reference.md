# 錯誤參考 {#error-reference}

透過 LiteLLM AI Gateway 的每個失敗請求都會回傳 JSON 錯誤主體與 HTTP 狀態碼。OpenAI 形狀的路由會回傳相容 OpenAI 的主體，而 Anthropic Messages 路由則會回傳 Anthropic 的錯誤主體，說明請參閱 [Anthropic Messages 路由上的錯誤](#errors-on-the-anthropic-messages-routes)，串流例外則請參閱 [串流錯誤](#streaming-errors)。本頁是閱讀這些內容的參考：有效負載包含什麼、哪些錯誤來自閘道而非上游提供者、每個狀態碼與錯誤類型的意義，以及當備援鏈用盡目標時閘道會回傳什麼

如果您只需要快速的提供者與閘道判別規則，請參閱 [診斷錯誤](/docs/proxy/error_diagnosis)。關於各提供者的錯誤代碼與可直接複製貼上的備援修復方式（AWS Bedrock、OpenAI、Anthropic、Azure OpenAI 與 Vertex AI），請參閱 [提供者錯誤指南](/docs/errors)。關於 Python SDK 的例外類別與各提供者對應表，請參閱 [例外對應](/docs/exception_mapping)

## 錯誤有效負載 {#the-error-payload}

傳送到 LLM API 路由（`/chat/completions`、`/completions`、`/embeddings`、`/responses`，以及其他 OpenAI 形狀的端點）的失敗請求，會回傳單一頂層的 `error` 物件：

```json
{
  "error": {
    "message": "litellm.RateLimitError: RateLimitError: OpenAIException - Rate limit reached for {{openai_small}} in organization org-abc on requests per min (RPM): Limit 3, Used 3.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

| 欄位 | 類型 | 說明 |
|---|---|---|
| `error.message` | string | 人類可讀的描述。對於提供者失敗，這是完整的 LiteLLM 例外字串，其中同時嵌入 LiteLLM 例外名稱與提供者例外名稱。這是您用來解析並歸因錯誤的欄位 |
| `error.type` | string or null | 粗略分類。源自閘道的錯誤會帶有 LiteLLM 特定值，例如 `budget_exceeded` 或 `key_model_access_denied`；源自提供者的錯誤則會帶有 OpenAI 風格值，例如 `throttling_error` 或 `invalid_request_error`，且常常是 `null`。請將此視為提示，而非主要訊號 |
| `error.param` | string or null | 若閘道能識別出有問題的請求參數，則會填入。缺少必要欄位時設為 `messages`，模型存取遭拒時設為 `model`，虛擬金鑰問題時設為 `key` |
| `error.code` | string | 幾乎總是 HTTP 狀態碼字串（`"429"`，而非 `429`）。對某些提供者錯誤而言，它反而是提供者自己的錯誤代碼字串，例如 `"invalid_api_key"` 或 `"context_length_exceeded"` |
| `error.provider_specific_fields` | object | 選用。僅當提供者回傳值得保留的結構化細節時才會出現，最值得注意的是 Azure OpenAI 的 `innererror` 內容過濾器分解。請參閱 [例外對應](/docs/exception_mapping#accessing-provider-specific-error-details) |

有三種形狀與上述不同，值得留意

閘道內部未處理的例外會回傳刻意精簡的主體，不含 `param` 或 `code`，因此不會將內部細節洩漏給呼叫端：

```json
{"error": {"message": "Internal server error", "type": "internal_server_error"}}
```

請求不存在的路由會在 LiteLLM 看見之前就被網頁框架拒絕，並回傳框架自己的形狀，而不是 `error` 封套。收到這種回應通常表示路徑錯誤或基礎 URL 錯誤，而非閘道故障：

```json
{"detail": "Not Found"}
```

`/v1/management/*` 端點是獨立的 API 表面，會回傳帶有 `application/problem+json` 內容類型與 `type`、`title`、`status`、`detail` 成員的 [RFC 9457 問題詳細資訊](https://www.rfc-editor.org/rfc/rfc9457)，而不是 `error` 封套。此處文件中的 LLM API 路由不受影響

相對地，格式錯誤的主體會被正規化為標準封套。無法解析的 JSON 會回傳 400，且 `error.param` 設為 `request_body`；而格式正確但欄位型別錯誤的主體會回傳 400，且 `type` 設為 `invalid_request_error`

:::note

`error.code` 是字串，不是整數。這與 [OpenAI Python 函式庫的錯誤物件](https://github.com/openai/openai-python/blob/main/src/openai/types/shared/error_object.py) 相符，因此以 OpenAI SDK 撰寫的用戶端可無須修改而反序列化 LiteLLM 錯誤。請與 `"429"` 比較，或直接讀取 HTTP 狀態列

:::

## Anthropic Messages 路由上的錯誤 {#errors-on-the-anthropic-messages-routes}

<SinceVersion v="1.110.0" />

提供 Anthropic Messages API 的路由會以 [Anthropic 的錯誤形狀](https://docs.claude.com/en/api/errors)回應閘道自身的錯誤，因此 Anthropic SDK 與 Claude Code 讀取這些錯誤的方式，與讀取來自 Anthropic 的錯誤相同。這些路由是 `/v1/messages`、`/v1/messages/count_tokens`、`/claude_code_gateway` 下相同的兩條路由，以及 `/anthropic/` 下的每一條路由。模型清單路由（`/v1/models`、`/models` 與 `/claude_code_gateway/v1/models`）只有在請求送出 `anthropic-version` 標頭時才使用這種形狀；若無此標頭，則維持 OpenAI 主體。自 v1.117.0 起，相同標頭也會在這些根路徑下的單一模型查詢（例如 `/v1/models/{model_id}`），以及 `/v1/skills` 與其下路由上選擇這種形狀，因此 Anthropic SDK 的 `models.retrieve()` 與 skills 呼叫能讀取錯誤類型。這些路由上的請求驗證錯誤屆時會是 422 `invalid_request_error`，其訊息會串連無效欄位，取代 FastAPI 的 `detail` 清單。`/v1/models` 下的 Gemini 路由（`generateContent`、`streamGenerateContent` 與 `countTokens`）以及 `/v1/skills/{skill_id}/archive` 下載，無論有無該標頭，都維持自身的主體。其他所有路由都維持上述 OpenAI 主體。[串流錯誤](#streaming-errors)會說明這些路由上的串流請求如何失敗

一把預算為零的金鑰以 `x-request-id: req-docs-check-1` 標頭呼叫 `/v1/messages` 時，會得到以下主體，且狀態與在 `/v1/chat/completions` 上得到的 422 相同：

```json
{
  "type": "error",
  "error": {
    "type": "invalid_request_error",
    "message": "Budget has been exceeded! Key=zero-budget (sk-...PO3g) Current cost: 0.0, Max budget: 0.0",
    "litellm_error_type": "budget_exceeded"
  },
  "request_id": "req-docs-check-1"
}
```

| 欄位 | 類型 | 說明 |
|---|---|---|
| `type` | string | 永遠是 `"error"` |
| `error.type` | string | 對應 HTTP 狀態的 Anthropic 錯誤類型，見下方表格 |
| `error.message` | string | 與 OpenAI 形狀路由針對此錯誤回傳的訊息相同 |
| `error.litellm_error_type` | string | 選用。在 Messages 處理器之前拋出的錯誤，以及每次模型存取拒絕上設定，值為 OpenAI 形狀路由放在 `error.type` 中的 LiteLLM 錯誤類型（例如 `budget_exceeded`、`team_model_access_denied`、`token_not_found_in_db`）。若只會重複 `error.type` 或該狀態的預設類型，則會省略。 |
| `request_id` | string | 選用。請求的 `x-request-id` 標頭值，僅在用戶端有送出時才會出現。當串流請求在閘道呼叫提供者之後失敗時，此欄位會缺失。`/anthropic/` 路由上的提供者錯誤則會改為帶有 Anthropic 自身的 `request_id`，如下所述 |
| `error.provider_specific_fields` | object | 選用。與 OpenAI 形狀主體所帶有的提供者細節相同 |
| `error.litellm_call_id` | string | 選用。當 `general_settings.include_call_id_in_error_body` 開啟時才設定。請參閱 [回報問題](#reporting-a-problem) |
| `error.details` | object | 選用，自 v1.111.0 起。針對 [訊息執行緒](/docs/anthropic_unified#message-threads-beta)錯誤的機器可讀代碼，例如 `{"error_code": "thread_not_found"}` |

這些路由上沒有 `error.code` 或 `error.param`，因此請從 HTTP 狀態列讀取狀態

:::tip

在 `error.type` 中比對 `budget_exceeded` 這類閘道錯誤類型的程式碼，在這些路由上必須改讀 `error.litellm_error_type`，因為 `error.type` 存放的是 Anthropic 針對該狀態的類型。[閘道錯誤類型](#gateway-error-types)表格列出了這些值

有一種預算拒絕沒有 `error.litellm_error_type`。由防護欄加到請求上的標籤所對應的預算，是在 Messages 處理器內部檢查，因此會回傳 422，且 `error.type` 設為 `api_error`，訊息則以 `Budget has been exceeded! Tag=` 開頭

:::

閘道在請求到達 Messages 處理器之前拋出的錯誤（驗證、模型存取、預算、格式錯誤的主體、請求大小上限，以及 [准入控制](/docs/proxy/server_tuning#per-worker-admission-control)），會依下列方式將狀態對應到 `error.type`：

| 狀態 | `error.type` |
|---|---|
| 400 | `invalid_request_error` |
| 401 | `authentication_error` |
| 402 | `billing_error` |
| 403 | `permission_error` |
| 404 | `not_found_error` |
| 409 | `conflict_error` |
| 413 | `request_too_large` |
| 429 | `rate_limit_error` |
| 500 | `api_error` |
| 503，來自准入控制 | `overloaded_error` |
| 504 | `timeout_error` |
| 529 | `overloaded_error` |
| 408，以及任何其他 5xx | `api_error` |
| 任何其他 4xx，例如 422 預算拒絕 | `invalid_request_error` |

模型存取拒絕在這些路由上會回傳 404 `not_found_error` <SinceVersion v="1.117.0" />（這是 Anthropic 自身 API 對其不提供的模型名稱所回傳的狀態）。這適用於未被允許使用所請求模型的金鑰、團隊、使用者、客戶、組織、專案或代理程式，以及團隊、角色或範圍不允許使用該模型的 JWT。`error.litellm_error_type` 仍會指出閘道類型（例如 `team_model_access_denied` 或 `customer_model_access_denied`）。自 1.117.0 起，團隊不允許使用該模型的 JWT 在每條路由上都會得到 `team_model_access_denied`，而角色或範圍不允許的則得到 `key_model_access_denied`（較舊版本給的是 `auth_error`）。Claude Code（已在 2.1.337 與 2.1.341 上測試）會將其 `apiKeyHelper` 金鑰上的 403 視為已到期的憑證，並重新執行 helper 數分鐘。在 404 時，它只會顯示自身提示一次（要求使用者用 `/model` 選擇另一個模型），然後不再重試。較舊版本原本會回傳 403（1.85.0 之前，金鑰、團隊、使用者、組織與專案拒絕為 401），因此任何捕捉 Anthropic SDK 的 `PermissionDeniedError` 來處理被拒模型的程式碼，自 1.117.0 起也必須捕捉 `NotFoundError`，而且只要其任一 proxy 仍在執行較舊版本，就應該同時捕捉兩者。OpenAI 形狀路由對於 proxy 本身拒絕的模型仍回傳 403。skills 路由與單一模型查詢在拒絕時也維持其無 `anthropic-version` 標頭時回傳的狀態，該標頭只改變主體。透過 Anthropic 路由將請求轉送到另一個 LiteLLM proxy 的 proxy，會在每條路由上回傳該 proxy 的 404。

`/anthropic/` 路由沒有 Messages 處理器，因此閘道在這些路由上的自身錯誤（包括速率限制）都使用此表格，並帶有 `error.litellm_error_type`

在 `/v1/messages`、count_tokens 與 `/claude_code_gateway` 路由上，處理器處理請求時拋出的錯誤（例如閘道速率限制、提供者拒絕、逾時或未知模型名稱），在 400、401、403、404、413、429、500 與 529 時帶有 Anthropic 的類型，而在任何其他狀態（包括 402、409 與 504）時則為 `api_error`。這些錯誤不帶有 `error.litellm_error_type`，上述模型存取拒絕除外。提供者錯誤仍會在 `error.message` 中指出提供者，與 OpenAI 形狀路由上的做法相同；例外是串流請求中提供者逾時或中斷連線的情況，說明請參閱 [串流錯誤](#streaming-errors)：

```json
{
  "type": "error",
  "error": {
    "type": "invalid_request_error",
    "message": "litellm.BadRequestError: AnthropicException - {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"max_tokens: 100000000 > 128000, which is the maximum allowed number of output tokens for claude-haiku-5-5\"},\"request_id\":\"req_...\"} ..."
  }
}
```

`/anthropic/` 路由是直通路由，因此提供者在這些路由上的錯誤就是 Anthropic 自身的回應，會原樣傳回。閘道在這些路由上的自身錯誤沒有 `request-id` 回應標頭。提供者錯誤的 `error.message` 不會指出提供者，且其 `request_id` 是 Anthropic 的值，與 `request-id` 回應標頭相同，即使是用戶端已送出 `x-request-id` 的情況也一樣：

```json
{"type":"error","error":{"type":"invalid_request_error","message":"max_tokens: 100000000 > 128000, which is the maximum allowed number of output tokens for claude-haiku-5-5"},"request_id":"req_011Ch9u1XnKBcB7mazDjbXH1"}
```

因此，閘道速率限制會回傳 429，且 `error.type` 設為 `rate_limit_error`。在 `/v1/messages` 與 `/claude_code_gateway` 路由上，它沒有 `error.litellm_error_type`，且訊息以 `Rate limit exceeded for` 開頭。在 `/anthropic/` 路由上，它的 `error.litellm_error_type` 設為 `throttling_error`，且訊息以 `litellm.RateLimitError:` 開頭。[回應標頭](#response-headers)與 [是閘道還是提供者？](#is-it-the-gateway-or-the-provider)之下的 429 標頭規則在此不適用，因此請用本節針對任何錯誤所述的方式來區分兩者。提供者的 429 會在 `error.message` 中指出提供者，或在 `/anthropic/` 路由上帶有 `request-id` 標頭，而閘道的 429 則兩者皆無

在 Messages 處理器之外拋出的非預期例外，在這些路由上會回傳 500 與 `{"type": "error", "error": {"type": "api_error", "message": "Internal server error"}}`，且在用戶端有送出 `x-request-id` 時會加上 `request_id`。在 `/v1/messages`、count_tokens 與 `/claude_code_gateway` 路由上，於處理器內部拋出的例外則會如上所述帶有其自身的訊息。無法解析的 JSON 會回傳 400，且 `error.type` 設為 `invalid_request_error`，不帶有 `error.litellm_error_type`

## 回應標頭 {#response-headers}

失敗回應上的標頭會帶有 JSON 主體沒有的診斷內容

| 標頭 | 出現時機 | 說明 |
|---|---|---|
| `x-litellm-call-id` | 驗證成功後的任何失敗 | 此請求的關聯 ID。這是您在支援單中應引用、以及在記錄中搜尋的值；它將 HTTP 回應與閘道的記錄行、spend-log 列與 OpenTelemetry trace 連結在一起。驗證失敗時不會出現，因為在指派呼叫 ID 之前就已被拒絕 |
| `retry-after` | 閘道速率限制與路由器冷卻期 | 等待秒數。請參閱下方關於其出現所代表意涵的註記 |
| `rate_limit_type` | 閘道速率限制 | 哪個維度超標：`requests`、`tokens` 或 `concurrent_requests` |
| `reset_at` | 閘道速率限制 | 超出視窗重設的 UTC 時間戳記 |
| `rate_limited_by` | 閘道速率限制 | 哪個限制超標，以限制器的命名為準：`api_key`、`team`、`end_user`、`model_per_key`、`model_per_team`、`model_per_end_user`、`model_per_project` 等。與 `rate_limit_type` 一起判讀：`model_per_end_user` 加上 `tokens` 表示客戶的 `model_tpm_limit` |
| `x-litellm-key-rpm-limit`、`x-litellm-key-max-budget`、`x-litellm-key-spend` | 驗證後的大多數失敗 | 呼叫用金鑰的已設定上限與目前支出，因此您可以確認是否真的是金鑰本身的限制 |
| `x-litellm-timeout` | 已到達部署的請求失敗 | 該次呼叫生效中的逾時值（以秒計） |
| `x-should-retry` | 提供者可能已建立的檔案、batch、影片、character 或 container 建立 | 一律為 `false`。OpenAI SDK 看到它時會跳過自動重試。請參閱[可能已存在的建立](#creates-that-may-already-exist) |

只有成功回應才會出現三類標頭，因此不要以它們來建立失敗處理：`llm_provider-*`（上游自身的回應標頭，連同前綴原樣轉送）、`x-ratelimit-*`（上游的速率限制計數器）、以及 `x-litellm-attempted-retries` / `x-litellm-attempted-fallbacks`（成功所花的重試次數與備援跳轉次數）

:::tip

`retry-after` 是強烈的歧義消除訊號。閘道會在自己的速率限制與冷卻期上設定它，且在 OpenAI 形狀的路由上不會將提供者的 `retry-after` 轉送到錯誤回應。因此，在這些路由上，帶有 `retry-after` 的 429 是閘道的限制；沒有它的 429 則是提供者的限制。`/anthropic/` 路由會將提供者的 `retry-after` 傳回，因此在 Anthropic Messages 路由上，請改用 [Anthropic Messages 路由上的錯誤](#errors-on-the-anthropic-messages-routes)中的檢查方式

:::

## 是閘道還是提供者？ {#is-it-the-gateway-or-the-provider}

閘道會包裝每個上游失敗，並在 `error.message` 中標示兩層。請由外而內閱讀：

```
litellm.RateLimitError: RateLimitError: OpenAIException - Rate limit reached ...
^^^^^^^^^^^^^^^^^^^^^^                  ^^^^^^^^^^^^^^^
LiteLLM's normalized class              the provider that actually failed
```

出現 `<Provider>Exception` 權杖表示請求已離開閘道、到達提供者，且被提供者拒絕。若沒有該權杖，則表示閘道在呼叫提供者之前或取代呼叫提供者時，就已自行拒絕請求

| 回應中的訊號 | 來源 |
|---|---|
| `message` 包含 `OpenAIException`、`AnthropicException`、`AzureException`、`BedrockException`、`VertexAIException`，或任何其他 `<Provider>Exception` | 上游提供者 |
| `message` 不包含提供者名稱，且 `type`（在 Anthropic Messages 路由上為 `litellm_error_type`）是 LiteLLM 值，例如 `budget_exceeded`、`expired_key`、`token_not_found_in_db`、`key_model_access_denied` | LiteLLM 閘道 |
| `message` 以 `No deployments available for selected model` 或 `There are no healthy deployments for this model` 開頭 | LiteLLM 閘道（路由） |
| 在 OpenAI 形狀的路由上，帶有 `retry-after`、`rate_limit_type`、`rate_limited_by` 或 `reset_at` 標頭的 429 | LiteLLM 閘道（速率限制） |
| 在 OpenAI 形狀的路由上，沒有這些標頭的 429 | 上游提供者 |

範例一，閘道來源。虛擬金鑰上限低於其累積支出，因此請求會以 HTTP 422 被拒絕，且在任何提供者被呼叫之前就已被拒絕：

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=analytics-team (sk-...W8TA) Current cost: 0.06, Max budget: 0.05",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

範例二，提供者來源。一個 429，其訊息指出了提供者，且有效負載不帶有任何閘道的速率限制標頭：

```json
{
  "error": {
    "message": "litellm.RateLimitError: RateLimitError: OpenAIException - Rate limit reached for {{openai_small}} in organization org-abc on requests per min (RPM): Limit 3, Used 3.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## HTTP 狀態碼 {#http-status-codes}

閘道回傳底層失敗的狀態碼，而不是一律壓成 500。對提供者失敗而言，這是提供者自己的狀態；對閘道失敗而言，則是閘道所選擇的狀態

| 狀態 | 典型來源 | 意義 | 重試？ |
|---|---|---|---|
| 400 | 兩者皆可 | 請求格式錯誤、未知模型名稱、超出 context window，或內容政策違規。閘道端的 400 會在 `error.param` 中標出缺少的參數 | 否，請修正請求 |
| 401 | 兩者皆可 | 閘道：虛擬金鑰未知或已過期。提供者：為該 deployment 設定的憑證被拒絕 | 否 |
| 403 | 閘道 | 存取限制會阻止呼叫者使用所請求的模型或工具，[閘道錯誤類型](#gateway-error-types)會指出是哪一項限制。自 1.117.0 起，[Anthropic Messages 路由](#errors-on-the-anthropic-messages-routes)上的模型拒絕會回傳 404。 | 否 |
| 404 | 兩者皆可 | 所請求的模型或路由不存在。自 1.117.0 起，呼叫者未被允許使用該模型時，Anthropic Messages 路由也會回傳 404。 | 否 |
| 408 | 兩者皆可 | 呼叫已超過目前生效的逾時時間。訊息會同時回報設定的逾時與已經過的時間 | 是，搭配 backoff |
| 422 | 兩者皆可 | 閘道：金鑰、團隊、使用者或標籤的支出上限已達到（`budget_exceeded`）。提供者：提供者接受了請求的結構，但無法處理其內容 | 否 |
| 429 | 兩者皆可 | 已超出速率限制。請參見下方的 [這是哪一種 429？](#which-429-is-this) | 是，並遵守 `retry-after` |
| 499 | 用戶端 | 用戶端已中斷連線，上游呼叫已取消 | 不適用 |
| 500 | 兩者皆可 | 閘道：未處理的內部錯誤。提供者：提供者端錯誤，包括連往提供者時的網路失敗，會顯示為 `InternalServerError ... Connection error.` | 是，搭配 backoff |
| 503 | 提供者 | 提供者回報自身不可用或過載 | 是，搭配 backoff |

關於 500 與 503 的說明。從未抵達提供者的連線（DNS 失敗、連線遭拒、錯誤的 `api_base`）會回報為 500，並在訊息中顯示 `Connection error.`，而不是 502 或 503。503 表示提供者有回應，並告知您它不可用

## 閘道錯誤類型 {#gateway-error-types}

這些 `error.type` 值由閘道本身產生。看到其中之一代表失敗過程中沒有涉及提供者。在 [Anthropic Messages 路由](#errors-on-the-anthropic-messages-routes)上，於 Messages 處理器之前拋出的錯誤會在 `error.litellm_error_type` 中帶有相同的值；例外是該值僅為其狀態的預設類型時，例如 4xx 上的 `invalid_request_error`

| `error.type` | 狀態 | 原因 | 該怎麼做 |
|---|---|---|---|
| `token_not_found_in_db` | 401 | 虛擬金鑰不存在 | 以 `/key/generate` 發出金鑰 |
| `expired_key` | 401 | 該金鑰的 `expires` 時間戳記已過 | 發出新金鑰，或使用 `/key/update` 延長這個金鑰 |
| `auth_error` | 401 或 403 | 一般性驗證失敗，包括 JWT 驗證失敗與 JWT 拒絕（例如沒有團隊的權杖） | 檢查憑證，以及 JWT 驗證時的 issuer 設定 |
| `auth_provider_unavailable` | 503 | 驗證請求所需的身分提供者，例如其 JWKS 端點，不可連線 | 檢查至身分提供者的網路可達性 |
| `key_model_access_denied` | 403，或自 1.117.0 起在 [Anthropic Messages 路由](#errors-on-the-anthropic-messages-routes)上為 404 | 該金鑰的 `models` 清單未包含所請求的模型，或 JWT 的角色或範圍不允許它 | 將模型加入金鑰，或呼叫 `/v1/models` 以查看該金鑰可使用哪些項目 |
| `team_model_access_denied`, `user_model_access_denied`, `customer_model_access_denied`, `org_model_access_denied`, `project_model_access_denied`, `agent_model_access_denied` | 403，或自 1.117.0 起在 Anthropic Messages 路由上為 404 | 同樣的限制套用在團隊（包括 JWT 的團隊）、使用者、客戶、組織、專案或代理程式層級 | 在該類型所命名的物件上授與存取權 |
| `tool_access_denied` | 403 | 所請求的工具不在該金鑰或團隊的 allowed-tools 清單中 | 將工具加入允許清單 |
| `key_vector_store_access_denied`, `team_vector_store_access_denied`, `user_vector_store_access_denied`, `org_vector_store_access_denied` | 401 | 呼叫者不得使用所請求的 vector store | 將該 store 加入該類型所命名物件上的 `object_permission.vector_stores` |
| `team_member_permission_error` | 401 | 呼叫者缺少執行此管理動作所需的 team-member 權限 | 請 team admin 執行，或授與該權限 |
| `key_search_tool_access_denied`, `team_search_tool_access_denied`, `user_search_tool_access_denied` | 403 | `search_tool_deny_by_default` 已啟用，且該類型所命名的金鑰、團隊或使用者未授與所請求的 search tool | 將工具加入該類型所命名物件上的 `object_permission.search_tools` |
| `budget_exceeded` | 422 | 已達到金鑰、團隊、使用者或其他支出上限。訊息會回報目前花費與最高預算。設定 `litellm_settings.budget_exceeded_status_code: 429` 可改為回傳 429。代理程式工作階段上限（`max_budget_per_session`）會回傳 429 `throttling_error` | 提高預算，或等待預算視窗重設 |
| `throttling_error` | 429 | 已超出 RPM、TPM 或最大平行請求上限。也用於提供者 429，因此請檢查標頭以區分 | 使用 `retry-after` 進行 back off |
| `invalid_request_error` | 400 | 必要參數遺失或格式錯誤。`error.param` 會指出其名稱 | 修正請求主體 |
| `bad_request_error` | 400 | 一般性的閘道端請求拒絕 | 閱讀訊息 |
| `not_found_error` | 404 | 所參照的物件不存在 | 檢查 id |
| `no_db_connection` | 400 或 503 | 端點需要資料庫。未設定資料庫且呼叫者未使用主金鑰時為 400；已設定的資料庫無法連線時為 503 | 設定 `DATABASE_URL`，或檢查資料庫健康狀態 |
| `internal_server_error` | 500 | 未處理的閘道例外 | 檢查閘道記錄中相符的 `x-litellm-call-id` |

目前路由失敗不會設定明顯的 `error.type`；請改以訊息前綴識別

| 訊息前綴 | 狀態 | 原因 |
|---|---|---|
| `No deployments available for selected model` | 429 | 模型群組中的每個 deployment 在重複失敗後都進入冷卻期。訊息會列出正在冷卻的 deployment ids 與剩餘秒數。失敗記錄會列出此請求本可使用的 deployment 及其 `api_base`，位於 [`error_information.error_cooldown_deployments`](/docs/proxy/logging_spec#standardloggingpayloaderrorinformation) |
| `There are no healthy deployments for this model` | 400 | 該模型群組沒有任何可處理此請求的 deployment |
| `Not allowed to access model due to tags configuration` | 401 | 基於標籤的路由將此呼叫者的每個 deployment 都排除在外 |
| `No deployments available - crossed budget` | 429 | 基於提供者預算的路由已耗盡每個候選 deployment 的預算 |

## 這是哪一種 429？ {#which-429-is-this}

429 是閘道與提供者都大量使用的唯一狀態，因此值得單獨檢查。在 OpenAI 形狀的路由上，請依照下列順序檢視回應。在 Anthropic Messages 路由上，請改用 [Anthropic Messages 路由上的錯誤](#errors-on-the-anthropic-messages-routes)中的檢查方式

閘道速率限制會設定 `retry-after`、`rate_limit_type`、`rate_limited_by` 和 `reset_at`。`rate_limited_by` 會指出觸發的限制（下方為 `api_key`），因此您不必解析訊息；訊息會以文字重述該限制：

```json
{
  "error": {
    "message": "Rate limit exceeded for api_key: b2f139a7... Limit type: requests. Current limit: 1, Remaining: 0. Limit resets at: 2026-08-27 00:15:18 UTC",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

閘道預算上限預設不是 429：它會回傳 422，且 `type` 設為 `budget_exceeded`，除非 `litellm_settings.budget_exceeded_status_code` 已設為 429。路由冷卻會設定 `retry-after`，並以 `No deployments available for selected model` 開頭。任何其他訊息中帶有 `<Provider>Exception` 的情況，都是提供者自己的節流，而且閘道在回傳前已用盡其設定的重試與備援

從 Python SDK 來看，這個分類不需要解析字串即可取得。每個 `litellm.RateLimitError` 都帶有來自 `RateLimitErrorCategory` 的 `category` 屬性，以及來自 `RateLimitType` 的 `rate_limit_type` 屬性：

```python showLineNumbers
import litellm
from litellm.exceptions import RateLimitErrorCategory

try:
    response = litellm.completion(model="{{openai_small}}", messages=[{"role": "user", "content": "hi"}])
except litellm.RateLimitError as e:
    if e.category == RateLimitErrorCategory.LITELLM_RATE_LIMIT:
        print(f"LiteLLM's own limiter: {e.rate_limit_type}")
    elif e.category == RateLimitErrorCategory.VENDOR_RATE_LIMIT:
        print("the upstream provider throttled us")
```

`category` 是 `litellm_rate_limit`、`vendor_rate_limit`、`litellm_batch_rate_limit` 或 `vendor_batch_rate_limit` 其中之一。`rate_limit_type` 是 `requests`、`tokens`、`concurrent_requests`、`budget` 或 `max_iterations` 其中之一。兩者也都會寫入 `StandardLoggingPayload.error_information`，因此自訂回呼與 metrics pipeline 可以在不解析自由文字的情況下，依原因區分 429

## 重試與備援 {#retries-and-fallbacks}

在閘道回傳錯誤之前，會先依模型群組所設定的重試與備援政策進行處理。重試會再次嘗試同一個模型群組；備援會切換到不同的模型群組。設定請參見 [備援（提供者故障轉移）](/docs/proxy/reliability)

**當整條鏈都失敗時，閘道會重新拋出原始例外。** 您收到的狀態碼、`error.type` 與 `error.code` 會是 *第一個* 模型群組失敗的結果，而不是最後一個備援的結果。某個群組的主模型以 500 失敗，而其備援以 503 失敗，則回傳 500。

之後訊息會附加備援嘗試歷史。以下方範例來看：主 `mock-500` 以 `InternalServerError` 失敗，`Available Model Group Fallbacks` 顯示嘗試過的鏈，`Error doing the fallback` 則回報最後一跳傳回的內容

```json
{
  "error": {
    "message": "litellm.InternalServerError: InternalServerError: OpenAIException - The server had an error while processing your request. Sorry about that!. Received Model Group=mock-500\nAvailable Model Group Fallbacks=['mock-503']\nError doing the fallback: litellm.ServiceUnavailableError: ServiceUnavailableError: OpenAIException - The engine is currently overloaded, please try again later.No fallback model group found for original model_group=mock-503. Fallbacks=[{'mock-500': ['mock-503']}]",
    "type": null,
    "param": null,
    "code": "500"
  }
}
```

這個設計有三個重點

`No fallback model group found for original model_group=<name>` 表示該群組未設定任何備援，因此主錯誤會原樣回傳。這本身不是失敗；而是閘道在說明為什麼沒有進行故障轉移

備援詳細資訊是由 `litellm.expose_router_debug_in_errors` 附加的，且預設為啟用。將其設為 `False` 可從回傳給呼叫者的訊息中移除路由細節，包括已設定的備援目標名稱。重試次數則會另外附加，並顯示為 `LiteLLM Retried: 2 times, LiteLLM Max Retries: 2`

成功的備援在回應本文中是不可見的，正常情況下會是 200。請從 `x-litellm-attempted-fallbacks` 標頭偵測，並讀取 `x-litellm-model-group` 以取得實際處理該請求的群組。這些標頭只會在成功時存在，因此失敗的鏈結必須從 `error.message` 或閘道記錄重建

### 可能已存在的建立 {#creates-that-may-already-exist}

<SinceVersion v="1.113.0" />

提供者可能已建立的建立不會重試，也不會備援。所謂可能已建立，是指等待提供者回應時逾時、傳出後失去連線，或收到未帶 `x-should-retry: true` 的 504，或帶 `x-should-retry: false` 的 408 或 5xx 的建立。也包括上傳到模型群組的檔案，而該群組中的另一個部署已上傳過；LiteLLM 無法讀取回應的影片／character／container 建立（回應 502）；以及提供者已建立、但 LiteLLM 既無法記錄也無法取消的 managed batch <SinceVersion v="1.117.0" />。哪些失敗仍會重試，請參閱[逾時的建立只傳送一次](/docs/proxy/reliability#creates-that-time-out-are-sent-once)。閘道會以該錯誤本來就會有的狀態回應。就逾時而言，該狀態在傳往 OpenAI 或 Azure 的檔案或 batch 建立是 500，在其他提供者（Mistral 等）以及影片與 container 建立則是 408，因此請以 `x-should-retry: false` 標頭比對，而非狀態。它會加上該標頭，並在 `error.message` 結尾加上一則註記。資料列指名模型群組（在 `enable_loadbalancing_on_batch_endpoints` 下）的檔案上傳，以及傳往模型群組的影片或 container 建立，還會在註記之前收到 `LiteLLM: model group '<name>' failed with the error above. No fallback was attempted.`。batch 建立與以 `model` 欄位指名其群組的上傳則不會。以下是沒有資料庫的 proxy 上，傳往 OpenAI 的檔案上傳逾時的範例：

```json
{
  "error": {
    "message": "Request timed out.\n\nThe provider may already have created this file, so check your newest files before you send it again",
    "type": "internal_server_error",
    "param": null,
    "code": "500"
  }
}
```

在沒有資料庫的 proxy 上，請列出您傳送到的提供者上最新的檔案或 batch，並使用您實際想建立的那一個，然後再重新傳送。單純的 `GET /v1/files` 或 `GET /v1/batches` 會列出 OpenAI 帳戶。若要列出 Azure 上傳，您會使用 `GET /azure/v1/files` 或 `GET /v1/files?custom_llm_provider=azure`。清單路由不會讀取 `files_settings`。它們會列出呼叫者的團隊或金鑰可使用的該提供者某個部署的帳戶，否則列出提供者的環境變數，例如 `AZURE_API_KEY` 與 `OPENAI_API_KEY`。因此兩把金鑰可能列出不同的帳戶。如果 `files_settings` 或模型群組上傳將建立傳往另一個帳戶，您需要透過提供者自己的 API 前往該帳戶。如果 `enable_loadbalancing_on_batch_endpoints` 透過資料列將上傳路由到模型群組，檔案到達提供者時名稱會是 `modified_file.jsonl`。因此您需要尋找該名稱與上傳時間。

在有資料庫的 proxy 上，呼叫者的檔案與 batch 清單會顯示 LiteLLM 已記錄的內容，而逾時的建立將沒有記錄。因此檔案或 batch 的註記會依呼叫者而異 <SinceVersion v="1.117.0" />。較舊的版本在每個 proxy 上都會有無資料庫的註記。proxy 管理員（`proxy_admin` 或 `proxy_admin_viewer`）會被告知檢查提供者自己的檔案或 batch 清單。其他任何呼叫者會被告知該檔案不會出現在其清單中，並應重新傳送以取得可使用的檔案 id，或在 batch 的情況下，請其 LiteLLM 管理員去提供者處尋找（因為第二次傳送可能執行兩次）。只有 `proxy_admin` 會在 `GET /v1/containers` 中看到逾時建立留下的 container，因此收到 container 註記的其他呼叫者應請其 LiteLLM 管理員去尋找。

影片、character 與 container 建立在每個 proxy 上都會各自加上自己的註記 <SinceVersion v="1.116.0" />（首見於 `v1.116.0-rc.1`）。以下是這些註記，以便您在記錄中比對：

```text
# file, no database
The provider may already have created this file, so check your newest files before you send it again
# batch, no database
The provider may already have created this batch, so check your newest batches before you send it again
# file, database, not an admin
The provider may already have created this file, but LiteLLM has no record of it, so it will not show in your file list. Send it again to get a file id you can use
# batch, database, not an admin
The provider may already have created this batch, but LiteLLM has no record of it, so it will not show in your batch list and you cannot cancel it here. Ask your LiteLLM admin to look for it at the provider before you send it again, since a second send may run it twice
# file, database, admin
The provider may already have created this file, but LiteLLM has no record of it, so your file list here may not show it. Check the provider's own file list before you send it again
# batch, database, admin
The provider may already have created this batch, but LiteLLM has no record of it, so it will not show in your batch list. Look for it at the provider before you send it again, since a second send may run it twice
# video
The provider may already have created this video, so check with the provider before you send it again
# character
The provider may already have created this character, so check with the provider before you send it again
# container
The provider may already have created this container, so check your newest containers before you send it again
```

## 串流錯誤 {#streaming-errors}

串流請求會依失敗發生的時間，以兩種方式之一失敗，且您的用戶端必須同時處理兩者

在第一個區塊之前失敗，與非串流失敗無法區分。回應會是 HTTP 錯誤狀態，並帶有一般的 JSON `error` 本文，而且不會開啟串流：

```
HTTP/1.1 500 Internal Server Error
content-type: application/json

{"error":{"message":"litellm.InternalServerError: InternalServerError: OpenAIException - ...","type":null,"param":null,"code":"500"}}
```

在串流開始之後失敗，無法變更狀態碼，因為那時已經是 200。閘道會將錯誤以最終 SSE 事件送出，並承載相同的 `error` 物件：

```
HTTP/1.1 200 OK
content-type: text/event-stream

data: {"id":"chatcmpl-...","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","content":"Hel"}}]}

data: {"id":"chatcmpl-...","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"lo"}}]}

data: {"error": {"message": "litellm.APIConnectionError: APIConnectionError: OpenAIException - The server had an error while processing your request. Sorry about that!", "type": null, "param": null, "code": "500"}}
```

在 `/v1/messages`、count_tokens 與 `/claude_code_gateway` 路由上，於回應開啟之前失敗的串流請求，會得到 HTTP 錯誤狀態與 [Anthropic 錯誤主體](#errors-on-the-anthropic-messages-routes)，但其狀態與訊息不一定與相同請求在非串流情況下相同。當提供者在送出第一個區塊之前逾時或中斷連線時，狀態為 500，`error.type` 為 `api_error`，且訊息不會指出提供者。相同請求在非串流情況下會得到 408，以及指出 `AnthropicException` 的訊息：

```
HTTP/1.1 500 Internal Server Error
content-type: application/json

{"type":"error","error":{"type":"api_error","message":"Timeout on reading data from socket"}}
```

回應開啟後，狀態已是 200，錯誤會以 SSE 訊框到達。[Keepalive ping](/docs/proxy/timeout#keepalive-pings-for-idle-streaming-connections) 可能會在第一個區塊之前就開啟回應，因為閘道會在提供者安靜時送出 `: ping` 註解。當呼叫提供者失敗時，例如因為無法連到提供者，串流會以一個 Anthropic `error` 事件結束，且沒有 `data: [DONE]`，Anthropic SDK 會將其作為錯誤拋出：

```
HTTP/1.1 200 OK
content-type: text/event-stream; charset=utf-8

: ping

: ping

event: error
data: {"type": "error", "error": {"type": "api_error", "message": "litellm.Timeout: AnthropicException - litellm.Timeout: Connection timed out. Timeout passed=4.0, time taken=4.003 seconds\n\nLiteLLM: model group 'claude-unreachable' failed with the error above. No fallback was attempted."}}
```

當提供者開啟自身的串流，然後在送出第一個事件之前失敗時，相同的錯誤主體會以不帶 `event:` 名稱的 `data:` 行到達，後面接著 `data: [DONE]`。Anthropic SDK 只會讀取帶有事件名稱的訊框，因此會在沒有錯誤、也沒有事件的情況下結束串流：

```
HTTP/1.1 200 OK
content-type: text/event-stream; charset=utf-8

: ping

: ping

data: {"type":"error","error":{"type":"api_error","message":"Timeout on reading data from socket"}}

data: [DONE]
```

一個封鎖串流回應的 `post_call` 防護欄，會在這些路由上同樣送出 OpenAI 的 `data: {"error": ...}` 訊框與 `data: [DONE]`。狀態為 400；若 keepalive ping 已先開啟回應，則為 200

在 `/anthropic/` 路由上，串流開始後的失敗不會送出任何錯誤事件。閘道會關閉連線，因此串流會提早停止，而 curl 會回報 `transfer closed with outstanding read data remaining`

沒有提供者名稱的 500、不帶事件名稱的 `data:` 行，以及針對防護欄封鎖的 OpenAI 訊框，都是閘道已知的缺口，因此後續版本可能會改變它們。請以以下檢查為依據建立處理方式，這些檢查在現在與修復後都適用，而不是依賴確切的訊框

在將任何 SSE 負載視為區塊之前，請檢查每個 SSE 負載是否包含 `error` 鍵，這可捕捉 OpenAI 訊框、Anthropic `error` 事件，以及不帶事件名稱的 `data:` 行。在 Anthropic Messages 路由上，若串流結束時沒有 `message_stop` 事件，也請視為失敗。只檢查 HTTP 狀態的用戶端，會把串流中途失敗記錄成成功，但完成內容不完整

## 例外參考 {#exception-reference}

Python SDK 會拋出型別化例外，且這些例外繼承自對應的 OpenAI 例外類別，因此既有的 OpenAI 錯誤處理可直接沿用。完整表格（包含每個提供者可拋出的例外）請見 [例外對應](/docs/exception_mapping)。摘要如下：

| 狀態 | 例外 | 備註 |
|---|---|---|
| 400 | `BadRequestError` | |
| 400 | `ContextWindowExceededError` | `BadRequestError` 的子類別；可啟用上下文視窗備援 |
| 400 | `ContentPolicyViolationError` | `BadRequestError` 的子類別；可啟用內容政策備援 |
| 400 | `UnsupportedParamsError` | `BadRequestError` 的子類別 |
| 401 | `AuthenticationError` | |
| 403 | `PermissionDeniedError` | |
| 404 | `NotFoundError` | 針對未知模型名稱拋出 |
| 408 | `Timeout` | |
| 422 | `UnprocessableEntityError` | |
| 422 | `BudgetExceededError` | 閘道預算上限；包含 `current_cost` 與 `max_budget`。狀態來自 `litellm.budget_exceeded_status_code`（預設為 422） |
| 429 | `RateLimitError` | 包含 `category` 和 `rate_limit_type` |
| 500 | `APIConnectionError` | 任何未對應錯誤的基準情況 |
| 500 | `APIError` | |
| 503 | `ServiceUnavailableError` | |
| >=500 | `InternalServerError` | 任何未對應的 500 類提供者回應 |

每個 LiteLLM 例外都帶有 `status_code`、`message` 和 `llm_provider`，以及在提供者提供結構化細節時的 `provider_specific_fields`

## 重現這些錯誤 {#reproducing-these-errors}

您不需要有故障的提供者來測試錯誤處理。將部署指向回傳您想測試之狀態的本機 HTTP 伺服器，然後透過閘道呼叫它

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: always-429
    litellm_params:
      model: openai/fail-429
      api_base: http://127.0.0.1:8199/v1
      api_key: sk-mock
  - model_name: unreachable
    litellm_params:
      model: openai/anything
      api_base: http://127.0.0.1:9/v1
      api_key: sk-mock
```

上方的 `unreachable` 部署完全不需要模擬伺服器；port 9 會拒絕連線，這可直接重現 500 `Connection error.` 路徑。若要重現閘道端錯誤，請用您想觸發的限制建立金鑰，然後透過它呼叫：

```bash showLineNumbers
# 403 key_model_access_denied
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "restricted", "models": ["{{openai_small}}"]}'

# 429 throttling_error, on the second call within the same minute
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "capped", "rpm_limit": 1}'

# 422 budget_exceeded, once accrued spend passes the cap
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "tiny-budget", "max_budget": 0.05}'
```

若要測試備援耗盡，請將一個永遠失敗的模型群組設為另一個的備援，然後呼叫主要項目。請參閱 [備援（提供者故障移轉）](/docs/proxy/reliability)

## 回報問題 {#reporting-a-problem}

請提供失敗回應中的 `x-litellm-call-id`。它是閘道記錄、spend-log 資料列、該請求的 OpenTelemetry trace，以及 Admin UI 的 Logs 頁面之間的連結鍵，也是最快取得答案的方式

除了它之外，還請提供完整的 `error` 物件、HTTP 狀態、回應標頭，以及您請求的 `model`。如果訊息中包含 `<Provider>Exception`，請先查看提供者自己的狀態頁面；是閘道回報了失敗，但不是它造成的

只印出 `str(e)`（`Error code: 400 - {...}`）的用戶端會漏掉標頭，因此也可以把 id 寫入錯誤本文。設定 `general_settings.include_call_id_in_error_body: true` 後，閘道寫出的每個 JSON 錯誤都會在本文中帶有與標頭相同的值。預設為關閉，因此在您開啟之前，錯誤本文會與現有內容逐位元組保持相同

```yaml
general_settings:
  include_call_id_in_error_body: true
```

在 OpenAI 形狀的路由（`/v1/chat/completions`、`/v1/responses`，包含串流首個區塊錯誤）以及 `/v1/messages` 上，id 會位於 `error` 物件內，而這正是 OpenAI SDK 保留為 `e.body` 的部分：

```json
{"error": {"message": "Invalid model name passed in model=gpt-nope", "type": "invalid_request_error", "param": "model", "code": "400", "litellm_call_id": "019b2c4d-e5f6-7890-abcd-ef1234567890"}}
```

```json
{"type": "error", "error": {"type": "invalid_request_error", "message": "Invalid model name passed in model=gpt-nope", "litellm_call_id": "019b2c4d-e5f6-7890-abcd-ef1234567890"}}
```

直通路由會轉送提供者自己的錯誤本文，因此會在頂層加上 id，而提供者的 `error` 物件則維持原樣：

```json
{"type": "error", "error": {"type": "not_found_error", "message": "model: claude-nope"}, "litellm_call_id": "019b2c4d-e5f6-7890-abcd-ef1234567890"}
```

此設定只會在閘道已於 JSON 本文上設定 `x-litellm-call-id` 標頭的位置加入 id，因此 422 請求驗證錯誤、在 id 存在之前就被拒絕的驗證失敗、串流中途到達的錯誤，以及非 JSON 的直通本文都不會改變

若要查看閘道向上游送出的確切請求，請以 `--detailed_debug` 重新啟動，或設定 `LITELLM_LOG=DEBUG`，或將 `"litellm_request_debug": true` 加到單一請求本文中。請參閱 [除錯](/docs/proxy/debugging)
