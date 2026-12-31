---
title: "將 LiteLLM 從 OpenTelemetry v1 遷移至 v2"
sidebar_label: "遷移至 OpenTelemetry v2"
description: "將 LiteLLM AI Gateway 追蹤從 OpenTelemetry v1 移至 v2：root、防護欄與 inference span 的變更、舊屬性名稱、上線與回復。"
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 遷移至 OpenTelemetry v2 {#migrating-to-opentelemetry-v2}

OpenTelemetry v2 是 LiteLLM 追蹤的重寫版本。HTTP 伺服器 span 由標準 FastAPI instrumentation 管理，而不是由 LiteLLM 管理；span 模型是有型別的，且提供者屬性詞彙表透過 mapper 鏈進行組合。本指南說明從 [v1 OpenTelemetry 整合](./opentelemetry_integration) 移至 [v2](./opentelemetry_v2) 時會有哪些變更，以及如何在不破壞現有儀表板的情況下完成遷移。

## 啟用 {#turn-it-on}

如果您目前使用 SDK 架構的 `langfuse` 回呼，請改為遵循 [Langfuse SDK 至 OpenTelemetry v2 遷移指南](./langfuse_to_otel_v2_migration)。取代該回呼會改變 ingestion 量、內容擷取與 metadata 語意。此處的說明涵蓋現有的 OTel 回呼。

設定功能旗標並重新啟動 proxy：

```shell
LITELLM_OTEL_V2=true
```

您現有的 `OTEL_*` 環境變數與回呼仍可運作，因此對許多設定來說，這是唯一需要的變更。此旗標只會在啟動時讀取一次。

## 變更內容 {#what-changes}

其中有些變更會讓儀表板或警示在沒有錯誤的情況下變空。請在您儲存的查詢中搜尋下方每一項，並遷移依賴它的查詢。

### 根 span 名稱 {#the-root-span-name}

v1 記錄器會自行建立根 span，並將其命名為 `Received Proxy Server Request`。v2 則讓 FastAPI instrumentation 擁有根 span，並以路由為其命名，例如 `POST /v1/chat/completions`，且會在其上標記 `http.route`。任何以字面值 `Received Proxy Server Request` 為篩選條件的已儲存查詢或警示，都需要改為使用路由名稱或 `http.route`。

### 根 span 上的 HTTP 屬性名稱 {#the-http-attribute-names-on-the-root-span}

v1 會在根 span 上放 `http.request.method`、`http.response.status_code` 與 `url.path`。v2 預設改為傳送較舊的名稱 `http.method`、`http.status_code` 與 `http.target`，且 `LITELLM_OTEL_LEGACY_COMPAT` 不會改變這一點。讀取 `http.response.status_code` 的警示會在沒有錯誤的情況下停止符合。為保留 v1 名稱，請在啟用 v2 時設定 `OTEL_SEMCONV_STABILITY_OPT_IN=http`。請參閱 [server span 上的 HTTP 屬性名稱](./opentelemetry_v2#http-attribute-names)。

### 防護欄 span 移動 {#the-guardrail-span-moves}

在 v1 中，防護欄 span 是 `litellm_request` span 的子項。在 v2 中，它是 LLM 呼叫 span 的同層項目，直接位於請求根之下，因為前置呼叫防護欄是在 LLM 呼叫存在之前執行的。若查詢是透過從推論 span 往下走來找出防護欄 span，則應改為指向請求根。

### 推論 span 名稱與種類 {#the-inference-span-name-and-kind}

v1 預設將推論 span 命名為 `litellm_request`，只有在您啟用實驗性的 semantic conventions 時才會使用 `{operation} {model}`。v2 一律將其命名為 `{operation} {model}`，例如 `chat {{openai_large}}`，span 種類為 `CLIENT`。

### 提供者選擇 {#vendor-selection}

v1 會透過屬性程式碼中的分支，根據回呼名稱挑選提供者屬性樣式。v2 則透過 mapper 鏈組合詞彙表：canonical `genai` mapper 一定存在，而 preset 會在上層加上提供者 mapper。設定 preset callback 仍然是選擇提供者的方式；底層機制已改變，而現在它可讓您在同一個 span 上疊加多種詞彙表。

### 身分標記 {#identity-stamping}

v1 會以明確的逐 span 程式碼，將團隊與金鑰身分標記到每個 span 上。v2 則先將一小組允許清單中的身分值一次性寫入 OpenTelemetry Baggage，接著由 span processor 將其複製到每個 span 上。這通常對儀表板是不可見的，因為產生的鍵（`litellm.team.id`、`litellm.api_key.hash` 等）概念相同；差異在於現在這組值是明確且可設定的允許清單。請參閱 [身分 baggage](/docs/observability/opentelemetry_v2)。

### legacy compat 未涵蓋的名稱 {#names-legacy-compat-does-not-cover}

`LITELLM_OTEL_LEGACY_COMPAT=true` 會保留許多 v1 span 屬性，但不包括這些。讀取其中之一的追蹤查詢會在沒有錯誤的情況下變空，因此請在開啟 v2 時更新它。

| v1 span 屬性 | 在 v2 上使用 |
|---|---|
| `litellm.model_group` | `gen_ai.request.model` |
| `metadata.user_api_key_team_id` | `litellm.team.id` |
| `metadata.user_api_key_team_alias` | `litellm.team.alias` |
| `metadata.user_api_key_hash` | `litellm.api_key.hash` |
| `metadata.user_api_key_alias`、`_user_id`、`_org_id` 與 `_end_user_id` | `litellm.metadata.` 之下的相同鍵，例如 `litellm.metadata.user_api_key_alias` |
| `metadata.requester_metadata` | `litellm.metadata.<key>`，針對您[允許清單](./opentelemetry_v2#request-metadata)中的每個鍵 |
| `error.code`、`error.llm_provider`、`error.stack_trace` 與 `error.provider_specific_fields` | `litellm.provider.` 之下的相同名稱，例如 `litellm.provider.error.code` |
| `guardrail_name`、`guardrail_mode`、`guardrail_status` 與 `guardrail_response` | `litellm.guardrail.name`、`.mode`、`.status` 與 `.response` |
| `gen_ai.input.messages` 與 `gen_ai.output.messages` | 相同名稱，在您設定 [`OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only`](./opentelemetry_v2#capturing-prompts--responses) 之後 |
| `hidden_params` | 無替代項目 |

`gen_ai.request.model` 的意義也會改變。在 v1 LLM span 上它是供應商的模型，在 v2 上它是模型群組。 <SinceVersion v="1.118.0" /> 若要在 LLM span 上保留 v1 的名稱與意義，請設定 `LITELLM_OTEL_PROVIDER_MODEL_AS_REQUEST_MODEL=true`。

### 相同名稱之下改變的值 {#values-that-change-under-the-same-name}

Legacy compat 會在 span 上保留 `gen_ai.system`，但有些值是新的。請更新使用這些值的追蹤篩選器：

| v1 值 | v2 值 |
|---|---|
| `azure` | `azure.ai.openai` |
| `azure_ai` | `azure.ai.inference` |
| `bedrock` | `aws.bedrock` |
| `gemini` | `gcp.gemini` |
| `vertex_ai`、`vertex_ai_beta` | `gcp.vertex_ai` |
| `mistral` | `mistral_ai` |
| `watsonx` | `ibm.watsonx.ai` |
| `xai` | `x_ai` |
| `cohere_chat` | `cohere` |
| `text-completion-openai` | `openai` |

在 LLM span 上，`gen_ai.operation.name` 會從 `acompletion` 變為 `chat`，從 `aembedding` 變為 `embeddings`。`llm.is_streaming` 只會為串流呼叫傳送，因此篩選 `False` 會找不到任何結果。

### 指標 {#metrics}

指標保留 v1 的 `gen_ai.system` 與 `gen_ai.request.model` 值，以及金鑰雜湊、金鑰別名、使用者 ID、團隊 ID、團隊別名與組織 ID 的 `metadata.user_api_key_*` 標籤。只使用這些的查詢仍可運作。

v2 會捨棄其他每個 `metadata.*` 標籤，例如使用者電子郵件、終端使用者與請求者 IP 位址。若要加入呼叫者傳送的鍵，請使用 [`metric_metadata_keys`](./opentelemetry_v2#add-caller-metadata-keys-to-metrics)。

`gen_ai.client.operation.duration` 現在也會計入失敗的呼叫，並帶有 `error.type` 標籤。若要與您的 v1 數字一致，請排除帶有 `error.type` 的序列。

### 成功狀態 {#success-status}

v1 會將成功的 span 狀態設為 `OK`。v2 則保留為 `UNSET`，這是與 FastAPI server span 相符的 semantic-convention 預設值，只有在真正發生錯誤時才會設為 `ERROR`。以狀態 `OK` 為依據的警示，應改為統計非錯誤 span。

### 成本屬性名稱 {#cost-attribute-names}

v2 會重新命名 LLM span 上的成本屬性，且永遠不傳送舊名稱，即使設定 `LITELLM_OTEL_LEGACY_COMPAT=true` 也是如此。讀取舊名稱的追蹤查詢會在沒有錯誤的情況下變空。

| v1 | v2 |
|---|---|
| `gen_ai.cost.total_cost` | `litellm.cost.total` |
| `gen_ai.cost.input_cost` | `litellm.cost.input` |
| `gen_ai.cost.output_cost` | `litellm.cost.output` |
| `gen_ai.cost.cache_read_cost` | `litellm.cost.cache_read` |
| `gen_ai.cost.cache_creation_cost` | `litellm.cost.cache_creation` |
| `gen_ai.cost.tool_usage_cost` | `litellm.cost.tool_usage` |
| `gen_ai.cost.original_cost` | `litellm.cost.original` |
| `gen_ai.cost.discount_*`、`gen_ai.cost.margin_*` | `litellm.cost.discount_*`、`litellm.cost.margin_*` |
| `gen_ai.cost.guardrail_cost` | `litellm.cost.guardrail`，在防護欄 span 上 |
| `gen_ai.cost.reasoning_cost` | 不傳送。它是 `litellm.cost.output` 的一部分 |

在每個 proxy 都執行 v2 之前，請讓每個成本查詢同時讀取兩個名稱。

v2 也會在大多數失敗呼叫上將 `litellm.cost.total` 傳送為 `0`，而 v1 通常什麼都不傳送。請將失敗呼叫排除在成本平均與計數之外。

`gen_ai.usage.cost` 指標保留其名稱，因此建立在其上的面板與警示不需變更。

## 在切換期間保留舊的屬性名稱 {#more-than-one-collector}

v2 預設附帶一個舊版相容 mapper（`LITELLM_OTEL_LEGACY_COMPAT=true`），會在 canonical keys 之外，額外以較舊的 Traceloop key 名稱（`gen_ai.system`、`gen_ai.usage.prompt_tokens`、`gen_ai.usage.completion_tokens`、`llm.is_streaming` 等）輸出相同資料。這就是能夠逐步遷移的原因：啟用 v2 後，讀取舊 token 數與提供者 key 的儀表板仍可正常運作。它不涵蓋[成本名稱](#cost-attribute-names)。您可以依自己的步調，將每個查詢遷移到 canonical `gen_ai.*` keys，然後將 `LITELLM_OTEL_LEGACY_COMPAT=false` 設為停用以移除重複項目。

### 不只一個 collector {#keep-the-old-attribute-names-during-the-cutover}

v1 沒有 collector 清單。若要從 LiteLLM 本身匯出至第二個 collector，每個 collector 都需要一個 Python handler，額外的 handler 需設定 `skip_set_global=True`，而且只有第一個 handler 會收到 proxy 的 root、auth 與 database spans，因此其他 collector 會收到其 parent 永遠不會送達的 LLM spans。v2 會從 config.yaml 的 `callback_settings.otel.exporters` 讀取 collector 清單，並將完整的 trace 傳送給每一個 collector；請參閱[傳送至不只一個 collector](./opentelemetry_v2#send-to-more-than-one-collector)。切換時，請將每個 collector 都放入該清單，包含第一個 handler 的 collector，即使它來自 `OTEL_ENDPOINT`，因為對於 traces 而言，該清單會取代 `OTEL_ENDPOINT`。接著將 `otel` 加入 `litellm_settings.callbacks`（清單在被讀取之前需要這項設定），並移除 Python handlers。v1 會忽略該清單，因此在 `LITELLM_OTEL_V2` 啟用之前，它不會有任何作用。

## 安全上線 {#a-safe-rollout}

1. 在 staging 中啟用 v2，設定 `LITELLM_OTEL_V2=true`，並保持 `legacy_compat` 開啟（預設值）。
2. 確認 traces 有送達，且樹狀結構正確：每個請求有一個 server span，LLM 呼叫 span 位於其下方，防護欄則為同層項目。
3. 針對變更後的 span 名稱、[成本屬性名稱](#cost-attribute-names)與成功狀態變更，更新儀表板與警示。
4. 將屬性查詢從舊版 key 名稱遷移到 canonical `gen_ai.*` keys。
5. 將 `LITELLM_OTEL_LEGACY_COMPAT=false` 設為停用，並確認沒有任何問題。
6. 推出至 production。

## 回復 {#rolling-back}

設定 `LITELLM_OTEL_V2=false`（或將其取消設定）並重新啟動。LiteLLM 會回退到 v1 記錄器，使用您已設定的相同 `OTEL_*` 環境變數與回呼，因此回復不需要其他變更。
