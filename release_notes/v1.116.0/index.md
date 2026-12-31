---
title: "LiteLLM v1.116.0 新增 Google Cloud 上的 Claude 與代理程式記憶體"
description: "新增 Google Cloud 上的 Claude、具內容搜尋的 beta 代理程式記憶體、具帳號備援的 Claude 訂閱 OAuth 與啟動時 salt key 輪替。"
slug: "v1-116-0"
date: 2026-12-29T23:56:17
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://pbs.twimg.com/profile_images/1613813310264340481/lz54oEiB_400x400.jpg
  - name: Yuneng Jiang
    title: Senior Full Stack Engineer, LiteLLM
    url: https://www.linkedin.com/in/yuneng-david-jiang-455676139/
    image_url: https://avatars.githubusercontent.com/u/171294688?v=4
hide_table_of_contents: false
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

## 部署此版本 {#deploy-this-version}

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.116.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.116.0'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.116.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.116.0) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

本說明將 `v1.116.0` 與 [`v1.115.0`](/release_notes/v1.115.0/v1-115-0) 比較，並省略 `v1.115.0` 已出貨的變更。在 rc.1 之後加入發行線的變更位於[在 v1.116.0-rc.1 切版後納入](#included-after-the-v11160-rc1-cut)。此版本新增四個資料庫遷移，用於 artifact 留言與代理程式記憶體。`v1.116.0` 標籤指向 [`ebddb94`](https://github.com/BerriAI/litellm/commit/ebddb944097ff8699a4b6c9478b7f08287c2cbcb)。

:::danger 破壞性變更

自 [`v1.115.0`](/release_notes/v1.115.0/v1-115-0) 以來，升級時需要採取行動的變更。

**設有自訂價格的部署現在會以提供者回傳的總成本計費（若提供者有回傳）。**設定 `litellm_settings.custom_pricing_overrides_provider_returned_cost: true` 可繼續以您的自訂價格計費。請參閱 [PR #59332](https://github.com/BerriAI/litellm/pull/59332)。

**設有部分自訂價格的部署現在會以成本對應表費率計費您未設定的 token 費率，而非 $0。**請將應保持免費的費率設為 `0`。請參閱 [PR #59503](https://github.com/BerriAI/litellm/pull/59503)。

**`POST /model/update` 現在遵循與 `PATCH /model/{model_id}/update` 相同的規則。**傳送 `null` 不再重設或移除 `litellm_params` 金鑰，請改為在 `litellm_params_to_remove` 中列出該金鑰。該路由過去忽略的 `model_info` 欄位（例如 `team_id`）現在會生效。請參閱 [PR #59472](https://github.com/BerriAI/litellm/pull/59472)。

**當您從設定中移除限制時，Terraform `litellm_team` 資源會在 proxy 上保留該限制。**請以 `clear_fields` 清除限制。在 `litellm_team` 與 `litellm_key` 上，設為 `0` 的限制過去會被丟棄，現在會被送出，因此請移除您不想生效的任何 `0` 限制。請參閱 [PR #58581](https://github.com/BerriAI/litellm/pull/58581)。

**設定 `litellm_settings.public_mcp_hub_strict_whitelist: false` 的部署，不再在公開 MCP hub 上列出未發布的 MCP 伺服器。**該設定已被移除，因此 `GET /public/mcp_hub` 只會列出 `available_on_public_internet: true`（預設值）且其伺服器 ID 在 `litellm_settings.public_mcp_servers` 中的伺服器。對於任何其他伺服器，Admin UI 的 **AI Hub** > **MCP Hub** 分頁會顯示 Unlisted，`GET /v1/mcp/server` 會回傳 `mcp_info.is_public: false`。若要讓伺服器保持列出，您需要從 Admin UI 的 **MCP Servers** 頁面或 `GET /v1/mcp/server` 複製其伺服器 ID，將其加入設定中的 `public_mcp_servers`，並重新啟動 proxy。您的設定屆時會優先於 Admin UI 中可能已儲存的任何清單，因此它必須包含您想保持列出的每個伺服器。在 `config.yaml` 中定義且沒有 `server_id` 的伺服器，會有一個由其名稱、URL、傳輸、驗證類型與別名構成的 ID，因此若您想防止該 ID 在編輯其中任一欄位時變更，必須在其上設定 `server_id`。在 `store_model_in_db: true` 且設定中沒有清單時，您可以在 Admin UI 的 **AI Hub** > **MCP Hub** > **Manage MCP Hub Visibility** 之下發布伺服器。依用戶端 IP 的工具存取不受影響。請參閱 [PR #58719](https://github.com/BerriAI/litellm/pull/58719)。

**Supabase 記錄整合已被移除。**在 `success_callback`、`failure_callback` 或 `input_callback` 中有 `"supabase"`，請求仍會成功，只是沒有任何列會送到 Supabase，也不會有警告。`litellm.modify_integration` 也已被移除，因此呼叫它會得到 `AttributeError`，匯入它會得到 `ImportError`。升級前，請將該記錄移至[自訂 callback](/docs/observability/custom_callback)（它會收到相同的成功與失敗事件）或 `generic_api`。`s3` 與 `dynamodb` 記錄器只記錄成功。請參閱 [PR #59218](https://github.com/BerriAI/litellm/pull/59218)。

**OpenAI 與 Azure Assistants API 已被移除。**`litellm.create_thread`、`litellm.run_thread`、`litellm.get_assistants`、其他 Assistants SDK 與 Router 函式，以及 proxy 的 `/assistants`／`/threads` 路由都已消失。您需要在升級前移至 [Responses API](/docs/response_api) 或 Azure AI Foundry Agents，並使用 OpenAI 的 [Assistants 遷移指南](https://platform.openai.com/docs/assistants/migration)。仍提供 Assistants API 的自架伺服器，在 `OPENAI_API_BASE` 指向它之後，可經由 `/openai` pass-through 存取，這也會改變每個未設定 `api_base` 的 `openai/` 部署的預設 `api_base`。請參閱 [PR #58361](https://github.com/BerriAI/litellm/pull/58361)。

**LiteLLM Wrapped 已被移除，因此 `GET /wrapped/summary` 現在回傳 404。**回顧不再出現在 Admin UI 中。請在升級前停止呼叫該路由。請參閱 [PR #59589](https://github.com/BerriAI/litellm/pull/59589)。

**使用 `embedContent` 的 Vertex 嵌入模型（例如 `vertex_ai/gemini-embedding-2` 與 `vertex_ai/gemini-embedding-2-preview`）現在會為每個輸入回傳一個嵌入。**這涵蓋成本對照表或其 `model_info` 中 `uses_embed_content: true` 的每個 `vertex_ai/` 模型。像 `input=[text, image]` 這樣的扁平清單過去會回傳單一合併向量。若要回傳單一合併向量，您需要在升級時將輸入包在單一內層清單中 `input=[[text, image]]`（v1.115.0 會拒絕巢狀形式）。請參閱 [PR #58106](https://github.com/BerriAI/litellm/pull/58106)。

**決策模型需要 `mode: decisions`。**`mode: evaluation` 不再是可辨識的模型模式，因此 Terraform 會拒絕它，Admin UI 決策模型選擇器可能停止顯示那些模型（它們仍會回答 decisions 呼叫）。請在升級前將 `mode: evaluation` 重新命名為 `mode: decisions`。請參閱 [PR #59037](https://github.com/BerriAI/litellm/pull/59037)。

**當路由從其 URL 取得的模型不是金鑰、JWT、團隊、使用者、客戶或專案可使用的模型時，請求現在會收到 403。**只允許 `gpt-4o` 的金鑰，以 `"model": "gpt-4o"` 呼叫 `POST /openai/deployments/other-model/chat/completions` 時，過去會到達 `other-model`。依模型預算現在也適用於 URL 的模型。若 JWT 包含多個團隊，支出也可能依 URL 選擇的模型導向不同團隊。請在升級前檢查您的用戶端送出的部署名稱與每個模型清單，或設定 `litellm_settings.check_url_model_against_key_models: false` 以保留舊檢查。請參閱 [PR #57188](https://github.com/BerriAI/litellm/pull/57188)。

**帶有 `model_info.base_model` 的部署現在會在供應商在其 usage 區塊中回傳總成本時，以該總成本計費。**只在 usage 區塊中得到該總額的呼叫（例如經由上游 LiteLLM proxy 或 OpenRouter 的串流呼叫）過去會以 base model 費率計費，而回報的總額為 `0` 現在會以 $0 計費。單獨的 `litellm_settings.custom_pricing_overrides_provider_returned_cost: true` 不會帶回 base model 費率，因為 `base_model` 不是自訂價格。您可以將 base model 的 token 費率複製到部署上作為自訂價格並開啟該設定，來帶回它。該設定屆時會讓每個帶有自訂價格的部署都以該價格計費，而非供應商的總額。請參閱 [PR #59528](https://github.com/BerriAI/litellm/pull/59528)。

**`/v1/messages` 現在會在思考區塊屬於不同對話時，回傳供應商的 400。**LiteLLM 過去會剝除每個思考區塊、重試並回答 200。Claude Code 會以捨棄其過時思考來處理此 400，但其他重新傳送來自另一段對話之思考的用戶端，需要自行捨棄它，或傳送 `thinking.block_binding.prefix_mismatch_behavior: "drop_block"`（它會保留 200）。請參閱 [PR #59824](https://github.com/BerriAI/litellm/pull/59824)。

**GPT-4.1 與 GPT-4.1 mini 的 Azure 部署，以及名稱為 `gpt-4o` 或 `azure/gpt-4o` 的 GPT-4o（直接指名或經由 `base_model`），現在會將 `service_tier` 轉送給 Azure。**這也涵蓋指向 Azure OpenAI `api_base` 的那些模型的 `azure_ai/` 部署，雖然 `azure/us-gov/` 之下的 `base_model` 仍會捨棄它。過去在預設層級以 `service_tier: "flex"` 與 `drop_params: true` 執行的請求，現在會在沒有 flex 的部署上收到 Azure 400，而 GPT-4.1 與 GPT-4.1 mini 上的 `"priority"` 現在會以 priority 費率計費。請在部署上設定 `additional_drop_params: ["service_tier"]` 以繼續捨棄它，因為在設定了 `base_model` 的部署上，`model_info.supports_service_tier: false` 會被忽略。請參閱 [PR #59165](https://github.com/BerriAI/litellm/pull/59165)。

**`openai_like/`、LM Studio、llamafile、Databricks 與 JSON 設定供應商上的嵌入呼叫，現在會將 `dimensions`、`normalized` 或 `instruct` 等 `extra_body` 欄位傳送給供應商。**在 LM Studio、llamafile 與 JSON 設定供應商上，LiteLLM 過去會巢狀處理的 `instruct` 等最上層欄位現在也會被傳送。相同的呼叫可能回傳不同的向量，因此升級前儲存的向量將不再與新向量相符。請重新嵌入已儲存的向量，或移除那些欄位以保留舊輸出。請參閱 [PR #59746](https://github.com/BerriAI/litellm/pull/59746)。

**`/key/delete` 的團隊成員權限現在有效。**在 v1.115.0 上該核取方塊沒有作用，現在已勾選它的團隊的每個成員與服務帳號都可以刪除該團隊的金鑰。若成員不應能刪除金鑰，請在升級前取消勾選它，並從預設團隊權限中移除 `/key/delete`，讓新團隊不會取得它：在您的設定有 `default_team_params.team_member_permissions` 時於其中移除（該情況下設定檔優先），否則在 Admin UI 的 Default Team Settings 之下移除。請參閱 [PR #59280](https://github.com/BerriAI/litellm/pull/59280)。

**在 Enterprise proxy 上，在 Admin UI 中 Disabled Callbacks 之下有 S3 或 SQS 的虛擬金鑰，現在會停止該記錄。**在 S3 中有冷儲存的 proxy 上，停用 S3 的金鑰會失去其帶有 `previous_response_id` 的 Responses API 呼叫，以及其在 Logs 頁面上的請求／回應主體。若金鑰需要其中任一項，您需要在升級前清除 Disabled Callbacks 選擇器中的 S3，並也從 Admin UI 中金鑰的 Metadata 方塊刪除它，或將金鑰的完整 `metadata`（移除 `s3`）傳送給 `/key/update`（該呼叫會取代整個物件）。請參閱 [PR #59212](https://github.com/BerriAI/litellm/pull/59212) 與 [PR #59224](https://github.com/BerriAI/litellm/pull/59224)。

**`ollama_chat/` 模型上的 `frequency_penalty` 現在會設定 Ollama 的 frequency penalty，而非其 repeat penalty。**輸出會在沒有錯誤的情況下改變。開啟 `drop_params` 時，`ollama/` 與 `ollama_chat/` 模型上的 `presence_penalty` 現在會送到 Ollama，而非被捨棄。若要維持舊取樣，請傳送 `repeat_penalty` 而非 `frequency_penalty`。請參閱 [PR #59234](https://github.com/BerriAI/litellm/pull/59234)。

**Gemini 與 Vertex AI 網頁搜尋引用在 `url_citation` annotations 中，現在以 Unicode code points 而非 UTF-8 bytes 給出位置。**將它們從 bytes 轉換的應用程式現在會轉換兩次，並在非 ASCII 回答上標示錯誤文字。請在與升級相同的部署中移除該轉換。JavaScript 會將某些字元（例如 emoji）算作兩個位置，而 `vertex_ai_grounding_metadata` 仍以 bytes 計算。請參閱 [PR #61733](https://github.com/BerriAI/litellm/pull/61733)。

**在 `LITELLM_OTEL_V2=true` 且 `OTEL_SEMCONV_STABILITY_OPT_IN` 中有 `gen_ai_latest_experimental` 時，OpenTelemetry gen_ai 訊息屬性現在會在每個 v2 目的地使用 semantic conventions 的 role 與 parts 形式。**從那些屬性讀取訊息 `content` 或 `tool_calls` 的程式碼將不再能找到它們，因為兩者都已移入 `parts`。升級前，請確保您的程式碼同時讀取兩種形式，或從 `OTEL_SEMCONV_STABILITY_OPT_IN` 移除 `gen_ai_latest_experimental`。請參閱 [PR #59167](https://github.com/BerriAI/litellm/pull/59167)。

**橋接至 Chat Completions 的非串流 `/v1/responses` 呼叫，現在會為沒有引數的工具呼叫回傳 `"arguments": "{}"`，過去它們回傳 `""`。**請更新檢查空字串的用戶端。請參閱 [PR #59761](https://github.com/BerriAI/litellm/pull/59761)。

**`litellm.encode` 與 `litellm.decode` 現在會為 gpt-4o 與更新的 OpenAI 模型使用與 `token_counter` 相同的 tokenizer。**從 v1.115.0 儲存的 token ID 會解碼為不同文字，因此請重新編碼它們。對於您保留但沒有其文字的 ID，請先以 `litellm.decode(model="gpt-3.5-turbo", ...)` 解碼它們。請參閱 [PR #58812](https://github.com/BerriAI/litellm/pull/58812)。

**在 `alerting: ["email"]` 時，金鑰建立電子郵件現在包含可用的金鑰。**這涵蓋 Admin UI 中的新電子郵件開關、帶有 `send_invite_email: true` 的 API 呼叫，以及批次金鑰建立。請設定 `EMAIL_INCLUDE_API_KEY=false`` 以讓金鑰不進入電子郵件。請參閱 [PR #58887](https://github.com/BerriAI/litellm/pull/58887)。

**串流 `/v1/responses` 的 `response.content_part.done` 事件，對於 `reasoning_text` 部分，現在只在 `text` 中攜帶推理，沒有 `reasoning` 鍵。**讀取那些部分上 `reasoning` 鍵的用戶端必須改讀 `text`。請參閱 [PR #59201](https://github.com/BerriAI/litellm/pull/59201)。

**`POST /organization/new` 現在會為它無法讀取的 `budget_duration`（例如 `""`）回傳 400。**請傳送 `null` 或省略該欄位以表示沒有持續時間。請參閱 [PR #58863](https://github.com/BerriAI/litellm/pull/58863)。

**Grok、GPT 5.6 與更新版本，以及 LiteLLM 過去經由 Invoke 呼叫的模型（例如 Mistral 7B、Mixtral 與 Cohere Command R）的 `bedrock/converse_like/` 部署，現在需要將 `api_base` 設為模型的完整 Converse URL。**使用裸主機 `api_base` 時它們會得到 404，沒有 `api_base` 時會以 `api_base is required` 失敗。請設定完整的 Converse URL，或使用 `bedrock/<model>`。請參閱 [PR #58400](https://github.com/BerriAI/litellm/pull/58400)。

**在 GPT-5 名稱之後加上路徑的部署（例如 `openai/gpt-5/prod`）不再取得 GPT-5 的參數規則。**它現在會傳送 `max_tokens`，OpenAI 會回答 400。請將模型名稱放在最後，如 `openai/prod/gpt-5-mini`，或傳送 `max_completion_tokens`。請參閱 [PR #59235](https://github.com/BerriAI/litellm/pull/59235)。

**Claude Code 的計費標頭現在會到達 `/v1/messages` 防護欄。**帶有 `--workload` 或自訂請求名稱的 Claude Code 請求，在 Bedrock Guardrails、Gray Swan、Straiker 的 v1 API 或遮罩防護欄之後，現在會讓該標頭被掃描，因此比對它的篩選器可以封鎖請求，或遮罩標頭內比對到的字詞。請在升級前檢查防護欄的字詞篩選器與 Claude Code 的 workload 及請求名稱。請參閱 [PR #55336](https://github.com/BerriAI/litellm/pull/55336)。

**在 Azure 或 Bedrock 上呼叫新 Claude 模型的較舊 Claude Code，現在會收到供應商要求升級的 400。**LiteLLM 過去會以剝除 Claude Code 計費標頭區塊來隱藏它。請升級 Claude Code。請參閱 [PR #59901](https://github.com/BerriAI/litellm/pull/59901)。

**`during_call` 模式的 Bedrock 防護欄現在會掃描 `/v1/embeddings` 輸入。**這會增加延遲與 Bedrock 成本，嵌入呼叫現在會因不良的防護欄 ID 得到 400，並在 Bedrock 節流時得到 429。若要掃描聊天但不掃描嵌入，請經由 policy attachment 上的 `models` 清單、policy 上對 `model` 的 `condition`，或聊天部署的 `guardrails`，依模型套用防護欄，而非套用在金鑰、團隊、請求上或以 `default_on` 套用。請參閱 [PR #59756](https://github.com/BerriAI/litellm/pull/59756)。

**帶有已設定價格的 Hugging Face 部署現在會以該價格計費。**有預算的金鑰或團隊可能開始在過去免費的呼叫上得到 `budget_exceeded`（422）。請參閱 [PR #59773](https://github.com/BerriAI/litellm/pull/59773)。

:::

如果您從 `v1.115.0` 之前的版本升級，也請閱讀 [v1.115.0 破壞性變更](/release_notes/v1.115.0/v1-115-0)。

每個 [`v1.115.1`](/release_notes/v1.115.1/v1-115-1) 中的變更也都在 `v1.116.0` 中。{/* keep-version-note */}

## 重點摘要 {#key-highlights}

- **其他提供者**：新增 Anthropic 管理的 Google Cloud 上 Claude（`claude.googleapis.com`）提供者 - [PR #57694](https://github.com/BerriAI/litellm/pull/57694)
- **Anthropic**：為 Anthropic 部署新增 Claude 訂閱 OAuth 憑證，並具備帳號備援。請使用官方 Claude Code 用戶端，因為在測試中，一般 HTTP 請求得到了 429 - [PR #59837](https://github.com/BerriAI/litellm/pull/59837)、[PR #59895](https://github.com/BerriAI/litellm/pull/59895)
- **Anthropic**：新增 Anthropic API 上 `claude-opus-5-6` 與 `claude-sonnet-5-6` 的定價與限制 - [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- **Anthropic**：修復 Claude 在文字後再次思考、然後呼叫工具時出現的 400 `Invalid signature in thinking block` - [PR #60994](https://github.com/BerriAI/litellm/pull/60994)、[PR #61090](https://github.com/BerriAI/litellm/pull/61090)、[PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **部署**：新增啟動時以 `LITELLM_MIGRATE_FROM_SALT_KEY` 輪替 `LITELLM_SALT_KEY`，並保留已儲存的憑證。[請先停止每一個 proxy 執行個體](/docs/proxy/master_key_rotations#rotating-the-salt-key)，因為不支援滾動式重新啟動 - [PR #58756](https://github.com/BerriAI/litellm/pull/58756)
- **代理程式**：新增具內容搜尋與原生 MCP 工具的 beta 記憶體，並與 `/v1/memory` 並行 - [PR #59860](https://github.com/BerriAI/litellm/pull/59860)、[PR #60050](https://github.com/BerriAI/litellm/pull/60050)
- **其他**：新增閱讀器中 artifact 的串接留言，代理程式可以閱讀、處理與解決它們 - [PR #59871](https://github.com/BerriAI/litellm/pull/59871)、[PR #60049](https://github.com/BerriAI/litellm/pull/60049)
- **記錄與可觀測性**：新增透過 OTLP 推送 proxy 運作指標，作為多 worker Prometheus 抓取的替代方案 - [PR #57416](https://github.com/BerriAI/litellm/pull/57416)
- **防護欄**：新增在已設定的防護欄初始化失敗時拒絕啟動 proxy 的選項 - [PR #56623](https://github.com/BerriAI/litellm/pull/56623)
- **Messages API**：修復 `/v1/messages` 上強制網路搜尋重複執行直到迴圈上限，並計費約 3 倍輸入 token 的問題 - [PR #58672](https://github.com/BerriAI/litellm/pull/58672)

## 在 v1.116.0-rc.1 切版後納入 {#included-after-the-v11160-rc1-cut}

- **Anthropic**：新增 Anthropic API 上 `claude-opus-5-6` 與 `claude-sonnet-5-6` 的定價與限制 - [PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- **Anthropic**：修復 Claude 在文字後再次思考、然後呼叫工具時出現的 400 `Invalid signature in thinking block` - [PR #60994](https://github.com/BerriAI/litellm/pull/60994)、[PR #61090](https://github.com/BerriAI/litellm/pull/61090)、[PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **Anthropic**：修復重新傳送的 Claude 回合在文字後思考時出現的 400（透過第二個 proxy 或在串流被截斷後），此問題自 v1.115.1 起發生 - [PR #61642](https://github.com/BerriAI/litellm/pull/61642)、[PR #61861](https://github.com/BerriAI/litellm/pull/61861)
- **Anthropic**：修復壓縮攔截縮短歷程時，思考回合後續請求出現的 400，此問題自 v1.116.0-rc.1 起發生 - [PR #61271](https://github.com/BerriAI/litellm/pull/61271)
- **AWS Bedrock**：修復 Converse 上 Claude 在文字後再次思考、然後呼叫工具時出現的 400 `Invalid signature in thinking block` - [PR #61118](https://github.com/BerriAI/litellm/pull/61118)、[PR #61365](https://github.com/BerriAI/litellm/pull/61365)
- **AWS Bedrock**：修復 Converse 上 Claude 回合在 thinking 區塊前方有提示快取文字時出現的 400，此問題自 v1.115.1 起發生 - [PR #61394](https://github.com/BerriAI/litellm/pull/61394)
- **AWS Bedrock**：修復在 AWS 缺乏 `web_search` 的區域中，`/v1/responses` 帶 `web_search` 時出現的 400，`drop_params` 現在會丟棄該工具 - [PR #61254](https://github.com/BerriAI/litellm/pull/61254)、[PR #61514](https://github.com/BerriAI/litellm/pull/61514)、[PR #61651](https://github.com/BerriAI/litellm/pull/61651)、[PR #61770](https://github.com/BerriAI/litellm/pull/61770)
- **Vertex AI 與 Gemini**：修復 Gemini 搜尋引用涵蓋非 ASCII 與多部分回答中錯誤文字的問題 - [PR #61733](https://github.com/BerriAI/litellm/pull/61733)、[PR #61855](https://github.com/BerriAI/litellm/pull/61855)、[PR #61978](https://github.com/BerriAI/litellm/pull/61978)
- **Responses API**：修復在 `/v1/responses` 上使用 Claude 5.6 模型進行多步驟工具呼叫時出現的 400 `Invalid signature in thinking block` - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **Responses API**：修復較舊 Claude 模型在程式碼執行或遠端 MCP 加上用戶端工具呼叫後，後續請求出現的 400，此問題自 v1.115.1 起發生 - [PR #61280](https://github.com/BerriAI/litellm/pull/61280)、[PR #61628](https://github.com/BerriAI/litellm/pull/61628)、[PR #61859](https://github.com/BerriAI/litellm/pull/61859)、[PR #61972](https://github.com/BerriAI/litellm/pull/61972)、[PR #62303](https://github.com/BerriAI/litellm/pull/62303)
- **Responses API**：修復較舊 Claude 模型在 thinking 區塊之間寫入文字的已儲存工具對話出現的 400，此問題自 v1.115.1 起發生 - [PR #61715](https://github.com/BerriAI/litellm/pull/61715)、[PR #61870](https://github.com/BerriAI/litellm/pull/61870)
- **Responses API**：修復用戶端（例如 Open WebUI）重新分組 thinking 與文字時，Claude 5.6 後續請求出現的 400 - [PR #61246](https://github.com/BerriAI/litellm/pull/61246)、[PR #61813](https://github.com/BerriAI/litellm/pull/61813)
- **Responses API**：修復串流在文字後恢復推理時，將文字與推理合併到較早項目的問題 - [PR #61709](https://github.com/BerriAI/litellm/pull/61709)
- **Responses API**：修復 Claude 網路搜尋串流使 OpenAI Python SDK 當機，以及檔案搜尋回答在一句話後被截斷的問題 - [PR #61670](https://github.com/BerriAI/litellm/pull/61670)、[PR #61848](https://github.com/BerriAI/litellm/pull/61848)
- **MCP**：修復 Claude 4.x 上由 LiteLLM 執行的 MCP 工具在 Claude 於 thinking 區塊之間寫入文字時出現的 400，此問題自 v1.115.1 起發生 - [PR #61570](https://github.com/BerriAI/litellm/pull/61570)
- **MCP**：修復 MCP 用戶端在每個請求傳送不同標頭時 worker 記憶體成長的問題，此問題自 v1.106.0 起發生 - [PR #62116](https://github.com/BerriAI/litellm/pull/62116)
- **路由與備援**：修復 Responses 與 Messages 呼叫的 `silent_model` 副本遺失已記錄請求、標籤與 `anthropic-beta` 的問題，此問題自 v1.115.0 起發生 - [PR #61680](https://github.com/BerriAI/litellm/pull/61680)、[PR #61851](https://github.com/BerriAI/litellm/pull/61851)、[PR #61971](https://github.com/BerriAI/litellm/pull/61971)、[PR #62063](https://github.com/BerriAI/litellm/pull/62063)
- **成本追蹤與定價**：修復橋接的 Gemini 與 Interactions 串流在得知成本之前就傳送 `x-litellm-response-cost` 的問題 - [PR #60183](https://github.com/BerriAI/litellm/pull/60183)、[PR #61473](https://github.com/BerriAI/litellm/pull/61473)、[PR #61753](https://github.com/BerriAI/litellm/pull/61753)
- **效能**：修復重疊請求逐一讀取 HashiCorp Vault 與 CyberArk 機密的問題，此問題自 v1.115.0 起發生 - [PR #61667](https://github.com/BerriAI/litellm/pull/61667)
- **部署**：修復開啟 PgBouncer 且資料庫使用者沒有密碼時，支出記錄收集器 sidecar 未啟動的問題，此問題自 v1.115.1 起發生 - [PR #61441](https://github.com/BerriAI/litellm/pull/61441)
- **部署**：將綑綁的 PgBouncer 從 1.26.0 變更為 1.26.2，它會拒絕空密碼的登入 - [PR #61154](https://github.com/BerriAI/litellm/pull/61154)

`Invalid signature in thinking block` 的修復與 PgBouncer 更新也出貨於 [`v1.114.3`](/release_notes/v1.114.3/v1-114-3) 與 [`v1.115.1`](/release_notes/v1.115.1/v1-115-1)。{/* keep-version-note */}

## 新模型／更新模型 {#new-models--updated-models}

### Amazon Bedrock {#amazon-bedrock}

- 新增 GPT-6.3 Astra 的 Mantle 項目，並修正 Bedrock 輸出限制以符合 AWS 模型卡 - [PR #58242](https://github.com/BerriAI/litellm/pull/58242)
- 新增印度推論設定檔 `in.anthropic.claude-haiku-5-5` 的定價 - [PR #58924](https://github.com/BerriAI/litellm/pull/58924)
- 修復 Converse 回應丟棄被引用文字與引用 `annotations` 的問題，串流亦然 - [PR #58348](https://github.com/BerriAI/litellm/pull/58348)、[PR #58349](https://github.com/BerriAI/litellm/pull/58349)
- 修復 `bedrock/converse_like/` 模型忽略 `supports_sampling_params: false` 並回傳 400 的問題 - [PR #58398](https://github.com/BerriAI/litellm/pull/58398)
- 修復 `bedrock/converse_like` 上 GPT-5.6 等模型回覆為空的問題 - [PR #58400](https://github.com/BerriAI/litellm/pull/58400)
- 修復 `converse_like` 請求遭 `extraneous key [stream] is not permitted` 拒絕且串流損壞的問題 - [PR #58409](https://github.com/BerriAI/litellm/pull/58409)
- 修復對話中途的 system 文字被黏到使用者文字上，並出現在工具呼叫引數中的問題，此問題自 v1.104.0 起發生 - [PR #58618](https://github.com/BerriAI/litellm/pull/58618)
- 修復 Bedrock 上 Llama 3.3 的 `json_schema` 請求內容為 null 的問題 - [PR #58847](https://github.com/BerriAI/litellm/pull/58847)
- 修復 grok-4.6、Kimi K2.5 與 DeepSeek R1 的 token 計算回傳 400 或低估的問題，此問題自 v1.107.0 起發生 - [PR #59008](https://github.com/BerriAI/litellm/pull/59008)
- 修復 Nova 2 Lite 上的 Nova 網路接地以 $0 追蹤，而非每次請求 $0.03 的問題 - [PR #59186](https://github.com/BerriAI/litellm/pull/59186)
- 修復帶 reasoning effort 的 Daybreak Blue 請求出現 400 錯誤的問題，包括每個 Claude Code 回合 - [PR #59202](https://github.com/BerriAI/litellm/pull/59202)
- 修復 `global.zai.glm-5.3` 與 `us.zai.glm-5.3` 的 `max_input_tokens`，現為 872000 - [PR #59260](https://github.com/BerriAI/litellm/pull/59260)
- 修復 Bedrock Kimi K3 模型的 `max_output_tokens`，現為 128000，使目錄大小的請求不致遭拒 - [PR #59282](https://github.com/BerriAI/litellm/pull/59282)
- 修復 `/v1/embeddings` 未將請求中繼資料送往 Bedrock 以進行逐金鑰與逐團隊用量歸因的問題 - [PR #59318](https://github.com/BerriAI/litellm/pull/59318)
- 修復 `bedrock/converse_like` 模型在請求本文中將 AWS 驗證設定送往 `api_base` 的問題 - [PR #59538](https://github.com/BerriAI/litellm/pull/59538)
- 修復單一工具呼叫回傳多個輸出時輸出遭丟棄或請求遭拒的問題 - [PR #59995](https://github.com/BerriAI/litellm/pull/59995)

### Anthropic {#anthropic}

- 為 Anthropic 部署新增 Claude 訂閱 OAuth 憑證，並具備帳號備援 - [PR #59837](https://github.com/BerriAI/litellm/pull/59837)、[PR #59895](https://github.com/BerriAI/litellm/pull/59895)
- 修復 system 訊息僅含空白的 Claude 請求出現 400 錯誤的問題 - [PR #58675](https://github.com/BerriAI/litellm/pull/58675)
- 修復成功回覆未帶 `usage` 時出現 500 與重複提供者呼叫的問題 - [PR #58862](https://github.com/BerriAI/litellm/pull/58862)
- 修復歷程含雙重編碼工具呼叫引數的後續請求出現 400 的問題 - [PR #58879](https://github.com/BerriAI/litellm/pull/58879)
- 修復文字內容區塊開始時未帶 `text` 欄位，串流以 `KeyError: 'text'` 失敗的問題 - [PR #59748](https://github.com/BerriAI/litellm/pull/59748)
- 修復 Claude Code 的計費標頭區塊未送達 Vertex AI、Azure 與 Bedrock 上 Claude 的問題 - [PR #59901](https://github.com/BerriAI/litellm/pull/59901)、[PR #60022](https://github.com/BerriAI/litellm/pull/60022)
- 修復 `mcp-client-2026-11-21` beta 標頭遭丟棄，使 Azure Claude 拒絕 `mcp_servers` 的問題 - [PR #59941](https://github.com/BerriAI/litellm/pull/59941)
- 將 thinking 綁定不符錯誤變更為回傳該 400，而非剝除 thinking 後重試 - [PR #59824](https://github.com/BerriAI/litellm/pull/59824)

### Azure {#azure}

- 新增 `azure_ai/FW-Kimi-K3.1-Pro` 的定價，並修正 `tts-1` 與 `tts-1-hd` 的退役日期 - [PR #57238](https://github.com/BerriAI/litellm/pull/57238)
- 新增 `azure/gpt-6.3-astra` 的定價，並將 `azure/gpt-astra-latest` 指向它 - [PR #59021](https://github.com/BerriAI/litellm/pull/59021)
- 新增具 Azure 零售定價的 `azure/gpt-live-1.1` - [PR #59681](https://github.com/BerriAI/litellm/pull/59681)
- 修復名稱與任何成本對應表模型皆不同的部署，其 Azure Responses 呼叫支出為 $0 的問題 - [PR #58129](https://github.com/BerriAI/litellm/pull/58129)
- 修復對自訂名稱 GPT-5 部署帶 `temperature` 或 `top_p` 的 Responses 呼叫出現 400 的問題 - [PR #58818](https://github.com/BerriAI/litellm/pull/58818)
- 修復 Foundry Mistral 模型拒絕 `max_completion_tokens` 與 `stream_options` 的問題 - [PR #58875](https://github.com/BerriAI/litellm/pull/58875)
- 修復 OpenAI 模型的 Azure chat completions 上 `service_tier` 遭丟棄或拒絕的問題 - [PR #59165](https://github.com/BerriAI/litellm/pull/59165)
- 修復 `content_policy_fallbacks` 未在 Responses API 提示詞篩選封鎖時觸發，並引發 `BadRequestError` 的問題 - [PR #59243](https://github.com/BerriAI/litellm/pull/59243)
- 修復偽造 Responses 串流最後事件中 `usage.cost` 為空的問題 - [PR #59382](https://github.com/BerriAI/litellm/pull/59382)
- 將 `gpt-image-1-mini` 與 `gpt-image-1.5` 的 `successor_model` 變更為 `gpt-image-2.6-flare` - [PR #59825](https://github.com/BerriAI/litellm/pull/59825)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 新增 `vertex_ai/gemini-decision-2` 的定價 - [PR #58940](https://github.com/BerriAI/litellm/pull/58940)、[PR #58941](https://github.com/BerriAI/litellm/pull/58941)
- 新增 `/v1/decisions` 上 `vertex_ai/gemini-decision-2` 的支援 - [PR #59020](https://github.com/BerriAI/litellm/pull/59020)
- 為 Gemini 影像模型新增 `/v1/images/edits` 上的 JSON `image_url` 參照 - [PR #59062](https://github.com/BerriAI/litellm/pull/59062)
- 新增最高 reasoning effort 與影片處理模式支援，並修復重播串流的伺服器端工具回合 - [PR #59464](https://github.com/BerriAI/litellm/pull/59464)
- 新增 Google AI Studio 的 `gemini/gemini-helium` 定價，包括 `minimal` 與 `xhigh` reasoning effort - [PR #59690](https://github.com/BerriAI/litellm/pull/59690)、[PR #59707](https://github.com/BerriAI/litellm/pull/59707)、[PR #59716](https://github.com/BerriAI/litellm/pull/59716)
- 修復 Gemini 與 Gemma 上亂序的平行工具結果與錯誤呼叫配對的問題 - [PR #58590](https://github.com/BerriAI/litellm/pull/58590)
- 修復即時轉錄工作階段以估計值計費，而非 Vertex 回傳用量的問題 - [PR #58638](https://github.com/BerriAI/litellm/pull/58638)
- 修復 `.webm`、`.mp4`、`.mpeg` 與 `.mov` 音訊上傳的 Gemini 轉錄稿為空的問題 - [PR #58652](https://github.com/BerriAI/litellm/pull/58652)
- 修復 Gemini 與 Vertex realtime `pcm16` 音訊忽略 `session.update` 中宣告的取樣率的問題 - [PR #58878](https://github.com/BerriAI/litellm/pull/58878)
- 修復 `@date` 模型的非串流 Vertex AI Claude 回應上 `completion_cost` 引發錯誤的問題 - [PR #58892](https://github.com/BerriAI/litellm/pull/58892)
- 修復同時設定 `type` 與 `anyOf` 的工具結構描述出現 400 的問題 - [PR #59018](https://github.com/BerriAI/litellm/pull/59018)
- 修復 `streamGenerateContent` 串流在第一個事件前遭丟棄時回傳 500 且未使用 `num_retries` 的問題 - [PR #59304](https://github.com/BerriAI/litellm/pull/59304)
- 修復 Gemini 工具結構描述丟棄未宣告 `type` 的 `enum` 值，使模型回傳 `{}` 的問題 - [PR #59313](https://github.com/BerriAI/litellm/pull/59313)
- 修復橋接 Gemini 串流缺少 LiteLLM 回應標頭的問題 - [PR #59385](https://github.com/BerriAI/litellm/pull/59385)
- 修復要求片段時間戳記時 Gemini 轉錄永遠不回傳 `segments` 的問題 - [PR #59453](https://github.com/BerriAI/litellm/pull/59453)
- 修復用戶端提早中斷連線時串流 Gemini 請求以 $0 計費的問題 - [PR #59612](https://github.com/BerriAI/litellm/pull/59612)
- 修復 `api_base` 已以 `/v1beta` 結尾時 Gemini 轉錄回傳 404 的問題 - [PR #59755](https://github.com/BerriAI/litellm/pull/59755)
- 修復無引數的工具呼叫以 `{"type":"object"}` 引數送達 Gemini 的問題 - [PR #59763](https://github.com/BerriAI/litellm/pull/59763)
- 修復工具或回應結構描述含布林子結構描述時請求失敗的問題 - [PR #59772](https://github.com/BerriAI/litellm/pull/59772)
- 將 `vertex_ai/` Gemini `embedContent` 模型變更為每個輸入回傳一個嵌入，而非全部共用一個 - [PR #58106](https://github.com/BerriAI/litellm/pull/58106)
- 將 `vertex_ai/nano-banana-latest` 變更為 Nano Banana 3，並新增 Gemini Transcribe 1 模型的定價 - [PR #58684](https://github.com/BerriAI/litellm/pull/58684)
- 將 Gemini API 預覽 TTS 模型的關閉日期變更為 2027-01-30 - [PR #59591](https://github.com/BerriAI/litellm/pull/59591)

### OpenAI {#openai}

- 新增 `gpt-6-luna-healthcare`、`gpt-6.1-terra-healthcare` 與 `gpt-6.3-astra-healthcare` 的定價 - [PR #58151](https://github.com/BerriAI/litellm/pull/58151)
- 新增具 OpenAI 定價的 `gpt-live-1.2` - [PR #59708](https://github.com/BerriAI/litellm/pull/59708)
- 修復影像內容審查拒絕未引發 `ContentPolicyViolationError` 或未使用其備援的問題 - [PR #54280](https://github.com/BerriAI/litellm/pull/54280)
- 修復 `gpt-5` 閘道路徑後方的非 GPT-5 模型拒絕 `temperature` 且 `max_tokens` 遭改寫的問題 - [PR #59235](https://github.com/BerriAI/litellm/pull/59235)
- 修復非 ASCII `api_key` 回傳不透明 500，而非明確 401 的問題 - [PR #59302](https://github.com/BerriAI/litellm/pull/59302)

### 其他提供者 {#other-providers}

- 新增 Anthropic 管理的 Google Cloud 上 Claude（`claude.googleapis.com`）提供者 - [PR #57694](https://github.com/BerriAI/litellm/pull/57694)
- 新增 Articul8 Bivia（`dec-1`）提供者，用於 `/v1/decisions` 與 `/v1/systemone` - [PR #57962](https://github.com/BerriAI/litellm/pull/57962)
- 新增 DeepSeek V4.1 Flash 1017 Fast 與 GPT-6.3 Astra 的 Databricks 定價 - [PR #58152](https://github.com/BerriAI/litellm/pull/58152)
- 新增 `google/gemini-transcribe-1` 與 `pixverse/pixverse-v7` 的 Replicate 定價 - [PR #58225](https://github.com/BerriAI/litellm/pull/58225)
- 新增 `kling_4_5` 與 `pixverse_v7` 的 Runway 定價 - [PR #58686](https://github.com/BerriAI/litellm/pull/58686)
- 為 Together 即將從 serverless 退役的 32 個 `together_ai/` 模型新增 2026-12-18 移除日期 - [PR #58735](https://github.com/BerriAI/litellm/pull/58735)
- 新增 Fireworks DeepSeek V4.1 Flash 1214 的 serverless、US 與 Ultra-fast id 定價 - [PR #58736](https://github.com/BerriAI/litellm/pull/58736)
- 新增 `nvidia_nim/qwen/qwen4-35b-a3b` 及其模式、限制與能力旗標 - [PR #58738](https://github.com/BerriAI/litellm/pull/58738)
- 新增 `baseten/deepseek-ai/DeepSeek-V4.1-Flash-1214` 的定價與限制 - [PR #58755](https://github.com/BerriAI/litellm/pull/58755)
- 新增 DeepSeek V4.1 Flash 1214 Spot 與 US Spot 路由器的 Fireworks 定價 - [PR #58899](https://github.com/BerriAI/litellm/pull/58899)
- 新增 Kimi K3.1 Pro 的 GitHub Copilot 定價，並將 Kimi K3 棄用日期移至 2026-12-18 - [PR #58982](https://github.com/BerriAI/litellm/pull/58982)
- 新增 `databricks-deepseek-v4-1-flash-1214` 的 Databricks 定價 - [PR #58983](https://github.com/BerriAI/litellm/pull/58983)
- 新增 `kwaivgi/kling-v4.5-preview` 的 Replicate 定價 - [PR #58985](https://github.com/BerriAI/litellm/pull/58985)
- 新增 `/v1/realtime` 上的 Zoom Voice Agent - [PR #58999](https://github.com/BerriAI/litellm/pull/58999)
- 新增 `abliteration/abliterated-model-large` 的 2026-12-24 退役日期 - [PR #59007](https://github.com/BerriAI/litellm/pull/59007)
- 為 `databricks/system.ai.gemini-4-hydrogen` 新增影像、影片與音訊輸入支援 - [PR #59154](https://github.com/BerriAI/litellm/pull/59154)
- 新增 `/fal_ai/tripo3d/h3.5/*` 下的 fal.ai Tripo H3.5 3D 模型並附定價 - [PR #59276](https://github.com/BerriAI/litellm/pull/59276)
- 新增 `/v1/messages`、`generateContent` 與 Interactions 上的 Fireworks FireRouter 回應標頭 - [PR #59339](https://github.com/BerriAI/litellm/pull/59339)
- 新增 Fireworks serverless MiniMax M4 的定價與限制 - [PR #59351](https://github.com/BerriAI/litellm/pull/59351)
- 新增 `databricks/system.ai.typesafeai-jev-1-16-0` 的定價 - [PR #59371](https://github.com/BerriAI/litellm/pull/59371)
- 新增 `mistral/mistral-5-flash` 與 `mistral/mistral-5-nano` 的定價 - [PR #59527](https://github.com/BerriAI/litellm/pull/59527)
- 新增具 Together AI 定價的 `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1214-fast` - [PR #59606](https://github.com/BerriAI/litellm/pull/59606)
- 新增每張影像 $0.02 的 `fal_ai/pixelcut/expand` 影像模型 - [PR #59607](https://github.com/BerriAI/litellm/pull/59607)
- 新增具支出追蹤的 `databricks/databricks-deepseek-v4-1-flash-1214-fast` - [PR #59795](https://github.com/BerriAI/litellm/pull/59795)
- 修復 `/v1/messages` 上 `deepseek/deepseek-v4-*` 模型在工具迴圈中途出現 400 的問題 - [PR #57707](https://github.com/BerriAI/litellm/pull/57707)
- 修復 `aiohttp_openai/` 非串流 chat completions 回報 0 token 的問題 - [PR #58661](https://github.com/BerriAI/litellm/pull/58661)
- 修復 `sambanova/` 視覺請求遺失 `image_url` 部分的問題 - [PR #58664](https://github.com/BerriAI/litellm/pull/58664)
- 修復 Ollama 串流錯誤以 `KeyError: 'message'` 呈現，而非 Ollama 原因的問題 - [PR #58670](https://github.com/BerriAI/litellm/pull/58670)
- 修復 Databricks 託管 reasoning 模型在回合間遺失先前 reasoning 的問題 - [PR #58720](https://github.com/BerriAI/litellm/pull/58720)
- 修復僅設定 `ARK_API_KEY` 時 Volcengine chat 出現 `AuthenticationError` 的問題 - [PR #58817](https://github.com/BerriAI/litellm/pull/58817)
- 修復非 JSON 的 Ollama 嵌入回覆引發原始 `JSONDecodeError`，而非 bad gateway 錯誤的問題 - [PR #58853](https://github.com/BerriAI/litellm/pull/58853)
- 修復非串流 Mistral 引用答案被截到最後一個文字區塊的問題 - [PR #58856](https://github.com/BerriAI/litellm/pull/58856)
- 修復 `nvidia_nim/` chat 忽略 `max_retries`，使 `max_retries=0` 仍送出三次呼叫的問題 - [PR #58861](https://github.com/BerriAI/litellm/pull/58861)
- 修復成本對應表無相符項目時，Perplexity Agent API 模型在 `/v1/chat/completions` 出現 400 的問題 - [PR #58872](https://github.com/BerriAI/litellm/pull/58872)
- 修復代理程式歷程含空 assistant 回合或空文字部分的 Moonshot 400 錯誤 - [PR #58884](https://github.com/BerriAI/litellm/pull/58884)
- 修復 Fal Kling 4.5 Preview 480p 草稿以每秒 $0.197 定價，而非 $0.049 的問題 - [PR #58984](https://github.com/BerriAI/litellm/pull/58984)
- 修復 Ollama `frequency_penalty` 與 `presence_penalty` 遭誤用或拒絕的問題 - [PR #59234](https://github.com/BerriAI/litellm/pull/59234)
- 修復 `hosted_vllm` 與其他 OpenAI 相容提供者的文字 completions 上 token ID 提示詞失敗的問題 - [PR #59248](https://github.com/BerriAI/litellm/pull/59248)
- 透過調降價格，修復 Baseten DeepSeek V4.1 Flash 1214 支出高估的問題 - [PR #59350](https://github.com/BerriAI/litellm/pull/59350)
- 修復 GitHub Copilot token 掛載錯誤省略 GHE.com 登入 URL 變數，使 token 被送往 github.com 的問題 - [PR #59375](https://github.com/BerriAI/litellm/pull/59375)
- 修復 GitHub Copilot GPT 模型忽略以文字部分送出的工具結果的問題 - [PR #59378](https://github.com/BerriAI/litellm/pull/59378)
- 修復轉發的用戶端標頭移除所有 GitHub Copilot 標頭並造成 400 錯誤的問題 - [PR #59380](https://github.com/BerriAI/litellm/pull/59380)
- 修復呼叫者的 `Authorization` 標頭在 Responses API 呼叫中取代 GitHub Copilot 工作階段 token 的問題 - [PR #59383](https://github.com/BerriAI/litellm/pull/59383)
- 修復 Databricks Gemini 影像模型在 chat completions 上不回傳影像的問題，串流亦然 - [PR #59454](https://github.com/BerriAI/litellm/pull/59454)
- 修復 Snowflake `api_base` 已是完整 Cortex 端點 URL 時出現 404 的問題 - [PR #59494](https://github.com/BerriAI/litellm/pull/59494)
- 修復 Fireworks DeepSeek V4.1 Flash 1214 Flex Spot 路由器以 Standard 價格計費的問題 - [PR #59608](https://github.com/BerriAI/litellm/pull/59608)
- 修復未安裝 Pillow 時，帶 GIF、WebP 或 BMP 影像的 `ollama/` 請求出現 500 的問題 - [PR #59618](https://github.com/BerriAI/litellm/pull/59618)
- 修復 `runwayml/happywan_prime` 4K 影片以較低的 720p 費率計費的問題 - [PR #59675](https://github.com/BerriAI/litellm/pull/59675)
- 修復 BitBucket 提示詞請求忽略已設定 `base_url` 的問題 - [PR #59726](https://github.com/BerriAI/litellm/pull/59726)
- 修復 `gradient_ai` 請求因 `max_retries` 與 `user` 回傳 400 `UnsupportedParamsError` 的問題 - [PR #59742](https://github.com/BerriAI/litellm/pull/59742)
- 修復 Databricks 僅工具回覆未帶 `content` 時出現 500 且遺失工具呼叫的問題 - [PR #59764](https://github.com/BerriAI/litellm/pull/59764)
- 修復 `/vllm/chat/completions` pass-through 回傳 500，而非提供者的 429 或 503 的問題 - [PR #59946](https://github.com/BerriAI/litellm/pull/59946)
- 將 `github_copilot/gpt-astra-latest` 變更為指向新加入的 `github_copilot/gpt-6.3-astra` - [PR #58265](https://github.com/BerriAI/litellm/pull/58265)
- 將 W&B Nemotron-3-Ultra 棄用日期變更為 2026-12-21 - [PR #58979](https://github.com/BerriAI/litellm/pull/58979)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 修復 llama.cpp 等後端回傳 `context_limit` 等非標準 incomplete 原因時出現錯誤的問題 - [PR #58819](https://github.com/BerriAI/litellm/pull/58819)
- 修復橋接到 chat completions 的模型上 `reasoning` 缺少 `summary` 或要求值的問題 - [PR #58859](https://github.com/BerriAI/litellm/pull/58859)
- 修復串流因格式錯誤的用量計數而失敗，以及遭封鎖的受防護串流引發 `TypeError` 或未記錄的問題，此問題自 v1.110.0 起發生 - [PR #59005](https://github.com/BerriAI/litellm/pull/59005)
- 修復先前回合尚未記錄時，後續請求加入第一回合的工作階段或遺失歷程的問題，此問題自 v1.113.0 起發生 - [PR #59024](https://github.com/BerriAI/litellm/pull/59024)
- 修復 WebSocket `generate: false` 暖機輸入（例如 Codex 基礎指示）永遠未送達模型的問題 - [PR #59166](https://github.com/BerriAI/litellm/pull/59166)
- 修復回應中帶 `allowed_tools` 與空 `tool_choice.tools` 的串流網路搜尋出現 500 的問題 - [PR #59213](https://github.com/BerriAI/litellm/pull/59213)
- 修復串流內 `InvalidParameter` 錯誤遭重試並回報為 500，而非 400 的問題 - [PR #59300](https://github.com/BerriAI/litellm/pull/59300)
- 修復串流 reasoning `response.output_item.done` 事件缺少 `encrypted_content` 的問題 - [PR #59312](https://github.com/BerriAI/litellm/pull/59312)
- 修復影片與影像內容部分中的 proxy 檔案 id 在送達 OpenAI 前未解析的問題 - [PR #59444](https://github.com/BerriAI/litellm/pull/59444)
- 修復 Claude 將網路搜尋與用戶端工具並用後，後續回合出現 HTTP 400 的問題 - [PR #59717](https://github.com/BerriAI/litellm/pull/59717)
- 修復未帶 `id` 的 `web_search_call` 輸入項目出現 HTTP 500 的問題，現回傳 400 - [PR #59735](https://github.com/BerriAI/litellm/pull/59735)
- 修復無引數工具呼叫以 `"arguments": ""` 送出而引發提供者 400 的問題 - [PR #59761](https://github.com/BerriAI/litellm/pull/59761)
- 修復不支援的 Responses 操作回傳遭重試的 500，而非 400 的問題 - [PR #59951](https://github.com/BerriAI/litellm/pull/59951)
- 將 `reasoning_text` 內容部分變更為使用 `text` 欄位，修復失敗的 VolcEngine reasoning 串流 - [PR #59201](https://github.com/BerriAI/litellm/pull/59201)

### Chat Completions {#chat-completions}

- 在非串流 completions 上新增標記，以區分缺少提供者用量與真正的零 - [PR #59299](https://github.com/BerriAI/litellm/pull/59299)
- 修復串流 `delta.refusal` 區塊遭丟棄，使拒絕看起來像沉默的問題 - [PR #58564](https://github.com/BerriAI/litellm/pull/58564)
- 修復工具名稱在串流 delta 間被拆分時，在重建回應中被截到最後一片的問題 - [PR #58586](https://github.com/BerriAI/litellm/pull/58586)
- 修復 `n>1` 串流上每個 choice 的 `finish_reason` 錯誤或缺少的問題 - [PR #58834](https://github.com/BerriAI/litellm/pull/58834)、[PR #59140](https://github.com/BerriAI/litellm/pull/59140)
- 修復橋接到 Responses API 的串流 chat completions 丟棄 `url_citation` annotations 的問題 - [PR #58870](https://github.com/BerriAI/litellm/pull/58870)
- 修復由 Responses API 模型服務的 chat completions 上 Headroom 擷取失敗的問題 - [PR #59244](https://github.com/BerriAI/litellm/pull/59244)
- 修復傳送 `token_ids` 時串流遺失另一個 choice 的最後文字、工具呼叫與 finish reason 的問題 - [PR #59387](https://github.com/BerriAI/litellm/pull/59387)
- 修復單一訊息中多個 `multi_tool_use.parallel` 呼叫僅半展開並覆寫其他工具呼叫的問題 - [PR #59740](https://github.com/BerriAI/litellm/pull/59740)
- 修復橋接 Responses 串流送出空工具引數 delta 時出現 500 且遺失工具呼叫的問題 - [PR #59752](https://github.com/BerriAI/litellm/pull/59752)
- 改善串流逾時錯誤，使其指出模型與允許的沉默時間 - [PR #59525](https://github.com/BerriAI/litellm/pull/59525)

### Anthropic Messages API {#anthropic-messages-api}

- 修復 `/v1/messages` 未送出部署的 `provider_affinity_header` 的問題 - [PR #51737](https://github.com/BerriAI/litellm/pull/51737)
- 修復 `ANTHROPIC_MESSAGES_MAX_DETACHED_STREAM_DRAINS=0` 在停止串流前等待另一個區塊的問題 - [PR #58209](https://github.com/BerriAI/litellm/pull/58209)
- 修復 `/v1/messages` 上強制網路搜尋重複執行直到迴圈上限，並計費約 3 倍輸入 token 的問題 - [PR #58672](https://github.com/BerriAI/litellm/pull/58672)
- 修復後端回報 safeguards 不支援時，proxy safeguards 分類器遭跳過的問題 - [PR #58822](https://github.com/BerriAI/litellm/pull/58822)
- 修復 `gpt-4o-mini` 等非 reasoning OpenAI 模型在 `/v1/messages` 上出現 400 的問題，此問題自 v1.102.0 起發生 - [PR #58891](https://github.com/BerriAI/litellm/pull/58891)
- 修復 hook 回傳無效 HTTP 狀態碼時回覆遭丟棄或為空的問題，現以 500 回應 - [PR #58956](https://github.com/BerriAI/litellm/pull/58956)
- 修復 Databricks 在 `/v1/messages` 上 Claude Code 逐回合 effort 遭拒或剝除的問題 - [PR #58994](https://github.com/BerriAI/litellm/pull/58994)
- 修復透過 chat completions 服務的模型在 `/v1/messages` 上 `messages` 為空時出現 500 而非 400 的問題 - [PR #59173](https://github.com/BerriAI/litellm/pull/59173)
- 修復非串流 `/v1/messages` 缺少 `llm_provider-*` 回應標頭的問題 - [PR #59175](https://github.com/BerriAI/litellm/pull/59175)
- 修復 `/v1/messages` 上標記 `supports_adaptive_thinking` 的部署 thinking 與 effort 遭剝除的問題 - [PR #59788](https://github.com/BerriAI/litellm/pull/59788)

### Realtime {#realtime}

- 新增將 `translation_config` 轉發至 `/v1/realtime` 上 Gemini Live，使翻譯可指定其他語言 - [PR #41408](https://github.com/BerriAI/litellm/pull/41408)
- 修復用戶端在回應中途掛斷時支出為 $0 的問題，該回合現計入金鑰的 TPM 限制 - [PR #58647](https://github.com/BerriAI/litellm/pull/58647)
- 修復沒有可用模型的轉錄工作階段備援至 `gpt-realtime-whisper` 的問題，現回傳 400 - [PR #60064](https://github.com/BerriAI/litellm/pull/60064)

### 影像、音訊與嵌入 {#images-audio-and-embeddings}

- 修復 Cohere 影像嵌入 TPM 估計，以及 Azure AI 影像嵌入回傳 404 或無回應的問題 - [PR #58666](https://github.com/BerriAI/litellm/pull/58666)
- 修復 `openai/` 語音請求上轉發的用戶端標頭遭丟棄的問題 - [PR #58814](https://github.com/BerriAI/litellm/pull/58814)
- 修復提供者回傳空或部分 `input_tokens_details` 時，影像生成與編輯出現 500 的問題 - [PR #58815](https://github.com/BerriAI/litellm/pull/58815)
- 修復 Voyage 與 Marengo 影像輸入的假 429，以及 Voyage `image_url` data URI 的 400 - [PR #59022](https://github.com/BerriAI/litellm/pull/59022)
- 修復 `pre_call` hook 將提示詞改寫為文字部分後，影像生成送出空提示詞的問題 - [PR #59388](https://github.com/BerriAI/litellm/pull/59388)
- 修復 Jina 與 Databricks 等 OpenAI 相容提供者忽略或拒絕額外嵌入參數的問題 - [PR #59746](https://github.com/BerriAI/litellm/pull/59746)
- 修復 `/v1/audio/transcriptions` 提供者錯誤缺少 `x-litellm-model-id` 標頭的問題 - [PR #59759](https://github.com/BerriAI/litellm/pull/59759)
- 修復 DashScope 影像生成忽略 `watermark`、`negative_prompt`、`seed` 與 `prompt_extend` 的問題 - [PR #59768](https://github.com/BerriAI/litellm/pull/59768)
- 修復部署 `timeout` 以字串儲存時，影像生成與編輯出現 500 的問題 - [PR #59775](https://github.com/BerriAI/litellm/pull/59775)
- 將影像生成錯誤變更為與 chat 一致，內部詳細資料經遮蔽並回傳提供者標頭 - [PR #58548](https://github.com/BerriAI/litellm/pull/58548)

### 批次與檔案 {#batches-and-files}

- 修復微調不支援提供者錯誤指出錯誤操作與支援提供者的問題 - [PR #58851](https://github.com/BerriAI/litellm/pull/58851)、[PR #58852](https://github.com/BerriAI/litellm/pull/58852)
- 修復未知提供者的檔案端點出現 500 而非 400 的問題 - [PR #58860](https://github.com/BerriAI/litellm/pull/58860)
- 修復已完成批次成本未計入終端使用者支出與預算的問題 - [PR #59323](https://github.com/BerriAI/litellm/pull/59323)
- 修復 Vertex AI 批次上 null 的 `in_progress_at`、終端時間戳記與 `request_counts` - [PR #59660](https://github.com/BerriAI/litellm/pull/59660)

### 計算 token {#count-tokens}

- 修復 `encode` 與 `decode` 對 gpt-4o、gpt-4.1 與 o3 使用錯誤 tokenizer 的問題 - [PR #58812](https://github.com/BerriAI/litellm/pull/58812)
- 修復計算來自無法連線 URL 或未帶 `data:` 前綴之 base64 的高細節影像時出現 `ValueError` 的問題 - [PR #59723](https://github.com/BerriAI/litellm/pull/59723)
- 修復短邊小於 768 時 gpt-4o 與 gpt-4.1 高細節影像 token 估計膨脹的問題 - [PR #59724](https://github.com/BerriAI/litellm/pull/59724)
- 修復歷程含 assistant 拒絕部分時 `/utils/token_counter` 回傳 400 的問題 - [PR #59732](https://github.com/BerriAI/litellm/pull/59732)

## 管理端點／UI {#management-endpoints--ui}

### Admin UI {#admin-ui}

- 為使用者與 Default User Settings 新增 `max_parallel_requests` 控制項 - [PR #57017](https://github.com/BerriAI/litellm/pull/57017)
- 新增全部署設定以隱藏部落格內容，包括首頁的「What's new」卡片 - [PR #57943](https://github.com/BerriAI/litellm/pull/57943)
- 新增在 Key Info 與 Edit Key 中檢視與編輯虛擬金鑰模型別名 - [PR #58567](https://github.com/BerriAI/litellm/pull/58567)
- 新增選擇加入設定，以在公開 AI Hub 上顯示 Agent Hub 與 MCP Hub - [PR #58603](https://github.com/BerriAI/litellm/pull/58603)
- 在模型編輯上新增自訂定價切換與執行階段價格檢視，修復價格編輯遭靜默丟棄的問題 - [PR #59324](https://github.com/BerriAI/litellm/pull/59324)
- 將 Moyai 標誌新增至 Usage 頁面上的 Top agents - [PR #59328](https://github.com/BerriAI/litellm/pull/59328)
- 在 Manage alerts 對話框中新增提示詞快取警示開關，儲存後覆寫 YAML 值 - [PR #59564](https://github.com/BerriAI/litellm/pull/59564)
- 為 Prompt cache alerts、Prompt Caching usage 與 Provider Cost Reconciliation 新增 Beta 徽章 - [PR #59587](https://github.com/BerriAI/litellm/pull/59587)
- 修復加寬欄位後團隊金鑰 ID 仍遭截斷的問題 - [PR #56689](https://github.com/BerriAI/litellm/pull/56689)
- 修復模型與存取群組篩選缺少後續頁面項目的問題 - [PR #56884](https://github.com/BerriAI/litellm/pull/56884)
- 修復請求記錄未指出網路搜尋或未標記其已呼叫的問題 - [PR #58595](https://github.com/BerriAI/litellm/pull/58595)
- 修復 Router Settings 頁面因 dict 備援項目而當機的問題 - [PR #58667](https://github.com/BerriAI/litellm/pull/58667)
- 修復新增團隊成員失敗時，伺服器原因被通用錯誤隱藏的問題 - [PR #58685](https://github.com/BerriAI/litellm/pull/58685)
- 修復防護欄比對詳細資料經遮蔽時 Logs 頁面無法載入的問題，此問題自 v1.112.0 起發生 - [PR #58721](https://github.com/BerriAI/litellm/pull/58721)
- 修復沒有 Enterprise 授權時編輯模型的 Team 選擇器仍啟用，而儲存一律回傳 403 的問題 - [PR #58757](https://github.com/BerriAI/litellm/pull/58757)
- 修復團隊模型選擇器未展開組織存取群組與萬用字元的問題 - [PR #58802](https://github.com/BerriAI/litellm/pull/58802)
- 修復 Virtual Keys 表格中分數金鑰預算以四捨五入顯示（例如 `$0`）的問題 - [PR #58869](https://github.com/BerriAI/litellm/pull/58869)
- 修復 Usage 的 `Last 7 days` 與 `Last 30 days` 預設多包含一天的問題 - [PR #58882](https://github.com/BerriAI/litellm/pull/58882)
- 修復存取群組模型未出現在團隊成員 Allowed Models 選擇器中的問題 - [PR #58883](https://github.com/BerriAI/litellm/pull/58883)
- 修復決策模型未出現在 Decision model 下拉選單中的問題 - [PR #59034](https://github.com/BerriAI/litellm/pull/59034)
- 修復登入頁面忽略 `UI_LOGO_PATH` 與 `UI_LOGO_PATH_DARK` 的問題，此問題自 v1.112.0 起發生 - [PR #59171](https://github.com/BerriAI/litellm/pull/59171)
- 修復 Guardrails Monitor 僅顯示 50 次記錄執行，較舊與多數遭封鎖執行無法觸及的問題 - [PR #59211](https://github.com/BerriAI/litellm/pull/59211)
- 修復除非 `STORE_MODEL_IN_DB` 為 true，否則 Admin Settings 儲存回傳 500 的問題 - [PR #59305](https://github.com/BerriAI/litellm/pull/59305)
- 修復 `/user/list` 上的使用者搜尋未比對表格中顯示的名稱 `user_alias` 的問題 - [PR #59439](https://github.com/BerriAI/litellm/pull/59439)
- 修復未評分防護欄上誤導的 Risk 0/10 徽章，封鎖現顯示 INTERVENED - [PR #59490](https://github.com/BerriAI/litellm/pull/59490)
- 修復刪除或更新名稱帶前後空格的憑證時出現 404 的問題 - [PR #59767](https://github.com/BerriAI/litellm/pull/59767)
- 修復 Models 表格與 Pricing 卡片中輸入每秒價格顯示為 `-` 的問題 - [PR #60062](https://github.com/BerriAI/litellm/pull/60062)
- 將未授權 proxy 上模型 Created By 儲存格變更為顯示「Enterprise feature」，而非「Unknown」 - [PR #58591](https://github.com/BerriAI/litellm/pull/58591)
- 將 Alerting Settings 變更為把內建預設標示 `Default`、未設定列標示 `Not Set`，而非 `In Config` - [PR #58880](https://github.com/BerriAI/litellm/pull/58880)
- 將 Create Key 變更為提供電子郵件開關，將可用金鑰寄給擁有者，取代「Send Invite Email」 - [PR #58887](https://github.com/BerriAI/litellm/pull/58887)
- 將 Usage 頁面變更為以成本、流量與請求健康狀態領先，次要分頁置於 More 之下 - [PR #59481](https://github.com/BerriAI/litellm/pull/59481)
- 將 Usage 固定成本卡片變更為置於底部，在設定費用前摺疊為一行僅管理員可見 - [PR #59866](https://github.com/BerriAI/litellm/pull/59866)
- 移除 Auto-Routers 分頁的 Beta 徽章 - [PR #58589](https://github.com/BerriAI/litellm/pull/58589)
- 移除 LiteLLM Wrapped - [PR #59589](https://github.com/BerriAI/litellm/pull/59589)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 新增 SSO 團隊同步跳過不存在的已宣告團隊時的警告記錄 - [PR #59095](https://github.com/BerriAI/litellm/pull/59095)
- 新增 SCIM `attribute_mapping.userName`，為 Entra 將 LiteLLM 使用者 ID 作為 `userName` 回傳 - [PR #59721](https://github.com/BerriAI/litellm/pull/59721)
- 修復模型在 URL 路徑或查詢中指定時，金鑰與 JWT 的允許模型檢查 - [PR #57188](https://github.com/BerriAI/litellm/pull/57188)
- 修復存取群組變更與團隊別名重新命名在其他複本上需約 60 秒才生效的問題 - [PR #58362](https://github.com/BerriAI/litellm/pull/58362)
- 修復 `/langfuse/*` pass-through 上格式錯誤的 Basic auth 出現 500 而非 401 的問題 - [PR #58651](https://github.com/BerriAI/litellm/pull/58651)
- 修復未安裝 `prisma` 的無 DB proxy 上驗證失敗出現 500 而非 401 的問題 - [PR #58653](https://github.com/BerriAI/litellm/pull/58653)
- 修復非管理員重送金鑰未變更的 `permissions` 時 `/key/update` 出現 403 的問題，此問題自 v1.92.0 起發生 - [PR #58668](https://github.com/BerriAI/litellm/pull/58668)
- 修復 `/customer/unblock` 未清除已儲存的 `blocked` 旗標，以及解除封鎖某些 id 時出現錯誤的問題 - [PR #58671](https://github.com/BerriAI/litellm/pull/58671)
- 修復組織團隊請求組織透過模型存取群組允許的模型時出現 400 的問題 - [PR #58771](https://github.com/BerriAI/litellm/pull/58771)
- 修復 `/organization/new` 接受無效 `budget_duration` 值而每日重設組織支出的問題 - [PR #58863](https://github.com/BerriAI/litellm/pull/58863)
- 修復清除團隊的 Default Key Duration 後建立成員金鑰出現 500 的問題 - [PR #58864](https://github.com/BerriAI/litellm/pull/58864)
- 修復刪除該預算後，帶 `team_member_budget` 的 `/team/update` 出現 500 的問題 - [PR #58881](https://github.com/BerriAI/litellm/pull/58881)
- 修復失敗的 `/tag/new` 留下部分標籤，使重試回傳「Tag already exists」的問題 - [PR #58885](https://github.com/BerriAI/litellm/pull/58885)
- 修復傳送 `soft_budget` 或 `new_master_key` 時 `/key/regenerate` 出現 500 的問題 - [PR #58989](https://github.com/BerriAI/litellm/pull/58989)、[PR #59004](https://github.com/BerriAI/litellm/pull/59004)
- 修復帶寬限期的並行 `/key/regenerate` 呼叫將舊金鑰鎖在外面的問題 - [PR #59041](https://github.com/BerriAI/litellm/pull/59041)
- 修復虛擬金鑰擷取自身受管理微調工作時出現 401 的問題 - [PR #59048](https://github.com/BerriAI/litellm/pull/59048)
- 修復 `grace_period` 無法讀取時 `/key/regenerate` 撤銷舊金鑰的問題，現回傳 400 - [PR #59067](https://github.com/BerriAI/litellm/pull/59067)
- 修復管理名稱含 `/` 的存取群組時出現 404 的問題 - [PR #59125](https://github.com/BerriAI/litellm/pull/59125)
- 修復模型清單顯示 DB 存取群組無法呼叫的標籤名稱的問題 - [PR #59275](https://github.com/BerriAI/litellm/pull/59275)
- 修復 `/key/delete` 忽略團隊 `/key/delete` 成員權限的問題 - [PR #59280](https://github.com/BerriAI/litellm/pull/59280)
- 修復傳送 `model_ids` 時存取群組回應回顯遭忽略的 `model_names`，或為其回傳 `null` 的問題 - [PR #59297](https://github.com/BerriAI/litellm/pull/59297)
- 修復非管理員在模型上設定 `blocked` 時收到 auto-router 拒絕，而非 blocked 旗標拒絕的問題 - [PR #59298](https://github.com/BerriAI/litellm/pull/59298)
- 修復已刪除的代理程式與 MCP 伺服器仍列在存取群組中的問題 - [PR #59309](https://github.com/BerriAI/litellm/pull/59309)
- 修復限於單一存取群組的金鑰使用其團隊其他群組部署的問題 - [PR #59321](https://github.com/BerriAI/litellm/pull/59321)
- 修復透過存取群組標籤授予存取權時，模型清單省略團隊自身模型的問題 - [PR #59406](https://github.com/BerriAI/litellm/pull/59406)
- 修復 null 的團隊回呼設定以文字 `None` 儲存，使回呼看似已設定的問題 - [PR #59750](https://github.com/BerriAI/litellm/pull/59750)
- 修復 `/tag` 端點對缺少標籤與無效請求回傳 500 而非 404 或 400 的問題 - [PR #59760](https://github.com/BerriAI/litellm/pull/59760)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 新增選擇加入的 Headroom 閘道回合，保持提示詞快取溫熱並讓 Claude Code 獲得壓縮 - [PR #49776](https://github.com/BerriAI/litellm/pull/49776)
- 新增在已設定的防護欄初始化失敗時拒絕啟動 proxy 的選項 - [PR #56623](https://github.com/BerriAI/litellm/pull/56623)
- 新增支援 decisions 模式模型作為 Claude Code auto 模式的 `safeguards_classifier_model` - [PR #59593](https://github.com/BerriAI/litellm/pull/59593)
- 修復 Lakera v2 `post_call` 在 `/v1/responses` 上失敗且未檢查 `/v1/messages` 回覆的問題 - [PR #54239](https://github.com/BerriAI/litellm/pull/54239)
- 修復 `/v1/messages` 防護欄丟棄 Claude Code 的計費標頭，並重複或未遮蔽 system 區塊的問題，此問題自 v1.112.0 起發生 - [PR #55336](https://github.com/BerriAI/litellm/pull/55336)
- 修復 A2A JSON-RPC 防護欄錯誤在 `error.message` 中傳送物件而非字串的問題 - [PR #56646](https://github.com/BerriAI/litellm/pull/56646)
- 修復 `/v1/messages` 與 `/v1/responses` 串流在輸出中途遭回呼拒絕時未傳送錯誤事件的問題 - [PR #58029](https://github.com/BerriAI/litellm/pull/58029)
- 修復 Cisco AI Defense 在帶工具的請求上跳過提示詞端規則，使遭標記的工具輸出現在收到 400 的問題 - [PR #58534](https://github.com/BerriAI/litellm/pull/58534)
- 修復並行記錄下 Noma v2 掃描隨機回傳 500 或遭跳過的問題 - [PR #58680](https://github.com/BerriAI/litellm/pull/58680)
- 修復內容篩選器 Blocked topics 副標題聲稱語意比對，而實際僅比對關鍵字的問題 - [PR #58683](https://github.com/BerriAI/litellm/pull/58683)
- 修復 Presidio `output_parse_pii` 將串流 chat 回應扣留到生成完成為止的問題 - [PR #58821](https://github.com/BerriAI/litellm/pull/58821)
- 修復 SQL 關鍵字篩選器封鎖無害字詞的問題，例如 `alternative` 中的 `alter` - [PR #58871](https://github.com/BerriAI/litellm/pull/58871)
- 修復帶無效 regex 的內容篩選器被儲存且永遠未強制執行的問題，現拒絕建立此類篩選器 - [PR #58877](https://github.com/BerriAI/litellm/pull/58877)
- 修復 Zscaler AI Guard 忽略來自 YAML、API 與 UI 的串流設定的問題 - [PR #59002](https://github.com/BerriAI/litellm/pull/59002)
- 修復列在 `callbacks:` 之後的 `google_text_moderation` 閾值遭靜默忽略的問題 - [PR #59090](https://github.com/BerriAI/litellm/pull/59090)
- 修復輸入含 NUL 字元時 CrowdStrike AIDR 以 400 使請求失敗的問題 - [PR #59097](https://github.com/BerriAI/litellm/pull/59097)
- 修復 Bedrock 封鎖且 `disable_exception_on_block: true` 時 `/guardrails/apply_guardrail` 出現 500 的問題 - [PR #59163](https://github.com/BerriAI/litellm/pull/59163)
- 修復統一防護欄未在 `/v1/systemone`、`/v1/decisions` 與 `/v1/extraction` 上執行的問題 - [PR #59249](https://github.com/BerriAI/litellm/pull/59249)
- 修復影像生成提示詞在未經呼叫前 PII 遮蔽下送達提供者的問題 - [PR #59303](https://github.com/BerriAI/litellm/pull/59303)
- 修復 Presidio 為相同值給予多個編號 token，使模型將一人看成多人的問題 - [PR #59320](https://github.com/BerriAI/litellm/pull/59320)
- 修復自訂程式碼防護欄傳遞 `flags="i"` 等字母 regex 旗標時出現 500 的問題 - [PR #59729](https://github.com/BerriAI/litellm/pull/59729)
- 修復禁用關鍵字清單含空項目（例如尾隨換行）時每個請求都遭拒的問題 - [PR #59741](https://github.com/BerriAI/litellm/pull/59741)
- 修復 Bedrock `during_call` 防護欄跳過 `/v1/embeddings` 輸入的問題，現可封鎖 - [PR #59756](https://github.com/BerriAI/litellm/pull/59756)
- 修復系統地區設定無法解碼 UTF-8 禁用關鍵字檔案時 proxy 啟動當機的問題 - [PR #59791](https://github.com/BerriAI/litellm/pull/59791)
- 修復緩衝 Responses 串流文字 delta 缺少最終訊息中顯示的原地防護欄編輯的問題 - [PR #59840](https://github.com/BerriAI/litellm/pull/59840)
- 修復重複防護欄掃描的失敗代理程式串流計費 0 且遺失支出記錄防護欄項目的問題 - [PR #59882](https://github.com/BerriAI/litellm/pull/59882)
- 將 Straiker 變更為接收用戶端的 `User-Agent` 與工作階段標頭，並將子代理程式工作階段歸在父層之下 - [PR #59027](https://github.com/BerriAI/litellm/pull/59027)

### 記錄與可觀測性 {#logging-and-observability}

- 新增透過 OTLP 推送 proxy 運作指標，作為多 worker Prometheus 抓取的替代方案 - [PR #57416](https://github.com/BerriAI/litellm/pull/57416)
- 將 `litellm.used_client_oauth_token` 新增至 OTel v2 generation span - [PR #58688](https://github.com/BerriAI/litellm/pull/58688)
- 新增模型棄用警示可設定的重複間隔，過去固定為每天一次 - [PR #58689](https://github.com/BerriAI/litellm/pull/58689)
- 為 Azure Data Lake 記錄新增逐團隊與逐金鑰資料夾 - [PR #58748](https://github.com/BerriAI/litellm/pull/58748)
- 為 JSON 記錄新增 GCP `severity` 欄位，使 Cloud Run 篩選器與警示能看見 LiteLLM 錯誤 - [PR #58761](https://github.com/BerriAI/litellm/pull/58761)
- 新增在 OTel v2 上以 `arize_project_name` 逐金鑰與逐團隊選擇 Arize AX 專案 - [PR #59204](https://github.com/BerriAI/litellm/pull/59204)
- 新增分開的 All、Service 與 Spend 每日警示摘要 - [PR #59554](https://github.com/BerriAI/litellm/pull/59554)
- 修復 `sqs_strip_base64_files` 也從其他記錄目的地剝除附件的問題 - [PR #58184](https://github.com/BerriAI/litellm/pull/58184)
- 修復失敗的 A2A 工作在 OTel span 上顯示為 OK，且 `message/send` span 遺失屬性的問題 - [PR #58345](https://github.com/BerriAI/litellm/pull/58345)
- 修復開啟遮蔽時 rerank 查詢、文件與指示出現在記錄與回呼中的問題 - [PR #58588](https://github.com/BerriAI/litellm/pull/58588)
- 修復已計費的失敗請求未出現在 Prometheus 支出與 token，以及 `spend_tracked` webhook 中的問題 - [PR #58633](https://github.com/BerriAI/litellm/pull/58633)
- 修復失敗的非 chat 請求呼叫類型錯誤或為空的問題，檔案清單現記錄為 `afile_list` - [PR #58634](https://github.com/BerriAI/litellm/pull/58634)
- 修復 `apply_guardrail` 請求缺少 Prometheus 延遲指標的問題 - [PR #58656](https://github.com/BerriAI/litellm/pull/58656)
- 修復 `GET /metrics` 回傳 307 重新導向，使不跟隨的抓取器遺失所有指標的問題 - [PR #58660](https://github.com/BerriAI/litellm/pull/58660)
- 修復啟動時 Prometheus 預算指標跳過沒有團隊之金鑰的問題 - [PR #58663](https://github.com/BerriAI/litellm/pull/58663)
- 修復 Langfuse 追蹤缺少請求標籤的問題，包括路由器重試後 - [PR #58673](https://github.com/BerriAI/litellm/pull/58673)
- 修復懸置請求 Slack 警示中金鑰與團隊別名為空的問題 - [PR #58674](https://github.com/BerriAI/litellm/pull/58674)
- 修復拼寫錯誤的 `audit_log_callbacks` 名稱被回報為已初始化，卻未傳送任何稽核記錄的問題 - [PR #58690](https://github.com/BerriAI/litellm/pull/58690)
- 修復透過 `langfuse_otel` 傳送的 rerank 追蹤輸出為空的問題 - [PR #58855](https://github.com/BerriAI/litellm/pull/58855)
- 修復 PostHog 事件包含呼叫者的使用者支出與使用者最高預算的問題 - [PR #58858](https://github.com/BerriAI/litellm/pull/58858)
- 修復 `generic_api` 記錄在其回呼逾時時遺失整個批次的問題 - [PR #58868](https://github.com/BerriAI/litellm/pull/58868)
- 修復同一主機上的 proxy 抹除並混雜彼此 Prometheus 指標的問題 - [PR #58873](https://github.com/BerriAI/litellm/pull/58873)
- 修復 OpenTelemetry Skills API 指標被計為 `chat` 並造成「Failed to encode key」錯誤的問題 - [PR #58895](https://github.com/BerriAI/litellm/pull/58895)
- 修復 NVIDIA NIM 與 Vertex AI rerank 將連線設定加入回呼 `optional_params` 的問題 - [PR #59069](https://github.com/BerriAI/litellm/pull/59069)
- 修復 Azure Sentinel token 失敗記錄裸 400，未帶 Entra 錯誤碼與描述的問題 - [PR #59093](https://github.com/BerriAI/litellm/pull/59093)
- 修復 Azure `/v1/responses` 內容篩選詳細資料未出現在支出記錄、OTel span 與 Logs UI 中的問題，此問題自 v1.108.27 起發生 - [PR #59124](https://github.com/BerriAI/litellm/pull/59124)
- 修復選擇加入新慣例時，OTEL v2 訊息屬性在 semconv 後端上呈現為空的問題 - [PR #59167](https://github.com/BerriAI/litellm/pull/59167)
- 修復決策與擷取呼叫的支出記錄缺少工作階段 ID、user agent 與請求者 IP 的問題 - [PR #59179](https://github.com/BerriAI/litellm/pull/59179)
- 修復在 UI 中停用 SQS 或以 `x-litellm-disable-callbacks: sqs` 停用，未停止 `aws_sqs` 記錄的問題 - [PR #59212](https://github.com/BerriAI/litellm/pull/59212)、[PR #59224](https://github.com/BerriAI/litellm/pull/59224)
- 修復 OTel `gen_ai` 輸入與輸出訊息缺少 assistant 工具呼叫的問題 - [PR #59308](https://github.com/BerriAI/litellm/pull/59308)
- 修復 `litellm_overhead_latency_metric` 說明文字稱毫秒，而值以秒為單位的問題 - [PR #59340](https://github.com/BerriAI/litellm/pull/59340)
- 修復 proxy worker 在擷取 Azure Storage 服務主體 token 時凍結的問題，此問題自 v1.115.0 起發生 - [PR #59389](https://github.com/BerriAI/litellm/pull/59389)
- 修復 rerank 回呼參數遮蔽 `access_groups` 與 `cache_key` 等非憑證欄位的問題 - [PR #59394](https://github.com/BerriAI/litellm/pull/59394)
- 修復 pass-through 路由忽略 `x-litellm-spend-logs-metadata` 標頭的問題 - [PR #59402](https://github.com/BerriAI/litellm/pull/59402)
- 修復僅網路搜尋的 Messages 串流未記錄支出記錄且未觸發成功回呼的問題 - [PR #59711](https://github.com/BerriAI/litellm/pull/59711)
- 修復 Jina 嵌入回呼收到 `<built-in function input>`，而非請求輸入的問題 - [PR #59725](https://github.com/BerriAI/litellm/pull/59725)
- 修復回呼為可呼叫物件或 `functools.partial` 時，後續請求出現 `AttributeError` 的問題 - [PR #59734](https://github.com/BerriAI/litellm/pull/59734)
- 修復分數 `LANGSMITH_SAMPLING_RATE` 值遭忽略，使 100% 請求被追蹤的問題 - [PR #59739](https://github.com/BerriAI/litellm/pull/59739)
- 修復免費與內部部署上 `gen_ai.usage.cost` 顯示無資料，而非 $0 的問題 - [PR #59744](https://github.com/BerriAI/litellm/pull/59744)
- 修復使用 `langfuse_otel` 時，非 ASCII 追蹤輸入與輸出在 Langfuse 中顯示為 `\uXXXX` 跳脫的問題 - [PR #59766](https://github.com/BerriAI/litellm/pull/59766)
- 將 `input_audio` 資料的記錄變更為大小佔位符，而非原始音訊 - [PR #58443](https://github.com/BerriAI/litellm/pull/58443)
- 將 MLflow 嵌入追蹤變更為使用 span 類型 `EMBEDDING`，而非 `LLM` - [PR #59743](https://github.com/BerriAI/litellm/pull/59743)
- 改善 `db_exceptions` 警示，使其指出例外類別並保留 traceback 結尾 - [PR #58758](https://github.com/BerriAI/litellm/pull/58758)
- 移除 `supabase` 記錄整合 - [PR #59218](https://github.com/BerriAI/litellm/pull/59218)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 為兩個 Meta Muse Spark Contributor 模型新增 2026-12-16 移除日期與後繼模型 - [PR #58555](https://github.com/BerriAI/litellm/pull/58555)
- 當串流用量中的成本啟用時，將 `usage.cost` 新增至最後的串流 `/v1beta/interactions` 事件 - [PR #58969](https://github.com/BerriAI/litellm/pull/58969)
- 新增 Together AI `DeepSeek-V4.1-Flash-1214` 及其 spot 層級的定價 - [PR #59039](https://github.com/BerriAI/litellm/pull/59039)
- 新增 `baseten/deepseek-ai/DeepSeek-V4.1-Flash-1214-Fast` 的定價與上下文限制 - [PR #59086](https://github.com/BerriAI/litellm/pull/59086)
- 新增 `gemini-live-1` 與 `gemini-live-duplex-1` 的定價與限制 - [PR #59228](https://github.com/BerriAI/litellm/pull/59228)
- 新增 Meta 與 fal.ai 上 Meta Muse Image 2 的定價 - [PR #59256](https://github.com/BerriAI/litellm/pull/59256)
- 新增 TypeSafe Jev 1.16 的定價，包括 Vercel AI Gateway 上，並將 `jev-preview` 重新定價以與之相符 - [PR #59283](https://github.com/BerriAI/litellm/pull/59283)
- 新增 Mistral 5 Flash 與 Nano 及較新 Novita 模型的定價，並更新 Novita `qwen-mt-plus` 定價 - [PR #59484](https://github.com/BerriAI/litellm/pull/59484)
- 新增每分鐘 $0.02 的 `meta/muse-realtime-voice-1.0` 成本對應表項目，尚不可呼叫或計費 - [PR #59502](https://github.com/BerriAI/litellm/pull/59502)
- 新增 Runway Seedance 2.6、Krea Image 3 與兩個 Fish Audio 模型的定價 - [PR #59794](https://github.com/BerriAI/litellm/pull/59794)
- 新增 `fal_ai` Seedance 2.6 文字轉影片與影像轉影片的定價 - [PR #59799](https://github.com/BerriAI/litellm/pull/59799)
- 新增 `wandb` Qwen4-35B-A3B 與 DeepSeek-V4.1-Flash-1214 的定價 - [PR #59833](https://github.com/BerriAI/litellm/pull/59833)
- 新增 `runwayml/muse_image_2` 的定價 - [PR #59834](https://github.com/BerriAI/litellm/pull/59834)
- 新增 `fireworks_ai/accounts/fireworks/routers/glm-5p3-flash-ultrafast` 的模型資訊 - [PR #60015](https://github.com/BerriAI/litellm/pull/60015)
- 新增 `fal_ai/tbc/mischief` Mischief 1 與 Mischief 2 影像轉影片模型的定價 - [PR #60136](https://github.com/BerriAI/litellm/pull/60136)
- 修復影像請求上快取影像輸入 token 以文字快取費率計費的問題 - [PR #51740](https://github.com/BerriAI/litellm/pull/51740)
- 修復 `num_samples` 較高或省略時 fal Mirelo SFX 支出僅計一個樣本的問題 - [PR #58515](https://github.com/BerriAI/litellm/pull/58515)
- 修復 `lyceum/deepseek/deepseek-v4.1-flash-1214` 支出為 $0 的問題，並更新 EmpirioLabs 模型與價格 - [PR #58562](https://github.com/BerriAI/litellm/pull/58562)
- 修復 Cohere Rerank v5 與其他以 token 定價的 rerank 呼叫支出為 $0 的問題 - [PR #58592](https://github.com/BerriAI/litellm/pull/58592)
- 修復從 `created` 與 `ended` 時間戳記讀取執行時間時 Replicate 成本的問題 - [PR #58649](https://github.com/BerriAI/litellm/pull/58649)
- 修復影像與影片成本忽略 `cost_discount_config` 與 `cost_margin_config` 的問題 - [PR #58655](https://github.com/BerriAI/litellm/pull/58655)
- 修復以 `null` 清除逐模型預算限制時 `/budget/update` 出現 500 的問題 - [PR #58659](https://github.com/BerriAI/litellm/pull/58659)
- 修復虛擬金鑰上的 `soft_budget: 0` 被視為沒有軟性預算的問題 - [PR #58678](https://github.com/BerriAI/litellm/pull/58678)
- 修復 EmpirioLabs 支出缺少 Linkup 搜尋費用，且未定價模型記錄 $0 的問題 - [PR #58829](https://github.com/BerriAI/litellm/pull/58829)
- 修復 Gemini Lyria 呼叫支出為 $0 的問題，現按每首生成的歌曲計費 - [PR #58830](https://github.com/BerriAI/litellm/pull/58830)、[PR #58897](https://github.com/BerriAI/litellm/pull/58897)
- 修復 `/v1/systemone` 支出記錄將快取讀取與寫入 token 記錄為 0 的問題 - [PR #58952](https://github.com/BerriAI/litellm/pull/58952)
- 修復 Sail 模型費率與退役日期，並新增 `vertex_ai/meta/muse-ember-1.1` - [PR #59136](https://github.com/BerriAI/litellm/pull/59136)
- 修復支出低估 Headroom 擷取請求的問題，該請求會發出兩次上游呼叫 - [PR #59170](https://github.com/BerriAI/litellm/pull/59170)
- 修復 Gemini Flash、TTS 與 Robotics-ER 定價，使其於 2027 年 1 月 1 日移至標準費率 - [PR #59172](https://github.com/BerriAI/litellm/pull/59172)
- 修復最大尺寸層級 Seedream 5.5 影像計費不足的問題 - [PR #59182](https://github.com/BerriAI/litellm/pull/59182)
- 修復促銷結束時某些 Bedrock、Copilot、Databricks 與 Fal 價格未回復為一般費率的問題 - [PR #59197](https://github.com/BerriAI/litellm/pull/59197)
- 修復 `azure_ai/whisper` 的退役日期，現為 2027-02-26 - [PR #59232](https://github.com/BerriAI/litellm/pull/59232)
- 修復 `POST /global/spend/reset` 後已耗盡的金鑰與團隊仍遭封鎖的問題 - [PR #59301](https://github.com/BerriAI/litellm/pull/59301)
- 修復模型管理 API 上 `model_info` 中傳送的價格遭丟棄並回傳 200 的問題 - [PR #59333](https://github.com/BerriAI/litellm/pull/59333)、[PR #59537](https://github.com/BerriAI/litellm/pull/59537)
- 修復 fal.ai Happy Wan Prime 4K 與 H3 Max Turbo 定價，並新增 Fireworks 1214 Flex 路由器 - [PR #59352](https://github.com/BerriAI/litellm/pull/59352)
- 修復非串流橋接 `generateContent` 回應缺少 `x-litellm-response-cost` 標頭的問題 - [PR #59354](https://github.com/BerriAI/litellm/pull/59354)
- 修復透過模型更新 API 新增價格後，PTU 部署按 token 計費的問題 - [PR #59355](https://github.com/BerriAI/litellm/pull/59355)
- 修復請求提供的價格與部署費率相符時，遭忽略而未用於提供者總額的問題 - [PR #59384](https://github.com/BerriAI/litellm/pull/59384)
- 修復 `gpt-6.3-astra`、Crusoe serverless 模型與 Cohere Parse 的模型目錄資料，包括退役日期 - [PR #59413](https://github.com/BerriAI/litellm/pull/59413)
- 修復部署 id 與目錄模型名稱相符時自訂價格遭忽略的問題 - [PR #59457](https://github.com/BerriAI/litellm/pull/59457)
- 修復從部署移除的自訂價格在 proxy 重新啟動前再次計費的問題 - [PR #59524](https://github.com/BerriAI/litellm/pull/59524)
- 修復僅在 `litellm_params` 中設定的 flex 與 priority 價格未在 chat completions 上計費的問題 - [PR #59576](https://github.com/BerriAI/litellm/pull/59576)
- 修復僅設定基礎模型的部署上，批次忽略 `base_model` 定價的問題 - [PR #59582](https://github.com/BerriAI/litellm/pull/59582)
- 修復 Bedrock 支出擷取率因預設加總每個 Bedrock 服務而讀數過高的問題，此問題自 v1.114.0 起發生 - [PR #59715](https://github.com/BerriAI/litellm/pull/59715)
- 修復串流中途備援後用戶端中斷連線時，支出流向失敗主要部署的問題 - [PR #59719](https://github.com/BerriAI/litellm/pull/59719)
- 修復 Hugging Face TEI rerank 一律成本 $0，忽略已設定 `input_cost_per_query` 的問題 - [PR #59773](https://github.com/BerriAI/litellm/pull/59773)
- 修復 `deepseek-v4-1-flash-1214`、`gpt-6-3-astra` 與 `jev-1-16` 的 Databricks 價格 - [PR #59836](https://github.com/BerriAI/litellm/pull/59836)
- 修復模型價格檢查呼叫提供者伺服器，以及 Lemonade 限制從錯誤伺服器讀取的問題 - [PR #60268](https://github.com/BerriAI/litellm/pull/60268)
- 將 fal Vidu Q4 影片價格變更為促銷後費率，因記錄的支出比帳單低 30% - [PR #58162](https://github.com/BerriAI/litellm/pull/58162)
- 免費推出期間已結束，將 `meta/muse-ember-1.1` 變更為其一般費率 - [PR #59085](https://github.com/BerriAI/litellm/pull/59085)
- 將四個較舊 Gemini Live 模型的建議後繼模型變更為 `gemini/gemini-live-1` - [PR #59233](https://github.com/BerriAI/litellm/pull/59233)
- 將自訂定價部署變更為預設以提供者回傳的總成本計費，而非自訂價格 - [PR #59332](https://github.com/BerriAI/litellm/pull/59332)
- 將 `chatgpt/gpt-5.5` 列出的後繼模型從 `chatgpt/gpt-6.1-sol` 變更為 GPT-6.2 Sol - [PR #59456](https://github.com/BerriAI/litellm/pull/59456) {/* keep-model-ids */}
- 將部分自訂定價部署變更為以成本對應表費率計費未設定的 token 費率，而非 $0 - [PR #59503](https://github.com/BerriAI/litellm/pull/59503)
- 將模型資訊路由變更為列出實際計費的價格及其來源 - [PR #59506](https://github.com/BerriAI/litellm/pull/59506)、[PR #59590](https://github.com/BerriAI/litellm/pull/59590)
- 將 `base_model` 部署變更為預設以提供者用量區塊總額計費，包括串流 - [PR #59528](https://github.com/BerriAI/litellm/pull/59528)
- 將 `github_copilot/kimi-latest` 變更為 Kimi K3.1 Pro，並新增 `github_copilot/gemini-helium` - [PR #59796](https://github.com/BerriAI/litellm/pull/59796)

## MCP 閘道 {#mcp-gateway}

- 新增逐用戶端 OAuth 資源中繼資料文件，用於委派 MCP 登入 - [PR #58750](https://github.com/BerriAI/litellm/pull/58750)
- 新增 Admin UI 中 MCP 伺服器標誌的影像上傳 - [PR #58958](https://github.com/BerriAI/litellm/pull/58958)
- 將 MCP 伺服器與 Skills Hub 工具新增至 LiteAdmin，可在剛啟動的閘道上探索 - [PR #59704](https://github.com/BerriAI/litellm/pull/59704)
- 修復用戶端遵循共用 `/mcp` 上 403 的範圍挑戰後遭拒的問題 - [PR #57571](https://github.com/BerriAI/litellm/pull/57571)
- 修復狀態 cookie 缺少時 OAuth `/callback` 上出現通用成功狀態頁面的問題 - [PR #58123](https://github.com/BerriAI/litellm/pull/58123)
- 修復未啟用 `mcp_jwt_signer` 時 `tools/list` 遭 JWT 簽署，造成上游 401 的問題 - [PR #59718](https://github.com/BerriAI/litellm/pull/59718)
- 修復 `mcp_info.description` 為 null 或空時，伺服器清單顯示 `description: null` 的問題 - [PR #59733](https://github.com/BerriAI/litellm/pull/59733)
- 變更工具存取，使金鑰的工具權限無法驗證時隱藏工具並拒絕呼叫 - [PR #59560](https://github.com/BerriAI/litellm/pull/59560)
- 移除舊版 `public_mcp_hub_strict_whitelist` hub 模式，使公開 MCP hub 僅遵循發佈清單 - [PR #58719](https://github.com/BerriAI/litellm/pull/58719)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 新增從來源定期更新快取 Skills Hub 技能 - [PR #58418](https://github.com/BerriAI/litellm/pull/58418)
- 新增 token 保護 Skills Hub 來源的定期更新，每個 Git 主機一個 token - [PR #58449](https://github.com/BerriAI/litellm/pull/58449)
- 新增具內容搜尋與原生 MCP 工具的 beta 記憶體，並與 `/v1/memory` 並行 - [PR #59860](https://github.com/BerriAI/litellm/pull/59860)、[PR #60050](https://github.com/BerriAI/litellm/pull/60050)
- 修復預設拒絕開啟時，儀表板對團隊授予代理程式顯示「Agent not found」的問題 - [PR #57899](https://github.com/BerriAI/litellm/pull/57899)
- 修復從 a2a-sdk 代理程式支援的 `a2a/<agent>` 模型串流時出現 `-32600 Invalid Request` 的問題 - [PR #59749](https://github.com/BerriAI/litellm/pull/59749)

### SDK {#sdk}

- 將 `--team` 與 `LITELLM_PROXY_TEAM` 新增至 `lite login`，以從 shell 選擇團隊 - [PR #51877](https://github.com/BerriAI/litellm/pull/51877)
- 新增 `best_effort` 作為 SDK 與 proxy 中 `drop_params` 的別名 - [PR #59215](https://github.com/BerriAI/litellm/pull/59215)
- 修復一次失敗呼叫將 `litellm.num_retries` 重設為 `None`，使後續呼叫的重試關閉的問題 - [PR #58657](https://github.com/BerriAI/litellm/pull/58657)
- 修復設定 `OR_API_KEY` 或 Voyage AI 替代金鑰名稱時，`validate_environment` 回報缺少金鑰的問題 - [PR #58811](https://github.com/BerriAI/litellm/pull/58811)
- 修復 Windows 安裝重新下載 `tiktoken` 快取，並以 `FileNotFoundError` 或離線時失敗的問題 - [PR #58876](https://github.com/BerriAI/litellm/pull/58876)
- 修復模型資訊與成本輔助函式啟動 GitHub Copilot 或 ChatGPT 裝置登入，並在登出時封鎖的問題 - [PR #59379](https://github.com/BerriAI/litellm/pull/59379)
- 修復因快取 async 用戶端遭重用，請求在另一個呼叫者的 `shared_session` 上送出的問題 - [PR #59543](https://github.com/BerriAI/litellm/pull/59543)
- 修復 `trim_messages` 未對 `openai/gpt-4o` 等提供者前綴模型名稱進行修剪的問題 - [PR #59722](https://github.com/BerriAI/litellm/pull/59722)
- 修復 `additional_drop_params` 忽略以跳脫點號寫成的巢狀金鑰的問題 - [PR #59730](https://github.com/BerriAI/litellm/pull/59730)
- 修復將 `timeout` 傳遞給 `client.http.request` 時出現 `TypeError` 的問題 - [PR #59731](https://github.com/BerriAI/litellm/pull/59731)
- 修復 `BudgetManager.projected_cost` 在影像、工具呼叫與無內容訊息上當機的問題 - [PR #59738](https://github.com/BerriAI/litellm/pull/59738)
- 修復 `stream=True` 時 `mock_tool_calls` 遭丟棄的問題 - [PR #59758](https://github.com/BerriAI/litellm/pull/59758)
- 修復同步 `Router.text_completion` 傳送模型別名並跳過重試與備援的問題 - [PR #59797](https://github.com/BerriAI/litellm/pull/59797)

### 其他 {#other}

- 新增 pass-through 路由轉發名稱如 LiteLLM 參數之本文金鑰（例如 `metadata`）的選項 - [PR #58913](https://github.com/BerriAI/litellm/pull/58913)
- 為宣告它的模型將 `supported_endpoints` 新增至 `/v1/models` - [PR #59859](https://github.com/BerriAI/litellm/pull/59859)
- 新增閱讀器中 artifact 上的串連留言，代理程式可閱讀、處理與解決 - [PR #59871](https://github.com/BerriAI/litellm/pull/59871)、[PR #60049](https://github.com/BerriAI/litellm/pull/60049)
- 修復錯誤回應在 `error.message` 中僅顯示 `invalid_request` 等代碼，而非原因的問題 - [PR #59040](https://github.com/BerriAI/litellm/pull/59040)
- 修復表單標籤 JSON 在 A2A、快取刪除與佇列路由上出現 `Stream consumed` 錯誤的問題，現為 415 - [PR #59169](https://github.com/BerriAI/litellm/pull/59169)、[PR #59200](https://github.com/BerriAI/litellm/pull/59200)
- 修復 CLI 憑證 `get` 與 `delete` 對名稱含 `?` 或 `#` 者命中錯誤憑證的問題 - [PR #59747](https://github.com/BerriAI/litellm/pull/59747)
- 修復任一部署的 `model_info.mode` 非字串時 `/model/info` 回傳 500 的問題 - [PR #59801](https://github.com/BerriAI/litellm/pull/59801)
- 修復 rerank 與轉錄 429 遺失 `Retry-After` 與自訂標頭的問題 - [PR #59947](https://github.com/BerriAI/litellm/pull/59947)
- 移除 OpenAI 與 Azure Assistants API，兩個提供者皆已退役 - [PR #58361](https://github.com/BerriAI/litellm/pull/58361)
- 移除決策模型的 `mode: evaluation`，儀表板與 Terraform 現僅接受 `mode: decisions` - [PR #59037](https://github.com/BerriAI/litellm/pull/59037)

## 效能／負載平衡／可靠性改善 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增 `model_info` 巢狀於 `litellm_params` 之下時的警告，該處會忽略它並遺失自訂定價 - [PR #59295](https://github.com/BerriAI/litellm/pull/59295)
- 修復冷啟動時嵌入失敗，語意 auto-router 出現 500 的問題，現使用預設模型 - [PR #57992](https://github.com/BerriAI/litellm/pull/57992)
- 修復同步 `Router.completion` 在重試與備援時忽略 `total_timeout` 的問題 - [PR #58608](https://github.com/BerriAI/litellm/pull/58608)
- 修復管理設定 `provider_affinity_header` 或 `daily_reset_time` 之已儲存模型時的驗證錯誤 - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)
- 修復以 multipart 表單欄位傳送的逐請求 `fallbacks` 遭忽略的問題 - [PR #58867](https://github.com/BerriAI/litellm/pull/58867)
- 修復 `least-busy` 路由在其 Redis 進行中計數器到期後使部署過載的問題 - [PR #59306](https://github.com/BerriAI/litellm/pull/59306)
- 修復在 `model_group_alias` 中對應的 `-latest` 名稱回傳 400，或命中並計費錯誤模型的問題，此問題自 v1.114.0 起發生 - [PR #59338](https://github.com/BerriAI/litellm/pull/59338)
- 修復串流備援後 `previous_models` 回報 `MidStreamFallbackError`，而非提供者錯誤的問題 - [PR #59438](https://github.com/BerriAI/litellm/pull/59438)
- 修復 `simple-shuffle` 接受負數或非有限 `weight`、`rpm` 與 `tpm` 並錯誤路由的問題 - [PR #59450](https://github.com/BerriAI/litellm/pull/59450)
- 修復順序備援後 `response.model` 顯示提供者模型，而非要求名稱的問題 - [PR #59473](https://github.com/BerriAI/litellm/pull/59473)
- 修復備援群組沒有剩餘部署時出現 500 或 400 而非 429 的問題，此問題自 v1.115.0 起發生 - [PR #59629](https://github.com/BerriAI/litellm/pull/59629)
- 修復更新的 `max_parallel_requests` 限制被忽略長達 10 分鐘或直到重新啟動的問題 - [PR #59710](https://github.com/BerriAI/litellm/pull/59710)
- 修復 pass-through 429 未冷卻遭速率限制部署的問題 - [PR #59713](https://github.com/BerriAI/litellm/pull/59713)
- 修復沒有 API 金鑰的呼叫者 `GET /auto_router/session` 出現 500 的問題，現回傳 404 - [PR #59771](https://github.com/BerriAI/litellm/pull/59771)
- 修復 pass-through 路由上篩選器回呼的 429 變成未帶 `Retry-After` 的 500 的問題 - [PR #59949](https://github.com/BerriAI/litellm/pull/59949)、[PR #59954](https://github.com/BerriAI/litellm/pull/59954)
- 修復非字串 `model_info.mode` 破壞 `GET /model_group/info` 並在 chat 上回傳 500 的問題 - [PR #60059](https://github.com/BerriAI/litellm/pull/60059)
- 將逾時的影片與容器建立變更為失敗一次且不重試或備援，避免重複計費工作 - [PR #58945](https://github.com/BerriAI/litellm/pull/58945)
- 將 `POST /model/update` 變更為遵循與 `PATCH /model/{id}/update` 相同的規則 - [PR #59472](https://github.com/BerriAI/litellm/pull/59472)

### 快取 {#caching}

- 修復未執行 Redis 時提供者 `budget_reset_at` 顯示 2083 年日期的問題 - [PR #58662](https://github.com/BerriAI/litellm/pull/58662)
- 修復 `prompt_cache_breakpoint` 對 Databricks 與 Vercel AI Gateway 上的 Claude 造成 400 或無快取的問題 - [PR #58937](https://github.com/BerriAI/litellm/pull/58937)
- 修復在已滿的記憶體內快取中更新或遞增金鑰會逐出另一個即時項目的問題 - [PR #59441](https://github.com/BerriAI/litellm/pull/59441)
- 修復編輯一個快取的 `supported_call_types` 也變更其他快取的問題 - [PR #59728](https://github.com/BerriAI/litellm/pull/59728)
- 修復傳遞 `cache=None` 時快取的 `completion` 與 `acompletion` 呼叫當機的問題 - [PR #59753](https://github.com/BerriAI/litellm/pull/59753)

### 部署 {#deployment}

- 將允許工具與 AWS SigV4 設定新增至 Terraform `litellm_mcp_server` 資源 - [PR #58383](https://github.com/BerriAI/litellm/pull/58383)
- 透過 `router_settings_fallbacks` 將團隊備援管理新增至 Terraform `litellm_team` - [PR #58578](https://github.com/BerriAI/litellm/pull/58578)
- 將 `server_metadata` 新增至 Terraform `litellm_team`，中繼資料更新僅變更已宣告金鑰 - [PR #58579](https://github.com/BerriAI/litellm/pull/58579)
- 將快取 token 定價與成本漂移偵測新增至 Terraform `litellm_model` 資源 - [PR #58580](https://github.com/BerriAI/litellm/pull/58580)
- 新增啟動時以 `LITELLM_MIGRATE_FROM_SALT_KEY` 輪替 `LITELLM_SALT_KEY`，並保留已儲存的憑證 - [PR #58756](https://github.com/BerriAI/litellm/pull/58756)
- 修復 Terraform `litellm_team` 與 `litellm_key` 丟棄 `0` 限制，以及團隊限制無法清除的問題 - [PR #58581](https://github.com/BerriAI/litellm/pull/58581)
- 修復 `DATABASE_URL` 設定 `?schema=` 時錯誤的「Not all views exist in db」啟動警告 - [PR #58886](https://github.com/BerriAI/litellm/pull/58886)
- 修復 DST 時區主機上背景工作在 DST 變更前後誤觸並耗盡記憶體的問題，此問題自 v1.98.0 起發生 - [PR #58916](https://github.com/BerriAI/litellm/pull/58916)
- 修復 stdout 無法編碼啟動橫幅（例如 cp1252）時 proxy 在啟動時結束的問題 - [PR #59762](https://github.com/BerriAI/litellm/pull/59762)
- 修復 pip 安裝時 `/ui` 回傳 404 的問題，原因是 PyPI wheel 出貨時未包含 Admin UI，此問題自 v1.114.0 起發生 - [PR #60755](https://github.com/BerriAI/litellm/pull/60755)
- 將綑綁相依套件變更為儀表板中的 Papaparse 5.7.1 與 proxy 映像檔中的 sqlparse 0.6.1 - [PR #59884](https://github.com/BerriAI/litellm/pull/59884)
- 將 Docker 基礎映像檔變更為具 glibc 2.44-r39、OpenSSL 4.0.4-r6 與 zlib 1.4-r1 的 Wolfi - [PR #60782](https://github.com/BerriAI/litellm/pull/60782)

### 效能 {#performance}

- 修復帶呼叫前防護欄的影像編輯期間，重複影像副本持有額外記憶體的問題，此問題自 v1.104.0 起發生 - [PR #59423](https://github.com/BerriAI/litellm/pull/59423)
- 改善自訂定價檢查的逐請求額外負擔 - [PR #58953](https://github.com/BerriAI/litellm/pull/58953)
- 改善許多部署的 proxy 上路由器啟動與資料庫模型載入時間 - [PR #59994](https://github.com/BerriAI/litellm/pull/59994)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.115.0...v1.116.0
