---
title: "模型成本對照表欄位參考"
description: "LiteLLM 從模型成本對照表項目或部署的 model_info 讀取的每個能力、限制與推理欄位，及其值與效果。"
---

# 模型成本對照表欄位參考 {#model-cost-map-field-reference}

{/* keep-version-note */}

本頁列出 LiteLLM 從[模型成本對照表](./model_cost_map)項目與部署的 `model_info` 讀取的欄位，並說明每個欄位是什麼、可以取哪些值。價格欄位（`*_cost_per_*` 與 `*_token_cost*`）有特定的命名慣例，涵蓋於[模型成本對照表](./model_cost_map#every-price-is-usd-per-billable-unit)與[新增模型計價](../provider_registration/add_model_pricing)。本頁涵蓋其他所有欄位。

## 欄位可以設定在哪裡 {#where-a-field-can-be-set}

相同的欄位名稱可在三個位置使用。隨附的對照表（[`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)）為所有人描述一個模型。[自訂成本對照表](./keep_prices_up_to_date#serve-your-own-cost-map)會為您的安裝取代隨附的對照表。`litellm.register_model()` 會新增一個項目（或將其欄位合併進既有項目），因此它沒有的欄位會保留目前的值。`config.yaml` 中部署上的 `model_info` 會覆寫該部署的對照表項目（下述僅限對照表的欄位除外）。LiteLLM 也會把大多數 `model_info` 欄位複製到該部署後端模型的共用項目上，因此它們適用於呼叫該模型的每個部署與模型群組。價格、`off_peak_pricing`、`scheduled_pricing`、`token_count_model`、`token_count_*framing` 欄位、`reasoning_modes`、`reasoning_contexts`、`supports_pdf_input`、`supports_assistant_prefill`、`supports_continuation`、`deprecation_date`、`successor_model`、`supports_all_json_schema_keywords` 以及少數 Bedrock 與 Claude 旗標，會留在該單一部署上。token 限制只有在成本對照表沒有該模型的 token 限制時才會被複製。僅限對照表的欄位只從成本對照表項目讀取（LiteLLM 以模型名稱查詢）。自訂成本對照表或 `register_model()` 可以變更它們，但部署的 `model_info` 不行，下面的各列會把這一點寫得很清楚。

```yaml
model_list:
  - model_name: my-reasoner
    litellm_params:
      model: openai/my-reasoner
      api_base: https://my-endpoint.example.com/v1
    model_info:
      max_input_tokens: 200000
      supports_reasoning: true
      reasoning_effort_levels: ["low", "medium", "high"]
```

## 如何判讀布林旗標 {#how-to-read-a-boolean-flag}

每個 `supports_*` 欄位都是布林值，其中大多數有三種狀態：`true`、`false` 或缺席。缺席表示對照表不作主張。對於大多數功能旗標，`litellm.supports_*()` 會回傳 `False`，`GET /model/info` 會回傳 `null`。許多請求路徑只會在明確的 `false` 時修改請求，因此缺席的旗標本身不會阻止 LiteLLM 傳送某項功能。用來關閉預設值的旗標（例如 `supports_sampling_params`、`bedrock_converse_supports_strict_tools`）只在為 `false` 時生效。「未設定時」欄會告訴您欄位缺席時 LiteLLM 會怎麼做。對於沒有確切項目的 ID，[備援泛化規則](../fallback_generalizations.md)可以從模型家族提供能力旗標。有些規則也會填補確切項目留空的旗標。在 Anthropic、Azure AI、Bedrock 與 Vertex AI 上，ID 為家族名稱加版本（例如 `claude-sonnet-4-5`）的 Claude 項目，若留空 `supports_vision`、`supports_pdf_input`、`supports_function_calling`、`supports_tool_choice`、`supports_parallel_function_calling`、`supports_response_schema`、`supports_system_messages`、`supports_prompt_caching`、`supports_reasoning` 與 `supports_assistant_prefill`，會回報 `true`。其他形式的 ID（例如 `claude-3-5-haiku-20241022`、`claude-mythos-preview`）不會得到填補，因此它們留空的旗標會保持缺席。少數提供者有自己的預設值，因此在旗標缺席時，`litellm.supports_web_search()` 在 xAI 上回傳 `True`，`litellm.supports_function_calling()` 在 Fireworks AI 上回傳 `True`。

## 身分、限制與生命週期 {#identity-limits-and-lifecycle}

| 欄位 | 值 | 意義 |
|---|---|---|
| `litellm_provider` | [提供者](../providers)名稱，例如 `openai`、`bedrock`、`vertex_ai` | 該項目所屬的提供者。每個項目都必須設定。若未設定，LiteLLM 會使用請求中的提供者。 |
| `mode` | `chat`、`completion`、`responses`、`embedding`、`image_generation`、`image_edit`、`video_generation`、`audio_transcription`、`audio_speech`、`realtime`、`moderation`、`rerank`、`search`、`ocr`、`vector_store`、`guardrail`、`decisions`、`evaluation`、`extraction` | 模型所服務的端點類型。這決定了使用哪條請求路徑與哪些價格欄位。沒有 `mode` 的項目在 `/model/info` 上會有 `mode: null`，健康檢查與備援規則會將它視為 `chat`。 |
| `max_input_tokens` | 整數 | 模型接受的最大提示，以 token 計。 |
| `max_output_tokens` | 整數 | 模型回傳的最大完成，以 token 計。 |
| `max_tokens` | 整數 | 舊版。`litellm.get_model_info()` 回傳 `max_output_tokens`，若缺失則回傳 `max_input_tokens`。`/model/info` 也是如此，除非部署自身的 `model_info` 設定了 `max_tokens`（它會照寫的顯示）。`litellm.get_max_tokens()` 只回傳 `max_output_tokens`。沒有請求路徑會讀取寫入的值。 |
| `supported_endpoints` | 路由清單，例如 `["/v1/chat/completions", "/v1/responses"]` | 模型可被呼叫的 OpenAI 風格路由。路由器只有在部署也設定了 [`enforce_supported_endpoints: true`](#deployment-only-fields) 時才會強制執行該清單。在部署的 `model_info` 上，若清單包含 `/v1/messages` 或 `/v1/responses`，而提供者沒有該路由的內建支援，LiteLLM 會直接將那些請求未經轉換地轉發到部署的 `api_base`。成本對照表清單兩者都不做，不過有些提供者會讀取成本對照表清單來挑選路由。例如 Bedrock、Bedrock Mantle 與 GitHub Copilot 只有在清單中有 `/v1/responses` 時，才會把 `/v1/responses` 呼叫傳送到它們原生的 Responses API，否則會將它們轉換為 chat completions。若成本對照表清單非空且其中沒有 `/v1/chat/completions`，OpenRouter 會把影像生成與影像編輯呼叫傳送到它的 Images API，而非 chat completions。<SinceVersion v="1.114.0" /> |
| `supported_modalities` | `text`、`image`、`audio`、`video` 的清單 | 模型會接受的輸入類型。若輸入清單恰好是 `["audio"]` 且輸出清單省略 `audio`，LiteLLM 會依音訊長度為 Gemini Live `/v1/realtime` 模型計費。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supported_output_modalities` | `text`、`image`、`audio`、`video`、`code` 的清單 | 模型可產生的輸出類型。Gemini 用它決定預設輸出預算，而清單不含 `audio` 的 Gemini Live 模型在 `/v1/realtime` 上會以文字回應。助理影像的思想簽章由 `mode: image_generation` 決定，而非此清單。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supported_regions` | 區域名稱清單（例如 `["global", "us-central1"]`） | Vertex AI 模型所服務的區域清單。沒有區域的請求會傳送到第一個區域。請求不在清單中的區域時，會傳送到第一個區域（並記錄警告）。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `output_vector_size` | 整數 | 嵌入維度（用於 `embedding` 模型）。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `tpm`、`rpm` | 整數 | 每分鐘 token 數與請求數。以用量為基礎的路由會先從部署的 `litellm_params` 讀取它們，再從 `model_info` 讀取，若所有部署都耗盡會回傳 429。它們會從成本對照表餵入 `/model_group/info` 的總計。 |
| `aliases` | 模型名稱清單 | 解析到此項目的其他名稱（例如帶日期的版本）。不從 `litellm.register_model()` 或部署的 `model_info` 讀取。 |
| `alias_of` | 一個模型鍵 | 將該項目標記為所給項目的別名（該項目提供其欄位）。該列不要放其他東西。LiteLLM 會忽略該列上的任何其他欄位並記錄警告。在 proxy 上，對別名名稱的請求會由指向所給項目的設定模型服務（若存在），因此它會以該模型的身分被授權、速率限制、預算控制、計價與記錄。若有多個這樣的設定模型，會服務設定順序中第一個呼叫者可呼叫的。別名名稱上設定的存取與限制隨後不再適用，proxy 在啟動時會記錄警告，指出每個仍帶有它們的設定項目、金鑰與團隊。<SinceVersion v="1.114.0" /> |
| `deprecation_date` | `YYYY-MM-DD` | 提供者淘汰該模型的日期。 |
| `deprecation_source` | URL | 說明淘汰日期的提供者頁面。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `successor_model` | 模型名稱 | 提供者建議遷移到的模型。 |
| `source` | URL 或文字 | 該項目的價格與限制來自何處。 |
| `comment`、`metadata` | 文字、物件 | 給查看對照表的人的備註。服務請求時不會讀取。 |

## 推理欄位 {#reasoning-fields}

`supports_reasoning` 回答模型是否真的會推理。各等級旗標與 `reasoning_effort_levels` 告訴您它會接受哪些 `reasoning_effort` 值。這驅動了下方的支援推理強度清單與每條路由上的 `reasoning_effort` 檢查（不過當然只有部分路由真的強制執行旗標，各列會寫清楚）。若 LiteLLM 接收 `/v1/messages` 請求，並將它轉換為 chat completions 或 Responses API 呼叫給沒有原生 Messages 路由的提供者，當模型的支援清單省略 `minimal`、`xhigh` 與 `max` 時，它會以清單中的一個等級取代。若沒有清單，`minimal` 會變成 `low`，`xhigh` 與 `max` 會變成 `high`。

| 欄位 | 值 | 未設定時 | 意義 |
|---|---|---|---|
| `supports_reasoning` | `true`、`false` | 在 `/model/info` 與下方清單中不是推理模型。在 Groq、xAI、Z.AI、Cerebras、Together AI、Fireworks AI、Mistral、Perplexity 與大多數其他內建的 OpenAI 相容提供者上，`reasoning_effort` 會得到 400，或在 `drop_params` 下被丟棄。OpenAI 依模型名稱而非此旗標做決定，因此它會把 `reasoning_effort` 傳送給 o 系列、GPT-5 與它不認得的任何模型，並以相同方式拒絕其他所有模型（例如 `gpt-4o`）。Hosted vLLM、OpenRouter 與 DeepSeek 仍會傳送它。備援規則可為 Claude、OpenAI 與 Gemini 模型家族設定它 | 模型確實接受推理參數。`false` 會清空支援清單。在 OpenAI `/v1/responses` 上，`false` 會讓帶有 `reasoning` 的請求以 400 失敗，或在 `drop_params` 下丟棄它。有些 chat 整合（例如 OpenAI GPT-5 與 adaptive Claude 模型）依模型做決定，完全不看此旗標。 |
| `reasoning_effort_levels` | `none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max` 的清單 | 等級取自各等級旗標 | 模型會接受的確切等級。存在時它會覆寫各等級旗標。請連同 `supports_reasoning: true` 一起設定，因為 `/model_group/info` 清單會忽略既沒有該旗標也沒有各等級旗標的項目上的它。在部署的 `model_info` 上，它也會讓 proxy [將請求捨入到已宣告的等級](../reasoning_content#reasoning-effort-levels)。成本對照表清單也會在 Mistral 與 Sarvam 上捨入請求（永遠向上），並在 Z.AI 上依設定的 `reasoning_effort_rounding` 方向捨入。Sarvam 會忽略經 `register_model()` 加入的清單。 |
| `supports_none_reasoning_effort` | `true`、`false` | 接受（但 Azure GPT-5 chat 部署需要 `true` 才能接受 `none` 並在支援清單中顯示它）。有一條備援規則適用於沒有對照表項目的 Claude 5 以上 ID，將它設為 `false`（這只會把 `none` 從支援清單中移除）。載入遠端成本對照表的 proxy 會在重新啟動或成本對照表重新載入時具備此規則。使用 `LITELLM_LOCAL_MODEL_COST_MAP=True` 者會在 1.114.0 得到它。 | 接受 `reasoning_effort: "none"`。沒有 `true`，`none` 不會在 GPT-5 模型上解鎖 `temperature`、`top_p` 或 `logprobs`。在 `drop_params` 下，`/v1/messages` 會向沒有強度清單的 OpenAI 模型發出請求，導致 `none` 被丟棄。Codex 路由也是如此，除非每個部署都設定了 `true`。 |
| `supports_minimal_reasoning_effort` | `true`、`false` | 接受（Gemini 3 與更新版本除外，在那裡除非旗標為 `true` 或模型是 Flash 模型，`minimal` 會以 `low` 傳送。Adaptive Claude 模型永遠傳送 `low`） | 模型接受 `minimal`。`false` 會在與 `low` 相同的路由上得到 400，或在 `drop_params` 下被丟棄。在 Gemini 3 與更新版本上它是 `low`（Flash 模型亦同）。Claude、Gemini 2.5、Groq 與 OpenAI 相容提供者都忽略它。 |
| `supports_low_reasoning_effort` | `true`、`false` | 接受 | 模型接受 `low`。`false` 會導致 OpenAI、Azure 與 Azure AI GPT-5 chat、OpenAI o 系列 chat、針對 OpenAI GPT 模型的 Bedrock Converse，以及 OpenAI、Azure、Bedrock 與 Vertex AI `/v1/responses` 路由以 400 拒絕 `low`，或在 `drop_params` 下直接丟棄它。Claude、Gemini、Groq 與 OpenAI 相容提供者仍會傳送它。 |
| `supports_medium_reasoning_effort` | `true`、`false` | 接受 | 模型接受 `medium`。`false` 會在 OpenAI GPT-5 與 o 系列 chat、針對 OpenAI GPT 模型的 Bedrock Converse，以及 OpenAI、Bedrock 與 Vertex AI `/v1/responses` 路徑上得到 400，或在 `drop_params` 下被丟棄。Azure、Azure AI 與 Vertex AI 只從以無提供者前綴的模型名稱為鍵的項目讀取旗標（例如 `vertex_ai/meta/muse-wonder-1.0` 對應 `meta/muse-wonder-1.0`），不從它們自己的項目讀取。支援清單中仍有 `medium`，而在 Claude 上 `true` 代表支援 `output_config.effort`。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_high_reasoning_effort` | `true`、`false` | 接受 | 模型接受 `high`。`false` 會在 OpenAI GPT-5 與 o 系列 chat、針對 OpenAI GPT 模型的 Bedrock Converse，以及 OpenAI、Bedrock 與 Vertex AI `/v1/responses` 路徑上得到 400，或在 `drop_params` 下被丟棄。Azure、Azure AI 與 Vertex AI 只從以無提供者前綴的模型名稱為鍵的項目讀取旗標（例如 `vertex_ai/meta/muse-wonder-1.0` 對應 `meta/muse-wonder-1.0`），而非從它們自己的項目讀取。支援清單中仍包含 `high`，而 `true` 在 Claude 上受支援（計為支援 `output_config.effort`）。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_xhigh_reasoning_effort` | `true`、`false` | 在 GPT-5 chat completions 或 Gemini 上不接受。Claude 將它作為 `output_config.effort` 拒絕（那是 adaptive 模型用於 `reasoning_effort` 的形式），但非 adaptive 的 Claude 模型會把 `reasoning_effort: "xhigh"` 作為思考預算傳送。OpenAI o 系列 chat、針對 OpenAI GPT 模型的 Bedrock Converse 與 OpenAI/Azure `/v1/responses` 都會傳遞它，只會拒絕 `false`。有一條備援規則適用於 Claude 5 以上 ID（沒有對照表項目），將它設為 `true`。因此 LiteLLM 會為它們傳送 `output_config.effort: "xhigh"`。已載入遠端成本對照表的 proxy 會在重新啟動或成本對照表重新載入時具備此規則，使用 `LITELLM_LOCAL_MODEL_COST_MAP=True` 者會從 1.114.0 起具備它。 | 模型接受 `xhigh`。 |
| `supports_max_reasoning_effort` | `true`、`false` | 從支援清單中排除。GPT-5 模型仍會傳遞 `max`，除非 `reasoning_effort_levels` 明確排除它。Adaptive Claude 模型會接受它，其他 Claude 模型會把 `reasoning_effort: "max"` 作為思考預算傳遞。 | 模型會接受 `max`。非 adaptive 的 Claude 模型需要它才能做 `output_config.effort: "max"`（否則 LiteLLM 會拒絕它）。 |
| `default_reasoning_effort` | `none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max` | LiteLLM 假設推理開啟 | 請求未指定時模型使用的強度。若在 GPT-5 模型上且也設定了 `supports_none_reasoning_effort: true`、`none`，則沒有 `reasoning_effort` 的請求將被允許傳送非預設的 `temperature`、`top_p` 與 `logprobs`（否則 LiteLLM 會丟棄或拒絕它們）。在 `/v1/messages` 上對 Claude 以外的模型，`none` 也會阻止 LiteLLM 把未帶思考傳送的 `output_config.effort` 轉成 `reasoning_effort`。在那裡，帶有 adaptive 思考且沒有強度的請求會得到部署的 `litellm_params.reasoning_effort`，否則得到此值（若它不是 `none`），否則得到 `high`。<SinceVersion v="1.114.0" /> 第一個 1.114.0 RC 將具備該預設值，而在 1.108 LTS 線上，v1.108.23 是第一個具備它的版本。 |
| `reasoning_effort_rounding` | `up`、`down` | [`reasoning_effort_rounding`](./config_settings#litellm_settings---reference) `litellm_settings` 鍵，其預設為 `up` | 僅限部署 `model_info`。當請求的等級不在部署自身的 `reasoning_effort_levels` 中時使用的方向。`none` 永遠不捨入。 |
| `reasoning_modes`、`reasoning_contexts` | 清單（例如 `["standard", "pro"]`、`["auto", "current_turn", "all_turns"]`） | 任何值都會在 OpenAI 推理模型與任何沒有固定清單的提供者上傳遞。有些提供者確實有固定清單（例如 `chatgpt` 與 `github_copilot` 上只有 `standard`） | 模型會接受的 `reasoning.mode` 與 `reasoning.context` 值。在對 OpenAI 的 chat completions 請求上，未列出的值會導致 400，或在 `drop_params` 下被丟棄。當 LiteLLM 把 chat completions 或 `/v1/messages` 請求轉換為 OpenAI Responses API 時，未列出的值會在 `drop_params` 下被丟棄，否則照原樣傳送。沒有 `drop_params` 時，帶有未列出值的已轉換 chat completions 請求，會在 `fireworks_ai`、`github_copilot`、`perplexity` 與 `xai` Responses 路由上導致 400。直接傳送到 `/v1/responses` 的請求會未經檢查地傳遞該值。 |
| `supports_adaptive_thinking` | `true`、`false` | 不是 adaptive。備援規則為 Anthropic、Azure AI、Bedrock 與 Vertex AI 上的 Claude 4.6 與更新版本，以及沒有對照表項目的 Claude 4.6 與更新版本 ID 設定 `true` | 透過 `output_config.effort` 而非思考 token 預算取得強度的 Claude 模型。 |
| `supports_legacy_thinking` | `true`、`false` | LiteLLM 會把帶有 `budget_tokens` 的 `thinking.type: "enabled"` 改寫為 adaptive 思考，強度由預算對映。備援規則為 Anthropic、Azure AI、Bedrock 與 Vertex AI 上的 Claude 4.6，以及沒有對照表項目的 Claude 4.6 ID 設定 `true` | 仍照傳送的樣子接受帶有 `budget_tokens` 的 `thinking.type: "enabled"` 的 adaptive Claude 模型。 |
| `thinking_always_on` | `true`、`false` | 思考可以關閉。備援規則會為 Claude Fable 與 Mythos ID，以及沒有對照表項目的 Claude Opus 與 Sonnet 5.5 以上 ID 設定 `true`。 | 永遠思考的模型（例如某些 Claude 與 GLM 模型）。在 Claude 上，LiteLLM 會省略 `thinking.type: "disabled"` 並記錄警告。在 GLM 上，LiteLLM 會以 `low` 強度保持思考開啟。在帶有 `supports_between_tools_thinking: true` 的 Claude 模型上，LiteLLM 會傳送 `thinking.type: "between_tools"` 代替 `thinking.type: "disabled"` 與 `reasoning_effort: "none"`。在所有其他 Claude 模型上，`reasoning_effort: "none"` 會得到 400，或在 `drop_params` 下被丟棄。<SinceVersion v="1.114.0" /> 第一個 1.114.0 RC 將具備它，而在 1.108 LTS 線上，v1.108.24 是第一個具備它的版本。 |
| `thinking_on_by_default` | `true`、`false` | 除非明確要求否則關閉，或當 `thinking_always_on` 為 `true` 時開啟。備援規則為沒有對照表項目的 Claude 5 以上 ID 設定 `true`。 | 當請求未說明時會「思考」的 Claude 模型。在那些模型上，`reasoning_effort: "none"` 會傳送 `thinking.type: "disabled"`，除非 `thinking_always_on` 也為 `true`。 |
| `supports_between_tools_thinking` | `true`、`false` | 不支援，因此永遠思考的模型會遵循 `thinking_always_on` 列。備援規則會為沒有對照表項目的 Claude Sonnet 5.5 以上給出 `true`。 | 永遠思考且接受 `thinking.type: "between_tools"` 的 Claude 模型。在每條把請求對映到 Anthropic 思考設定的路由上，LiteLLM 會傳送 `between_tools` 代替 `reasoning_effort: "none"` 與 `thinking.type: "disabled"`，且支援清單中會有 `none`，除非 `supports_none_reasoning_effort` 為 `false`。沒有對照表項目的 Sonnet 5.5 以上 ID，會從 `supports_xhigh_reasoning_effort` 列中的備援規則得到該旗標的 `false`，因此即使 `none` 請求可行，它們的清單中也不會有 `none`。<SinceVersion v="1.114.0" /> 第一個 1.114.0 RC 將具備它，而在 1.108 LTS 線上，v1.108.24 是第一個具備它的版本。 |
| `supports_output_config` | `true`、`false` | 由各等級旗標決定 | 接受 `output_config.effort` 的 Claude 模型。 |
| `supports_anthropic_thinking_payload` | `true`、`false` | `false` | Databricks 模型，LiteLLM 為它把 `reasoning_effort` 轉成 Anthropic `thinking` 物件，而非直接傳遞。Databricks Claude 模型因其名稱而屬於此情況，因此它與其他模型（例如 Databricks Gemini）相關。請求中的 `thinking` 物件無論如何都會傳遞。 |
| `bedrock_output_config_effort_ceiling` | `low`、`medium`、`high`、`xhigh`、`max` | 沒有上限 | Bedrock 會為該模型達到的最大強度。LiteLLM 會把更高的強度封頂在上限。在此情境中，LiteLLM 把 `max` 排在 `xhigh` 之下，因此 `xhigh` 的上限會讓 `max` 通過，而 `max` 的上限會把 `xhigh` 降到 `max`。 |

### 支援的推理強度清單 {#the-supported-reasoning-efforts-list}

`GET /model_group/info` 為每個模型群組回傳 `supported_reasoning_efforts`，因此用戶端可以只顯示模型實際接受的等級。

```bash
curl http://localhost:4000/model_group/info -H "Authorization: Bearer $LITELLM_API_KEY"
```

```json keep-model-ids
{
  "data": [
    {
      "model_group": "gpt-6.2-sol",
      "supported_reasoning_efforts": ["low", "medium", "high", "xhigh", "max"]
    },
    {
      "model_group": "gemini-3.8-flash",
      "supported_reasoning_efforts": ["none", "low", "medium", "high"]
    }
  ]
}
```

LiteLLM 依此順序為每個部署建構清單。`supports_reasoning: false` 給出空清單。既未設定 `supports_reasoning: true` 也未設定任何各等級旗標的項目，若成本對照表描述了該部署，也給出空清單，若沒有則給出 `null`。自身 `model_info` 設定了 `mode` 的部署被視為未被成本對照表描述，因此那裡的非推理模型會回答 `null`，整個群組會顯示 `null`。否則，`reasoning_effort_levels` 清單會作為答案回傳，依 `none` 到 `max` 排序，未知者被丟棄。若沒有這樣的清單，LiteLLM 從 `medium` 與 `high` 開始，除非其旗標為 `false`，否則加入 `none`、`minimal` 與 `low`，且只有在其旗標為 `true` 時才加入 `xhigh` 與 `max`。在 Azure GPT-5 項目上，只有在 `supports_none_reasoning_effort` 為 `true` 時才加入 `none`。在 Anthropic、Azure AI、Bedrock、Bedrock Mantle、Databricks 或 Vertex AI 上，帶有 `thinking_always_on: true` 且沒有 `supports_between_tools_thinking: true` 的項目也是如此（儘管若旗標為 `true`，請求仍會拒絕 `none`）。`supports_medium_reasoning_effort` 與 `supports_high_reasoning_effort` 對清單沒有影響。在上述範例中，`gemini-3.8-flash` 設定了 `supports_minimal_reasoning_effort: false`，因此省略 `minimal`。帶有 `supports_reasoning: true` 且沒有各等級旗標與 `reasoning_effort_levels` 的項目，結果為 `null`（LiteLLM 無從判斷）。沒有對照表項目的 Claude 5 以上會從備援規則得到其各等級旗標（見 `xhigh` 與 `none` 列），因此它們被包含在內。在項目或部署的 `model_info` 上設定 `reasoning_effort_levels`，即可為這樣的模型取得清單。有多個部署的群組只會列出每個部署都接受的等級。若群組中任何部署回答 `null`，整個群組會顯示 `null`。

## 訊息、工具與結構化輸出 {#messages-tools-and-structured-output}

| 欄位 | 未設定時 | 意義 |
|---|---|---|
| `supports_system_messages` | 回報為 `false`，或在 Claude 項目上經備援規則為 `true`。Gemini 與 Vertex AI Gemini 的系統提示會合併進第一則使用者訊息。o 系列 OpenAI 模型的系統訊息會以使用者訊息傳送，其他所有模型不受影響。 | 接受 `system` 角色訊息。 |
| `supports_mid_conversation_system` | 在 Anthropic 路由上，或在 LiteLLM 傳送給其他提供者的 `/v1/messages` 請求上不受支援。備援規則會讓 Claude 4.8 以上使用 `true`。OpenAI 相容與 hosted vLLM 路由上的 chat completions 與 `/v1/responses` 請求會將它視為受支援（唯一例外是 Fireworks AI `/v1/responses`）。除非部署的 `model_info` 或隨 LiteLLM 附帶的成本對照表設定了 `true`，否則它會把開頭的系統訊息與任何後續的 developer 訊息移入 `instructions`，而僅來自自訂成本對照表或 `register_model()` 的 `true` 並不足夠。 | 會接受開頭系統區塊之後的 `system` 訊息。若模型不接受，LiteLLM 會在傳送前改寫後續的系統訊息。 |
| `supports_assistant_prefill` | 回報為 `false`，或在 Claude 項目上經備援規則為 `true`。路由器的 continuation 備援隨後將該模型視為不受支援。Bedrock Converse 與 Responses bridge 只在 `false` 的情況下修改請求 | 可以從預先填入的最後一則助理訊息繼續。 |
| `supports_function_calling` | 回報為 `false`（在 Fireworks AI 上為 `true`，並在 Claude 項目上經備援規則為 `true`）。有些整合隨後會拒絕 `tools` 或直接忽略它們（例如 OpenAI o 系列與針對它未列出的模型家族的 Bedrock Converse），而 together_ai 仍會傳送它們。對於帶有 `web_search_options` 的串流或 `drop_params` chat completions 請求，網頁搜尋攔截也不會執行搜尋（LiteLLM 經由 Responses API 傳送的 OpenAI、Azure 與 ChatGPT 模型除外）。 | 接受 `tools`。 |
| `supports_tool_choice` | 回報為 `false`，或在 Claude 項目上經備援規則為 `true`。Bedrock Converse、Cohere、Fireworks AI、Azure AI 與 OpenAI GPT-5 chat 都會為 `tool_choice` 回傳 400，或在 `drop_params` 下丟棄它。其他所有提供者仍會傳遞它。 | 接受 `tool_choice`。 |
| `supports_parallel_function_calling` | `false`（或在 Claude 項目上經備援規則為 `true`） | 可以在單一回合中回傳多個工具呼叫。 |
| `supports_forced_tool_use` | 允許 | `false` 是會拒絕強制工具的 `tool_choice` 的 Claude 模型。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_tool_search` | `false`，但備援規則會讓 Anthropic、Azure AI、Bedrock 與 Vertex AI 上的 Claude 4.5 以上使用 `true` | 支援針對延遲工具的提供者端工具搜尋。 |
| `supports_search_tool` | 由部署提供者決定 | 只與部署 `model_info` 相關。Codex 模型目錄是否包含該模型的 Codex `tool_search`？ |
| `supports_computer_use` | `false` | 支援 computer use 工具。 |
| `supports_web_search` | 回報為 `false`（`litellm.supports_web_search()` 除外，它在 xAI 上回傳 `True`）。Groq（其 compound 模型除外）與 Perplexity 都會以 400 拒絕 `web_search_options`，或在 `drop_params` 下直接丟棄它。路由器仍會把帶有 web search 工具的請求傳送給部署。 | 支援提供者內建的 web search。對於 `tools` 中帶有 web search 工具的請求，路由器會省略自身 `model_info` 設定為 `false` 的部署，若那樣沒有部署剩下，會回傳 429。成本對照表的 `false` 只會被回報，永遠不用於影響路由。 |
| `supports_url_context` | `false` | 支援 Gemini 的 URL context 工具。 |
| `supports_search_tools_with_functions` | `false` | 在單一請求中同時接受內建搜尋工具與函式工具的 Gemini 模型。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_response_schema` | 回報為 `false`（Fireworks AI、Databricks、Predibase、LM Studio 與 Nebius 上永遠為 `true` 的情況除外），並在 Claude 項目上經備援規則為 `true`。Groq、Z.AI、Gemini 與 Vertex AI 都透過工具呼叫或提示傳遞結構描述，而 together_ai 仍傳遞 `response_format` | 接受 `response_format` 中的 JSON 結構描述 |
| `supports_native_structured_output` | 由提供者整合決定 | 提供者自己強制執行結構描述，因此 LiteLLM 不會退回工具呼叫。 |
| `supports_sampling_params` | 接受（但在 LiteLLM 知道會拒絕它們的 Claude 模型上，它們會被拒絕） | `false` 表示會拒絕 `top_p`、`top_k` 與非預設 `temperature` 的模型。在 Gemini 上，包含 `temperature`、`top_p` 或 `top_k` 的請求會導致 400，或它們會在 `drop_params` 下被丟棄。 |
| `supports_logprobs` | 接受 | `false` 是拒絕 `logprobs` 的模型。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_logit_bias` | 接受 | `false` 是拒絕 `logit_bias` 的模型，因此 Bedrock 的 OpenAI 相容 chat completions 路徑會為它回傳 400，或在 `drop_params` 下丟棄它。GPT-OSS 即使沒有旗標也以相同方式處理。沒有其他路徑會讀取它。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.114.0" /> |
| `supports_stop_sequences` | 傳送，但 Grok 與 Bedrock 上的 GPT 5.6 以上除外，在那裡 LiteLLM 會完全從請求中省略 `stop` 且不報錯。 | `false` 是會拒絕 stop sequences 的模型。這表示 Bedrock Converse 與 Bedrock OpenAI 相容 chat completions 路徑會為 `stop` 回傳 400，或在 `drop_params` 下丟棄它。沒有其他路徑會讀取它。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.115.0" /> |
| `supports_native_streaming` | 原生串流（Azure o 系列 chat 模型中 o3 以外者，以及 `/v1/responses` 上沒有對照表項目的模型除外） | 只在 OpenAI 風格提供者的 `/v1/responses` 與 Azure o 系列 chat 上讀取。`false` 時它會進行不串流的 LiteLLM 呼叫，然後把回應以串流重新傳輸。`true` 時它會為 Azure o 系列重新啟用原生串流。 |

## 輸入與輸出類型 {#input-and-output-types}

| 欄位 | 未設定時 | 意義 |
|---|---|---|
| `supports_vision` | 回報為 `false`，或在 Claude 項目上經備援規則為 `true`。影像仍會傳送（DeepSeek 除外，它只傳送文字） | 接受影像輸入。對於包含影像的請求，路由器可以省略設定為 `false` 的部署。 |
| `supports_pdf_input` | 回報為 `false`，或在 Claude 項目上經備援規則為 `true`。PDF 仍會傳送（但 `azure_ai` 會在 `drop_params` 下丟棄它們，Ollama 會以 400 拒絕它們，或在 `drop_params` 下丟棄它們，除非部署自身的 `model_info` 設定了 `true`，不論成本對照表怎麼說）。Fireworks AI chat 會以 400 拒絕每個 `file` 內容部分（即使在 `drop_params` 下且為 `true`）。其他地方只有 `false` 會得到 400，或讓 PDF 在 `drop_params` 下被丟棄 | 接受 PDF 輸入。 |
| `supports_audio_input` | `false`。在 `drop_params` 下，LiteLLM 會從它傳送到 Responses API 的 chat completions 請求中剝除音訊。包含音訊的 Decisions 請求會得到 400，或讓音訊在 `drop_params` 下被剝除 | 接受音訊輸入。 |
| `supports_video_input` | `false`。帶有影片的 Decisions 請求會導致 400，或影片在 `drop_params` 下遺失 | 接受影片輸入。 |
| `supports_audio_output` | `false` | 可以回傳音訊。 |
| `supports_embedding_image_input` | `false` | 接受影像的嵌入模型。 |
| `supports_embedding_dimensions` | `false` | 接受 `dimensions` 的 Mistral 嵌入模型（LiteLLM 以 `output_dimension` 傳送它）。沒有 `true`，`mistral/` 路由上帶有 `dimensions` 的請求會得到 400，或該參數直接在 `drop_params` 下被丟棄。<SinceVersion v="1.115.0" /> |
| `supports_image_size` | `true`，Gemini 2.5 Flash 模型除外 | 接受影像大小的 Gemini 影像模型。 |
| `supports_part_media_resolution` | Gemini 3 與更新版本為 `true` | 會接受每個內容部分的媒體解析度的 Gemini 模型。 |
| `supports_media_in_tool_response` | Gemini 3 與更新版本為 `true` | 會接受工具結果一部分的影像或檔案的 Gemini 模型。 |
| `supported_audio_formats` | 不是 Lyria 模型 | `mp3`、`wav` 的清單。輸出格式是 Vertex AI Lyria 模型回傳的格式。與 `vertex_ai_audio_api` 結合使用。不在清單中的 `response_format` 會得到 400，或在 `drop_params` 下被丟棄。 |
| `supports_speech_metadata` | Gemini TTS 模型接受它，LiteLLM 在 `drop_params` 下從它們丟棄它。其他模型得到 400，或中繼資料在 `drop_params` 下被丟棄。 | 接受說話風格與每個文字部分的說話者的 Gemini 或 Vertex AI TTS 模型。LiteLLM 把 chat 文字部分的 `speech_metadata` 與 `/v1/audio/speech` 請求的 `instructions` 以 `speechMetadata` 傳送。`false` 會得到 400，或中繼資料在 `drop_params` 下被丟棄。<SinceVersion v="1.114.0" /> |

有些已隨附的項目仍有舊的 `supports_image_input` 與 `supports_multimodal` 鍵，但 LiteLLM 不讀取這兩個鍵。

## 提示快取 {#prompt-caching}

[提示快取](../completion/prompt_caching)以範例展示 `supports_prompt_caching`、breakpoint 旗標與 `supports_bedrock_converse_cache_point`。

| 欄位 | 值 | 意義 |
|---|---|---|
| `supports_prompt_caching` | `true`、`false` | 模型快取提示前綴。 |
| `prompt_cache_min_tokens` | 整數 | 模型會快取的最小前綴。若未設定，LiteLLM 預設為 1024。`MINIMUM_PROMPT_CACHE_TOKEN_COUNT` 是逐模型覆寫它的環境變數。 |
| `supports_openai_prompt_cache_breakpoint` | `true`、`false` | 會接受 OpenAI 明確的 `prompt_cache_breakpoint` 標記。若此欄位不存在，LiteLLM 會讀取 `supports_prompt_cache_breakpoint`。 |
| `supports_prompt_cache_breakpoint` | `true`、`false` | `supports_openai_prompt_cache_breakpoint` 的舊名稱，在該欄位缺席時仍會讀取。 |
| `supports_bedrock_converse_cache_point` | `true`、`false` | Bedrock Converse 請求是否有 `cachePoint` 區塊。LiteLLM 在 `supports_prompt_caching` 之前讀取它。Bedrock 上的 OpenAI 模型永遠不會得到它們。沒有對照表項目的模型會為 Anthropic 風格的 `cache_control` 得到它們，但對於 OpenAI `prompt_cache_breakpoint` 標記，只有 Claude 與 Nova 模型會得到它們，除非對照表項目明確設定 `true`。在 LiteLLM 為 Bedrock 轉換的 `/v1/responses` 請求上，沒有對照表項目的模型會在 `drop_params` 下遺失其快取標記。 |
| `supports_bedrock_tool_cache_point` | `true`、`false` | Bedrock Converse 請求可以在其工具之後放置 `cachePoint`。`false` 時，LiteLLM 會丟棄工具的 `cache_control` 與任何 `location: tool_config` 的 `cache_control_injection_points` 項目，而非傳送一個。旗標缺席時，除了 Amazon Nova 以外所有模型的值都是 `true`。先讀取部署的 `model_info`。工具快取點也要求模型根本接受快取點（依 `supports_bedrock_converse_cache_point`）。<SinceVersion v="1.114.0" /> |
| `bedrock_supports_converse_cache_point_after_non_pdf_document` | `true`、`false` | <SinceVersion v="1.118.0" /> Bedrock Converse 是否接受跟在非 PDF 文件（例如 txt 或 csv 檔案）之後的 `cachePoint`。`false` 時，LiteLLM 會將該 `cachePoint` 移到訊息末尾或將其捨棄，而非發出 Bedrock 會以 400 回應的請求。先讀取部署的 `model_info`，然後是成本對照表。若兩者都未設定，ID 中指明 Claude 的模型值為 `false`，其他所有模型為 `true`。請參閱[控制 Bedrock Converse 快取點](../completion/prompt_caching.md#control-bedrock-converse-cache-points)。 |
| `supports_explicit_context_caching` | `true`、`false` | `false` 是只隱含快取的 Gemini 或 Vertex AI 模型，因此 LiteLLM 不會為它建立 `cachedContents` 快取。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.113.0" /> 第一個 1.113.0 RC 具備它，而在 1.108 LTS 線上，v1.108.22 是第一個讀取它的版本。 |
| `supports_thinking_cache_preservation` | `true`、`false` | 快取前綴可包含思考區塊的 Claude 模型。 |

## 提供者專屬欄位 {#provider-specific-fields}

| 欄位 | 值 | 意義 |
|---|---|---|
| `bedrock_converse_supports_strict_tools` | `false` | Bedrock 拒絕此 Claude 模型工具上的 `strict`，因此 LiteLLM 直接省略它。 |
| `supports_tool_schema_defs` | `true`、`false` | 在工具結構描述中保留 `$defs` 的 Bedrock Converse 模型。Claude 預設為 `true`，其他所有模型預設為 `false`。`false` 時 LiteLLM 會內嵌每個 `$ref`。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_regex_lookaround` | `true`、`false` | `false` 讓 LiteLLM 在 Bedrock Converse 上從工具結構描述模式中剝除 lookahead 與 lookbehind。LiteLLM 不知道的模型被視為 `false`。 |
| `supports_parallel_tool_use_config` | `true` | 使用平行工具使用設定的 Bedrock Converse 模型。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_bedrock_converse_tool_result_images` | `false` | Bedrock 不接受巢狀在工具結果內的影像，因此 LiteLLM 直接把影像與結果並排放置。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_bedrock_native_structured_output` | `true`、`false` | `true` 為 `output_config.format` 開啟 Bedrock 的原生結構化輸出，並在請求為思考時為 `response_format` 開啟。`false` 關閉它（即使設定了 `supports_bedrock_native_structured_output_by_default`）。 |
| `supports_bedrock_native_structured_output_by_default` | `true` | 無需選擇加入即可使用 Bedrock 的原生結構化輸出。 |
| `bedrock_supports_native_structured_output_by_default_v2` | `true`、`false` | <SinceVersion v="1.117.0" /> 與 `supports_bedrock_native_structured_output_by_default` 意義相同，兩者都設定時以後者優先。LiteLLM 自身的成本對照表會設定此欄位，較舊版本會忽略它。 |
| `supports_bedrock_runtime_chat_completions_response_format`、`supports_bedrock_runtime_chat_completions_tools_with_reasoning` | `true` | 在 Bedrock 的 OpenAI 相容 chat completions 路徑上，帶有 JSON 結構描述 `response_format` 的請求只有在第一個旗標為 `true` 時才會留在該路徑上。帶有工具的請求只有在第二個旗標為 `true` 或 `reasoning_effort` 恰好是 `"none"` 時才會留在該路徑上（因此沒有 `reasoning_effort` 的工具請求會退回 Converse）。`json_object` `response_format` 永遠退回 Converse。旗標不選擇路徑。`chat_completions/` 模型前綴會，Grok 與 GPT 5.6 以上在其項目 `supported_endpoints` 中有 `/v1/chat/completions` 時也會。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_bedrock_runtime_chat_completions_inline_reasoning` | `true` | chat completions 路由在 `<reasoning>` 區塊中內嵌回傳推理，LiteLLM 隨後將它分離出來。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_bedrock_chat_completions_minimal_reasoning_effort` | `true` | Bedrock 的 OpenAI 相容 chat completions 路徑為該模型接受 `reasoning_effort: "minimal"`，即使項目的 `supports_minimal_reasoning_effort` 為 `false`，而那仍足以讓 Converse 拒絕它。沒有旗標時，它為 `minimal` 回傳 400，或在 `drop_params` 下丟棄它。LiteLLM 在其他每個等級讀取相同名稱（例如 `supports_bedrock_chat_completions_none_reasoning_effort`）。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.115.0" /> |
| `supports_bedrock_converse_reasoning_effort_block` | `true` | Bedrock Converse 以 `additionalModelRequestFields.reasoning.effort` 傳送模型的強度，而非像 Anthropic 那樣以 `thinking` 傳送。若沒有 `reasoning_effort`，LiteLLM 也會把 `thinking` 與 `output_config.effort` 對映到該欄位。經 `supports_<level>_reasoning_effort: false` 關閉的等級會導致 400，或在 `drop_params` 下被丟棄，而 `none` 到 `max` 之外的等級會導致列出模型接受等級的 400。Bedrock 上的 OpenAI GPT 模型即使沒有旗標，也以相同方式傳送其 `reasoning_effort`。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.115.0" /> |
| `bedrock_invoke_takes_openai_chat_body` | `true`、`false` | 在 Bedrock Invoke 上：`true` 以 OpenAI chat completions 本體傳送請求，並以 OpenAI chunks 讀取串流。`false` 保留提供者自己的 Invoke 本體。若不存在，Qwen 與 Mistral 模型會得到 OpenAI 本體（接受提示的舊 Mistral 模型除外：Mistral 7B Instruct、Mixtral 8x7B、Mistral Small 2402、Mistral Large 2402 與 2407、Pixtral Large 2502）。Anthropic、Amazon、Cohere、AI21 與 TwelveLabs 模型永遠有自己的本體。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.114.0" /> |
| `supports_bedrock_invoke_messages`、`supports_bedrock_invoke_prompt` | `true`、`false` | Bedrock Invoke Mistral 模型在沒有得到 OpenAI 本體時接受哪種本體。LiteLLM 會傳送 `messages` 本體，除非第一個旗標為 `false` 或註冊了自訂提示範本，在那種情況下它會傳送 `prompt`。第二個旗標為 `true` 的模型，當對話以沒有 `prefix: true` 的助理回合結束，或角色順序導致 `messages` 本體拒絕它時，也會得到 `prompt`。當載入的項目兩個旗標都沒有時，LiteLLM 會從隨 LiteLLM 附帶的成本對照表讀取兩者。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.114.0" /> |
| `supports_all_json_schema_keywords` | `true`、`false` | 接受每個 JSON 結構描述關鍵字的 Bedrock Mantle 模型。只有 Gemma 4 預設為 `false`。`false` 時，LiteLLM 會從結構描述中丟棄 `propertyNames` 與 `if` 等關鍵字。 |
| `use_openai_responses_path` | `true` | 在 `openai/v1` 路徑下服務的 Bedrock Mantle 模型。 |
| `supports_per_turn_control` | `true`、`false` | 接受 per-turn control beta 的 Bedrock Invoke Claude 模型。在 `/v1/messages` 上，除非它為 `true`，否則 LiteLLM 會丟棄該 beta。在 `/chat/completions` 上，用戶端的 beta 標頭直接傳遞。有一條備援規則會為 Bedrock 上的 Claude 4.5 以上設定 `true`。 |
| `supports_thinking_token_count` | `true`、`false` | Bedrock 上（Invoke 或 Bedrock Mantle `/v1/messages`）接受 thinking token count beta（它會將 `estimated_tokens` 加入串流的 thinking 中）的 Claude 模型。除非它為 `true`，否則 LiteLLM 會丟棄該 beta。部署的 `model_info` 優先於成本對照表。有一條備援規則會為 Bedrock 上的 Claude 4.5 以上設定 `true`。 <SinceVersion v="1.117.0" /> |
| `supports_per_turn_effort` | `true`、`false` | Claude 模型會接受 `messages` 內 `role: system` 訊息上的 `output_config`，這是 Claude Code 為單一回合設定強度的方式。在 `drop_params` 下，除非旗標為 `true` 且 active beta 解鎖它，否則 LiteLLM 會移除該 `output_config`。它也會丟棄最終沒有內容的系統訊息。若沒有 `drop_params`，請求就照傳送的樣子送出。部署 `model_info` 勝過成本對照表。有一條備援規則會為 Anthropic、Azure AI、Bedrock 與 Vertex AI 上的 Claude 5.1 以上設定 `true`。<SinceVersion v="1.114.0" /> |
| `supports_server_side_fallback` | `true`、`false` | Bedrock Invoke `/v1/messages` 或 Databricks 上接受 server side fallback beta 的 Claude 模型。若不接受，LiteLLM 會在 `drop_params` 下丟棄該 beta。備援規則為 Bedrock、Bedrock Mantle 與 Databricks 上的 Claude 4.5 以上設定 `true`。在 Bedrock Invoke 與 Bedrock Mantle 的 `/v1/messages` 上，它也決定 LiteLLM 是否轉送 `fallback-credit-2026-06-01` 與 `fallback-credit-2026-07-01` beta。 |
| `supports_anthropic_compaction` | `true` | 支援 Anthropic 內容壓縮的 Claude 模型。只有當路由器正在 `anthropic` 或 `openai` 部署上壓縮內容時才讀取（從同名模型的 `anthropic` 項目）。 |
| `supports_speed` | `true` | `anthropic` 提供者上使用 `speed` 參數的 Claude 模型。只從成本對照表項目讀取（不從部署的 `model_info`）。沒有它，且永遠在 Bedrock、Vertex AI 與 Azure 上，帶有 `speed` 的請求會導致 400，或該參數在 `drop_params` 下被丟棄。 |
| `supports_fast_mode` | `true` | 顯示在 `/model_group/info` 上，當群組中每個部署都是其項目設定了它的 `anthropic` 模型時為 `true`。沒有請求路徑讀取它。只從成本對照表項目讀取（不從部署的 `model_info`）。 |
| `supports_continuation` | `true` | 支援 long decode continuation 的 Gemini 模型。由 `litellm.supports_continuation()`、`/model/info` 與 `/model_group/info` 回傳。沒有請求路徑讀取它。 |
| `uses_embed_content` | `true` | Vertex AI 路由透過 `embedContent` 路由的 Gemini 嵌入模型。`gemini/` 路由不讀取它。 |
| `gemini_native_audio`、`gemini_audio_only_live` | `true` | 原生或只產生音訊的 Gemini Live 模型。只從成本對照表項目讀取（不從部署的 `model_info`）。 |
| `gemini_supports_function_call_id`、`gemini_supports_penalty_parameters`、`gemini_uses_thinking_level`、`gemini_supports_integer_enums`、`gemini_requires_thought_signature`、`gemini_uses_v1alpha_api`、`gemini_supports_response_json_schema` | `true`、`false` | <SinceVersion v="1.114.2" /> 版本門控的 Gemini 請求行為旗標，會先從成本對照表項目讀取，再退回模型名稱。`gemini_supports_function_call_id` 會轉送 `function_call` 與 `function_response` 部分上的 `id`，`gemini_supports_penalty_parameters` 會啟用 `frequency_penalty` 與 `presence_penalty`（Gemini 3 及更新版本預設為 `false`），`gemini_uses_thinking_level` 會將推理對應到 `thinkingLevel` 而非 `thinkingBudget`，`gemini_supports_integer_enums` 會在工具與回應 schema 中傳送整數列舉，`gemini_requires_thought_signature` 會將 thought 簽章附加到工具呼叫，`gemini_uses_v1alpha_api` 會選擇 Google AI Studio `v1alpha` 而非 `v1beta`，`gemini_supports_response_json_schema` 則傳送 `responseJsonSchema` 而非 OpenAPI `responseSchema`（備援：依名稱為 Gemini 2.0 及更新版本；其他六個退回 Gemini 3 及更新版本）。只從成本對照表項目讀取（先是帶提供者前綴的資料列，再是裸資料列；絕不從部署的 `model_info` 讀取）。別名不會從其目標資料列繼承這些旗標，而由內建資料列種子建立的自訂 `register_model()` 資料列會帶有該資料列的 `gemini_*` 旗標。 |
| `vertex_ai_audio_api` | `lyria_predict`、`lyria_interactions` | Lyria 模型透過哪個 Vertex AI API 呼叫。 |
| `audio_transcription_config` | `azure_speech` | 把轉錄模型路由到 Azure Speech。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。 |
| `supports_continuous_language_detection` | `true` | 執行連續語言偵測而非一次性偵測的 Zoom Scribe 模型。未設定 `language` 與 `language_detection` 且未開啟 `text_polishing` 的請求，會讓 Scribe 執行連續偵測。只從成本對照表項目讀取，不從部署的 `model_info` 讀取。<SinceVersion v="1.114.0" /> |
| `supports_box_questions` | `true` | 接受 box questions 的 Decisions 模型。 |
| `provider_specific_entry` | 物件 | 逐提供者值，例如價格乘數或請求形狀提示。共用成本程式碼會讀取區鍵（例如 `us`）與 `fast` 作為 token 成本乘數。其他鍵是單一提供者整合的一部分。 |

## Token 計數 {#token-counting}

| 欄位 | 值 | 意義 |
|---|---|---|
| `token_count_model` | `{"model": ..., "region": ..., "litellm_provider": "bedrock" or "bedrock_mantle"}` | proxy 的 token 計數端點透過 count API 呼叫的 Bedrock 模型。`/utils/token_counter` 只有連同 `call_endpoint=true` 才使用它。 |
| `token_count_tokenizer` | `kimi_k3` | 用來計數的具名本機 tokenizer。部署 `model_info` 上的值會複製進共用模型項目，因此該模型的所有部署都會使用它。 |
| `token_count_tool_template` | `grok-4.1`、`grok-4.3` | LiteLLM 用來在本機計算請求中工具定義的 chat 範本。它取代 LiteLLM 通常會從模型名稱取得的範本，適用於某些 DeepSeek、Qwen 3.5 與 Grok 4 模型。LiteLLM 會以模型名稱與 `xai/<model>` 查詢它。只從成本對照表項目讀取（不從部署的 `model_info`）。<SinceVersion v="1.114.0" /> |
| `token_count_framing`、`token_count_tool_framing` | 整數 | 提供者加到 chat completions 提示的 token（只用於本機計數）。當請求帶有工具時，`token_count_tool_framing` 取代 `token_count_framing`。部署 `model_info` 上的 framing 欄位會取代該欄位與每個退回它的欄位的成本對照表值，因此 `token_count_framing` 會取代它們全部。 |
| `token_count_responses_framing`、`token_count_responses_tool_framing` | 整數 | `/v1/responses` 上相同的額外開銷。當額外開銷缺席時，帶工具的請求使用 `token_count_tool_framing`，再使用 `token_count_framing`，而無工具的請求使用 `token_count_framing`。 |

## 計價修飾符 {#pricing-modifiers}

這些影響價格欄位如何套用。價格欄位本身在[模型成本對照表](./model_cost_map)中。

| 欄位 | 值 | 意義 |
|---|---|---|
| `tiered_pricing` | 物件清單，每個帶有 token 範圍，或搜尋提供者的 `max_results_range`，及其自己的費率 | 隨提示大小變化的費率（或搜尋提供者的結果數量）。 |
| `off_peak_pricing` | 帶有 `hours_utc`、`windows`（每個帶有 `hours_utc` 與可選的 `weekdays`）或兩者的物件，加上可選的 `weekday_timezone` 與費率欄位 | 指定 UTC 時段內的折扣費率（可選地只在某些平日）。它省略的費率會退回標準費率。 |
| `scheduled_pricing` | 物件清單，每個帶有 `effective_at`（精確到秒、以 `Z` 或 `+02:00` 等 UTC 偏移結尾的日期/時間；沒有時間的裸日期會被 schema 檢查拒絕，並在執行階段被略過）、可選的 `source` 與變化的價格欄位 | 預先宣布的價格變更。LiteLLM 每個 UTC 小時一次，把每個 `effective_at` 已過去的項目的價格寫到該項目上。`effective_at` 較晚的項目勝出（不論它在清單中的位置），`null` 移除價格。LiteLLM 會略過它無法讀取的 `effective_at`。由 `register_model()` 設定的價格會保留，除非 `register_model()` 也設定了排程。在部署的 `model_info` 中，排程只有在部署本身也設定價格時才改變支出（否則 LiteLLM 從共用項目計費）。請參閱[新增模型計價](../provider_registration/add_model_pricing#scheduled-pricing)。<SinceVersion v="1.114.0" /> |
| `search_context_cost_per_query` | 帶有 `search_context_size_low`、`search_context_size_medium`、`search_context_size_high` 的物件 | 依內容大小的 web search 每查詢價格。OpenAI、Azure 與 Bedrock 依請求的大小計費（預設 medium）。Anthropic、Gemini 與 Vertex AI 永遠依 medium 計費。Perplexity 只依 `search_context_size_low` 計費，Groq 只依 `search_context_size_medium`，xAI 依第一個設定的費率（medium、low 與 high 之中）。若未設定費率，xAI 使用內建價格，Gemini 與 Vertex AI Gemini 每個 grounded 請求計費 $0.035（或以 `web_search_billing_unit: per_query` 每查詢計費），其他提供者依 `0` 計費。 |
| `web_search_billing_unit` | `per_query`、`per_prompt` | Gemini search grounding 是每個查詢還是每個提示計費。 |
| `search_free_requests` | `{"count": int, "period": "day" or "month", "shared_group": name}` | 每期間免費的 Gemini 與 Vertex AI grounding 請求，由同一群組中相同提供者的模型共用（因此 Gemini 與 Vertex AI 模型有分開的計數）。除非設定了 `litellm.apply_search_free_tier` 否則關閉，且需要 Redis。 |
| `regional_processing_uplift_multiplier_eu`、`regional_processing_uplift_multiplier_us` | 數字，例如 `1.1` | OpenAI EU 或 US 資料駐留的所有 token 成本乘數。 |
| `fedramp_uplift_multiplier` | 數字 | OpenAI FedRAMP 端點的所有 token 成本乘數。 |
| `regional_endpoint_uplift_multiplier` | 數字 | Vertex AI 區域端點的所有 token 成本乘數。 |

## 僅限部署的欄位 {#deployment-only-fields}

這些欄位只出現在 `config.yaml` 中部署的 `model_info` 中，LiteLLM 不從成本對照表讀取它們。`reasoning_effort_rounding` 與 `supports_search_tool` 也是僅限部署，它們的列在上方。

| 欄位 | 值 | 意義 |
|---|---|---|
| `base_model` | 成本對照表鍵（例如 `azure/gpt-4o`） | 為部署計價並提供其上限與旗標的成本對照表項目，取代 `litellm_params.model` 項目。它也可以在 `litellm_params` 中。成本先看 `litellm_params` 值，model info 查詢先看 `model_info` 值，因此它應該只放在一個位置。若未設定，名稱不是成本對照表鍵的 Azure 部署會依 Azure 在回應中回傳的模型名稱計價，只有在該名稱完全沒有費率時才計費 `0`。請參閱[自訂計價](./custom_pricing#set-base_model-for-cost-tracking-eg-azure-deployments)。 |
| `pricing_provider` | 提供者名稱，例如 `anthropic` | 依該提供者的成本對照表項目為部署計價，而非它被呼叫所透過的提供者。 |
| `enforce_supported_endpoints` | `true`、`false` | `true` 時，`supported_endpoints` 清單不含 chat 風格路由的部署，會從 chat completions、completions、`/v1/messages`、`/v1/responses`、Gemini 與 interactions 呼叫中省略。若沒有部署剩下，請求會收到指定支援端點的 400。包含任何 chat 風格路由的清單會允許它們全部，其他路由（例如嵌入）永遠不檢查。請參閱[模型管理](./model_management#reject-chat-calls-on-non-chat-models)。 |
| `access_windows` | 物件清單，帶有 `start` 與 `end` 本地時間、IANA `timezone` 與 `team_ids` | 在每日時段內為列出的團隊保留部署。來自其他團隊或沒有團隊的金鑰的請求，會前往群組中的其他部署，若沒有剩下則得到 400。LiteLLM 不會載入無效的時段。請參閱[模型存取](./model_access#reserve-a-deployment-for-a-team-during-a-time-window)。 |
| `access_groups` | 名稱清單 | 部署所屬的[模型存取群組](./model_access_groups)。只透過群組允許的金鑰只會路由到該群組的部署。 |
| `blocked` | `true`、`false` | `true` 暫停部署，因此路由器直接略過它。部署全部暫停的群組會回傳 429。 |
| `supported_environments` | `development`、`staging`、`production` 的清單 | 只有當 `LITELLM_ENVIRONMENT` 環境變數指出清單中的環境時，部署才載入。若該變數未設定，LiteLLM 會引發錯誤。 |
| `ptu_count`、`cost_per_ptu_per_hour`、`ptu_effective_from`、`ptu_effective_to`、`ptu_shares` | 數字、UTC 時間戳與團隊 ID 到 PTU 的對映 | 以固定每小時費率為佈建輸送量計費。帶有 `ptu_shares` 的部署只會服務列出的團隊。請參閱 [PTU 固定成本](./ptu_flat_cost)。 |
| `batch_enqueued_token_limit` | 正整數 | 模型群組的所有呼叫者可從單一共用池同時排入佇列的 batch token。只有當 proxy 使用 Redis 時，worker 與 pod 才會共用該池。被 `disable_batch_input_file_rate_limiting` 或 `skip_batch_input_file_rate_limiting_for_providers` 略過的 batch 不計入。會超過限制的 batch 建立會得到 429。若群組中多個部署設定了它，最低值勝出。若團隊對該群組的 `model_batch_enqueued_token_limit` 值總和會超過池，LiteLLM 回傳 400，它對專案也做相同檢查。<SinceVersion v="1.114.0" /> |
| `allow_fail_open` | `true`、`false` | 若 `!` 或 `&` 標籤路由規則在群組中沒有部署，LiteLLM 會退回預設標籤的部署，而非出錯。請參閱[標籤路由](./tag_routing#fail-open-fallback-allow_fail_open)。 |
| `enable_tag_filtering` | `true`、`false` | 覆寫模型群組的 `router_settings.enable_tag_filtering`。 |
| `max_embedding_batch_size` | 正整數 | 路由器會為輸入更多的嵌入請求略過部署，若沒有剩下則回傳 400。 |
| `encrypted_content_boundary` | 文字 | 具有相同值的部署可以重播彼此加密的推理（例如同一 OpenAI 組織的區域端點）。 |
| `internal_router_model` | `true` | 路由到部署的呼叫的支出記錄列會得到 `router_metadata` 區塊，帶有請求的群組與所選模型。 |
| `custom_tokenizer` | 帶有 `identifier`、`revision` 與 `auth_token` 的物件 | proxy 用來為此部署計算 token 的 Hugging Face tokenizer。三個鍵全部必填，因此若您使用公開 tokenizer，需要設定 `auth_token: null`。請參閱 [Proxy 設定](./configs#set-custom-tokenizer)。 |
| `litellm_routing_preferences` | 帶有 `quality_tier` 與可選 `keywords` 的物件 | 部署為品質自動路由器服務的品質層級，以及會把訊息直接路由到它的關鍵字。 |
| `disable_background_health_check`、`health_check_*` | 請參閱[健康檢查](./health#health-check-tuning-reference) | 在背景健康檢查中略過部署，或塑造探測（例如逾時、`max_tokens` 或語音）。 |

`display_name`、`discoverable`、`custom_tags` 與 `custom_metadata` 只影響模型如何顯示或出現在清單中。`tier` 實際上不會被讀取。LiteLLM 會在 `id` 未設定時填入它，並自行填入 `db_model`、`created_at`、`created_by`、`updated_at`、`updated_by`、`team_id`、`team_public_model_name`、`access_via_team_ids` 與 `member_auto_router`。

## 檢查 LiteLLM 解析出的結果 {#check-what-litellm-resolved}

`GET /model/info` 回傳每個部署的 `model_info`，合併 LiteLLM 為該模型查詢到的內容。`GET /model_group/info` 回傳帶有 `supported_reasoning_efforts` 的逐群組檢視。在 SDK 中，`litellm.get_model_info(model="gpt-6.2-sol")` 回傳單一模型的查詢結果。

查詢回傳固定的一組欄位，因此本頁有些欄位（例如 `supported_regions`、`supports_sampling_params`、`supports_logprobs` 與 `deprecation_date`）不會出現在其中。項目省略的旗標顯示為 `null`，並導致 `litellm.supports_*()` 輔助函式回傳 `False`，除非備援規則或提供者預設值填入它（如[如何判讀布林旗標](#how-to-read-a-boolean-flag)所示）。
