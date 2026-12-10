---
title: "LiteLLM v1.114.0rc1 新增與提供者帳單對帳的支出核對及首個 token 逾時"
description: "新增將記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 帳單對帳、附備援的 stream_ttft_timeout、Okta 代理程式綁定與 Lyceum 提供者。"
slug: "v1-114-0-rc-1"
date: 2026-12-10T01:24:39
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
docker.litellm.ai/berriai/litellm:1.114.0-rc.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.114.0rc1
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.114.0-rc.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0-rc.1) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

已發佈的 GitHub 標籤是 `v1.114.0-rc.1`。本說明將它與前一個 release candidate `v1.113.0-rc.2` 比較。回溯移植到 1.113 發行線、且已在 `v1.113.0` 或 `v1.113.1` 出貨的變更會省略。`v1.114.0-rc.1` 標籤指向 [`5c2ec8d`](https://github.com/BerriAI/litellm/commit/5c2ec8dddfc1c1ffe90fb7d11e6bb9fe0b9595ec)。

:::danger Breaking Changes

自 [`v1.113.1`](/release_notes/v1.113.1/v1-113-1)（最新穩定版本）以來的變更，升級時需要採取行動。

**已將 `gpt-sol-latest` 與 `gpt-astra-latest` 改為解析至 GPT-6.2 並以其費率計費。** 若 `gpt-sol-latest` 或 `gpt-astra-latest` 必須維持舊版本，請以先前模型自身的名稱呼叫。請參閱 [PR #56158](https://github.com/BerriAI/litellm/pull/56158).

**已修正 Claude Code effort 被 thinking 預算封頂的問題，並讓未指定 effort 的 adaptive thinking 使用 `high`。** 若要維持 `medium`，請設定預設 effort，因為未指定 effort 的 adaptive thinking 現在會使用 `high` 並計費更多輸出。請參閱 [PR #55707](https://github.com/BerriAI/litellm/pull/55707).

**已將提供者 `latest` 別名改為在驗證、支出與限制之前，先解析至具版本的設定模型。** 請在具版本的模型上設定金鑰、團隊與 JWT 存取、限制與預算，而非其 `latest` 別名。請參閱 [PR #55226](https://github.com/BerriAI/litellm/pull/55226)、[PR #55762](https://github.com/BerriAI/litellm/pull/55762).

**已將 `/fal_ai` 傳遞改為要求金鑰或團隊具備 `allowed_passthrough_routes`。** 請為使用它的金鑰或團隊將 `/fal_ai` 加入 `allowed_passthrough_routes`。請參閱 [PR #56050](https://github.com/BerriAI/litellm/pull/56050).

**已將 `/user/update`、`/user/bulk_update` 與 `/customer/new` 上的 `model_max_budget` 改為要求企業授權。** 請加入企業授權，或停止將 `model_max_budget` 傳送至 `/user/update`、`/user/bulk_update` 與 `/customer/new`。請參閱 [PR #56058](https://github.com/BerriAI/litellm/pull/56058).

**已修正 `reasoning_effort` none 無法在預設會 thinking 的 Claude 5 模型上停用 thinking。** 若用戶端傳送 `reasoning_effort: none`，請在 Opus 5.5、Fable 與 Mythos 部署上設定 `drop_params`。請參閱 [PR #55848](https://github.com/BerriAI/litellm/pull/55848).

**已將 Azure chat 改為拒絕不支援的 reasoning `mode` 物件，除非 `drop_params` 將其捨棄。** 請從 Azure 請求中移除不支援的 reasoning `mode` 值，或設定 `drop_params`。請參閱 [PR #56418](https://github.com/BerriAI/litellm/pull/56418).

:::

## 重點摘要 {#key-highlights}

`v1.114.0rc1` 是 1.114.0 目前的 release candidate。

- **成本追蹤與定價**：新增將記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 的提供者帳單對帳 - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- **路由與備援**：新增 `stream_ttft_timeout`，以限制串流首個輸出的時間並觸發備援 - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- **代理程式**：在儀表板代理程式詳細檢視中新增 Okta 應用程式綁定 - [PR #53606](https://github.com/BerriAI/litellm/pull/53606)、[PR #53607](https://github.com/BerriAI/litellm/pull/53607)、[PR #53609](https://github.com/BerriAI/litellm/pull/53609)、[PR #53613](https://github.com/BerriAI/litellm/pull/53613)、[PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- **其他提供者**：新增 Lyceum，作為內建的 OpenAI 相容提供者並附成本記錄 - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- **效能**：修正 proxy pod 因一次排空支出交付而耗盡 Postgres 連線的問題，自 v1.111.0 起損壞 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)
- **其他**：透過要求 uvloop 0.23.0，修正逾時負載下健康請求出現 `Bad file descriptor` 500 `Connection error` 的問題 - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- **路由與備援**：修正使用 `model_group_alias` 的請求不會嘗試備援的問題 - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- **記錄與可觀測性**：修正 Langfuse OTel v2 根 observation 儘管有遮蔽與 `mask_input` 仍記錄原始提示與回覆的問題，自 v1.101.0 起損壞 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- **金鑰、團隊與驗證**：修正快取的 master key 將一位最終使用者的預算與速率限制帶給後續最終使用者的問題 - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)

## 新模型／更新的模型 {#new-models--updated-models}

### Amazon Bedrock {#amazon-bedrock}

- 在成本對應表中新增 Bedrock 上的 Amazon Ergo-1.0，涵蓋 global 與 us 推論設定檔 - [PR #55517](https://github.com/BerriAI/litellm/pull/55517)
- 在成本對應表中新增 Bedrock Daybreak Blue GPT-6 Sol 與 Luna - [PR #55551](https://github.com/BerriAI/litellm/pull/55551)
- 新增 Bedrock `openai.gpt-6-cyber`，附 us、global 與 Mantle 列的定價 - [PR #55594](https://github.com/BerriAI/litellm/pull/55594)
- 新增警告：當 Bedrock 應用程式推論設定檔 ARN 沒有 `base_model` 且記錄 $0 支出時提出 - [PR #55634](https://github.com/BerriAI/litellm/pull/55634)
- 改善無 `base_model` 的推論設定檔 ARN 的 thinking 400，使其指出 `base_model` - [PR #53487](https://github.com/BerriAI/litellm/pull/53487)
- 將 GovCloud Opus 5 與 Opus 4.8 設定檔改為對 `json_schema` 請求使用原生結構化輸出 - [PR #55864](https://github.com/BerriAI/litellm/pull/55864)
- 修正即使設定 `drop_params`，Bedrock 仍拒絕不支援的 `service_tier` 值 - [PR #48860](https://github.com/BerriAI/litellm/pull/48860)
- 修正中斷的 Bedrock `/v1/chat/completions` 串流支出少計費 - [PR #54542](https://github.com/BerriAI/litellm/pull/54542)
- 修正 S3 Vectors 知識庫命中共用同一個檔案名稱，且 `file_id` 現在是檔案 uri - [PR #54575](https://github.com/BerriAI/litellm/pull/54575)
- 修正 `gpt-5.6-luna`、`gpt-5.6-terra` 與 `gpt-5.4` 的 Bedrock GovCloud 價格，使其符合 AWS 模型卡 - [PR #55326](https://github.com/BerriAI/litellm/pull/55326)
- 修正傳送 `extra_body` 時 Bedrock Converse 回應 400 - [PR #55398](https://github.com/BerriAI/litellm/pull/55398)
- 修正 Bedrock Converse 在 chat、Responses 與 `/v1/messages` 上從工具 schema 剝除 `null` 值，自 v1.80.10 起損壞 - [PR #55598](https://github.com/BerriAI/litellm/pull/55598)
- 修正 `/v1/messages` 為 Bedrock Nova 模型剝除 `cache_control` - [PR #55813](https://github.com/BerriAI/litellm/pull/55813)
- 修正原生 Llama 串流遺失 token 計數並回報錯誤的 finish reason - [PR #55890](https://github.com/BerriAI/litellm/pull/55890)
- 修正 `bedrock/openai/<model>` 串流回傳空 delta 與零用量 - [PR #56149](https://github.com/BerriAI/litellm/pull/56149)
- 修正 Bedrock Runtime 與 Mantle 上已儲存 Responses 的 get、cancel 與 delete - [PR #56150](https://github.com/BerriAI/litellm/pull/56150)
- 修正 117 個模型的 Bedrock flex 與 priority 層級請求以標準費率計費 - [PR #56374](https://github.com/BerriAI/litellm/pull/56374)
- 修正 `bedrock/mantle/` 模型上的 token 計數先傳送失敗請求，且 Mantle 部署回應 404 或 400 - [PR #56414](https://github.com/BerriAI/litellm/pull/56414)
- 修正 Qwen3 與較新 Mistral 模型在 Bedrock Invoke 上回應 400 `missing field messages` - [PR #56664](https://github.com/BerriAI/litellm/pull/56664)
- 修正 `bedrock/invoke` Mistral Large 2407 與 Pixtral Large 串流不回傳文字或用量 - [PR #56670](https://github.com/BerriAI/litellm/pull/56670)

### Anthropic {#anthropic}

- 將 `claude-opus-4-8` 改為以 `drop_params` 捨棄 `speed=fast`，因為 Anthropic 已移除 fast mode - [PR #55288](https://github.com/BerriAI/litellm/pull/55288)
- 修正 Anthropic 不計費的拒絕仍被收取支出 - [PR #54722](https://github.com/BerriAI/litellm/pull/54722)
- 修正 `drop_params` 下未配對 advisor 區塊被靜默移除，以及歷史剝除變慢 - [PR #55260](https://github.com/BerriAI/litellm/pull/55260)
- 修正 `drop_params` 未在拒絕它的 Claude 模型上剝除逐訊息 `output_config.effort` - [PR #55803](https://github.com/BerriAI/litellm/pull/55803)
- 修正 `reasoning_effort` none 無法在預設會 thinking 的 Claude 5 模型上停用 thinking - [PR #55848](https://github.com/BerriAI/litellm/pull/55848)
- 修正比成本對應表更新的 Claude 5+ 模型拒絕 `reasoning_effort` `xhigh` - [PR #55880](https://github.com/BerriAI/litellm/pull/55880)
- 修正捨棄 `thinking` 但保留 `clear_thinking_20251015` 時 Anthropic 回應 400 - [PR #55928](https://github.com/BerriAI/litellm/pull/55928)
- 修正 `api.anthropic.com` 以外傳遞主機的拒絕以 $0 記錄 - [PR #55941](https://github.com/BerriAI/litellm/pull/55941)

### Azure {#azure}

- 將 Azure chat 改為優先使用部署 Entra 憑證而非環境金鑰，且 Foundry 的 API 金鑰為選用 - [PR #55821](https://github.com/BerriAI/litellm/pull/55821)
- 將 Azure chat 改為拒絕不支援的 reasoning `mode` 物件，除非 `drop_params` 將其捨棄 - [PR #56418](https://github.com/BerriAI/litellm/pull/56418)
- 修正 `azure/gpt-6.1-terra` 上 `reasoning_effort: none` 回應 400 - [PR #55750](https://github.com/BerriAI/litellm/pull/55750)
- 修正使用設定 Entra ID 憑證的 Azure 檔案與微調呼叫回應 500 - [PR #55908](https://github.com/BerriAI/litellm/pull/55908)
- 修正 `DeepSeek-V4-Flash-0731` 與四列 Cohere 的 `azure_ai` 棄用日期 - [PR #56098](https://github.com/BerriAI/litellm/pull/56098)
- 修正 Azure AI Claude 上依 id 的回應呼叫回傳 id 格式錯誤而非不支援錯誤，自 v1.103.2 起損壞 - [PR #56146](https://github.com/BerriAI/litellm/pull/56146)
- 修正請求傳送 `n=1` 時 Azure MAI 影像編輯回應 400 - [PR #56148](https://github.com/BerriAI/litellm/pull/56148)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 新增 `gemini/gemini-4-live` 與 `gemini/gemini-4-live-translate` 的成本追蹤 - [PR #55746](https://github.com/BerriAI/litellm/pull/55746)
- 新增 `vertex_ai/deepseek-ai/deepseek-v4.1-flash-1017-maas` 的成本追蹤 - [PR #55747](https://github.com/BerriAI/litellm/pull/55747)
- 在 `GET /v1beta/interactions/{id}` 已完成的 Google Interactions 狀態讀取中新增 `usage.cost` - [PR #56090](https://github.com/BerriAI/litellm/pull/56090)
- 為 `vertex_ai/gemini-3.5-transcribe` 新增字詞時間戳、說話者與持續時間 - [PR #56147](https://github.com/BerriAI/litellm/pull/56147)
- 改善 Vertex 批次上傳錯誤，列出 BigQuery 無法載入的每個金鑰與巢狀層級 - [PR #55319](https://github.com/BerriAI/litellm/pull/55319)
- 將 `gemini/gemini-4-argon` 與 `gemini/gemini-4-carbon` 改為 2026 年 12 月價格，為先前費率的兩倍 - [PR #55276](https://github.com/BerriAI/litellm/pull/55276)、[PR #55357](https://github.com/BerriAI/litellm/pull/55357)、[PR #55358](https://github.com/BerriAI/litellm/pull/55358)
- 修正 Vertex `gemini-3.5-transcribe-live` 即時工作階段在音訊優先用戶端上以 1007 關閉 - [PR #54657](https://github.com/BerriAI/litellm/pull/54657)
- 修正串流 Vertex 與 Gemini Interactions 傳遞呼叫記錄 0 token 與 $0 支出 - [PR #55217](https://github.com/BerriAI/litellm/pull/55217)
- 修正 `/model_group/info` 為 Gemini 2.5 與 3.x 模型回傳 null `supported_reasoning_efforts` - [PR #55246](https://github.com/BerriAI/litellm/pull/55246)
- 修正 Gemini 音訊與影片片段欄位在 chat completions 與 Responses 呼叫中被捨棄 - [PR #55283](https://github.com/BerriAI/litellm/pull/55283)
- 修正 Discovery Engine rank 傳遞呼叫記錄零支出 - [PR #55284](https://github.com/BerriAI/litellm/pull/55284)
- 修正 Vertex Gemini 批次列在具不同金鑰的 `json_schema` `anyOf` 分支上失敗 - [PR #55294](https://github.com/BerriAI/litellm/pull/55294)
- 修正背景 Interactions 傳遞呼叫記錄 $0，改為向建立它們的金鑰計費 - [PR #55311](https://github.com/BerriAI/litellm/pull/55311)
- 修正失敗的 Vertex 批次回傳 `errors: null` 而非工作錯誤 - [PR #55340](https://github.com/BerriAI/litellm/pull/55340)
- 修正 Gemini 影像生成拒絕原生 `b64_json` 並回傳 null 影像呈現設定 - [PR #55388](https://github.com/BerriAI/litellm/pull/55388)
- 修正串流 `/v1/messages` 與 `:streamGenerateContent` 請求記錄缺少 Vertex `responseId` - [PR #55577](https://github.com/BerriAI/litellm/pull/55577)
- 修正 Vertex 傳遞 Lyria 音樂呼叫記錄 $0 支出 - [PR #55825](https://github.com/BerriAI/litellm/pull/55825)
- 修正具 `streamFunctionCallArguments` 的 Vertex Gemini 串流出現 `KeyError: 'args'` - [PR #55886](https://github.com/BerriAI/litellm/pull/55886)
- 修正 Vertex `deepseek-v4.1-flash` MaaS 列上的 `max_output_tokens` 高於 Vertex 接受值 - [PR #56042](https://github.com/BerriAI/litellm/pull/56042)
- 修正 interaction 輪詢請求將 Gemini 或 Vertex 憑證傳送至提供者自身以外的主機 - [PR #56049](https://github.com/BerriAI/litellm/pull/56049)
- 修正 Vertex MaaS 模型以錯誤主體回應 HTTP 200 時出現 `500 APIConnectionError: 'choices'` - [PR #56093](https://github.com/BerriAI/litellm/pull/56093)
- 修正 `enable_pre_call_checks` 因 `tool_call_id` thought signature 拒絕有效的 Gemini 工具對話 - [PR #56178](https://github.com/BerriAI/litellm/pull/56178)
- 修正 `gemini-omni-1.1-flash` 影片輸出多計費約 45%，現在以 Omni 1.2 費率定價 - [PR #56179](https://github.com/BerriAI/litellm/pull/56179)
- 修正 Vertex 省略用量時原生 Vertex Live 轉錄未計費 - [PR #56315](https://github.com/BerriAI/litellm/pull/56315)
- 修正 `vertex_ai/gemini-3.5-transcribe` 上的文字輸入 token 以 $0 計費 - [PR #56330](https://github.com/BerriAI/litellm/pull/56330)
- 修正 Vertex Claude `/v1/messages` 後續回合重複計費提示快取寫入 - [PR #56544](https://github.com/BerriAI/litellm/pull/56544)
- 修正 `/v1/audio/speech` 忽略 Gemini TTS 模型的 `instructions` - [PR #56592](https://github.com/BerriAI/litellm/pull/56592)
- 移除 Imagen 影像生成支援，因為 Google 已淘汰這些模型 - [PR #55892](https://github.com/BerriAI/litellm/pull/55892)

### OpenAI {#openai}

- 修正以無 `content` 傳送的僅 reasoning 助理訊息在 `/v1/chat/completions` 上回應 400 - [PR #55539](https://github.com/BerriAI/litellm/pull/55539)、[PR #55615](https://github.com/BerriAI/litellm/pull/55615)
- 修正 `gpt-6-cyber` 超過 272K 輸入 token 的快取寫入以短上下文費率計費 - [PR #55847](https://github.com/BerriAI/litellm/pull/55847)
- 修正 OpenAI 萬用字元模型探索忽略 `check_provider_endpoint`、閘道子路徑與 `OPENAI_BASE_URL` - [PR #55863](https://github.com/BerriAI/litellm/pull/55863)

### 其他提供者 {#other-providers}

- 新增將 Copilot 支援的 `anthropic-beta` 標頭轉發至 `/v1/messages` 上的 `github_copilot` - [PR #54099](https://github.com/BerriAI/litellm/pull/54099)
- 新增 Fireworks Inkling 2 Mini 定價，使請求不再以 $0 支出記錄 - [PR #55170](https://github.com/BerriAI/litellm/pull/55170)
- 新增 Fal `bytedance/seed-audio-1.5/video-translation` 定價，每分鐘影片 $0.90 - [PR #55206](https://github.com/BerriAI/litellm/pull/55206)
- 新增 Replicate `prunaai/p-video-2-pro-lipsync` 定價 - [PR #55354](https://github.com/BerriAI/litellm/pull/55354)
- 新增 SAP 訊息的 `reasoning_content` 支援 - [PR #55404](https://github.com/BerriAI/litellm/pull/55404)
- 在 `/v1/audio/speech` 上新增 Gnani Timbre 文字轉語音模型 `gnani/timbre-v3.0` 與 `gnani/timbre-v2.5` - [PR #55586](https://github.com/BerriAI/litellm/pull/55586)
- 為 `huawei_maas/deepseek-v4.1-flash-1017` 新增結構化輸出支援旗標 - [PR #55620](https://github.com/BerriAI/litellm/pull/55620)
- 新增 Lyceum，作為內建的 OpenAI 相容提供者並附成本記錄 - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- 新增 Mistral `mistral/zai-glm-5-4` 定價，使支出被追蹤且接受 `reasoning_effort` - [PR #55797](https://github.com/BerriAI/litellm/pull/55797)
- 新增 Runway `runwayml/eleven_v4_turbo` 文字轉語音定價 - [PR #55808](https://github.com/BerriAI/litellm/pull/55808)
- 為 `nvidia_nim/thinkingmachines/inkling-2-small` 新增 mode、限制與能力旗標 - [PR #55859](https://github.com/BerriAI/litellm/pull/55859)
- 新增 `together_ai/stepfun-ai/Step-5` 定價與精確的 `together_ai/tencent/Hy4` 價格 - [PR #55860](https://github.com/BerriAI/litellm/pull/55860)
- 在 `/v1/audio/transcriptions` 上新增 Zoom Scribe 語音轉文字 - [PR #55885](https://github.com/BerriAI/litellm/pull/55885)
- 依 fal 的可計費單位，新增 Tripo、Meshy 與 Hunyuan 3D 模型的 `/fal_ai` 定價 - [PR #55888](https://github.com/BerriAI/litellm/pull/55888)
- 新增 Seltz，作為 `search()` 與 `search_tools` 的搜尋提供者 - [PR #55925](https://github.com/BerriAI/litellm/pull/55925)
- 新增 Fal FLUX 3.1 Image 與 FLUX 3.1 Image Fast 定價 - [PR #56080](https://github.com/BerriAI/litellm/pull/56080)
- 在 `/v1/images/generations` 上新增 Cloudflare Workers AI 影像生成 - [PR #56145](https://github.com/BerriAI/litellm/pull/56145)
- 變更五個現在僅在專用端點提供的模型的 Together 成本對應表項目 - [PR #54618](https://github.com/BerriAI/litellm/pull/54618)
- 將 W&B `DeepSeek-V4.1-Flash` 輸出價格改為每 1M token $0.59 - [PR #56129](https://github.com/BerriAI/litellm/pull/56129)
- 修正傳送 `keyterms` 或其他清單參數時 ElevenLabs 轉錄以 400 失敗 - [PR #53374](https://github.com/BerriAI/litellm/pull/53374)
- 修正透過 Responses 橋接以回應模式呼叫逐使用者 GitHub Copilot 模型時回應 400 - [PR #54093](https://github.com/BerriAI/litellm/pull/54093)
- 修正 GitHub Copilot 忽略以文字區塊傳送的系統指示，改為將純文字指示作為單一字串傳送 - [PR #54094](https://github.com/BerriAI/litellm/pull/54094)
- 修正 GitHub Copilot 提示快取讀取與寫入計數未出現在用量中 - [PR #54096](https://github.com/BerriAI/litellm/pull/54096)
- 修正 GitHub Copilot Chat 拒絕 Artifact 工具的 Unicode 正規表示式模式 - [PR #54103](https://github.com/BerriAI/litellm/pull/54103)
- 修正 Cohere v2 chat 對具 `strict` 的工具與重播的工具呼叫 `index` 回應 422 - [PR #55254](https://github.com/BerriAI/litellm/pull/55254)
- 修正 Baseten `baseten-bison-latest` 輸入限制，現在為 135168 token 而非 32768 - [PR #55267](https://github.com/BerriAI/litellm/pull/55267)
- 修正 Perplexity 代理程式模型以 400 拒絕 chat 工具與 `web_search_options` - [PR #55310](https://github.com/BerriAI/litellm/pull/55310)
- 修正 `runwayml/kling_4` 定價為牌價，因為 Runway 促銷已結束 - [PR #55355](https://github.com/BerriAI/litellm/pull/55355)
- 修正 `hosted_vllm` rerank 請求一律花費 $0 - [PR #55433](https://github.com/BerriAI/litellm/pull/55433)
- 修正 OpenRouter 僅影像模型在影像生成與影像編輯上回應 404 - [PR #55627](https://github.com/BerriAI/litellm/pull/55627)
- 修正 `github_copilot` token 限制回報 200k，而 Copilot 接受約 1M - [PR #55765](https://github.com/BerriAI/litellm/pull/55765)
- 修正重播具黏合 JSON 引數的 Ollama 工具呼叫以 500 或 400 失敗 - [PR #55781](https://github.com/BerriAI/litellm/pull/55781)
- 修正 Perplexity 對空 `content` 的助理訊息回應 400 - [PR #55841](https://github.com/BerriAI/litellm/pull/55841)
- 透過新增價格，修正 `databricks/system.ai.kimi-k3` 以 $0 追蹤 - [PR #55861](https://github.com/BerriAI/litellm/pull/55861)
- 修正對 `aiohttp_openai/` 模型的非同步 `stream: true` 呼叫回應 500，自 v1.57.2 起損壞 - [PR #55876](https://github.com/BerriAI/litellm/pull/55876)
- 修正 Mistral `model_length` 停止回傳 `finish_reason` `stop` 而非 `length` - [PR #55998](https://github.com/BerriAI/litellm/pull/55998)
- 修正具 token 價格的 DeepInfra rerank 請求記錄 $0 支出 - [PR #56115](https://github.com/BerriAI/litellm/pull/56115)
- 修正 Baseten `GLM-5.4` 快取輸入價格為每 1M token $0.18 - [PR #56199](https://github.com/BerriAI/litellm/pull/56199)
- 修正 Moonshot Kimi K3 `tool_choice`，使具名與 `required` 選擇強制工具呼叫 - [PR #56335](https://github.com/BerriAI/litellm/pull/56335)
- 修正 GitHub 緩慢時 GitHub Copilot 共用登入使 worker 上的每個請求停滯，自 v1.110.0 起損壞 - [PR #56338](https://github.com/BerriAI/litellm/pull/56338)
- 修正 `/mistral` 傳遞在 chat completions 上捨棄用戶端 `metadata` - [PR #56520](https://github.com/BerriAI/litellm/pull/56520)
- 修正託管 vLLM 逐請求 `metrics` 未出現在最終串流用量區塊中 - [PR #56535](https://github.com/BerriAI/litellm/pull/56535)
- 修正串流 Snowflake chat 模型回報估計 token，而非 Snowflake 回傳的用量 - [PR #56541](https://github.com/BerriAI/litellm/pull/56541)
- 修正已淘汰的 ai& DeepSeek V4 Pro 與 Qwen3.6 27B 模型未出現在 `/model/deprecations` - [PR #56600](https://github.com/BerriAI/litellm/pull/56600)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 將橋接 chat completions 上的 `background: true` 改為拒絕，除非提供者即時串流它 - [PR #54357](https://github.com/BerriAI/litellm/pull/54357)
- 將已遮蔽工作階段上的 `previous_response_id` 後續請求改為回應 400，而非捨棄先前回合 - [PR #54636](https://github.com/BerriAI/litellm/pull/54636)
- 將橋接 `/v1/responses` 改為對無 `role` 的訊息回應 400，而非將其視為使用者回合 - [PR #56421](https://github.com/BerriAI/litellm/pull/56421)
- 修正 `/v1/responses` 記錄捨棄 `function_call` 與 `function_call_output` 輸入項目 - [PR #54253](https://github.com/BerriAI/litellm/pull/54253)
- 修正 Responses 與 realtime 回合未因舊限制器上的 TPM 而被拒絕 - [PR #55315](https://github.com/BerriAI/litellm/pull/55315)
- 修正 Claude 網路搜尋回合後 `/v1/responses` 後續請求回應 400 - [PR #55327](https://github.com/BerriAI/litellm/pull/55327)
- 修正 Responses WebSocket 回合未收取或執行團隊 PTU 份額 - [PR #55339](https://github.com/BerriAI/litellm/pull/55339)
- 修正具額外主體欄位的橋接 `/v1/responses` 回應 500 `got multiple values for keyword argument` - [PR #55348](https://github.com/BerriAI/litellm/pull/55348)
- 修正路由至 Claude 時無呼叫 id 的 Codex 心跳回應 400 - [PR #55369](https://github.com/BerriAI/litellm/pull/55369)
- 修正串流傳遞 `/v1/responses` 記錄中的 null 呼叫 id 與 `stream`，自 v1.98.0 起損壞 - [PR #55468](https://github.com/BerriAI/litellm/pull/55468)
- 修正將具 thought signature 的 Gemini 工具呼叫重播至 OpenAI、Azure 或 Bedrock Mantle 時回應 400 - [PR #55725](https://github.com/BerriAI/litellm/pull/55725)
- 修正橋接至 chat 提供者的 `/v1/responses` 捨棄 `usage.speed` - [PR #55767](https://github.com/BerriAI/litellm/pull/55767)
- 修正非串流 `/v1/responses` 上的 `usage.cost` 為 null - [PR #55845](https://github.com/BerriAI/litellm/pull/55845)
- 透過停用 `use_responses_lite`，修正 Codex 在標準 GPT 項目上缺少 `web_search` - [PR #55913](https://github.com/BerriAI/litellm/pull/55913)
- 修正自訂 `openai/<id>` 模型的 Router 部署拒絕 `reasoning.effort` - [PR #56048](https://github.com/BerriAI/litellm/pull/56048)
- 透過不帶加密 reasoning 重傳一次，修正 `/v1/responses` 400 `invalid_encrypted_content` - [PR #56096](https://github.com/BerriAI/litellm/pull/56096)
- 修正 `mode: responses` 健康檢查忽略 `health_check_max_tokens` - [PR #56384](https://github.com/BerriAI/litellm/pull/56384)

### Chat Completions {#chat-completions}

- 新增警告記錄：當 `drop_params: true` 捨棄不支援的參數時提出 - [PR #55906](https://github.com/BerriAI/litellm/pull/55906)
- 將扁平後端錯誤主體改為轉送純 `error.message`、`error.param` 與後端自身的 `type` - [PR #55166](https://github.com/BerriAI/litellm/pull/55166)
- 將 opencode 請求改為預設開啟 `drop_params`，而非回應 400 - [PR #55912](https://github.com/BerriAI/litellm/pull/55912)
- 修正未知 chat 內容部分類型或類型錯誤的 completions `prompt` 回應 500，現在回應 400 - [PR #55003](https://github.com/BerriAI/litellm/pull/55003)
- 修正 vLLM 與 Azure 文字模型在 `/v1/completions` 上具 `response_format` 或 `tools` 時回應 500 - [PR #55158](https://github.com/BerriAI/litellm/pull/55158)
- 修正 chat 工具結果為純字串時嚴格 Responses 後端回應 422 - [PR #55224](https://github.com/BerriAI/litellm/pull/55224)
- 修正請求主體中超過 64 位元的 JSON 整數被四捨五入，使精確數字到達提供者 - [PR #55400](https://github.com/BerriAI/litellm/pull/55400)
- 修正非清單 `messages` 或 `input` 回應 500，現在回應 400 並指出欄位 - [PR #56180](https://github.com/BerriAI/litellm/pull/56180)

### Anthropic Messages API {#anthropic-messages-api}

- 新增閘道為將 `model_info.mode` 設為 `chat` 或 `completion` 的部署提供 `/v1/messages` - [PR #55457](https://github.com/BerriAI/litellm/pull/55457)
- 改善設定 `encrypted_content_affinity` 時的 `/v1/messages` 處理，不再將所有請求傳送至 Python - [PR #56233](https://github.com/BerriAI/litellm/pull/56233)
- 修正 Claude Code effort 被 thinking 預算封頂，並讓未指定 effort 的 adaptive thinking 使用 `high` - [PR #55707](https://github.com/BerriAI/litellm/pull/55707)
- 修正橋接 `/v1/messages` 因缺少或無效 role 回應 500 `'role'`，現在回應 400 - [PR #56416](https://github.com/BerriAI/litellm/pull/56416)

### Realtime {#realtime}

- 在 `/v1/realtime` 上新增 `session.reasoning.effort`，作為 Gemini Live thinking 層級 - [PR #55869](https://github.com/BerriAI/litellm/pull/55869)
- 在 `/v1/realtime` 上新增 `elevenlabs/scribe_v3_live` 即時轉錄 - [PR #56030](https://github.com/BerriAI/litellm/pull/56030)

### 影像、音訊與 embeddings {#images-audio-and-embeddings}

- 修正 OpenAI 逐字元語音支出忽略空白字元 - [PR #53297](https://github.com/BerriAI/litellm/pull/53297)
- 修正 Gemini 與 Vertex 影像編輯，以及 Bedrock 與 Azure AI FLUX 影像生成的 `b64_json` 回應 400 - [PR #55855](https://github.com/BerriAI/litellm/pull/55855)

### 批次與檔案 {#batches-and-files}

- 在 `model_info` 中新增 `batch_enqueued_token_limit`，以在呼叫者之間共用每個模型一份批次 token 預算 - [PR #55618](https://github.com/BerriAI/litellm/pull/55618)
- 將 `POST /v1/batches` 改為對另一金鑰或團隊上傳的 `input_file_id` 回應 403 - [PR #55617](https://github.com/BerriAI/litellm/pull/55617)
- 修正透過團隊核准上傳的 Bedrock 檔案讀取失敗 - [PR #55529](https://github.com/BerriAI/litellm/pull/55529)
- 修正 `track_unmanaged_batch_cost` 向檢查已完成未受管理批次的人計費，而非其建立者 - [PR #55632](https://github.com/BerriAI/litellm/pull/55632)
- 修正 `POST /openai/batches` 與 Azure 批次路由接受另一呼叫者的 `input_file_id` - [PR #56047](https://github.com/BerriAI/litellm/pull/56047)
- 修正未傳送 `purpose` 的 Anthropic SDK 上傳至 `/anthropic/v1/files` 回應 422 - [PR #56166](https://github.com/BerriAI/litellm/pull/56166)
- 修正 Azure 模型群組傳遞路由上跳過批次輸入檔案擁有權檢查 - [PR #56296](https://github.com/BerriAI/litellm/pull/56296)

### 計算 token {#count-tokens}

- 修正 `/utils/token_counter` 對 `input_audio` 內容區塊回應 400 - [PR #55862](https://github.com/BerriAI/litellm/pull/55862)
- 修正 xAI grok token 計數使用 OpenAI 的 tokenizer - [PR #56661](https://github.com/BerriAI/litellm/pull/56661)

## 管理端點／UI {#management-endpoints--ui}

### Admin UI {#admin-ui}

- 新增 [BETA] Enable Moyai 管理設定，以隱藏 Moyai - [PR #49976](https://github.com/BerriAI/litellm/pull/49976)
- 新增移除組織成員前的輸入確認 - [PR #54943](https://github.com/BerriAI/litellm/pull/54943)
- 在 LLM Credentials 分頁新增搜尋框與提供者篩選 - [PR #55002](https://github.com/BerriAI/litellm/pull/55002)
- 在 Usage 頁面新增 Prompt Caching 分頁，比較各模型的快取命中率 - [PR #55251](https://github.com/BerriAI/litellm/pull/55251)
- 新增團隊頁面動作，為每位成員建立金鑰 - [PR #55328](https://github.com/BerriAI/litellm/pull/55328)
- 在儀表板新增 Okta 代理程式身分註冊與編輯 - [PR #55556](https://github.com/BerriAI/litellm/pull/55556)、[PR #55557](https://github.com/BerriAI/litellm/pull/55557)、[PR #55558](https://github.com/BerriAI/litellm/pull/55558)
- 為團隊的金鑰表格新增多選批次動作 - [PR #55583](https://github.com/BerriAI/litellm/pull/55583)
- 在團隊 Members 分頁新增 Bulk add members 按鈕 - [PR #55612](https://github.com/BerriAI/litellm/pull/55612)
- 在金鑰建立與編輯表單新增逐模型 TPM 與 RPM 限制編輯器 - [PR #56019](https://github.com/BerriAI/litellm/pull/56019)
- 新增升級後向 proxy 管理員顯示的閘道 Wrapped 回顧 - [PR #56107](https://github.com/BerriAI/litellm/pull/56107)
- 在 Request Logs 篩選與時間戳新增所選時區 - [PR #56575](https://github.com/BerriAI/litellm/pull/56575)
- 改善模型表格以填滿頁面高度並提供每頁 100 列 - [PR #53051](https://github.com/BerriAI/litellm/pull/53051)
- 將 Budgets 頁面文字改為說明預算適用於金鑰、客戶、組織、專案與標籤 - [PR #55772](https://github.com/BerriAI/litellm/pull/55772)
- 將 Create Key 表單改為把預算與速率限制欄位分組在可摺疊區段下 - [PR #55826](https://github.com/BerriAI/litellm/pull/55826)
- 將 Budgets 頁面副標題改為把預算描述為可重用範本 - [PR #56339](https://github.com/BerriAI/litellm/pull/56339)
- 將 LiteLLM Wrapped 改為從 Home 開啟，附更多洞察與 LinkedIn 及 X 分享 - [PR #56352](https://github.com/BerriAI/litellm/pull/56352)
- 將 Usage 提示快取警示改為連結至快取開關並標記較少模型 - [PR #56356](https://github.com/BerriAI/litellm/pull/56356)
- 修正支出記錄 Cost 排序對工作階段分組列使用工作階段總計 - [PR #55232](https://github.com/BerriAI/litellm/pull/55232)
- 修正呼叫者離開後 Logs 查詢仍執行，以及 Prisma 讀取逾時出現空白 500 - [PR #55366](https://github.com/BerriAI/litellm/pull/55366)
- 修正多 worker proxy 上新建立的自動路由器未重新載入便不顯示在清單中 - [PR #55664](https://github.com/BerriAI/litellm/pull/55664)
- 修正預算視窗提示說每週視窗在週日重設而非週一 - [PR #55878](https://github.com/BerriAI/litellm/pull/55878)
- 修正模型設定自訂定價時 Test Connect 以驗證錯誤失敗 - [PR #55887](https://github.com/BerriAI/litellm/pull/55887)
- 修正元件化部署上 `GET /wrapped/summary` 回應 404 - [PR #56436](https://github.com/BerriAI/litellm/pull/56436)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 新增 Okta on-behalf-of token 的已驗證 actor chain 歸屬，並拒絕格式錯誤的 actor claim - [PR #53449](https://github.com/BerriAI/litellm/pull/53449)、[PR #53610](https://github.com/BerriAI/litellm/pull/53610)、[PR #53611](https://github.com/BerriAI/litellm/pull/53611)、[PR #53612](https://github.com/BerriAI/litellm/pull/53612)、[PR #56439](https://github.com/BerriAI/litellm/pull/56439)
- 在 `authorize_jwt` 中新增逐呼叫 audience 覆寫，以支援逐伺服器 MCP audience - [PR #55146](https://github.com/BerriAI/litellm/pull/55146)
- 為 Terraform `litellm_team` 資源新增 `budget_limits` 支援 - [PR #55240](https://github.com/BerriAI/litellm/pull/55240)
- 新增 `/team/key/bulk_generate`，為每位團隊成員建立一把金鑰 - [PR #55272](https://github.com/BerriAI/litellm/pull/55272)
- 新增環境變數，以自訂邀請、金鑰建立與金鑰輪替電子郵件的文字 - [PR #55811](https://github.com/BerriAI/litellm/pull/55811)
- 為具 `soft_budget` 的標籤與模型存取群組新增 `soft_budget_crossed` 警示 - [PR #56063](https://github.com/BerriAI/litellm/pull/56063)
- 新增透過閘道登入登入，附團隊選擇器與短效 DPoP 綁定憑證 - [PR #56258](https://github.com/BerriAI/litellm/pull/56258)
- 在閘道登入 `/token` 回應中新增 `user_role` - [PR #56347](https://github.com/BerriAI/litellm/pull/56347)
- 將僅具未知團隊的無模型 JWT 請求改為在 `enforce_team_based_model_access` 下回應 403 - [PR #54929](https://github.com/BerriAI/litellm/pull/54929)
- 將 `/fal_ai` 傳遞改為要求金鑰或團隊具備 `allowed_passthrough_routes` - [PR #56050](https://github.com/BerriAI/litellm/pull/56050)
- 將 `/user/update`、`/user/bulk_update` 與 `/customer/new` 上的 `model_max_budget` 改為要求企業授權 - [PR #56058](https://github.com/BerriAI/litellm/pull/56058)
- 修正 `/organization/member_delete` 將被移除使用者留在組織團隊中且金鑰仍可使用 - [PR #49904](https://github.com/BerriAI/litellm/pull/49904)
- 透過提供過時金鑰，修正 IdP JWKS 端點回應 5xx 或 429 時 JWT 請求回應 401 - [PR #52975](https://github.com/BerriAI/litellm/pull/52975)
- 修正金鑰更新與重新產生捨棄 `upperbound_key_generate_params` 限制 - [PR #53369](https://github.com/BerriAI/litellm/pull/53369)
- 修正團隊成員金鑰忽略 `/key/generate` 上較短的要求 `duration` - [PR #54925](https://github.com/BerriAI/litellm/pull/54925)
- 修正 Entra SCIM 使用者查詢在 409 上迴圈，且不支援的篩選回傳每位使用者 - [PR #55006](https://github.com/BerriAI/litellm/pull/55006)
- 修正透過 SCIM 的 IdP 群組推送後，名冊成員的使用者記錄缺少團隊 - [PR #55109](https://github.com/BerriAI/litellm/pull/55109)
- 修正具 `custom_auth` 且無別名或使用者 id 時每個請求後進行 Postgres 金鑰查詢，自 v1.92.0 起損壞 - [PR #55235](https://github.com/BerriAI/litellm/pull/55235)
- 修正團隊具每日活動路由權限時團隊成員金鑰呼叫回應 500 - [PR #55243](https://github.com/BerriAI/litellm/pull/55243)
- 修正密碼登入與自訂 UI SSO 處理常式上的 CLI 與 Claude Code 閘道登入 - [PR #55334](https://github.com/BerriAI/litellm/pull/55334)
- 修正批次建立的使用者取得永不重設的預設團隊預算，而非團隊成員預算 - [PR #55337](https://github.com/BerriAI/litellm/pull/55337)
- 修正一個失敗的預算警示目的地阻擋或延遲交付至其他目的地 - [PR #55641](https://github.com/BerriAI/litellm/pull/55641)
- 修正 `/organization/update` 與 `/project/update` 上的 `budget_id` 變更，並使 `/tag/update` 為部分更新 - [PR #55830](https://github.com/BerriAI/litellm/pull/55830)
- 修正用戶端在輸出開始後離開未計費串流後出現錯誤的 `budget_exceeded` - [PR #55871](https://github.com/BerriAI/litellm/pull/55871)
- 修正 `/team/key/bulk_update` 未套用 `/key/update` 的逐金鑰權限檢查 - [PR #55882](https://github.com/BerriAI/litellm/pull/55882)
- 修正資料庫停機時 `fail_closed_budget_enforcement` 仍以快取支出准許呼叫 - [PR #55883](https://github.com/BerriAI/litellm/pull/55883)
- 修正 `/user/update` 在重傳 `internal_user` 角色時重設自訂預算 - [PR #55884](https://github.com/BerriAI/litellm/pull/55884)
- 修正具暫時預算增加的成員在團隊成員預算為 0 或 null 時不受上限限制 - [PR #55938](https://github.com/BerriAI/litellm/pull/55938)
- 修正快取的 master key 將一位最終使用者的預算與速率限制帶給後續最終使用者 - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)
- 修正金鑰生成接受 `required_params` 所列欄位的 null 值 - [PR #56046](https://github.com/BerriAI/litellm/pull/56046)
- 修正排程預算重設在並行編輯後以過時預算清除支出 - [PR #56059](https://github.com/BerriAI/litellm/pull/56059)
- 修正組織、標籤與專案上的 `model_max_budget` 已儲存但未執行 - [PR #56069](https://github.com/BerriAI/litellm/pull/56069)
- 修正金鑰 `end_user_budget_id` 上的客戶在該預算視窗關閉時永不重設 - [PR #56074](https://github.com/BerriAI/litellm/pull/56074)
- 修正 `/project/update` 預算編輯變更共用同一預算列的其他專案預算 - [PR #56075](https://github.com/BerriAI/litellm/pull/56075)
- 修正預算警示遺漏硬性拒絕、僅電子郵件設定、過時金鑰支出與軟預算擁有者 - [PR #56113](https://github.com/BerriAI/litellm/pull/56113)
- 修正 `oidc_userinfo_enabled` 未將 UserInfo claim 加入已驗證 JWT，導致團隊對應回應 403 - [PR #56162](https://github.com/BerriAI/litellm/pull/56162)
- 修正首次 Admin UI 登入前以 master key 呼叫 `/invitation/new` 失敗 - [PR #56238](https://github.com/BerriAI/litellm/pull/56238)
- 修正非管理員在金鑰 `metadata` 內與 `/key/regenerate` 上設定 `throttle_on_budget_exceeded` - [PR #56304](https://github.com/BerriAI/litellm/pull/56304)
- 修正 master key 請求未保留最終使用者預設最大預算 - [PR #56314](https://github.com/BerriAI/litellm/pull/56314)
- 修正金鑰的預設最終使用者預算層級關閉並重設該金鑰以外的客戶 - [PR #56328](https://github.com/BerriAI/litellm/pull/56328)
- 修正負載平衡器在閘道前方終止 TLS 時金鑰綁定憑證回應 401 - [PR #56378](https://github.com/BerriAI/litellm/pull/56378)
- 修正 `baggage` 對應標籤時 `reject_clientside_metadata_tags` 未拒絕 JSON 字串 `metadata.tags` - [PR #57623](https://github.com/BerriAI/litellm/pull/57623)

### Lens {#lens}

- 在儀表板新增供使用者與管理員使用的 Lens 隱私控制 - [PR #56062](https://github.com/BerriAI/litellm/pull/56062)、[PR #56084](https://github.com/BerriAI/litellm/pull/56084)
- 新增 Lens，作為 MCP 閘道中的內建 MCP 伺服器 - [PR #56100](https://github.com/BerriAI/litellm/pull/56100)
- 透過在匯出遙測前於驗證快取中快取使用者隱私決策，改善 Lens - [PR #56401](https://github.com/BerriAI/litellm/pull/56401)
- 改善 Lens 以重試停滯連線，並保留所選頁面、audience、日期與追蹤 - [PR #56482](https://github.com/BerriAI/litellm/pull/56482)
- 修正金鑰或團隊停用 Lens 時原生 OTLP 仍透過閘道到達 Lens - [PR #56054](https://github.com/BerriAI/litellm/pull/56054)
- 修正 Redis 緩慢期間的 Lens 隱私備援，以及排除項目中含 `/` 的使用者 ID - [PR #56559](https://github.com/BerriAI/litellm/pull/56559)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 在防護欄 Test Playground 新增影像附件 - [PR #55585](https://github.com/BerriAI/litellm/pull/55585)
- 修正 Presidio 跳過 `/v1/chat/completions` 與 `/v1/messages` 請求歷史工具呼叫引數中的 PII - [PR #55332](https://github.com/BerriAI/litellm/pull/55332)
- 修正具 Azure 文字審核或 LLM Guard 的串流 chat 區塊出現 `JSONDecodeError`，自 v1.81.9 起損壞 - [PR #55695](https://github.com/BerriAI/litellm/pull/55695)
- 修正防護欄跳過串流 `/a2a/{agent}` 回覆與 A2A 1.0 文字部分 - [PR #55722](https://github.com/BerriAI/litellm/pull/55722)
- 修正自動模式分類器捨棄先前使用者核准，並新增分類器提示與逐字稿設定 - [PR #55757](https://github.com/BerriAI/litellm/pull/55757)
- 修正防護欄以 `otel` 回呼執行時 `/v1/ocr` 回應 500，自 v1.102.0 起損壞 - [PR #55870](https://github.com/BerriAI/litellm/pull/55870)
- 修正 `category_thresholds` 對被標記類別無閾值時 Lakera 標記的提示到達模型 - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- 修正 `tool_permission` 拒絕重建 Anthropic 串流並遺失 id、用量與 `mcp_tool_use` 區塊 - [PR #56133](https://github.com/BerriAI/litellm/pull/56133)

### 記錄與可觀測性 {#logging-and-observability}

- 在支出記錄中為委派代理程式呼叫新增已驗證 `agent_actor_chain` - [PR #53450](https://github.com/BerriAI/litellm/pull/53450)
- 將 Datadog 延遲指標改為 distribution，並捨棄空的 `HOSTNAME` 標籤 - [PR #39494](https://github.com/BerriAI/litellm/pull/39494)
- 將 Datadog `litellm.request.total_latency` 改為包含驗證與呼叫前 hook 時間 - [PR #55223](https://github.com/BerriAI/litellm/pull/55223)
- 修正單一字串 `callbacks`、`success_callback` 與 `failure_callback` 設定載入錯誤 - [PR #45599](https://github.com/BerriAI/litellm/pull/45599)
- 修正 `JSON_LOGS=true` 時 traceback 以純文字列印，且每個請求都記錄 token 計數錯誤 - [PR #54603](https://github.com/BerriAI/litellm/pull/54603)
- 修正 `routing_decision.*` Prometheus 標籤讀取為 `None`，且失敗計數器忽略自訂標籤 - [PR #54604](https://github.com/BerriAI/litellm/pull/54604)
- 修正被拒絕的 `/v1/decisions`、`/v1/systemone` 與 `/v1/responses` 呼叫記錄佔位或空白輸入 - [PR #54904](https://github.com/BerriAI/litellm/pull/54904)
- 修正 `litellm_overhead_with_guardrails_latency_metric` 將呼叫前防護欄時間計算兩次 - [PR #55225](https://github.com/BerriAI/litellm/pull/55225)
- 修正另一 worker 持有執行鎖時出現錯誤的效能警示提早結束警告 - [PR #55370](https://github.com/BerriAI/litellm/pull/55370)
- 修正 Langfuse OTel v2 根 observation 儘管有遮蔽與 `mask_input` 仍記錄原始提示與回覆，自 v1.101.0 起損壞 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- 修正 OTel v2 span 上的金鑰身分忽略 `redact_user_api_key_info: true` - [PR #55724](https://github.com/BerriAI/litellm/pull/55724)
- 修正 Langfuse 將請求根與路由 span 計為 generation 而非 span - [PR #55726](https://github.com/BerriAI/litellm/pull/55726)
- 修正 `litellm_dynamic_limiter_borrowed_tokens` 跳過剛結算的請求 - [PR #55846](https://github.com/BerriAI/litellm/pull/55846)
- 修正 OTel 指標讀取器忽略 `OTEL_METRIC_EXPORT_INTERVAL` - [PR #55868](https://github.com/BerriAI/litellm/pull/55868)
- 修正前綴雜湊與記錄的提示 token 計數不一致時支出記錄遺失 - [PR #55877](https://github.com/BerriAI/litellm/pull/55877)
- 修正以提早 429 速率限制的金鑰，其失敗回呼缺少自訂請求標頭，自 v1.108.11 起損壞 - [PR #56009](https://github.com/BerriAI/litellm/pull/56009)
- 修正路由器 metadata 缺少時支出記錄中 `model_group` 與 `model_id` 為空 - [PR #56055](https://github.com/BerriAI/litellm/pull/56055)
- 修正訊息遮蔽將 decisions 與 extraction 回應轉為回呼無法讀取的 dict - [PR #56152](https://github.com/BerriAI/litellm/pull/56152)
- 修正 interaction 輪詢、刪除、取消與影片內容下載出現錯誤的回呼失敗錯誤 - [PR #56154](https://github.com/BerriAI/litellm/pull/56154)
- 修正 `LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS=false` 時逐請求匯出孤立 OTel 追蹤 - [PR #56239](https://github.com/BerriAI/litellm/pull/56239)
- 修正速率限制金鑰的 429 失敗回呼遺失呼叫者的 `x-litellm-trace-id`，自 v1.111.0 起損壞 - [PR #56285](https://github.com/BerriAI/litellm/pull/56285)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 新增 `gmi/tencent/hy4-flash` 定價，並修正 Bedrock GovCloud Llama 3 `max_input_tokens` - [PR #55247](https://github.com/BerriAI/litellm/pull/55247)
- 新增將記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 的提供者帳單對帳 - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- 新增缺少的 Mistral、Perplexity 與 Jina 成本對應表列，並修正 Fireworks、NIM、Azure 與 Together 值 - [PR #55279](https://github.com/BerriAI/litellm/pull/55279)
- 新增 `scheduled_pricing`，使成本對應表價格在設定日期切換而無需重新載入 - [PR #55376](https://github.com/BerriAI/litellm/pull/55376)
- 新增 Gemini 4 Live、Mistral 與 Nebius GLM-5.4 定價，並修正 Fireworks 與 Together 價格 - [PR #55779](https://github.com/BerriAI/litellm/pull/55779)
- 新增 `scx-ai/GLM-5.4` 與 Azure `grok-4-1-fast` Data Zone 價格，並修正 Azure 與 Mistral 模型資料 - [PR #55875](https://github.com/BerriAI/litellm/pull/55875)
- 為 `chatgpt/gpt-5.6-sol` 與 `chatgpt/gpt-5.6-terra` 新增 2026 年 12 月 23 日淘汰日期 - [PR #56033](https://github.com/BerriAI/litellm/pull/56033)
- 新增 13 個模型的 Databricks priority 費率，以及 Grok 促銷與長上下文定價 - [PR #56078](https://github.com/BerriAI/litellm/pull/56078)
- 為 `github_copilot/mai-code-1.1-flash` 新增 2026-12-18 淘汰日期 - [PR #56079](https://github.com/BerriAI/litellm/pull/56079)
- 新增透過 `/fal_ai` 傳遞計費的另外 43 個 fal 3D 端點定價 - [PR #56091](https://github.com/BerriAI/litellm/pull/56091)
- 為 `runwayml/kling_4` 新增 4K 費率，使 4K 生成不再以 720p 費率計費 - [PR #56286](https://github.com/BerriAI/litellm/pull/56286)
- 新增 `price_subscriptions_at_api_rates`，以 API 費率而非 $0 顯示訂閱流量支出 - [PR #56313](https://github.com/BerriAI/litellm/pull/56313)
- 新增 `fal-ai/rife/exr` 定價、Realtime vision 旗標與 Azure Government 淘汰日期 - [PR #56346](https://github.com/BerriAI/litellm/pull/56346)
- 為 `together_ai/reflection/Beam-1.0-501B-A23B` 新增 2026-12-18 棄用日期 - [PR #56375](https://github.com/BerriAI/litellm/pull/56375)
- 新增三個 Fal 端點定價，使 `/fal_ai` 不再以 400 拒絕它們 - [PR #56376](https://github.com/BerriAI/litellm/pull/56376)
- 透過批次套用，改善重試支出交付的追趕 - [PR #56057](https://github.com/BerriAI/litellm/pull/56057)
- 將 `gpt-5.6-sol` 定價改為 OpenAI 一般價格，因為促銷已結束 - [PR #55425](https://github.com/BerriAI/litellm/pull/55425)
- 將 Databricks Gemini 4 Argon、Carbon 與 GPT-5.6 Sol 改為促銷後價格，並為 Gemini 4 Neon 定價 - [PR #55622](https://github.com/BerriAI/litellm/pull/55622)
- 將 Perplexity Gemini 4 Agent API 價格從已到期的 introductory 費率改為目前費率 - [PR #56064](https://github.com/BerriAI/litellm/pull/56064)
- 將 `gpt-sol-latest` 與 `gpt-astra-latest` 改為解析至 GPT-6.2 並以其費率計費 - [PR #56158](https://github.com/BerriAI/litellm/pull/56158)
- 將 `scheduled_pricing` 改為拒絕無時間的裸日期 `effective_at` - [PR #56321](https://github.com/BerriAI/litellm/pull/56321)
- 修正僅覆寫 service-tier 價格的部署將其省略的費率以 $0 計費 - [PR #54476](https://github.com/BerriAI/litellm/pull/54476)
- 修正 Databricks priority 影像費率，並更新許多提供者的模型價格與限制 - [PR #54742](https://github.com/BerriAI/litellm/pull/54742)
- 修正 Responses 提供的 chat 上 `web_search_options` 搜尋僅計費最後一次呼叫 - [PR #55304](https://github.com/BerriAI/litellm/pull/55304)
- 修正錯誤表示未定價快取 token 花費 $0 的啟動警告 - [PR #55305](https://github.com/BerriAI/litellm/pull/55305)
- 修正排除 `model_map_information` 且 `use_spend_logs_ledger` 為 false 時未記錄支出 - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
- 修正用戶端中斷連線時被封鎖串流未計費或以 $0 計費，自 v1.113.0-rc.1 起損壞 - [PR #55346](https://github.com/BerriAI/litellm/pull/55346)
- 修正成本對應表部署上取消或逾時請求的 $0 成本 - [PR #55429](https://github.com/BerriAI/litellm/pull/55429)
- 修正 `standard_logging_payload_excluded_fields` 排除 `metadata` 時 `KeyError: 'metadata'` 捨棄支出列 - [PR #55496](https://github.com/BerriAI/litellm/pull/55496)
- 修正 256k 等未宣告閾值的自訂費率未計費並在 chat completions 上導致 400 - [PR #55592](https://github.com/BerriAI/litellm/pull/55592)
- 修正一個忙碌團隊的鎖使整個批次逾時，支出寫入重試積壓增長，自 v1.111.0 起損壞 - [PR #55601](https://github.com/BerriAI/litellm/pull/55601)
- 修正過時成本對應表價格，新增 Baseten GLM-5.4 與 Perplexity Agent 列上的 `supports_web_search` - [PR #55690](https://github.com/BerriAI/litellm/pull/55690)
- 修正 SDK 串流呼叫在串流結束後回報 `response_cost` 為 0.0 - [PR #55723](https://github.com/BerriAI/litellm/pull/55723)
- 修正 `standard_logging_payload_excluded_fields` 排除 `metadata` 時逐模型預算未收取 - [PR #55764](https://github.com/BerriAI/litellm/pull/55764)
- 修正狀態輪詢共用同一 `request_id` 時影片建立支出列被捨棄 - [PR #55773](https://github.com/BerriAI/litellm/pull/55773)
- 修正 Bedrock Nova 提示快取寫入以輸入費率而非 $0 計費 - [PR #55800](https://github.com/BerriAI/litellm/pull/55800)
- 修正 `model_info` 指出另一提供者的部署記錄 $0 支出，自 v1.110.0 起損壞 - [PR #55805](https://github.com/BerriAI/litellm/pull/55805)
- 修正 `github_copilot/gemini-4-argon` 以已結束促銷價格計費，並新增 `nvidia_nim` inkling-2-small - [PR #55829](https://github.com/BerriAI/litellm/pull/55829)
- 修正快取列在更新期間被逐出時使用者、最終使用者與標籤支出遺失 - [PR #55952](https://github.com/BerriAI/litellm/pull/55952)
- 修正 Bedrock `gpt-5.6-sol` 列在促銷結束後仍以促銷費率計費 - [PR #55974](https://github.com/BerriAI/litellm/pull/55974)
- 修正受管理批次成本事件缺少金鑰的專案，使專案支出維持 0 - [PR #56044](https://github.com/BerriAI/litellm/pull/56044)
- 修正程式碼解譯器請求僅回報一個模型回合的 token 與成本，而非所有回合 - [PR #56117](https://github.com/BerriAI/litellm/pull/56117)
- 修正 Databricks Grok 定價，使其在促銷於 2027 年 1 月 31 日結束時移至一般費率 - [PR #56160](https://github.com/BerriAI/litellm/pull/56160)
- 修正影片生成計費忽略 `litellm_params` 中設定的自訂 `output_cost_per_second` - [PR #56253](https://github.com/BerriAI/litellm/pull/56253)
- 修正金鑰變更擁有者後 User Usage 匯出將歷史支出移至新金鑰擁有者 - [PR #56310](https://github.com/BerriAI/litellm/pull/56310)
- 修正 `completion_cost` 忽略上游 proxy 成本與快取命中，現在與支出記錄一致 - [PR #56379](https://github.com/BerriAI/litellm/pull/56379)
- 修正排程目錄價格層級在層級生效時覆寫已註冊的固定費率 - [PR #56688](https://github.com/BerriAI/litellm/pull/56688)

## MCP 閘道 {#mcp-gateway}

- 新增從呼叫者授予設定檔解析逐伺服器 MCP 憑證 - [PR #54833](https://github.com/BerriAI/litellm/pull/54833)
- 新增上游 MCP HTTP 請求上的 `traceparent` 傳播，使伺服器 span 加入用戶端追蹤 - [PR #55350](https://github.com/BerriAI/litellm/pull/55350)
- 新增選用 `forward_client_meta`，將用戶端 `params._meta` 傳遞至上游 MCP 伺服器 - [PR #55741](https://github.com/BerriAI/litellm/pull/55741)
- 新增選用 rerank 模型對 `mcp_tool_search` 結果重新排序 - [PR #55799](https://github.com/BerriAI/litellm/pull/55799)
- 將內建 LiteAdmin MCP 伺服器改為以呼叫者的 LiteLLM 憑證授權工具 - [PR #55591](https://github.com/BerriAI/litellm/pull/55591)
- 將 `x-mcp-debug-outbound-url` 改為僅顯示上游 origin，不含路徑、查詢或憑證 - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- 修正提示與資源的 MCP OAuth scope 拒絕備註遺失 - [PR #55550](https://github.com/BerriAI/litellm/pull/55550)
- 修正 MCP `initialize` 無請求 ID 時誤導的 `missing session id` 錯誤 - [PR #56114](https://github.com/BerriAI/litellm/pull/56114)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 在 Okta 代理程式的代理程式身分綁定中新增 `workload_principal_id` - [PR #51238](https://github.com/BerriAI/litellm/pull/51238)
- 新增 JWT issuer 設定，以選用受管理代理程式的 Okta 代理程式身分 - [PR #53605](https://github.com/BerriAI/litellm/pull/53605)
- 在儀表板代理程式詳細檢視中新增 Okta 應用程式綁定 - [PR #53606](https://github.com/BerriAI/litellm/pull/53606)、[PR #53607](https://github.com/BerriAI/litellm/pull/53607)、[PR #53609](https://github.com/BerriAI/litellm/pull/53609)、[PR #53613](https://github.com/BerriAI/litellm/pull/53613)、[PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- 在代理程式建立、更新與回應模型中新增 Okta app 身分綁定 - [PR #55553](https://github.com/BerriAI/litellm/pull/55553)、[PR #55554](https://github.com/BerriAI/litellm/pull/55554)、[PR #55555](https://github.com/BerriAI/litellm/pull/55555)
- 新增選用轉發已驗證呼叫者 token 至 `agentcore_caller_token_runtime_arns` 中的 runtime - [PR #55595](https://github.com/BerriAI/litellm/pull/55595)
- 將 `/v1beta/agents` 改為對 `litellm_params_template` 套用請求欄位規則，使 `api_base` 等欄位回應 400 - [PR #56311](https://github.com/BerriAI/litellm/pull/56311)
- 修正一列無法讀取的資料庫代理程式列移除每個已載入代理程式 - [PR #53448](https://github.com/BerriAI/litellm/pull/53448)
- 修正具相同 context ID 的自訂驗證使用者之間共用 AgentCore A2A 工作階段 - [PR #55596](https://github.com/BerriAI/litellm/pull/55596)
- 修正具自訂必要 scope 的 Okta 代理程式 ID-JAG token 兌換失敗 - [PR #57292](https://github.com/BerriAI/litellm/pull/57292)

### SDK {#sdk}

- 新增支援 `litellm.search()` 呼叫在 LiteLLM proxy 上註冊的搜尋工具 - [PR #55286](https://github.com/BerriAI/litellm/pull/55286)
- 修正具 `fallbacks` 或 `model_list` 的 `completion()` 以 `requested_tool_choice` 400 失敗或回傳 `None`，自 v1.111.0-rc.1 起損壞 - [PR #55227](https://github.com/BerriAI/litellm/pull/55227)
- 修正開啟 `include_cost_in_streaming_usage` 的 SDK Messages 串流出現 `No module named 'orjson'` - [PR #55405](https://github.com/BerriAI/litellm/pull/55405)
- 修正 `from litellm.router import Router` 匯入 `litellm.proxy` - [PR #56188](https://github.com/BerriAI/litellm/pull/56188)
- 移除匯入時強制抑制 `httpx` 與 `APScheduler` logger 的記錄層級 - [PR #28078](https://github.com/BerriAI/litellm/pull/28078)

### 其他 {#other}

- 新增全域設定，在回應中回傳上游模型名稱而非別名 - [PR #50150](https://github.com/BerriAI/litellm/pull/50150)
- 在網路搜尋攔截中為 `enabled_providers` 新增 `*`，並使空清單預設為 Bedrock - [PR #55590](https://github.com/BerriAI/litellm/pull/55590)
- 透過要求 uvloop 0.23.0，修正逾時負載下健康請求出現 `Bad file descriptor` 500 `Connection error` - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- 修正非資料庫失敗的錯誤回傳 503 `no_db_connection`，自 v1.104.0 起損壞 - [PR #55238](https://github.com/BerriAI/litellm/pull/55238)
- 修正跨 worker 分頁 `/v2/model/info` 中重複或缺少部署，並新增 `sortBy=id` - [PR #55307](https://github.com/BerriAI/litellm/pull/55307)
- 修正 multipart 影像上傳至 `/v1/systemone` 回應 500 - [PR #55352](https://github.com/BerriAI/litellm/pull/55352)
- 修正價格對應表與 beta 標頭重新載入、排程、取消與狀態端點上的空白錯誤原因 - [PR #56111](https://github.com/BerriAI/litellm/pull/56111)
- 修正 decisions 回應回傳後端模型名稱而非要求模型 - [PR #56153](https://github.com/BerriAI/litellm/pull/56153)
- 透過記錄交付並在重試時重用電子郵件 `Message-ID`，修正預算警示重傳 - [PR #56341](https://github.com/BerriAI/litellm/pull/56341)
- 修正 OpenAI 形狀錯誤捨棄 `Retry-After` 與其他 HTTPException 標頭 - [PR #56395](https://github.com/BerriAI/litellm/pull/56395)
- 修正攔截 `web_search` 忽略 `allowed_domains` 與 `blocked_domains` - [PR #56533](https://github.com/BerriAI/litellm/pull/56533)

## 效能／負載平衡／可靠性改善 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增 `stream_ttft_timeout`，以限制串流首個輸出的時間並觸發備援 - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- 將提供者 `latest` 別名改為在驗證、支出與限制之前，先解析至具版本的設定模型 - [PR #55226](https://github.com/BerriAI/litellm/pull/55226)、[PR #55762](https://github.com/BerriAI/litellm/pull/55762)
- 將具相同名稱與標籤的重複 adaptive 路由器改為回應 409，而非儲存隱藏列 - [PR #55412](https://github.com/BerriAI/litellm/pull/55412)
- 修正 least-busy 路由將路由器、別名與萬用字元部署視為閒置 - [PR #54171](https://github.com/BerriAI/litellm/pull/54171)
- 修正具被拒絕金鑰的 OpenAI realtime 部署永不在路由器中冷卻 - [PR #54660](https://github.com/BerriAI/litellm/pull/54660)
- 修正延遲路由工作階段保持釘在已耗盡部署，而非移至備用部署 - [PR #54998](https://github.com/BerriAI/litellm/pull/54998)
- 修正延遲路由跨 worker 少計成功請求與 token - [PR #55015](https://github.com/BerriAI/litellm/pull/55015)
- 修正具已計費 token 的失敗嘗試不計入部署 TPM 與 TPD 限制 - [PR #55450](https://github.com/BerriAI/litellm/pull/55450)
- 修正路由器無法載入的自動路由器設定被儲存，導致 `/model/new` 回應 500 - [PR #55573](https://github.com/BerriAI/litellm/pull/55573)
- 修正萬用字元路由將字面 `*` 加倍並比對模型名稱中的換行之後，自 v1.110.0-rc.2 起損壞 - [PR #55727](https://github.com/BerriAI/litellm/pull/55727)
- 修正使用 `model_group_alias` 的請求不會嘗試備援 - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- 修正依 `model_info.id` 進行的呼叫跳過模型群組 TPM 與 RPM 限制 - [PR #55853](https://github.com/BerriAI/litellm/pull/55853)
- 修正本機 TPM 限制命中 dict 形式備援時回應 HTTP 500 而非原始 429 - [PR #56031](https://github.com/BerriAI/litellm/pull/56031)
- 修正路由器因 chat framing token 拒絕符合上下文視窗的 embeddings - [PR #56183](https://github.com/BerriAI/litellm/pull/56183)

### 快取 {#caching}

- 改善 Rust 閘道原生為 `/v1/messages` 提供 Redis 回應快取並遵循 `supported_call_types` - [PR #55434](https://github.com/BerriAI/litellm/pull/55434)、[PR #55440](https://github.com/BerriAI/litellm/pull/55440)、[PR #55441](https://github.com/BerriAI/litellm/pull/55441)、[PR #55442](https://github.com/BerriAI/litellm/pull/55442)
- 修正 Redis Cluster proxy 每個 worker 每 10 分鐘記錄 `Unclosed` 錯誤，自 v1.106.0 起損壞 - [PR #56204](https://github.com/BerriAI/litellm/pull/56204)

### 部署 {#deployment}

- 新增 `lint_config --strict` 檢查，針對為 null 或引號文字的 `model_info` `supports_*` 旗標 - [PR #55361](https://github.com/BerriAI/litellm/pull/55361)
- 新增 `--reset_pipelined_requests`，在上一回應結束前請求到達時重設連線 - [PR #56367](https://github.com/BerriAI/litellm/pull/56367)
- 透過在 Docker 映像中預先編譯 Python 位元組碼，改善 proxy 啟動 - [PR #57614](https://github.com/BerriAI/litellm/pull/57614)
- 將 Rust 閘道改為獨立執行時拒絕支出記錄保留設定 - [PR #55375](https://github.com/BerriAI/litellm/pull/55375)
- 修正啟動索引檢查在池化資料庫連線上留下 `lock_timeout` 與 `statement_timeout` 變更 - [PR #55233](https://github.com/BerriAI/litellm/pull/55233)
- 修正 Host 重寫 proxy 後方 `/ui` 尾斜線重新導向使用上游 Host 標頭 - [PR #55794](https://github.com/BerriAI/litellm/pull/55794)
- 透過對系統信任儲存驗證，修正 proxy 後方的 `lite` TLS 失敗 - [PR #55817](https://github.com/BerriAI/litellm/pull/55817)
- 修正無暫存目錄的唯讀主機上具 Prometheus 的 proxy 啟動當機 - [PR #56056](https://github.com/BerriAI/litellm/pull/56056)
- 修正重新產生的 worker 以已到期 token 進行首次資料庫連線失敗 - [PR #56094](https://github.com/BerriAI/litellm/pull/56094)

### 效能 {#performance}

- 以未綁定用戶端的短負快取改善代理程式用戶端 JWT 檢查 - [PR #53451](https://github.com/BerriAI/litellm/pull/53451)
- 改善 Usage 使用者報告，以較小批次讀取支出，使長範圍能完成 - [PR #55010](https://github.com/BerriAI/litellm/pull/55010)
- 透過減少匯入期間的垃圾回收次數，改善 `import litellm` 時間 - [PR #55108](https://github.com/BerriAI/litellm/pull/55108)
- 透過首次使用時載入微調處理常式，改善 `import litellm` 時間 - [PR #55210](https://github.com/BerriAI/litellm/pull/55210)
- 透過首次使用時載入 Anthropic `/v1/messages` 程式碼，改善 `import litellm` 時間 - [PR #55270](https://github.com/BerriAI/litellm/pull/55270)、[PR #55372](https://github.com/BerriAI/litellm/pull/55372)
- 改善閘道原生提供 `store_prompts_in_spend_logs: false`，而非將請求傳送至 Python - [PR #55437](https://github.com/BerriAI/litellm/pull/55437)
- 改善閘道接受 `return_response_headers` 設定，而無需將請求傳送至 Python - [PR #55439](https://github.com/BerriAI/litellm/pull/55439)
- 透過僅在首次使用時載入 Router，改善 `import litellm` 時間 - [PR #55537](https://github.com/BerriAI/litellm/pull/55537)
- 透過在背景支出記錄中計算前綴區塊雜湊，改善長提示延遲 - [PR #55543](https://github.com/BerriAI/litellm/pull/55543)
- 透過首次使用時載入 Files API 處理常式，改善 `import litellm` 時間 - [PR #55611](https://github.com/BerriAI/litellm/pull/55611)
- 透過在無池化配置上升時跳過完整表格讀取，改善 `model_batch_enqueued_token_limit` 儲存 - [PR #56032](https://github.com/BerriAI/litellm/pull/56032)
- 透過分割批次且不將鎖逾時計為嘗試，改善忙碌團隊上的重試支出交付 - [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- 修正停用 token 計數時損壞長串流上的 worker 健康檢查停滯 - [PR #56224](https://github.com/BerriAI/litellm/pull/56224)
- 修正 proxy pod 因一次排空支出交付而耗盡 Postgres 連線，自 v1.111.0 起損壞 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.0-rc.2...v1.114.0-rc.1
