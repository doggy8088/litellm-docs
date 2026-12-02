---
title: "LiteLLM v1.112.0 新增控制平面與 Perplexity Orchestrator"
description: "為資料平面叢集新增控制平面、Perplexity Orchestrator 提供者、429 重試的優先佇列，以及具共用預算的應用程式群組。"
slug: "v1-112-0"
date: 2026-12-01T22:23:47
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
docker.litellm.ai/berriai/litellm:1.112.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.0
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.112.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.0) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

本說明比較 `v1.112.0` 與前一個穩定版本 `v1.111.0`。在 rc.1 之後、於 rc.2 加入發布線的變更，列於[ v1.112.0-rc.1 切版後納入的內容](#included-after-the-v11120-rc1-cut)。

面向客戶的變更列在前面。測試、CI 與內部變更列在底部。

:::danger[重大變更]

以下為相對於前一個穩定版本 [`v1.111.0`](/release_notes/v1.111.0/v1-111-0) 的變更，升級時需要採取行動。

**FOCUS 匯出現在使用 FOCUS 1.5 結構描述，不再寫入 `ProviderName` 與 `PublisherName` 欄位。**從 CSV 或 Parquet 匯出讀取這些欄位的查詢與儀表板，必須改讀 `ServiceProviderName`。請參閱 [PR #52105](https://github.com/BerriAI/litellm/pull/52105)。

**`/v1/chat/completions` 與 `/v1/messages` 現在會以 400 拒絕 `previous_response_id`。**先前，在 LiteLLM 透過提供者的 Responses API 提供服務的模型上，帶有 `previous_response_id` 的請求會回傳 200 並繼續使用已儲存的回應，而在 Bedrock 上每個後續回合會對系統提示詞重複計費。現在會回傳 400，並指向 `/v1/responses`；`/v1/messages/count_tokens` 也會回傳相同的 400。`/v1/responses` 仍接受此欄位。請改在 `messages` 中傳送先前的回合，或將呼叫移至 `/v1/responses`。`drop_params: true` 不會跳過此檢查。若您暫時無法變更用戶端，請在部署上將此欄位加入 `additional_drop_params`，LiteLLM 便會捨棄在請求主體最上層傳送的 `previous_response_id`，而非拒絕它。模型屆時只會看到 `messages`，因此只有在用戶端已傳送完整歷程時才使用此做法。請參閱 [PR #53038](https://github.com/BerriAI/litellm/pull/53038)。

```yaml
model_list:
  - model_name: gpt-openai-chat
    litellm_params:
      model: openai/responses/gpt-6.2-sol
      api_key: os.environ/OPENAI_API_KEY
      additional_drop_params: ["previous_response_id"]
```

:::

## 重點摘要 {#key-highlights}

- **控制平面**：以 `--control-plane` 啟動的控制平面可管理資料平面，具備叢集用量、管理直通、OCSF 稽核事件，以及 S3 Object Lock、Splunk 與 Sentinel 稽核接收端
- **新提供者**：Perplexity Orchestrator、Vispark、ResetData、Gradium 文字轉語音與 Gnani 轉錄
- **優先佇列**：當部署回傳 429 或 529 時，選擇加入的佇列會暫存非同步非串流對話請求
- **客戶管理**：具共用預算的應用程式群組、設有上限的預算結轉、請求附加費、非美元定價與依應用程式區分的預算
- **即時**：透過 WebRTC 使用 `gpt-live-1` 並支援側邊通道附加、即時 WebRTC 通話計費，以及 Vertex AI 上的 Gemini Live Avatar
- **Rust 閘道**：Vertex AI 上的 Claude、Bedrock Mantle 與 AWS 上的 Claude Platform 在 `/v1/messages` 上執行於 Rust，原生閘道現在會執行重試、備援與冷卻
- **Lens**：`/lens/login` 登入、透過 `POST /v1/traces` 轉發代理程式 span，以及 Lens 0.2.0 UI
- **簡體中文**：管理介面帳戶選單新增語言選擇器，支援簡體中文與 4,243 條新增翻譯字串，未翻譯的文字仍維持英文。歡迎提交更多語言的翻譯 PR。請在 [locales 資料夾](https://github.com/BerriAI/litellm/tree/main/litellm/ui/litellm-dashboard/src/i18n/locales)中於 `en.json` 旁新增地區設定檔，並在 `languages.ts` 中註冊

## v1.112.0-rc.1 切版後納入的內容 {#included-after-the-v11120-rc1-cut}

- 串流回應現在會計入部署的 TPM 限制 (rc.2) - [PR #54283](https://github.com/BerriAI/litellm/pull/54283)、[PR #54489](https://github.com/BerriAI/litellm/pull/54489)
- 團隊可將快取的輸入 token 計入每個模型的 TPM 限制 (rc.2) - [PR #54298](https://github.com/BerriAI/litellm/pull/54298)、[PR #54489](https://github.com/BerriAI/litellm/pull/54489)
- 支出記錄與每日用量不再計入驗證失敗的請求 (rc.2) - [PR #54608](https://github.com/BerriAI/litellm/pull/54608)、[PR #54990](https://github.com/BerriAI/litellm/pull/54990)

## 新增提供者與端點 {#new-providers-and-endpoints}

### 新增提供者（5 個新提供者） {#new-providers-5-new-providers}

| 提供者 | 支援的 LiteLLM 端點 | 說明 |
| --- | --- | --- |
| Perplexity Orchestrator | `/v1/chat/completions`, `/v1/responses`, `/v1/messages` | 透過 `perplexity_orchestrator/` 下的 Perplexity orchestrator 呼叫 Claude、GPT 與其他模型，並為 47 個模型追蹤成本 |
| Vispark | `/v1/chat/completions`, `/v1/responses`, `/v1/messages` | `vispark/` 下的 Vision Small、Medium 與 Large 模型 |
| ResetData | `/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/v1/audio/transcriptions` | `resetdata/` 下的 OpenAI 相容對話與 Whisper 轉錄模型 |
| Gradium | `/v1/audio/speech` | `gradium/` 下的文字轉語音 |
| Gnani | `/v1/audio/transcriptions` | `gnani/` 下的 Prisma v2.5 與 v3.0 REST 轉錄 |

## 新增模型／更新模型 {#new-models--updated-models}

#### 新增模型支援（1,157 個新目錄項目） {#new-model-support-1157-new-catalog-entries}

數量代表相較於 `v1.111.0` 新增的目錄識別碼，包含別名與區域變體。價格為此版本內附的數值，以美元計，執行時期的定價對應表重新載入可能會更新價格。已移除兩列 GovCloud 資料，`bedrock/us-gov-east-1/claude-sonnet-4-5-20250929-v1:0`、`bedrock/us-gov-west-1/claude-sonnet-4-5-20250929-v1:0`。

- **Amazon Bedrock**：776 列新資料。378 列是跨區域的 Mantle 資料，涵蓋 Gemma 3、MiniMax M2、Mistral Devstral、Magistral、Ministral 與 Voxtral、DeepSeek V3.2 與 GPT-5.6。349 列是區域 Converse 資料，涵蓋 Nova 2 Lite、Nova Lite、Pro 與 Micro、GLM 4.7 與 5、Nemotron Super 3、gpt-oss，以及 GPT-5.6 Cyber 與 Daybreak Blue。其餘 49 列包括 Mistral、Llama 3.2、Kimi K2.5、Nova Sonic，以及 Mantle Claude Fable 5、Mythos 5 與 Opus 4.7
- **NVIDIA NIM**：84 個模型，來自更新後的內附目錄
- **fal.ai**：67 個圖片與影片端點，包括 Seedance 2.5 Flash 與 PixVerse v3.5 至 v5
- **Perplexity Orchestrator**：`perplexity_orchestrator/` 下的 47 個模型

<details>
<summary>其餘 183 筆新目錄項目</summary>

| 提供者 | 模型 | 上下文視窗 | 輸入（每 100 萬 token 美元） | 輸出（每 100 萬 token 美元） | 功能／特殊定價 |
| --- | --- | --- | --- | --- | --- |
| AssemblyAI | `assemblyai/assemblyai-stt-3-7` | - | - | - | 轉錄; $0.000058 每秒輸入 |
| AssemblyAI | `assemblyai/assemblyai-stt-3-7-realtime` | - | - | - | 轉錄; $0.000083 每秒輸入 |
| AssemblyAI | `assemblyai/assemblyai-stt-3-7-realtime-agent` | - | - | - | 轉錄; $0.000125 每秒輸入 |
| AssemblyAI | `assemblyai/universal-2` | - | - | - | 轉錄; $0.000042 每秒輸入 |
| AssemblyAI | `assemblyai/universal-3-5-pro` | - | - | - | 轉錄; $0.000058 每秒輸入 |
| AssemblyAI | `assemblyai/universal-3-6-pro` | - | - | - | 轉錄; $0.000125 每秒輸入 |
| Azure | `azure/apac/gpt-6.2-astra` | 922,000 | $9.6 | $48 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/apac/gpt-6.2-sol` | 922,000 | $2.4 | $12 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/eu/gpt-6.2-astra` | 922,000 | $9.6 | $48 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/eu/gpt-6.2-sol` | 922,000 | $2.4 | $12 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/gpt-6.2-astra` | 922,000 | $8 | $40 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/gpt-6.2-sol` | 922,000 | $2 | $10 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/us-gov/gpt-4-turbo` | 128,000 | $12.5 | $37.5 | 對話; 工具呼叫 |
| Azure | `azure/us-gov/gpt-4.1` | 128,000 | $2.75 | $11 | 對話; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure | `azure/us-gov/gpt-4.1-mini` | 128,000 | $0.55 | $2.2 | 對話; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure | `azure/us-gov/gpt-4o` | 128,000 | $3.438 | $13.75 | 對話; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure | `azure/us-gov/gpt-4o-2024-05-13` | 128,000 | $6.25 | $18.75 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Azure | `azure/us-gov/gpt-4o-2024-11-20` | 128,000 | $3.438 | $13.75 | 對話; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure | `azure/us-gov/gpt-4o-mini` | 128,000 | $0.207 | $0.825 | 對話; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure | `azure/us-gov/gpt-5.6-luna` | 922,000 | $0.275 | $1.65 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入 |
| Azure | `azure/us-gov/gpt-5.6-sol` | 922,000 | $5.5 | $27.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入 |
| Azure | `azure/us-gov/gpt-5.6-terra` | 922,000 | $2.75 | $16.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入 |
| Azure | `azure/us-gov/o3-mini-2025-01-31` | 200,000 | $1.513 | $6.05 | 對話; 推理; 提示詞快取 |
| Azure | `azure/us-gov/text-embedding-ada-002` | 8,192 | $0.125 | $0 | 嵌入 |
| Azure | `azure/us/gpt-6.2-astra` | 922,000 | $8.8 | $44 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure | `azure/us/gpt-6.2-sol` | 922,000 | $2.2 | $11 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| Azure AI | `azure_ai/Microsoft-Decision-1.1` | 32,768 | $0.042 | $0 | 決策 |
| Azure AI | `azure_ai/gpt-5.6-luna` | 922,000 | $0.2 | $1.2 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/gpt-5.6-luna-2026-07-09` | 922,000 | $0.2 | $1.2 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/gpt-5.6-sol` | 922,000 | $4 | $20 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/gpt-5.6-sol-2026-07-09` | 922,000 | $4 | $20 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/gpt-5.6-terra` | 922,000 | $2 | $12 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/gpt-5.6-terra-2026-07-09` | 922,000 | $2 | $12 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Azure AI | `azure_ai/kimi-k3.1-pro` | 1,048,576 | $2.3 | $11.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取 |
| Baseten | `baseten/decision-models/baseten-bison-latest` | 32,768 | $0.1 | $0 | 決策; 視覺 |
| Baseten | `baseten/decision-models/baseten-groundhog-latest` | 16,384 | $0.035 | $0 | 決策; 視覺 |
| ChatGPT | `chatgpt/gpt-6.2-astra` | 922,000 | - | - | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 {/* keep-model-ids */} |
| ChatGPT | `chatgpt/gpt-6.2-astra-law` | 922,000 | - | - | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 {/* keep-model-ids */} |
| ChatGPT | `chatgpt/gpt-6.2-sol` | 922,000 | - | - | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 {/* keep-model-ids */} |
| Cloudflare | `cloudflare/@cf/thinkingmachines/inkling-2-small` | 1,048,576 | $0.3 | $1 | 對話; 推理; 視覺; 工具呼叫 |
| Cohere | `c4ai-aya-vision-32b` | 16,384 | - | - | 對話; 視覺 |
| Cohere | `command-a-reasoning-08-2025` | 256,000 | $0 | $0 | 對話; 推理; 工具呼叫; 結構化輸出 |
| Cohere | `command-a-translate-08-2025` | 8,000 | $0 | $0 | 對話; 工具呼叫; 結構化輸出 |
| Cohere | `command-a-vision-07-2025` | 128,000 | $0 | $0 | 對話; 視覺; 結構化輸出 |
| Cohere | `command-r7b-arabic-02-2025` | 128,000 | - | - | 對話; 工具呼叫; 結構化輸出 |
| Cohere | `north-mini-code-1.0` | 256,000 | $0 | $0 | 對話; 推理; 工具呼叫 |
| Cohere | `north-small-translate-1.0` | 16,000 | $0 | $0 | 對話 |
| Cohere | `tiny-aya-earth` | 8,192 | - | - | 對話; 工具呼叫 |
| Cohere | `tiny-aya-fire` | 8,192 | - | - | 對話; 工具呼叫 |
| Cohere | `tiny-aya-global` | 8,192 | - | - | 對話; 工具呼叫 |
| Cohere | `tiny-aya-water` | 8,192 | - | - | 對話; 工具呼叫 |
| DashScope | `dashscope/qwen4-max` | 991,808 | $1.5 | $4.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; 網頁搜尋; 影片輸入 |
| Databricks | `databricks/system.ai.gemini-4-hydrogen` | 1,048,576 | $1.87502 | $9.37503 | 對話; 推理; 提示詞快取 |
| Databricks | `databricks/system.ai.gpt-6-2-astra` | 922,000 | $8.00002 | $40.00003 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取 |
| Databricks | `databricks/system.ai.gpt-6-2-sol` | 922,000 | $1.99997 | $9.99999 | Responses; 推理; 視覺; 工具呼叫; 提示詞快取 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/deepseek-v4p1-flash-1017-flex` | 1,048,576 | $0.15 | $0.6 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/deepseek-v4p1-flash-1017-us` | 1,048,576 | $0.45 | $1.8 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/kimi-k3p1-pro-us` | 1,048,576 | $2.5 | $12.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Gemini | `gemini/gemini-4-neon` | 1,048,576 | $3 | $15 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋; 音訊輸入; 影片輸入 |
| Gemini | `gemini/genie-4` | 1,048,576 | $1.5 | $9 | 對話; 視覺 |
| GitHub Copilot | `github_copilot/gemini-4-neon` | 200,000 | $3 | $15 | 對話; 推理; 視覺; 工具呼叫 |
| GitHub Copilot | `github_copilot/gpt-6.2-astra` | 922,000 | $8 | $40 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 |
| GitHub Copilot | `github_copilot/gpt-6.2-sol` | 922,000 | $2 | $10 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 |
| GitHub Copilot | `github_copilot/mai-code-2` | 128,000 | $0.5 | $2.5 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 |
| GitHub Copilot | `github_copilot/mai-code-2-flash` | 128,000 | $0.05 | $0.25 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出 |
| GMI | `gmi/google/gemini-4-hydrogen` | 1,048,576 | $1.5 | $7.5 | 對話 |
| Gnani | `gnani/prisma-v2.5` | - | - | - | 轉錄 |
| Gnani | `gnani/prisma-v3.0` | - | - | - | 轉錄 |
| Gradium | `gradium/default` | - | - | - | 文字轉語音; $0.00007 每字元 |
| Gradium | `gradium/gradium-tts-202602` | - | - | - | 文字轉語音; $0.00007 每字元 |
| Gradium | `gradium/gradium-tts-beta` | - | - | - | 文字轉語音; $0.00007 每字元 |
| InferenceAPIs | `inferenceapis/MiniMaxAI/MiniMax-M3.1-Flash` | 1,048,576 | $0.2 | $0.78 | 對話; 推理; 工具呼叫; 提示詞快取 |
| InferenceAPIs | `inferenceapis/moonshotai/Kimi-K2.6` | 262,144 | $0.98 | $4.55 | 對話; 推理; 工具呼叫 |
| InferenceAPIs | `inferenceapis/moonshotai/Kimi-K3.1-Pro` | 1,048,576 | $2.6 | $13 | 對話; 推理; 工具呼叫; 提示詞快取 |
| InferenceAPIs | `inferenceapis/nvidia/NVIDIA-Nemotron-3.5-Super-VL` | 262,144 | $0.2 | $0.65 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取 |
| Jina AI | `jina-embeddings-v5-omni-nano` | 8,192 | $0.02 | $0 | 嵌入 |
| Jina AI | `jina-embeddings-v5-omni-small` | 32,768 | $0.05 | $0 | 嵌入 |
| Jina AI | `jina-embeddings-v5-text-nano` | 8,192 | $0.02 | $0 | 嵌入 |
| Jina AI | `jina-embeddings-v5-text-small` | 32,768 | $0.05 | $0 | 嵌入 |
| Mistral | `mistral/voxtral-mini-transcribe-latest` | - | - | - | 轉錄; 音訊輸入; $0.000058 每秒輸入 |
| Mistral | `mistral/voxtral-small-transcribe-latest` | - | - | - | 轉錄; 音訊輸入; $0.000067 每秒輸入 |
| Nebius | `nebius/thinkingmachines/Inkling-2-Small` | 1,048,576 | $0.3 | $1 | 對話; 推理; 視覺; 工具呼叫; 結構化輸出 |
| OpenAI | `gpt-6.2-astra` | 922,000 | $8 | $40 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| OpenAI | `gpt-6.2-astra-law` | 922,000 | $8 | $40 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| OpenAI | `gpt-6.2-sol` | 922,000 | $2 | $10 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋 |
| OpenAI | `gpt-live-1.1` | - | - | - | 即時; 工具呼叫; 音訊輸入; $0.000833 每秒輸入 |
| OpenAI | `omni-moderation-csam-latest` | 32,768 | $0 | $0 | 內容審核 |
| OpenRouter | `openrouter/anthropic/claude-fable-5.2` | 1,000,000 | $8 | $40 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| OpenRouter | `openrouter/cloudflare/clef` | 65,537 | $0.192 | $0 | 評估 |
| OpenRouter | `openrouter/cloudflare/clef-flash` | 24,576 | $0.019 | $0 | 評估 |
| OpenRouter | `openrouter/deepseek/deepseek-v4-flash` | 1,048,576 | $0.09 | $0.18 | 對話; 推理; 工具呼叫; 結構化輸出 |
| OpenRouter | `openrouter/deepseek/deepseek-v4-pro` | 1,048,576 | $0.9 | $1.5 | 對話; 推理; 工具呼叫; 結構化輸出 |
| OpenRouter | `openrouter/google/gemini-4-hydrogen` | 1,048,576 | $1.5 | $7.5 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| OpenRouter | `openrouter/inception/mercury-decide` | 65,536 | $0.02 | $0 | 評估 |
| OpenRouter | `openrouter/inception/mercury-decide:free` | 65,536 | $0 | $0 | 評估 |
| OpenRouter | `openrouter/jaredpalmer/kev-4b` | 8,192 | $0.042 | $0 | 評估 |
| OpenRouter | `openrouter/liquid/d1` | 65,536 | $0.02 | $0 | 評估 |
| OpenRouter | `openrouter/openai/gpt-6-luna-decisions` | 1,050,000 | $0.1 | $0 | 評估 |
| OpenRouter | `openrouter/openai/gpt-6.2-astra` | 1,050,000 | $8 | $40 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| OpenRouter | `openrouter/openai/gpt-6.2-sol` | 1,050,000 | $2 | $10 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| OpenRouter | `openrouter/perplexity/pplx-decider-v1.1-27b` | 262,144 | $0.02 | $0 | 評估 |
| OpenRouter | `openrouter/respan/span-01` | - | $0.02 | $0 | 評估 |
| OpenRouter | `openrouter/respan/span-01-lite` | - | $0 | $0 | 評估 |
| OpenRouter | `openrouter/respan/span-01-lite:free` | - | $0 | $0 | 評估 |
| OpenRouter | `openrouter/togethercomputer/tev1-4b-experimental` | 32,768 | $0.042 | $0 | 評估 |
| OpenRouter | `openrouter/upstage/solar-decide` | 524,288 | $0.05 | $0 | 評估 |
| OpenRouter | `openrouter/upstage/solar-decide-flash` | 524,288 | $0.05 | $0 | 評估 |
| OpenRouter | `openrouter/~typesafe/jev-latest` | 262,144 | $0.042 | $0 | 評估 |
| Perplexity | `perplexity/openai/gpt-6.1-terra` | - | $1 | $5 | Responses |
| Perplexity | `perplexity/openai/gpt-6.2-astra` | - | $8 | $40 | Responses |
| Perplexity | `perplexity/openai/gpt-6.2-sol` | - | $2 | $10 | Responses |
| Perplexity | `perplexity/pplx-decider-flash-v1.3` | - | $0.01 | $0 | 評估 |
| Perplexity | `perplexity/pplx-decider-v1.3` | - | $0.02 | $0 | 評估 |
| Perplexity | `perplexity/pplx-embed-v2-context-0.6b` | - | $0.02 | - | 嵌入 |
| Perplexity | `perplexity/pplx-embed-v2-context-9b` | - | $0.12 | - | 嵌入 |
| ResetData | `resetdata/deepseek/deepseek-v4-flash` | 1,048,576 | $0.07432 | $0.1486 | 對話; 推理; 工具呼叫; 提示詞快取; 結構化輸出 |
| ResetData | `resetdata/google/gemma-4-26b-a4b-it` | 262,144 | $0.06054 | $0.3328 | 對話; 視覺; 工具呼叫; 結構化輸出 |
| ResetData | `resetdata/openai/whisper-large-v3-turbo` | - | - | - | 轉錄; $0.000003 每秒輸入 |
| ResetData | `resetdata/qwen/qwen3-coder-30b-a3b-instruct` | 262,144 | $0.07061 | $0.2723 | 對話; 工具呼叫; 結構化輸出 |
| ResetData | `resetdata/qwen/qwen3.8-27b` | 262,144 | $0.2905 | $2.453 | 對話; 推理; 視覺; 工具呼叫; 結構化輸出 |
| ResetData | `resetdata/zai/glm-5.3` | 524,288 | $1.189 | $3.736 | 對話; 推理; 工具呼叫; 提示詞快取; 結構化輸出 |
| Runway | `runwayml/seedance2_5_flash` | - | - | - | 影片生成; $0.2 每秒輸出 |
| Sarvam | `sarvam/deepseekv4.1-flash-1017` | 1,048,576 | $0.148936 | $0.585106 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/deepseekv4.1-flash-1017-interactive` | 1,048,576 | $0.265957 | $1.117021 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/gemma4` | 262,144 | $0.37234 | $0.957447 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/glm5.3` | 1,048,576 | $1.340426 | $4.148936 | 對話; 推理; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/glm5.3-flash` | 1,048,576 | $0.143617 | $0.478723 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/sarvam-105b` | 128,000 | $0.106383 | $0.265957 | 對話; 推理; 工具呼叫; 提示詞快取; 結構化輸出 |
| Sarvam | `sarvam/sarvam-105b-conversations` | 32,000 | $0.106383 | $0.265957 | 對話; 工具呼叫; 提示詞快取; 結構化輸出 |
| Snowflake | `snowflake/claude-haiku-5-5` | - | $0.1 | $0.5 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-4-5` | - | $5 | $25 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-4-6` | - | $5 | $25 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-4-7` | - | $5 | $25 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-4-8` | - | $5 | $25 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-5` | - | $5 | $25 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-opus-5-5` | - | $4 | $20 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-sonnet-5` | - | $2 | $10 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Snowflake | `snowflake/claude-sonnet-5-5` | - | $2 | $10 | 對話; 視覺; 工具呼叫; 提示詞快取 |
| Together AI | `together_ai/ByteDance-Seed/Seedream-3.0` | - | - | - | 圖片生成; $0.018 每張圖片 |
| Together AI | `together_ai/ByteDance-Seed/Seedream-4.0` | - | - | - | 圖片生成; $0.03 每張圖片 |
| Together AI | `together_ai/ByteDance/Seedream-5.0-lite` | - | - | - | 圖片生成; $0.035 每張圖片 |
| Together AI | `together_ai/Qwen/Qwen-Image` | - | - | - | 圖片生成; $0.0058 每張圖片 |
| Together AI | `together_ai/Qwen/Qwen-Image-2.0` | - | - | - | 圖片生成; $0.035 每張圖片 |
| Together AI | `together_ai/Qwen/Qwen-Image-2.0-Pro` | - | - | - | 圖片生成; $0.075 每張圖片 |
| Together AI | `together_ai/Qwen/Qwen3-TTS-12Hz-1.7B` | - | - | - | 文字轉語音; $0.00002 每字元 |
| Together AI | `together_ai/Qwen/Qwen4-Max` | 1,000,000 | $1.05 | $3.15 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Together AI | `together_ai/RunDiffusion/Juggernaut-pro-flux` | - | - | - | 圖片生成; $0.0049 每張圖片 |
| Together AI | `together_ai/Rundiffusion/Juggernaut-Lightning-Flux` | - | - | - | 圖片生成; $0.0017 每張圖片 |
| Together AI | `together_ai/Wan-AI/Wan2.6-image` | - | - | - | 圖片生成; $0.03 每張圖片 |
| Together AI | `together_ai/black-forest-labs/FLUX.1-kontext-max` | - | - | - | 圖片生成 |
| Together AI | `together_ai/black-forest-labs/FLUX.1-kontext-pro` | - | - | - | 圖片生成 |
| Together AI | `together_ai/black-forest-labs/FLUX.1.1-pro` | - | - | - | 圖片生成 |
| Together AI | `together_ai/black-forest-labs/FLUX.2-dev` | - | - | - | 圖片生成; $0.0154 每張圖片 |
| Together AI | `together_ai/black-forest-labs/FLUX.2-flex` | - | - | - | 圖片生成; $0.03 每張圖片 |
| Together AI | `together_ai/black-forest-labs/FLUX.2-max` | - | - | - | 圖片生成 |
| Together AI | `together_ai/black-forest-labs/FLUX.2-pro` | - | - | - | 圖片生成; $0.03 每張圖片 |
| Together AI | `together_ai/canopylabs/orpheus-3b-0.1-ft` | - | - | - | 文字轉語音; $0.000015 每字元 |
| Together AI | `together_ai/cartesia/sonic` | - | - | - | 文字轉語音; $0.000065 每字元 |
| Together AI | `together_ai/cartesia/sonic-3` | - | - | - | 文字轉語音; $0.000065 每字元 |
| Together AI | `together_ai/google/flash-image-2.5` | - | - | - | 圖片生成; $0.039 每張圖片 |
| Together AI | `together_ai/google/flash-image-3.1` | - | - | - | 圖片生成; $0.04657 每張圖片 |
| Together AI | `together_ai/google/flash-image-3.1-lite` | - | - | - | 圖片生成; $0.069 每張圖片 |
| Together AI | `together_ai/google/gemini-3-pro-image` | - | - | - | 圖片生成; $0.134 每張圖片 |
| Together AI | `together_ai/hexgrad/Kokoro-82M` | - | - | - | 文字轉語音; $0.000004 每字元 |
| Together AI | `together_ai/ideogram/ideogram-3.0` | - | - | - | 圖片生成; $0.06 每張圖片 |
| Together AI | `together_ai/ideogram/ideogram-4.0` | - | - | - | 圖片生成; $0.06 每張圖片 |
| Together AI | `together_ai/nvidia/nemotron-3-asr-streaming-0.6b` | - | - | - | 轉錄; $0.000025 每秒輸入 |
| Together AI | `together_ai/nvidia/nemotron-3.5-asr-streaming-0.6b` | - | - | - | 轉錄; $0.000025 每秒輸入 |
| Together AI | `together_ai/nvidia/parakeet-tdt-0.6b-v3` | - | - | - | 轉錄; $0.000025 每秒輸入 |
| Together AI | `together_ai/openai/gpt-image-1.5` | - | - | - | 圖片生成; $0.034 每張圖片 |
| Together AI | `together_ai/openai/gpt-image-2` | - | - | - | 圖片生成; $0.053 每張圖片 |
| Together AI | `together_ai/openai/whisper-large-v3` | - | - | - | 轉錄; $0.000025 每秒輸入 |
| Together AI | `together_ai/prunaai/p-image-ideogram` | - | - | - | 圖片生成; $0.00225 每張圖片 |
| Together AI | `together_ai/stabilityai/stable-diffusion-xl-base-1.0` | - | - | - | 圖片生成; $0.0019 每張圖片 |
| Together AI | `together_ai/tencent/Hy4` | 1,048,576 | $0.834 | $2.501 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出 |
| Together AI | `together_ai/thinkingmachines/inkling` | 524,288 | $1 | $4.05 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; 音訊輸入 |
| Vertex AI | `vertex_ai/gemini-4-neon` | 1,048,576 | $3 | $15 | 對話; 推理; 視覺; 工具呼叫; 提示詞快取; 結構化輸出; PDF 輸入; 電腦操作; 網頁搜尋; 音訊輸入; 影片輸入 |
| Vertex AI | `vertex_ai/meta/muse-ember-1.0` | 1,048,576 | $0.1 | $0.5 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |
| Vertex AI | `vertex_ai/meta/muse-spark-1.3` | 1,048,576 | $1.25 | $4.25 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |
| Vertex AI | `vertex_ai/meta/muse-wonder-1.0` | 1,048,576 | $4 | $20 | Responses; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |
| Vispark | `vispark/vision-large` | 1,000,000 | $7.37 | $22.11 | 對話; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |
| Vispark | `vispark/vision-medium` | 1,000,000 | $4.21 | $12.63 | 對話; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |
| Vispark | `vispark/vision-small` | 1,000,000 | $1.05 | $3.16 | 對話; 推理; 視覺; 工具呼叫; 結構化輸出; PDF 輸入 |

</details>

### Amazon Bedrock {#amazon-bedrock}

- 新增 Bedrock GPT-6.2 Astra 與 Sol 定價，並修正 `bedrock_mantle/openai.gpt-6.2-*` 透過 Proxy 時失敗的問題 - [PR #52332](https://github.com/BerriAI/litellm/pull/52332)、[PR #52359](https://github.com/BerriAI/litellm/pull/52359)
- 新增缺少的 Bedrock 區域、Mantle 與 Azure Government 定價資料列 - [PR #52458](https://github.com/BerriAI/litellm/pull/52458)
- 新增 GovCloud Mantle Nemotron Nano 12B v2 與 9B v2 的棄用日期 - [PR #52552](https://github.com/BerriAI/litellm/pull/52552)
- 新增源自呼叫者身分的 STS 工作階段標籤與工作階段名稱，讓 CloudTrail 能指出呼叫者 - [PR #52978](https://github.com/BerriAI/litellm/pull/52978)
- 修正原生對話與 `/v1/responses` 呼叫忽略 `aws_bedrock_runtime_endpoint` 的問題 - [PR #50582](https://github.com/BerriAI/litellm/pull/50582)
- 修正當最後一則使用者訊息為空時，Claude 5.x 在 Converse 與 `/v1/responses` 上出現 prefill 400 的問題 - [PR #50701](https://github.com/BerriAI/litellm/pull/50701)
- 修正 Bedrock 嵌入預設值與巢狀物件忽略 `extra_body` 值的問題 - [PR #51710](https://github.com/BerriAI/litellm/pull/51710)
- 修正 Bedrock Converse 上系統與助理訊息中的 `guarded_text` 部分遭到捨棄的問題 - [PR #51776](https://github.com/BerriAI/litellm/pull/51776)
- 修正 `us.` 與 `global.` Bedrock 設定檔上的 Daybreak Blue 與 Red 未記錄支出的問題 - [PR #52122](https://github.com/BerriAI/litellm/pull/52122)
- 修正 `bedrock/<region>/<model>` 在 `/v1/messages` 上忽略區域的問題 - [PR #52136](https://github.com/BerriAI/litellm/pull/52136)
- 修正 Bedrock 直通記錄顯示預留位置提示詞、空白設定與 null 串流旗標的問題 - [PR #52146](https://github.com/BerriAI/litellm/pull/52146)
- 修正 Bedrock `ca.` 推論設定檔捨棄 `reasoning_effort` 且未記錄成本的問題 - [PR #52152](https://github.com/BerriAI/litellm/pull/52152)
- 修正當 `supports_prompt_cache_breakpoint` 為 false 時 Bedrock Claude 提示詞快取關閉的問題，此問題自 v1.106.0 起出現 - [PR #52180](https://github.com/BerriAI/litellm/pull/52180)
- 修正 Bedrock Converse 上的 GPT 結構化輸出未傳送 `text.format.strict` 的問題 - [PR #52419](https://github.com/BerriAI/litellm/pull/52419)
- 修正 Bedrock GPT-6.2 Astra 與 Sol 價格，包括 Mantle Ultrafast 定價 - [PR #52464](https://github.com/BerriAI/litellm/pull/52464)
- 修正 ConverseStream 以預設層級而非實際服務層級計費的問題 - [PR #52565](https://github.com/BerriAI/litellm/pull/52565)
- 修正 GovCloud Mantle Claude 的 token 計數流向商業 `us-east-1` 端點的問題 - [PR #52708](https://github.com/BerriAI/litellm/pull/52708)
- 修正 BM25 工具搜尋工具在 Claude 對話請求上遭到捨棄的問題，讓 Claude 能找到隱藏的工具 - [PR #52959](https://github.com/BerriAI/litellm/pull/52959)
- 修正 Nova 嵌入提示詞 token 與支出，使其遵循 Bedrock 計量的 token 數量 - [PR #53142](https://github.com/BerriAI/litellm/pull/53142)
- 修正 Nova 嵌入成本忽略圖片旁的文字，並將音訊與影片以固定 768 個 token 計費的問題 - [PR #53296](https://github.com/BerriAI/litellm/pull/53296)、[PR #53307](https://github.com/BerriAI/litellm/pull/53307)
- 修正原生 Bedrock 對話在 `drop_params` 下捨棄呼叫者提供的快取檢查點的問題 - [PR #53370](https://github.com/BerriAI/litellm/pull/53370)
- 修正 Bedrock `model_id` 設定檔模型與以 ARN 命名的模型並列時失敗的問題 - [PR #53461](https://github.com/BerriAI/litellm/pull/53461)
- 修正當 AWS 未傳送事件或截斷最後一個事件時，SageMaker 與 Bedrock 代理程式串流回傳空的 200 的問題 - [PR #53482](https://github.com/BerriAI/litellm/pull/53482)
- 修正 Converse 上 Bedrock Mistral Large 3 與 Ministral 3 的 `tool_choice` 回傳 400 的問題 - [PR #53589](https://github.com/BerriAI/litellm/pull/53589)
- 修正無 AWS 憑證時 Bedrock token 計數回傳 500 而非 401 的問題 - [PR #53593](https://github.com/BerriAI/litellm/pull/53593)
- 修正 Bedrock 計算 token 直通的 400 與 429 以 ERROR 而非警告記錄的問題 - [PR #53595](https://github.com/BerriAI/litellm/pull/53595)
- 將 Bedrock Mantle 上 Claude 的 `/v1/messages` 改由 Rust 閘道提供服務 - [PR #52328](https://github.com/BerriAI/litellm/pull/52328)
- 將 `bedrock/mantle/` GovCloud 呼叫改以 GovCloud 費率計費，記錄的支出因而增加約 20% - [PR #52864](https://github.com/BerriAI/litellm/pull/52864)
- 將 GovCloud Claude 模型改為對 `response_format` JSON 結構描述使用 Bedrock 原生結構化輸出 - [PR #53175](https://github.com/BerriAI/litellm/pull/53175)

### Anthropic {#anthropic}

- 新增將 `/v1/messages` 上的 `diagnostics` 轉發至 Anthropic - [PR #52969](https://github.com/BerriAI/litellm/pull/52969)
- 修正 400 `extra_body: Extra inputs are not permitted` 錯誤，改在最上層傳送 `extra_body` 欄位 - [PR #48373](https://github.com/BerriAI/litellm/pull/48373)
- 修正當 `modify_params` 開啟時，工具呼叫後續回合捨棄適應性思考的問題 - [PR #52615](https://github.com/BerriAI/litellm/pull/52615)
- 修正執行緒拒絕遺失錯誤碼並觸發部署冷卻的問題 - [PR #53292](https://github.com/BerriAI/litellm/pull/53292)
- 修正當 `data:` 行不是 JSON 物件時，Anthropic 串流在對話、回應與 `/v1/messages` 上失敗的問題 - [PR #53393](https://github.com/BerriAI/litellm/pull/53393)
- 修正 `/v1/messages` 在 `anthropic-version: 2026-10-21` 下於 `temperature`、`top_p` 與 `top_k` 上失敗的問題 - [PR #53407](https://github.com/BerriAI/litellm/pull/53407)
- 修正當 Proxy 加入其 retrieve 工具時，串流 `/v1/messages` 在回合結束前只傳送 ping 的問題 - [PR #53658](https://github.com/BerriAI/litellm/pull/53658)
- 將座位額度涵蓋的 Claude 訂閱 OAuth 用量改為記錄 $0，超額部分以 API 費率記錄 - [PR #52901](https://github.com/BerriAI/litellm/pull/52901)

### Azure {#azure}

- 新增 `azure/us-gov/` 上 gpt-5.6、gpt-4.1、gpt-4o 與 ada-002 的定價 - [PR #52135](https://github.com/BerriAI/litellm/pull/52135)
- 新增 Azure `gpt-6.2-astra`、`gpt-6.2-sol` 與 `azure_ai/Microsoft-Decision-1.1` 的定價 - [PR #52293](https://github.com/BerriAI/litellm/pull/52293)
- 新增 `/v1/live/sessions` 上的 `azure/gpt-live-1` 工作階段 - [PR #53238](https://github.com/BerriAI/litellm/pull/53238)
- 修正直通 `DELETE /azure/openai/v1/responses/{id}` 在未附主體傳送時回傳 400 的問題 - [PR #50833](https://github.com/BerriAI/litellm/pull/50833)
- 修正 Azure Responses 模型在重播時遺失 `phase`，且串流文字差異缺少它的問題 - [PR #51059](https://github.com/BerriAI/litellm/pull/51059)
- 修正 Azure Document Intelligence OCR 忽略 `extra_body` 中 `outputContentFormat` 與 `pages` 等查詢選項的問題 - [PR #51102](https://github.com/BerriAI/litellm/pull/51102)
- 修正 Foundry 專案 URL 上的對話 400 與 401，以及 `/openai/v1` 基底上的 404 問題 - [PR #51144](https://github.com/BerriAI/litellm/pull/51144)
- 修正 Azure AI DeepSeek V4 Flash 與 Pro 模型拒絕 `reasoning_effort` 的問題 - [PR #51775](https://github.com/BerriAI/litellm/pull/51775)
- 修正快取的 Azure 與 base64 嵌入用戶端遭逐出時工作階段未關閉的問題 - [PR #52266](https://github.com/BerriAI/litellm/pull/52266)
- 修正透過原生呼叫 Responses 解決 Foundry 模型路由器上 Compact 的 500 問題 - [PR #52474](https://github.com/BerriAI/litellm/pull/52474)
- 修正 Azure AI Foundry GPT-5 Chat 收到 `max_tokens` 而非 `max_completion_tokens` 的問題 - [PR #52680](https://github.com/BerriAI/litellm/pull/52680)
- 修正改用 v1 路徑解決 Azure OpenAI 資源 URL 上 `azure_ai/` 對話與嵌入的 404 問題 - [PR #52759](https://github.com/BerriAI/litellm/pull/52759)
- 修正 Azure 橋接串流回傳 `model` 為 null 的區塊的問題 - [PR #53126](https://github.com/BerriAI/litellm/pull/53126)
- 修正混合 Azure 群組上的對話呼叫落到僅支援批次的部署並得到 400 的問題 - [PR #53454](https://github.com/BerriAI/litellm/pull/53454)
- 將 `azure/gpt-image-1.5` 的退役日期改為 2027-06-16，並為 `azure_ai/Codestral-2501` 設定後繼者 - [PR #52699](https://github.com/BerriAI/litellm/pull/52699)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 新增 Vertex AI 上的 Meta Muse 模型，並以原生 Responses 路由 - [PR #50768](https://github.com/BerriAI/litellm/pull/50768)
- 新增 `gemini/gemini-4-neon` 與 `vertex_ai/gemini-4-neon` 的定價 - [PR #52640](https://github.com/BerriAI/litellm/pull/52640)、[PR #52648](https://github.com/BerriAI/litellm/pull/52648)
- 新增 Gemini 嵌入的明確文字輸入，並讓本機媒體錯誤回傳 400，而非重試的 500 - [PR #53135](https://github.com/BerriAI/litellm/pull/53135)
- 修正 Vertex Gemini 對每個 `service_tier` 值都回傳 400 的問題 - [PR #34959](https://github.com/BerriAI/litellm/pull/34959)
- 修正 Gemini Embedding 2 批次計費，讓影片等媒體輸入不再以 $0 計費 - [PR #49682](https://github.com/BerriAI/litellm/pull/49682)
- 修正當過去的工具呼叫具有 null 或遭截斷的引數時 Gemini 請求失敗的問題 - [PR #50020](https://github.com/BerriAI/litellm/pull/50020)
- 修正 Gemini 圖片回應在 `message.images` 與 `/v1/responses` 中回傳思考草稿圖片的問題 - [PR #50709](https://github.com/BerriAI/litellm/pull/50709)
- 修正 `generateContent` 上 snake_case 的 `generation_config` 鍵遭到捨棄的問題 - [PR #51139](https://github.com/BerriAI/litellm/pull/51139)
- 修正 Vertex AI 批次檔案中一列 `json_schema` 導致其他每列失敗的問題，此問題自 v1.81.3 起出現 - [PR #51790](https://github.com/BerriAI/litellm/pull/51790)
- 修正 `gemini-4-hydrogen` 上 `reasoning_effort: "xhigh"` 的 400 問題 - [PR #52060](https://github.com/BerriAI/litellm/pull/52060)
- 修正無圖片的 `gemini/` 圖片編輯回傳 500 的問題，現在回傳 400 - [PR #52087](https://github.com/BerriAI/litellm/pull/52087)
- 修正當 `n` 大於 1 時 Gemini 圖片生成與編輯失敗，以及 Vertex AI 編輯拒絕 `n` 的問題 - [PR #52103](https://github.com/BerriAI/litellm/pull/52103)
- 修正當用戶端清除工具呼叫 id 中的思考簽章時出現 Gemini 400 錯誤的問題 - [PR #52207](https://github.com/BerriAI/litellm/pull/52207)
- 修正非串流 Gemini `content_filter` 選項捨棄 Google 封鎖原因的問題 - [PR #52208](https://github.com/BerriAI/litellm/pull/52208)
- 修正名稱中不含 `gemini` 的 Proxy 模型遭到剝除 Gemini 思考簽章的問題 - [PR #52212](https://github.com/BerriAI/litellm/pull/52212)
- 修正串流 Gemini 回應捨棄 Google 完成原因的問題，現在位於最後一個區塊的 `provider_specific_fields` 中 - [PR #52242](https://github.com/BerriAI/litellm/pull/52242)
- 修正當 `drop_params` 開啟時，Gemini 圖片模型因不支援的思考層級與 logprobs 回傳 400 的問題 - [PR #52514](https://github.com/BerriAI/litellm/pull/52514)
- 修正 Gemini 與 Vertex 圖片生成上快取的輸入 token 以全額計費的問題 - [PR #52572](https://github.com/BerriAI/litellm/pull/52572)
- 修正 `drop_params` 未在拒絕 `logprobs` 的 Gemini 模型上捨棄它的問題 - [PR #52700](https://github.com/BerriAI/litellm/pull/52700)
- 修正非串流 Gemini 內容篩選回應中思考 token 未計入 `completion_tokens` 與成本的問題 - [PR #52930](https://github.com/BerriAI/litellm/pull/52930)
- 修正 `/v1/responses` 上跨助理回合拆分的 Gemini 工具呼叫出現 500 的問題 - [PR #52960](https://github.com/BerriAI/litellm/pull/52960)
- 修正百分比編碼的 Gemini 檔案 id 在存取檢查與 Gemini 請求中解析不一致的問題 - [PR #53004](https://github.com/BerriAI/litellm/pull/53004)
- 修正 Gemini 串流在完成原因之前中斷時以正常 `stop` 而非錯誤結束的問題 - [PR #53187](https://github.com/BerriAI/litellm/pull/53187)
- 修正格式錯誤的完成原因導致 Gemini 回傳空白回應的問題，現在會失敗以便執行重試與備援 - [PR #53231](https://github.com/BerriAI/litellm/pull/53231)
- 修正 Gemini 2.x 捨棄引數相同的不同平行工具呼叫的問題 - [PR #53233](https://github.com/BerriAI/litellm/pull/53233)
- 修正零預算金鑰在未將模型納入 URL 的 Google `generateContent` 路由上得到 200 的問題 - [PR #53404](https://github.com/BerriAI/litellm/pull/53404)
- 修正 Gemini 與 Vertex AI 靜默捨棄 `video_url` 內容部分的問題 - [PR #53406](https://github.com/BerriAI/litellm/pull/53406)
- 修正小預算金鑰重疊的 Gemini 原生 `generateContent` 呼叫出現 422 的問題 - [PR #53412](https://github.com/BerriAI/litellm/pull/53412)
- 修正 Gemini 工具與回應結構描述捨棄 `const` 值的問題 - [PR #53413](https://github.com/BerriAI/litellm/pull/53413)
- 修正 Gemini 3+ 在函式工具旁捨棄網頁搜尋，且未回報 `web_search_call` 項目的問題 - [PR #53423](https://github.com/BerriAI/litellm/pull/53423)
- 修正 Vertex 圖片編輯每回合重繪新圖片，並在第三回合失敗並回傳 400 的問題 - [PR #53435](https://github.com/BerriAI/litellm/pull/53435)
- 修正 Vertex 上 `n` 大於 1 且使用圖片 `modalities` 時錯誤訊息不明確的問題，現在會回傳明確的 400 - [PR #53598](https://github.com/BerriAI/litellm/pull/53598)
- 修正當系統訊息出現在對話中間時，Gemini 提示詞快取永遠未命中的問題 - [PR #53623](https://github.com/BerriAI/litellm/pull/53623)

### OpenAI {#openai}

- 新增 `omni-moderation-csam-latest` 至 `/v1/moderations` 的成本對應表 - [PR #52047](https://github.com/BerriAI/litellm/pull/52047)
- 新增 OpenAI `gpt-6.2-astra`、`gpt-6.2-sol` 與 `gpt-6.2-astra-law` 的定價 - [PR #52316](https://github.com/BerriAI/litellm/pull/52316)
- 修正 `prompt_cache_key`、`prompt_cache_options` 與 `12h` 快取 ttl 遭拒絕或未轉發至 OpenAI 的問題 - [PR #51457](https://github.com/BerriAI/litellm/pull/51457)
- 修正 `gpt-4o-mini-tts` 支出缺少 OpenAI 計費的音訊輸出 token 的問題 - [PR #52317](https://github.com/BerriAI/litellm/pull/52317)
- 修正圖片回應上 `svg_usage` 中的 SVG 製作 token 未計費的問題 - [PR #52571](https://github.com/BerriAI/litellm/pull/52571)
- 修正 `chatgpt/gpt-5.6-sol`、`-terra` 與 `-luna` 的 `max_input_tokens` 為 922000 - [PR #52614](https://github.com/BerriAI/litellm/pull/52614) {/* keep-model-ids */}
- 修正當 `truncation` 為 `auto` 時，傳送至 OpenAI 模型的極長系統提示詞回傳 400 的問題 - [PR #52964](https://github.com/BerriAI/litellm/pull/52964)
- 修正省略 `Authorization` 標頭時對話與嵌入請求失敗的問題，此問題自 v1.108.1 起出現 - [PR #53132](https://github.com/BerriAI/litellm/pull/53132)
- 修正 OpenAI 相容後端錯誤捨棄 `error.param`，並將整個主體作為 `error.message` 回傳的問題 - [PR #53217](https://github.com/BerriAI/litellm/pull/53217)
- 修正 O 系列 Responses 請求儘管設有 `drop_params` 仍傳送不支援的 `temperature` 的問題 - [PR #53234](https://github.com/BerriAI/litellm/pull/53234)
- 修正 vLLM 錯誤將 `error.type` 以 `BadRequestError` 而非提供者的錯誤類型轉發的問題 - [PR #54031](https://github.com/BerriAI/litellm/pull/54031)

### 其他提供者 {#other-providers}

- 新增 Moonshot Kimi K3 與 Together AI Inkling 模型支援 - [PR #33922](https://github.com/BerriAI/litellm/pull/33922)
- 新增 Vispark 提供者，包含 Vision Small、Medium 與 Large 模型 - [PR #41192](https://github.com/BerriAI/litellm/pull/41192)
- 新增 Sarvam Token Factory 模型、定價，以及 `sarvam/*` 的 `reasoning_effort` 支援 - [PR #49792](https://github.com/BerriAI/litellm/pull/49792)
- 新增透過所選連線在 Add Model 中探索 NVIDIA NIM 模型的功能，並更新內附目錄 - [PR #50439](https://github.com/BerriAI/litellm/pull/50439)
- 新增 ResetData 提供者，並停止將 `OPENAI_API_KEY` 傳送至無金鑰的 JSON 設定提供者 - [PR #50819](https://github.com/BerriAI/litellm/pull/50819)
- 在 Sarvam 對話請求上新增 LiteLLM `User-Agent` - [PR #52012](https://github.com/BerriAI/litellm/pull/52012)
- 新增 DashScope `qwen4-max`，以及 ChatGPT GPT-5.6 的 `max` 推理強度 - [PR #52097](https://github.com/BerriAI/litellm/pull/52097)
- 為 2026-11-16 退役的 GitHub Copilot 模型新增棄用來源與後繼模型 - [PR #52160](https://github.com/BerriAI/litellm/pull/52160)
- 新增 `github_copilot/` MAI Code 2、MAI Code 2 Flash、GPT-6.2 Astra 與 GPT-6.2 Sol 的成本追蹤 - [PR #52338](https://github.com/BerriAI/litellm/pull/52338)、[PR #52395](https://github.com/BerriAI/litellm/pull/52395)
- 為使用自訂 `GITHUB_COPILOT_CLIENT_ID` 的 GitHub Copilot 新增自動 `copilot-integration-id` 標頭 - [PR #52386](https://github.com/BerriAI/litellm/pull/52386)
- 新增 `together_ai/Qwen/Qwen4-Max` 定價，讓支出得以追蹤 - [PR #52487](https://github.com/BerriAI/litellm/pull/52487)
- 新增 Gnani Prisma v2.5 與 v3.0 REST 轉錄支援 - [PR #52520](https://github.com/BerriAI/litellm/pull/52520)
- 新增 Databricks GPT-6.2 Astra 與 Sol Unity Gateway 模型至成本對應表 - [PR #52635](https://github.com/BerriAI/litellm/pull/52635)
- 新增 Cohere 免費層級 Command A Reasoning、Translate 與 Vision 的零定價 - [PR #52687](https://github.com/BerriAI/litellm/pull/52687)
- 新增 `github_copilot/gemini-4-neon` 至模型成本對應表 - [PR #52704](https://github.com/BerriAI/litellm/pull/52704)
- 新增 `fal_ai` Iris-Z 深度估計定價，讓呼叫不再以 $0 追蹤 - [PR #52715](https://github.com/BerriAI/litellm/pull/52715)
- 新增 Baseten `baseten-bison-latest` 與 `baseten-groundhog-latest` 決策模型 - [PR #53165](https://github.com/BerriAI/litellm/pull/53165)
- 新增 Runway `seedance2_5_flash` 模型定價 - [PR #53166](https://github.com/BerriAI/litellm/pull/53166)
- 新增 xAI `grok-build-0.1` 的 2026-11-19 終止支援日期 - [PR #53167](https://github.com/BerriAI/litellm/pull/53167)
- 新增 Databricks `gpt-5` 與 `gpt-5-mini` 的退役日期 - [PR #53168](https://github.com/BerriAI/litellm/pull/53168)
- 以已公佈的僅限美國費率新增 Fireworks `kimi-k3p1-pro-us` - [PR #53377](https://github.com/BerriAI/litellm/pull/53377)
- 新增 Perplexity Orchestrator 提供者，包含 `perplexity_orchestrator/` 模型與成本追蹤 - [PR #53583](https://github.com/BerriAI/litellm/pull/53583)
- 修正 `sap/` 對話與嵌入呼叫每次呼叫都取得新 OAuth 權杖的問題 - [PR #49260](https://github.com/BerriAI/litellm/pull/49260)
- 修正 Cohere v2 對話忽略 `tool_choice`，並對 `reasoning_effort` 與 `json_schema` 回傳 400 的問題 - [PR #50834](https://github.com/BerriAI/litellm/pull/50834)
- 修正 GitHub Copilot 模型在使用金鑰參照與空白或僅含空白字元的儲存金鑰時回傳 400 的問題 - [PR #52032](https://github.com/BerriAI/litellm/pull/52032)
- 修正 8 秒 PixVerse 特效、轉場與延伸片段的 $0 支出與遭拒絕的 `/fal_ai` 請求問題 - [PR #52107](https://github.com/BerriAI/litellm/pull/52107)
- 修正 OpenCode Go 對話請求捨棄 `reasoning_effort` 的問題 - [PR #52156](https://github.com/BerriAI/litellm/pull/52156)
- 修正 Baseten Kimi K3.1 Pro 過時的輸入 token 上限 - [PR #52158](https://github.com/BerriAI/litellm/pull/52158)
- 修正 Databricks Claude Opus 5.5 上 `/v1/messages` 對話中間的系統提醒變成使用者回合的問題 - [PR #52214](https://github.com/BerriAI/litellm/pull/52214)
- 修正 Together AI Kimi-K3.1-Pro 將 `reasoning_effort: max` 以 `high` 傳送至上游的問題 - [PR #52294](https://github.com/BerriAI/litellm/pull/52294)
- 修正 DashScope 1 小時快取寫入以 5 分鐘費率計費的問題 - [PR #52331](https://github.com/BerriAI/litellm/pull/52331)
- 修正 `dashscope/qwen4-max` 錯誤的快取讀取與寫入成本 - [PR #52334](https://github.com/BerriAI/litellm/pull/52334)
- 修正 GitHub Copilot 失敗全都顯示相同的「Connect GitHub Copilot」訊息而非真正原因的問題 - [PR #52352](https://github.com/BerriAI/litellm/pull/52352)
- 修正無 `service_tier` 的 Groq 回應在對話、`/v1/messages` 與 Responses 橋接上失敗的問題 - [PR #52431](https://github.com/BerriAI/litellm/pull/52431)
- 修正當回應沒有 `prompt_eval_count` 時 Ollama 嵌入失敗並回傳 400 的問題 - [PR #52432](https://github.com/BerriAI/litellm/pull/52432)
- 修正自動選擇進階深度的 Tavily 搜尋以基本方案計價的問題 - [PR #52564](https://github.com/BerriAI/litellm/pull/52564)
- 修正 Groq Whisper 轉錄未回傳成本的問題 - [PR #52570](https://github.com/BerriAI/litellm/pull/52570)
- 修正 `voyage/` 嵌入忽略 `VOYAGE_API_BASE` 的問題 - [PR #52645](https://github.com/BerriAI/litellm/pull/52645)
- 修正透過 `chatgpt` 提供者使用 `gpt-5.6-*` 的 Codex CLI 總是得到 400 的問題 - [PR #52731](https://github.com/BerriAI/litellm/pull/52731)
- 修正當 `reasoning_content` 為清單時 SAP Gemini 3.x 回應遭到拒絕的問題 - [PR #52741](https://github.com/BerriAI/litellm/pull/52741)
- 修正 Perplexity 圖片嵌入以文字 token 費率計費的問題 - [PR #53125](https://github.com/BerriAI/litellm/pull/53125)
- 修正 Vertex AI 與 Bedrock 上的 Mistral 對工具呼叫 id 回傳 400 的問題 - [PR #53416](https://github.com/BerriAI/litellm/pull/53416)
- 修正 OCI 串流失敗並回傳 500 `cannot use a decompressobj multiple times` 的問題 - [PR #53439](https://github.com/BerriAI/litellm/pull/53439)
- 修正 OpenAI 相容提供者上非同步串流忽略 `stream_timeout`，且逾時回傳 500 而非 408 的問題 - [PR #53442](https://github.com/BerriAI/litellm/pull/53442)
- 將 `together_ai/Qwen/Qwen4-Max` 定價改為 Together 計費至 2026-11-23 的促銷費率 - [PR #52814](https://github.com/BerriAI/litellm/pull/52814)
- 將 Fireworks `inkling` 的棄用日期改為 2026-11-20 - [PR #53303](https://github.com/BerriAI/litellm/pull/53303)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 修正已取消的輪詢回應稍後完成，且模型呼叫繼續計費的問題 - [PR #49384](https://github.com/BerriAI/litellm/pull/49384)
- 修正遭拒絕的 Responses WebSocket 回合每個 socket 只記錄一列失敗的問題 - [PR #50731](https://github.com/BerriAI/litellm/pull/50731)
- 修正 `GET /v1/responses/{id}/input_items` 忽略 `limit`、`order`、`after`、`before` 與 `include` 的問題 - [PR #51259](https://github.com/BerriAI/litellm/pull/51259)
- 修正當模型只在 done 事件中傳送串流工具呼叫時，其引數為空的問題 - [PR #52069](https://github.com/BerriAI/litellm/pull/52069)
- 修正串流 `/v1/responses` 請求完成後，記憶體持續保留至完整垃圾回收的問題 - [PR #52215](https://github.com/BerriAI/litellm/pull/52215)
- 修正呼叫者小寫的 `authorization` 標頭與已設定的金鑰一併傳送至上游，導致 401 的問題 - [PR #52259](https://github.com/BerriAI/litellm/pull/52259)
- 修正遭截斷的 Responses 串流以 `response.completed` 而非未完成狀態結束的問題 - [PR #52489](https://github.com/BerriAI/litellm/pull/52489)
- 修正已儲存的 Responses 鏈結對系統提示詞重複計費的問題 - [PR #52694](https://github.com/BerriAI/litellm/pull/52694)
- 修正 Claude Code 計費中繼資料變更傳送至 Responses API 的提示詞，並破壞提示詞快取重用的問題 - [PR #52732](https://github.com/BerriAI/litellm/pull/52732)
- 修正 websocket 錯誤與防護欄封鎖訊框未攜帶 HTTP 狀態，導致 Codex 懸置至逾時的問題 - [PR #52874](https://github.com/BerriAI/litellm/pull/52874)、[PR #52942](https://github.com/BerriAI/litellm/pull/52942)
- 修正 Responses 工具結果遺失在 Anthropic 路由上載入延遲工具所需的參照的問題 - [PR #52977](https://github.com/BerriAI/litellm/pull/52977)
- 修正 Responses WebSocket 在 `http://` `api_base` 上以代碼 1011 關閉的問題 - [PR #53240](https://github.com/BerriAI/litellm/pull/53240)
- 修正 Codex `compaction_trigger` 未為透過 `/v1/responses` 使用 Bedrock 的 Claude 回傳壓縮項目的問題 - [PR #53266](https://github.com/BerriAI/litellm/pull/53266)
- 修正 Claude 上遭切斷的 `/v1/responses` 串流以估計值計費，且缺少 499 標記或支出資料列的問題 - [PR #53394](https://github.com/BerriAI/litellm/pull/53394)
- 修正 Codex 透過 `ws /v1/responses` 在無原生 WebSocket 的提供者上，於首次工具呼叫後失敗的問題 - [PR #53410](https://github.com/BerriAI/litellm/pull/53410)
- 將對話完成與 Messages 請求上的 `previous_response_id` 改為回傳 400 而非 200 - [PR #53038](https://github.com/BerriAI/litellm/pull/53038)

### Chat Completions {#chat-completions}

- 修正自訂提供者串流在缺少 `is_finished` 等欄位的區塊上崩潰的問題 - [PR #43501](https://github.com/BerriAI/litellm/pull/43501)
- 修正 LiteLLM 內部 MCP 與 `fake_stream` 參數被傳送至提供者請求主體的問題 - [PR #46083](https://github.com/BerriAI/litellm/pull/46083)
- 修正當 `extra_headers` 不是物件時回傳 500 的問題，現在回傳指明 `extra_headers` 的 400 - [PR #50581](https://github.com/BerriAI/litellm/pull/50581)
- 修正自訂提示詞管理員的系統訊息在非同步呼叫上傳送兩次、使用備援時傳送三次的問題 - [PR #51836](https://github.com/BerriAI/litellm/pull/51836)
- 修正 Gateway 對話完成在 Bedrock 與 Anthropic 上對 `max_tokens`、`top_p` 與 `stop` 回傳 501 的問題 - [PR #52211](https://github.com/BerriAI/litellm/pull/52211)
- 修正歷程中串連的工具呼叫引數在 Anthropic 與 Bedrock 上失敗的問題 - [PR #52216](https://github.com/BerriAI/litellm/pull/52216)
- 修正失敗的 llama-3 請求在回傳錯誤前，等待 tokenizer 下載約 23 秒的問題 - [PR #52232](https://github.com/BerriAI/litellm/pull/52232)
- 修正以逗號分隔的 `model` 搭配 `stream=true` 回傳 500 的問題，現在會在呼叫任何提供者前回傳 400 - [PR #52264](https://github.com/BerriAI/litellm/pull/52264)
- 修正路徑模型路由上的非串流對話回應回傳提供者模型名稱而非別名的問題 - [PR #53192](https://github.com/BerriAI/litellm/pull/53192)
- 修正完成路由捨棄個別的連線、寫入與連線池逾時的問題 - [PR #53391](https://github.com/BerriAI/litellm/pull/53391)
- 修正 `n` 大於 1 的串流對話只將 `delta.role` 給予一個選項的問題 - [PR #53582](https://github.com/BerriAI/litellm/pull/53582)
- 將 Responses、Messages 與 Completions 上對文字模型的音訊輸出請求改為在無 `drop_params` 時回傳 400 - [PR #49960](https://github.com/BerriAI/litellm/pull/49960)
- 將 OpenAI 風格提供者的上游 403 改為 `PermissionDeniedError`，並停止重試 - [PR #52179](https://github.com/BerriAI/litellm/pull/52179)

### Anthropic Messages API {#anthropic-messages-api}

- 修正 Rust 閘道對以 `X-Api-Key` 傳送金鑰的 Anthropic SDK 用戶端回傳 401 的問題 - [PR #49410](https://github.com/BerriAI/litellm/pull/49410)
- 修正用戶端提早關閉 `/v1/messages` 串流後，OpenAI 串流仍繼續執行的問題 - [PR #51274](https://github.com/BerriAI/litellm/pull/51274)
- 修正 `/v1/messages` 思考區塊缺少 `signature`，以及橋接的 `openai/` 回應回傳空 `content` 的問題 - [PR #52116](https://github.com/BerriAI/litellm/pull/52116)
- 修正傳送遭捨棄的接續內容時，傳送至 GPT-6.2 的無狀態 Messages 請求缺少提示詞快取的問題 - [PR #52743](https://github.com/BerriAI/litellm/pull/52743)
- 修正當引數只在最後才抵達時，串流 `/v1/messages` 呼叫 OpenAI 模型的工具輸入為空的問題 - [PR #53306](https://github.com/BerriAI/litellm/pull/53306)
- 將 Vertex AI 上 Claude 的 `/v1/messages` 改由 Rust 閘道提供服務 - [PR #52314](https://github.com/BerriAI/litellm/pull/52314)
- 將 AWS 上 Claude Platform 的 `/v1/messages` 改由 Rust 閘道提供服務，並修正其計費為零的問題 - [PR #52681](https://github.com/BerriAI/litellm/pull/52681)

### 即時 {#realtime}

- 新增 Vertex AI `/v1/realtime` 上的 Gemini Live Avatar 支援 - [PR #53270](https://github.com/BerriAI/litellm/pull/53270)
- 新增透過 WebRTC 使用 `gpt-live-1` 並支援側邊通道附加，以及即時 WebRTC 通話計費 - [PR #53282](https://github.com/BerriAI/litellm/pull/53282)、[PR #53548](https://github.com/BerriAI/litellm/pull/53548)
- 修正未附 `intent` 的按住說話轉錄在逐字稿防護欄下被強制使用伺服器端 VAD 的問題 - [PR #50594](https://github.com/BerriAI/litellm/pull/50594)
- 修正即時 WebSocket 忽略團隊的模型別名並選擇其他部署的問題 - [PR #52124](https://github.com/BerriAI/litellm/pull/52124)
- 修正 Gemini 與 Vertex Live 插話以完成而非已取消的 `response.done` 結束的問題 - [PR #52596](https://github.com/BerriAI/litellm/pull/52596)

### 圖片、音訊與嵌入 {#images-audio-and-embeddings}

- 新增 `/v1/audio/speech` 上的 Gradium 文字轉語音 - [PR #46427](https://github.com/BerriAI/litellm/pull/46427)
- 修正自訂圖片處理常式未收到 `n`、`size`、`quality`、`response_format`、`user` 與 `mask` 的問題 - [PR #52051](https://github.com/BerriAI/litellm/pull/52051)
- 修正 `additional_drop_params` 忽略 `input_type` 等提供者專屬嵌入參數的問題 - [PR #52098](https://github.com/BerriAI/litellm/pull/52098)
- 修正以 tuple 傳遞或含有非字串項目時，圖片生成與編輯上 `additional_drop_params` 遭到忽略的問題 - [PR #52390](https://github.com/BerriAI/litellm/pull/52390)
- 修正自訂嵌入 HTTP 用戶端遺失上游錯誤狀態的問題 - [PR #52904](https://github.com/BerriAI/litellm/pull/52904)
- 修正 `text`、`srt` 與 `vtt` 轉錄及 Groq 記錄的用量為空的問題，現在會記錄片段長度 - [PR #53256](https://github.com/BerriAI/litellm/pull/53256)
- 將 `/v1/audio/speech` 改為隨到隨串流音訊，並為 `stream: true` 記錄支出 - [PR #46222](https://github.com/BerriAI/litellm/pull/46222)

### 批次與檔案 {#batches-and-files}

- 修正 `gpt-*` 萬用字元金鑰在檔案、批次、RAG 與向量儲存檔案上使用 Proxy 自身金鑰的問題，此問題自 v1.96.0 起出現 - [PR #49744](https://github.com/BerriAI/litellm/pull/49744)
- 修正當模型路由的 JSONL 上傳包含模型別名資料列時批次失敗的問題 - [PR #51843](https://github.com/BerriAI/litellm/pull/51843)
- 修正 Vertex 與 Bedrock 批次將輸入 token 計為 0，導致 `model_batch_enqueued_token_limit` 未執行的問題 - [PR #53257](https://github.com/BerriAI/litellm/pull/53257)

### 向量儲存 {#vector-stores}

- 新增統一向量儲存搜尋的 YAML 設定備援 - [PR #52093](https://github.com/BerriAI/litellm/pull/52093)
- 新增原生向量儲存搜尋直通容錯移轉至儲存區設定的 `fallbacks` - [PR #52856](https://github.com/BerriAI/litellm/pull/52856)

### 計算 token {#count-tokens}

- 修正自訂名稱的部署在選擇 tokenizer 時忽略 `base_model` 的問題 - [PR #50734](https://github.com/BerriAI/litellm/pull/50734)
- 修正 Rust tokenizer 在孤立代理字元與超出範圍的 token id 上出錯的問題，以符合 tiktoken - [PR #51720](https://github.com/BerriAI/litellm/pull/51720)
- 修正非 xAI 主機上的 grok-4.3 與 Azure grok-4-1-fast-non-reasoning 的 token 計數 - [PR #53418](https://github.com/BerriAI/litellm/pull/53418)
- 修正 token 計數路由在選擇部署時忽略金鑰的團隊、標籤、別名與 `router_settings` 的問題 - [PR #53425](https://github.com/BerriAI/litellm/pull/53425)

## 管理端點／UI {#management-endpoints--ui}

### 管理介面 {#admin-ui}

- 在管理介面語言選單中新增簡體中文，並新增 4,243 條翻譯字串 - [PR #48257](https://github.com/BerriAI/litellm/pull/48257)、[PR #52990](https://github.com/BerriAI/litellm/pull/52990)
- 新增目前頁面上虛擬金鑰的批次操作 - [PR #52138](https://github.com/BerriAI/litellm/pull/52138)
- 為警示新增電子郵件標籤、批次清除與可編輯的閾值 - [PR #52139](https://github.com/BerriAI/litellm/pull/52139)
- 新增客戶入口網站預算群組、用量頁面上的依應用程式預算，以及客戶的 TPM 與 RPM 限制 - [PR #52411](https://github.com/BerriAI/litellm/pull/52411)、[PR #52477](https://github.com/BerriAI/litellm/pull/52477)、[PR #52493](https://github.com/BerriAI/litellm/pull/52493)、[PR #52608](https://github.com/BerriAI/litellm/pull/52608)
- 新增技能下載歷程的 CSV 匯出 - [PR #52569](https://github.com/BerriAI/litellm/pull/52569)
- 在客戶入口網站新增 token 用量與快取成本明細 - [PR #52601](https://github.com/BerriAI/litellm/pull/52601)
- 透過物件權限新增客戶管理的應用程式範圍讀取權限，未獲應用程式授權時隱藏 - [PR #52781](https://github.com/BerriAI/litellm/pull/52781)
- 新增將整體應用程式預算連結至共用預算預設值的功能 - [PR #52946](https://github.com/BerriAI/litellm/pull/52946)
- 在團隊設定中新增自訂團隊中繼資料的唯讀檢視 - [PR #53459](https://github.com/BerriAI/litellm/pull/53459)
- 在 `config.yaml` 控制成本利潤時，於成本追蹤設定中新增提示 - [PR #53475](https://github.com/BerriAI/litellm/pull/53475)
- 在請求記錄頁面新增 CSV 匯出 - [PR #53501](https://github.com/BerriAI/litellm/pull/53501)
- 修正管理介面按鈕與 Aria Agent 在純 HTTP 開啟時失敗的問題 - [PR #52129](https://github.com/BerriAI/litellm/pull/52129)
- 修正 Aria Agent 日期工具在 DeepSeek 模型群組上失敗並回傳 400 的問題 - [PR #52189](https://github.com/BerriAI/litellm/pull/52189)
- 修正自動路由器設定無法辨識 Bedrock `in.` 與 `ca.` 推論設定檔的問題 - [PR #52574](https://github.com/BerriAI/litellm/pull/52574)
- 修正客戶管理中暫時性預算增加取代永久自訂上限的問題 - [PR #52787](https://github.com/BerriAI/litellm/pull/52787)
- 修正環境憑證登入警告的文件連結導向 Quick Start 的問題 - [PR #52788](https://github.com/BerriAI/litellm/pull/52788)
- 修正 Add Fallbacks 按鈕下方缺少間距的問題 - [PR #52793](https://github.com/BerriAI/litellm/pull/52793)
- 修正 AI Hub 對透過 `bedrock/*` 等萬用字元項目發佈的模型顯示 Unknown 健康狀態的問題 - [PR #52875](https://github.com/BerriAI/litellm/pull/52875)
- 修正儲存角色變更後使用者詳細資料仍顯示舊角色的問題 - [PR #52991](https://github.com/BerriAI/litellm/pull/52991)
- 修正變更策略時自動路由器簡易設定被進階控制項取代的問題 - [PR #53054](https://github.com/BerriAI/litellm/pull/53054)
- 修正 Create Key 列出成員無法建立金鑰的團隊的問題 - [PR #53139](https://github.com/BerriAI/litellm/pull/53139)
- 修正重新開啟團隊後已儲存的團隊政策顯示為空的問題 - [PR #53434](https://github.com/BerriAI/litellm/pull/53434)
- 修正延長成員金鑰時選擇成員模型會取代其繼承模型清單的問題 - [PR #53445](https://github.com/BerriAI/litellm/pull/53445)
- 修正無電子郵件的 SSO 使用者顯示 UUID 而非已儲存別名的問題 - [PR #53476](https://github.com/BerriAI/litellm/pull/53476)
- 修正記錄公開模型篩選回傳零列的問題 - [PR #53489](https://github.com/BerriAI/litellm/pull/53489)
- 修正記錄詳細抽屜對內部使用者只顯示使用者 ID 而非電子郵件的問題 - [PR #53499](https://github.com/BerriAI/litellm/pull/53499)
- 修正模型重新整理按鈕位置，以及已用罄的預算百分比緊貼其上限顯示的問題 - [PR #53939](https://github.com/BerriAI/litellm/pull/53939)
- 修正頁面控制項與分頁底線在新頁面標題下方錯置的問題 - [PR #54100](https://github.com/BerriAI/litellm/pull/54100)
- 將 Projects 改為對 Proxy、Org 與 Team 管理員預設顯示，並移除 Projects 切換開關 - [PR #49391](https://github.com/BerriAI/litellm/pull/49391)
- 將儀表板與對話側邊欄改為 shadcn Sidebar，並新增 Cmd/Ctrl+B 切換功能 - [PR #51257](https://github.com/BerriAI/litellm/pull/51257)
- 將客戶管理入口網站改為顯示較少說明文字，並使用更一致的間距 - [PR #52381](https://github.com/BerriAI/litellm/pull/52381)
- 將 Projects 導覽項目改為不再顯示 Beta 徽章 - [PR #52389](https://github.com/BerriAI/litellm/pull/52389)
- 將 Applications 頁面改為以表格列出每個應用程式 - [PR #52496](https://github.com/BerriAI/litellm/pull/52496)
- 將記錄回呼改為標示於 config.yaml 中設定的資料列，並停用其刪除動作 - [PR #52507](https://github.com/BerriAI/litellm/pull/52507)
- 將工作區切換器改為提供 Lens - [PR #52563](https://github.com/BerriAI/litellm/pull/52563)
- 將 Model Hub 改為模型目錄版面，包含 Quick start 區段與 Cmd/Ctrl+K 搜尋 - [PR #52672](https://github.com/BerriAI/litellm/pull/52672)
- 將客戶入口網站預算編輯改為具有預設與自訂金額的對話框，用量資料列可開啟詳細頁面 - [PR #52682](https://github.com/BerriAI/litellm/pull/52682)
- 將登入頁面改為顯示新的 LiteLLM 標誌 - [PR #52789](https://github.com/BerriAI/litellm/pull/52789)
- 將儀表板改為在未儲存主題時遵循系統色彩配置 - [PR #52792](https://github.com/BerriAI/litellm/pull/52792)
- 將約 120 個管理介面標籤改為每個概念使用一個英文名稱 - [PR #52968](https://github.com/BerriAI/litellm/pull/52968)
- 將管理介面各處的頁面標題與間距改為與 Virtual Keys 一致 - [PR #53278](https://github.com/BerriAI/litellm/pull/53278)、[PR #53283](https://github.com/BerriAI/litellm/pull/53283)、[PR #53284](https://github.com/BerriAI/litellm/pull/53284)、[PR #53440](https://github.com/BerriAI/litellm/pull/53440)
- 將團隊成員預設值移至專屬的 Member Defaults 分頁 - [PR #53371](https://github.com/BerriAI/litellm/pull/53371)
- 將金鑰總覽改為一律在可見卡片中顯示繼承的預算 - [PR #53375](https://github.com/BerriAI/litellm/pull/53375)
- 將用量頁面改為開啟時顯示本月迄今，而非過去七天 - [PR #53457](https://github.com/BerriAI/litellm/pull/53457)
- 將側邊欄項目改為 Model Management，並縮短三個頁面標題以符合其側邊欄標籤 - [PR #53466](https://github.com/BerriAI/litellm/pull/53466)
- 將 zh-CN 儀表板文字改為保留 USD、URL 與 RPM 等縮寫的英文 - [PR #53472](https://github.com/BerriAI/litellm/pull/53472)
- 將虛擬金鑰 Overview 分頁、標題與載入狀態改為重新設計的版面 - [PR #53514](https://github.com/BerriAI/litellm/pull/53514)
- 將金鑰 Spend 卡片改為一律顯示累計支出，並將其欄位對齊頂部 - [PR #53537](https://github.com/BerriAI/litellm/pull/53537)
- 移除模型表格上方的決策模型公告橫幅 - [PR #53202](https://github.com/BerriAI/litellm/pull/53202)
- 移除舊的使用者名稱與密碼登入頁面，改用 `/ui/login` - [PR #53205](https://github.com/BerriAI/litellm/pull/53205)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 在 `/team/info` 上新增 `include_members=false`，以及適用於大型名冊的分頁團隊成員端點 - [PR #51885](https://github.com/BerriAI/litellm/pull/51885)
- 新增客戶組織、客戶成員與客戶團隊的 JWT 聲明對應 - [PR #52399](https://github.com/BerriAI/litellm/pull/52399)
- 新增推論請求上租戶與使用者的可設定客戶身分標頭 - [PR #52467](https://github.com/BerriAI/litellm/pull/52467)
- 新增依應用程式設定，決定請求是否可建立未知客戶 - [PR #52485](https://github.com/BerriAI/litellm/pull/52485)
- 在 `/user/info`、`/v2/user/info` 與 `/team/info` 中新增目前預算期間的支出 - [PR #52673](https://github.com/BerriAI/litellm/pull/52673)
- 在客戶入口網站為應用程式成員新增自訂支出期間與共用預算範本 - [PR #52784](https://github.com/BerriAI/litellm/pull/52784)、[PR #52976](https://github.com/BerriAI/litellm/pull/52976)、[PR #52989](https://github.com/BerriAI/litellm/pull/52989)、[PR #53066](https://github.com/BerriAI/litellm/pull/53066)
- 在團隊設定或 `metadata.max_budget_alert_emails` 中為團隊新增多個百分比預算電子郵件警示 - [PR #52859](https://github.com/BerriAI/litellm/pull/52859)、[PR #52860](https://github.com/BerriAI/litellm/pull/52860)
- 將應用程式客戶範圍的預算警示新增至客戶預算 webhook 與自訂回呼 - [PR #52955](https://github.com/BerriAI/litellm/pull/52955)
- 新增依閘道、團隊或金鑰區分的必要客戶標頭 - [PR #53045](https://github.com/BerriAI/litellm/pull/53045)
- 在客戶管理中新增具共用預算與用量的應用程式群組 - [PR #53232](https://github.com/BerriAI/litellm/pull/53232)
- 新增將未使用的預算結轉至下一期，並設有上限 - [PR #53309](https://github.com/BerriAI/litellm/pull/53309)
- 修正 `/scim/v2` 錯誤，使其回傳 RFC 7644 SCIM Error 結構描述 - [PR #51322](https://github.com/BerriAI/litellm/pull/51322)
- 修正預算保留使用提供者看不到的輸出上限，導致平行呼叫超支金鑰的問題，此問題自 v1.102.0 起出現 - [PR #51752](https://github.com/BerriAI/litellm/pull/51752)
- 修正優先請求標頭與計數器在優先池 token 用罄後停止的問題 - [PR #52081](https://github.com/BerriAI/litellm/pull/52081)
- 修正僅供檢視的 Default Role 對無儲存角色的使用者遭到忽略的問題 - [PR #52295](https://github.com/BerriAI/litellm/pull/52295)
- 修正無資料庫的 Proxy 上錯誤金鑰回傳 400 `No connected db` 而非 401 的問題 - [PR #52349](https://github.com/BerriAI/litellm/pull/52349)
- 修正模型群組上的 `model_max_budget` 項目忽略以其全域別名傳送的請求的問題 - [PR #52385](https://github.com/BerriAI/litellm/pull/52385)
- 修正當團隊未快取時，已用罄的團隊成員、終端使用者與組織上限未提早檢查的問題 - [PR #52388](https://github.com/BerriAI/litellm/pull/52388)
- 修正 JWT 團隊呼叫者在已授權直通端點的子路徑上，以及資料庫中斷時得到 403 的問題 - [PR #52397](https://github.com/BerriAI/litellm/pull/52397)
- 修正設定 `LITELLM_SALT_KEY` 時輪換主金鑰，導致資料庫模型憑證仍為密文的問題 - [PR #52413](https://github.com/BerriAI/litellm/pull/52413)
- 修正當 `Connection` 列出 `x-litellm-api-key` 時回傳 401 `No api key passed in` 的問題 - [PR #52427](https://github.com/BerriAI/litellm/pull/52427)
- 修正透過強制執行金鑰的 `max_budget`，解決超預算金鑰仍透過自訂驗證得到 200 的問題 - [PR #52654](https://github.com/BerriAI/litellm/pull/52654)
- 修正停滯的模型存取群組掃描阻擋後續驗證請求的問題 - [PR #52899](https://github.com/BerriAI/litellm/pull/52899)
- 修正組織管理員的支出記錄讀取，使其遵循其管理的組織，並對齊 Gemini 檔案 id 解析 - [PR #52943](https://github.com/BerriAI/litellm/pull/52943)
- 修正主金鑰輪換導致部分已儲存的秘密仍以舊金鑰加密的問題 - [PR #52998](https://github.com/BerriAI/litellm/pull/52998)
- 修正預算期間提早重設的問題，包括多日小時預算與非 UTC 的 `litellm_settings.timezone` - [PR #53012](https://github.com/BerriAI/litellm/pull/53012)、[PR #53020](https://github.com/BerriAI/litellm/pull/53020)
- 修正授權錯誤指明內建標頭而非已設定的客戶標頭的問題 - [PR #53043](https://github.com/BerriAI/litellm/pull/53043)
- 修正 PostgreSQL 停機時已知應用程式客戶得到 503 的問題 - [PR #53056](https://github.com/BerriAI/litellm/pull/53056)
- 修正預算重設覆寫較新的預算上限編輯，或還原已過期期間的問題 - [PR #53064](https://github.com/BerriAI/litellm/pull/53064)
- 修正每日與每月預算期間在日光節約時間變更時重新開啟或計數錯誤的問題 - [PR #53065](https://github.com/BerriAI/litellm/pull/53065)
- 修正預算重設提早觸發的問題，讓 `45m` 與 `5h` 等排程獲得完整間隔 - [PR #53151](https://github.com/BerriAI/litellm/pull/53151)
- 修正對具有明確 Models 清單的使用者進行記錄合規檢查時出現 403 的問題 - [PR #53160](https://github.com/BerriAI/litellm/pull/53160)
- 修正 OAuth 登入產生的管理員工作階段權杖缺少使用者電子郵件的問題 - [PR #53184](https://github.com/BerriAI/litellm/pull/53184)
- 修正 Realtime 與 HTTP 路由上任何大小寫的 `bearer` 配置遭到拒絕的問題 - [PR #53259](https://github.com/BerriAI/litellm/pull/53259)
- 修正資料庫中斷期間 JWT 團隊讀取回傳 401 的問題，現在會重試並回傳 503 - [PR #53260](https://github.com/BerriAI/litellm/pull/53260)
- 修正 Proxy 啟動在 `litellm_jwtauth` 下的 `audience` 與 `public_key_url` 上失敗的問題 - [PR #53288](https://github.com/BerriAI/litellm/pull/53288)
- 將 `/spend/logs` 與 `/spend/logs/v2` 改為每個金鑰只能讀取自己的記錄，超出範圍的篩選回傳 403 - [PR #52449](https://github.com/BerriAI/litellm/pull/52449)
- 將 `GET /customer/info` 改為要求 Proxy 管理員角色，組織管理員現在會得到 401 - [PR #52451](https://github.com/BerriAI/litellm/pull/52451)
- 將未知的 JWT 團隊聲明改為回傳一般 401，而非回應團隊 id 的 404 - [PR #53044](https://github.com/BerriAI/litellm/pull/53044)
- 將金鑰與團隊的 `budget_limits` 改為對負數上限、不支援的期間與重複的期間回傳 422 - [PR #53218](https://github.com/BerriAI/litellm/pull/53218)

### Lens {#lens}

- 新增當 Lens 儲存區已連線時，將閘道模型呼叫以追蹤形式傳送至 Lens - [PR #53042](https://github.com/BerriAI/litellm/pull/53042)
- 在傳送至 Lens 的閘道追蹤中新增框架、工作與工作階段屬性，Pi 執行現在會合併為一次執行 - [PR #53186](https://github.com/BerriAI/litellm/pull/53186)
- 新增 `/lens/login`，讓 LiteLLM 登入可登入獨立 Lens，並在其側邊欄中顯示使用者 - [PR #53190](https://github.com/BerriAI/litellm/pull/53190)、[PR #53212](https://github.com/BerriAI/litellm/pull/53212)、[PR #53213](https://github.com/BerriAI/litellm/pull/53213)
- 新增透過 `POST /v1/traces` 將代理程式 span 轉發至 Lens，閘道呼叫包含在代理程式的追蹤中 - [PR #53285](https://github.com/BerriAI/litellm/pull/53285)
- 修正 Lens 工作區仍顯示完整閘道側邊欄的問題 - [PR #52771](https://github.com/BerriAI/litellm/pull/52771)
- 修正 Lens 將未傳送工作階段 id 的代理程式對同一提示詞的個別執行合併的問題 - [PR #53194](https://github.com/BerriAI/litellm/pull/53194)
- 修正超過 1 MiB 的請求抵達 Lens 時沒有成本記錄的問題 - [PR #53268](https://github.com/BerriAI/litellm/pull/53268)
- 修正 Lens 頁面在未設定的閘道上顯示升級通知，並在託管的閘道上顯示 localhost 連結的問題 - [PR #53534](https://github.com/BerriAI/litellm/pull/53534)
- 修正 Lens 捨棄具有大型工具定義的請求之成本記錄的問題 - [PR #53711](https://github.com/BerriAI/litellm/pull/53711)
- 將內嵌 Lens UI 改為已發佈的 0.1.0 版本，具備新導覽與可隱藏的活動圖表 - [PR #53041](https://github.com/BerriAI/litellm/pull/53041)
- 將 Lens 自身的呼叫改為標示為 `lens-signals` 的一般呼叫，並移除 `x-lens-internal` 標頭 - [PR #53163](https://github.com/BerriAI/litellm/pull/53163)
- 將閘道 Codex 執行改名為 `codex-cli`，以符合 Codex 在 Lens 中自身的追蹤 - [PR #53197](https://github.com/BerriAI/litellm/pull/53197)
- 將閘道改為從傳送至 Lens 的追蹤中移除代理程式框架脈絡 - [PR #53226](https://github.com/BerriAI/litellm/pull/53226)
- 將傳送至 Lens 的閘道成本記錄改為省略請求與回應主體 - [PR #53274](https://github.com/BerriAI/litellm/pull/53274)
- 將管理介面 Lens 頁面改為 Lens 0.2.0 UI - [PR #53281](https://github.com/BerriAI/litellm/pull/53281)
- 將儀表板改為顯示由已連線的 Lens 提供的 Lens UI - [PR #53473](https://github.com/BerriAI/litellm/pull/53473)
- 將 Lens 改為顯示 Claude Code 自身的追蹤與記錄，並停止傳送閘道自身的記錄 - [PR #53485](https://github.com/BerriAI/litellm/pull/53485)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 新增 PANW 與 Presidio 防護欄的選擇加入 pre_call 掃描，將工具說明作為文字掃描 - [PR #50301](https://github.com/BerriAI/litellm/pull/50301)
- 新增使用 Bedrock 防護欄在 `/apply_guardrail` 上進行圖片掃描 - [PR #51016](https://github.com/BerriAI/litellm/pull/51016)
- 新增使用 `post_mcp_call` 對 MCP 工具結果進行 Model Armor 掃描 - [PR #51887](https://github.com/BerriAI/litellm/pull/51887)
- 新增選擇加入的 Bedrock 防護欄掃描，將工具呼叫引數與工具說明作為文字掃描 - [PR #52999](https://github.com/BerriAI/litellm/pull/52999)
- 新增 `reject_unregistered_guardrails`，拒絕指名未註冊防護欄的請求 - [PR #53214](https://github.com/BerriAI/litellm/pull/53214)
- 修正 Generic Guardrail API 重寫的 `tool_calls` 在任何端點上都未傳達至用戶端的問題 - [PR #50413](https://github.com/BerriAI/litellm/pull/50413)
- 修正 `/apply_guardrail` 請求未出現在請求記錄中的問題，現在會記錄裁決與成本 - [PR #51014](https://github.com/BerriAI/litellm/pull/51014)
- 修正 Alice 防護欄將每個提示詞傳送至 Alice 四次的問題 - [PR #51392](https://github.com/BerriAI/litellm/pull/51392)
- 修正 Gray Swan 防護欄將 `error: true` 回覆與無效分數視為乾淨，而非遵循 `fail_open` 的問題 - [PR #52191](https://github.com/BerriAI/litellm/pull/52191)
- 修正每個請求的 `extra_body` 未傳達至一般防護欄服務的問題 - [PR #52438](https://github.com/BerriAI/litellm/pull/52438)
- 修正呼叫後 `MASK` 防護欄在 `/v1/responses` 上讓推理文字未遮罩的問題 - [PR #52504](https://github.com/BerriAI/litellm/pull/52504)
- 修正 `/v1/messages` 上的防護欄重寫捨棄工具結果的 `is_error` 與系統資料列的 `output_config` 的問題 - [PR #52828](https://github.com/BerriAI/litellm/pull/52828)
- 修正政策範本競爭者名稱產生在使用較新的 OpenAI 模型時未回傳名稱的問題 - [PR #53311](https://github.com/BerriAI/litellm/pull/53311)
- 修正防護欄在 `/v1/messages` 上看不到 `web_search` 工具的問題 - [PR #53376](https://github.com/BerriAI/litellm/pull/53376)
- 修正 `tool_permission` 在每個 Gemini `streamGenerateContent` 串流上回傳 400 的問題 - [PR #53600](https://github.com/BerriAI/litellm/pull/53600)
- 將 Straiker 串流改為保留工具呼叫直至裁決出爐，並以回覆記錄其封鎖的提示詞 - [PR #51872](https://github.com/BerriAI/litellm/pull/51872)

### 記錄與可觀測性 {#logging-and-observability}

- 為每次失敗的重試與備援嘗試新增 OTel span，包含其目的地與錯誤 - [PR #50310](https://github.com/BerriAI/litellm/pull/50310)
- 在警示中新增提示詞快取建議，包括重複 Anthropic 提示詞快取未命中的警示 - [PR #51943](https://github.com/BerriAI/litellm/pull/51943)、[PR #51973](https://github.com/BerriAI/litellm/pull/51973)
- 新增支出記錄中選擇加入的前綴區塊雜湊，供工作負載重播使用 - [PR #52120](https://github.com/BerriAI/litellm/pull/52120)
- 新增 Proxy 生命週期中自訂回呼的啟動與關閉掛鉤 - [PR #52908](https://github.com/BerriAI/litellm/pull/52908)
- 修正設定重新載入堆疊 Generic API 記錄器排清任務並保留舊標頭的問題 - [PR #50879](https://github.com/BerriAI/litellm/pull/50879)
- 修正 OTel V2 將 Langfuse 追蹤傳送至遭拒絕的金鑰或團隊主機的問題 - [PR #51344](https://github.com/BerriAI/litellm/pull/51344)
- 修正支出記錄保留永不刪除防護欄索引資料列的問題，該資料列每次 `default_on` 防護欄呼叫增加一列 - [PR #51518](https://github.com/BerriAI/litellm/pull/51518)
- 修正串流成功記錄回呼在完成前遭到捨棄的問題 - [PR #52067](https://github.com/BerriAI/litellm/pull/52067)
- 修正已中斷的串流記錄虛構的完成原因的問題，現在為 `finish_reason_unspecified` - [PR #52088](https://github.com/BerriAI/litellm/pull/52088)
- 修正非同步 Interactions 串流成功記錄遭垃圾回收或關閉捨棄的問題 - [PR #52300](https://github.com/BerriAI/litellm/pull/52300)
- 修正串流失敗回呼中的過時請求欄位，以及已完成請求保留在記憶體中的問題 - [PR #52408](https://github.com/BerriAI/litellm/pull/52408)
- 修正 Datadog 記錄與 LLM 可觀測性 span 未傳送 `DD_TAGS` 的問題 - [PR #52415](https://github.com/BerriAI/litellm/pull/52415)
- 修正用戶端中斷連線後的提供者失敗永遠未傳達至失敗回呼的問題 - [PR #52450](https://github.com/BerriAI/litellm/pull/52450)
- 修正直通支出資料列為 TypeSafe 與決策呼叫記錄 0 個提示詞與完成 token 的問題，此問題自 v1.110.0 起出現 - [PR #52527](https://github.com/BerriAI/litellm/pull/52527)
- 修正當 `turn_off_message_logging` 開啟時生成的圖片仍被記錄的問題 - [PR #52605](https://github.com/BerriAI/litellm/pull/52605)
- 修正追蹤與 Prometheus 部署指標在對話之外顯示 `None` 而非實際提供者的問題 - [PR #52622](https://github.com/BerriAI/litellm/pull/52622)、[PR #52709](https://github.com/BerriAI/litellm/pull/52709)
- 修正 Rust 背景工作警告與除錯行未出現在 Proxy 記錄中的問題，並印出其欄位 - [PR #53539](https://github.com/BerriAI/litellm/pull/53539)、[PR #53717](https://github.com/BerriAI/litellm/pull/53717)、[PR #53738](https://github.com/BerriAI/litellm/pull/53738)
- 修正 Rust 閘道未清除秘密就記錄的問題，其記錄行現在會顯示 `REDACTED` - [PR #53714](https://github.com/BerriAI/litellm/pull/53714)
- 修正 MCP `authorization_token` 值在除錯記錄中仍可讀取的問題 - [PR #53740](https://github.com/BerriAI/litellm/pull/53740)
- 將支出記錄的 `key_alias` 篩選改為使用索引的精確比對 - [PR #47795](https://github.com/BerriAI/litellm/pull/47795)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 新增 OpenRouter 與 Perplexity 決策模型的定價，先前記錄為 $0 支出 - [PR #45476](https://github.com/BerriAI/litellm/pull/45476)
- 在每日活動用量匯出資料列中新增金鑰與使用者中繼資料物件 - [PR #49360](https://github.com/BerriAI/litellm/pull/49360)
- 新增 `fal_ai` Seedance 2.5 Flash 與 PixVerse 片段價格、Copilot 棄用日期，以及 Groq 與 Nebius 價格修正 - [PR #51929](https://github.com/BerriAI/litellm/pull/51929)、[PR #52041](https://github.com/BerriAI/litellm/pull/52041)
- 新增非美元定價，包含 `pricing_currency` 覆寫、ECB 匯率查詢，以及用量卡片上的貨幣估計 - [PR #51934](https://github.com/BerriAI/litellm/pull/51934)、[PR #51971](https://github.com/BerriAI/litellm/pull/51971)、[PR #51979](https://github.com/BerriAI/litellm/pull/51979)
- 新增 Databricks `gemini-4-hydrogen`、fal_ai `iris-z` 與 Bedrock `eu.cohere.embed-v4:0` 的價格 - [PR #52162](https://github.com/BerriAI/litellm/pull/52162)
- 新增 Mantle 模型的 `bedrock_mantle/` 與 `bedrock/mantle/` 價格，並修正 Claude Haiku 4.5 費率 - [PR #52231](https://github.com/BerriAI/litellm/pull/52231)
- 新增 fal_ai Kling V4 圖片模型、Azure GPT-6 Luna flex、Snowflake 與 Bedrock Mantle Claude 5.5 的定價 - [PR #52299](https://github.com/BerriAI/litellm/pull/52299)
- 新增 fal_ai HeyGen Avatar 6 與 Microsoft MAI-Image-2.7 端點的定價 - [PR #52340](https://github.com/BerriAI/litellm/pull/52340)
- 新增客戶請求的附加費，可整體設定或依應用程式百分比設定 - [PR #52406](https://github.com/BerriAI/litellm/pull/52406)、[PR #52492](https://github.com/BerriAI/litellm/pull/52492)
- 為另外 286 筆已註明日期的模型清單新增替代模型與棄用連結 - [PR #52710](https://github.com/BerriAI/litellm/pull/52710)
- 新增 `gemini/genie-4` 定價，讓其支出得以追蹤 - [PR #52872](https://github.com/BerriAI/litellm/pull/52872)
- 新增 `azure_ai/kimi-k3.1-pro` 定價，讓對其的呼叫不再以 $0 追蹤 - [PR #52873](https://github.com/BerriAI/litellm/pull/52873)
- 為已棄用模型清單上大多數已註明日期的模型新增替代模型 - [PR #52893](https://github.com/BerriAI/litellm/pull/52893)
- 新增 Together、Perplexity、InferenceAPIs 與 AssemblyAI 的 27 列成本對應表資料，並補齊 72 列現有資料的中繼資料 - [PR #52912](https://github.com/BerriAI/litellm/pull/52912)
- 以已公佈的每分鐘費率新增 `gpt-live-1.1` 定價 - [PR #52926](https://github.com/BerriAI/litellm/pull/52926)
- 新增 `fal_ai` Ideogram 4.6 文字轉圖片與編輯定價 - [PR #52927](https://github.com/BerriAI/litellm/pull/52927)
- 新增 `together_ai/tencent/Hy4` 至成本對應表，讓其支出不再以零追蹤 - [PR #52985](https://github.com/BerriAI/litellm/pull/52985)
- 修正自訂模型價格儘管回應成功卻未儲存的問題 - [PR #48746](https://github.com/BerriAI/litellm/pull/48746)
- 修正 `gpt-4o-transcribe` 音訊輸入以每 100 萬 token $2.50 而非 $6.00 計費的問題 - [PR #52303](https://github.com/BerriAI/litellm/pull/52303)
- 修正 fal_ai Seedance 2.5 1080p 影片以 720p 費率計費的問題 - [PR #52304](https://github.com/BerriAI/litellm/pull/52304)
- 修正當網頁搜尋在同一 Responses 呼叫中執行時缺少檔案搜尋費用的問題 - [PR #52555](https://github.com/BerriAI/litellm/pull/52555)
- 修正 `claude-mythos-preview` 的棄用日期，並新增 `azure/us-gov/gpt-4o-mini` 定價 - [PR #52557](https://github.com/BerriAI/litellm/pull/52557)
- 修正成本對應表中錯誤的上限、價格與能力旗標，並新增缺少的近期模型 - [PR #52619](https://github.com/BerriAI/litellm/pull/52619)
- 修正 `fireworks_ai/kimi-latest` 以 Kimi K3 費率而非 Kimi K3.1 Pro 定價的問題 - [PR #52634](https://github.com/BerriAI/litellm/pull/52634)
- 修正 `generateContent` 支出在用量頁面顯示於 `/chat/completions` 下或無端點的問題 - [PR #52701](https://github.com/BerriAI/litellm/pull/52701)
- 修正 Azure 與 Together 模型退役日期，並新增 GMI Gemini 4 Hydrogen 至成本對應表 - [PR #52763](https://github.com/BerriAI/litellm/pull/52763)
- 修正 `fireworks_ai` 現貨路由器與 deepseek-v4p1-flash-1017 ultrafast 資料列以高於 Fireworks 牌價計費的問題 - [PR #52928](https://github.com/BerriAI/litellm/pull/52928)、[PR #52947](https://github.com/BerriAI/litellm/pull/52947)
- 修正圖片輸入、快取圖片 token 與圖片輸出的優先費率在成本中遭到忽略的問題 - [PR #52972](https://github.com/BerriAI/litellm/pull/52972)
- 修正 Fireworks 路由器呼叫在對話完成與 `/v1/messages` 上的錯誤支出 - [PR #52973](https://github.com/BerriAI/litellm/pull/52973)
- 修正 `wandb` NVIDIA Nemotron 3.5 Super VL 輸出價格為每 100 萬 token $0.47 - [PR #52983](https://github.com/BerriAI/litellm/pull/52983)
- 修正 Databricks Gemini 4 Carbon 與 Hydrogen 價格，以符合 Databricks 定價頁面 - [PR #52986](https://github.com/BerriAI/litellm/pull/52986)
- 修正 `gpt-6-rosalind` 長上下文與快取寫入價格多收 50% 的問題 - [PR #53050](https://github.com/BerriAI/litellm/pull/53050)
- 修正轉發憑證請求在最後一次重試逾時時產生額外支出資料列的問題，此問題自 v1.110.2 起出現 - [PR #53072](https://github.com/BerriAI/litellm/pull/53072)
- 修正以每字元計價的 Together AI 語音模型計費遠低於其費率的問題 - [PR #53130](https://github.com/BerriAI/litellm/pull/53130)
- 修正 Azure AI GPT-5.6 與 OpenRouter DeepSeek V4 請求記錄為 $0 成本的問題 - [PR #53149](https://github.com/BerriAI/litellm/pull/53149)
- 修正 `gpt-4o-mini-tts` 支出以符合 OpenAI 的帳單，語音部分約低 20% 至 35% - [PR #53150](https://github.com/BerriAI/litellm/pull/53150)
- 修正語音計費忽略部署自訂的 `input_cost_per_character`（包括 0）的問題 - [PR #53265](https://github.com/BerriAI/litellm/pull/53265)
- 修正當錯誤記錄停用時，失敗請求的費用遭到捨棄的問題 - [PR #53271](https://github.com/BerriAI/litellm/pull/53271)
- 修正 `gpt-4o-mini-tts` aac 與 flac 語音支出記錄較 OpenAI 帳單高出約 19% 的問題 - [PR #53308](https://github.com/BerriAI/litellm/pull/53308)
- 修正備援在逾時後失敗時重複的計費資料列與錯誤的部署標籤問題 - [PR #53313](https://github.com/BerriAI/litellm/pull/53313)
- 修正 Fireworks DeepSeek V4.1 Flash 1017 定價，以及 Azure 與 Vertex 退役日期 - [PR #53331](https://github.com/BerriAI/litellm/pull/53331)
- 修正 Prometheus 預算量測重複扣除請求自身成本，以及 UTC Postgres 上遺失的支出傳送問題 - [PR #54074](https://github.com/BerriAI/litellm/pull/54074)
- 將 FOCUS 匯出改為 1.5 結構描述，並移除 `ProviderName` 與 `PublisherName` 欄位 - [PR #52105](https://github.com/BerriAI/litellm/pull/52105)
- 在促銷結束後，將 fal.ai FLUX 3 Max 影片定價改為一般費率 - [PR #53670](https://github.com/BerriAI/litellm/pull/53670)

## MCP 閘道 {#mcp-gateway}

- 將 Parallel 的免費網頁搜尋伺服器新增至 MCP 探索註冊表 - [PR #52141](https://github.com/BerriAI/litellm/pull/52141)
- 修正當提供者省略已包含的範圍時，GitHub MCP 登入在連線頁面循環的問題，此問題自 v1.107.0-rc.1 起出現 - [PR #51788](https://github.com/BerriAI/litellm/pull/51788)
- 修正 MCP JWT 簽署器開啟時，具金鑰的 MCP 伺服器出現 401 與 500 錯誤的問題 - [PR #51867](https://github.com/BerriAI/litellm/pull/51867)
- 修正擁有大量金鑰與團隊資料的 Proxy 上，Proxy 管理員每次託管管理員 MCP 請求都得到 503 的問題 - [PR #52096](https://github.com/BerriAI/litellm/pull/52096)
- 修正 `registry.json` 將別名顯示為每個伺服器的說明與標題的問題 - [PR #52319](https://github.com/BerriAI/litellm/pull/52319)
- 修正上游 `-32042` URL 引導錯誤在 `/mcp` 上遭到扁平化的問題，同意 URL 現在可傳達至用戶端 - [PR #52384](https://github.com/BerriAI/litellm/pull/52384)
- 修正權限拒絕同時發生時重複的 MCP 登入問題 - [PR #52809](https://github.com/BerriAI/litellm/pull/52809)
- 修正 MCP OAuth 權杖重新整理遺忘缺少的權限請求，導致重新連線的工具損壞的問題 - [PR #53200](https://github.com/BerriAI/litellm/pull/53200)
- 將超預算的使用者與金鑰改為可呼叫未定價或費用為 $0 的 MCP 工具 - [PR #52130](https://github.com/BerriAI/litellm/pull/52130)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 新增 Pi 框架壓縮上下文時的 Compaction 事件 - [PR #52655](https://github.com/BerriAI/litellm/pull/52655)
- 修正未定價的模型在代理程式評估建議中顯示為免費的問題 - [PR #53455](https://github.com/BerriAI/litellm/pull/53455)

### SDK {#sdk}

- 新增 `aagent_eval_attempt` 與自訂 `EvalAgent` 代理程式，可與支援的框架比較 - [PR #53366](https://github.com/BerriAI/litellm/pull/53366)、[PR #53381](https://github.com/BerriAI/litellm/pull/53381)
- 修正使用 `pip install litellm` 時，Messages 串流與快取命中出現 `No module named 'fastapi'` 的問題 - [PR #52339](https://github.com/BerriAI/litellm/pull/52339)
- 修正對 `litellm_proxy/` 模型的 `litellm.asystemone` 呼叫遺失信心度、`decision_id` 與 Proxy 成本的問題 - [PR #53195](https://github.com/BerriAI/litellm/pull/53195)
- 修正 Responses API 與其他端點的提供者錯誤上 `e.response.text` 為空的問題 - [PR #53587](https://github.com/BerriAI/litellm/pull/53587)

### 其他 {#other}

- 新增選擇加入選項，可跳過比較同一模型群組的反向影子評估 - [PR #52192](https://github.com/BerriAI/litellm/pull/52192)
- 新增已登入的 Cursor CLI 訂閱支援 - [PR #52205](https://github.com/BerriAI/litellm/pull/52205)
- 為影子評估新增 1 至 5 分的選擇性評分標準等級，並提供啟動與讀取等級分佈的 API - [PR #52321](https://github.com/BerriAI/litellm/pull/52321)
- 修正 `lite codex` 目錄捨棄每個模型已設定的服務層級與顯示名稱的問題 - [PR #49422](https://github.com/BerriAI/litellm/pull/49422)
- 修正當原始文字主體包含孤立 UTF-16 代理字元時，請求 UTF-8 編碼失敗的問題 - [PR #49599](https://github.com/BerriAI/litellm/pull/49599)
- 修正使用 `litellm.use_litellm_proxy` 或 `litellm_proxy/` 模型時 Decisions API 呼叫失敗的問題 - [PR #51611](https://github.com/BerriAI/litellm/pull/51611)
- 修正當輸入為 addict `Dict` 等 dict 子類別時，OCR 與 `/v1/messages` 請求失敗的問題 - [PR #51812](https://github.com/BerriAI/litellm/pull/51812)
- 修正 Skills Hub 在部分編輯與 ZIP 取代時遺失來源與中繼資料的問題 - [PR #51977](https://github.com/BerriAI/litellm/pull/51977)
- 修正 Decisions 答案依位置而非名稱與問題配對的問題 - [PR #52597](https://github.com/BerriAI/litellm/pull/52597)
- 修正 `/v1/decisions` 上使用 OpenAI `input_json` 內容部分時回傳 400 的問題 - [PR #52805](https://github.com/BerriAI/litellm/pull/52805)
- 修正 OAuth 直通路由拒絕授權 URL 中的 `client_id` 的問題，此問題自 v1.110.1 起出現 - [PR #53379](https://github.com/BerriAI/litellm/pull/53379)
- 將 OpenAI 403 `invalid_request_error` 回應改為引發 `PermissionDeniedError` - [PR #53177](https://github.com/BerriAI/litellm/pull/53177)

## 效能／負載平衡／可靠性改進 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增當部署回傳 429 或 529 時，適用於非同步非串流對話的選擇加入優先佇列 - [PR #51892](https://github.com/BerriAI/litellm/pull/51892)
- 新增對話上限，讓複雜度路由器在長對話中分類簡短提問 - [PR #52183](https://github.com/BerriAI/litellm/pull/52183)
- 新增可選擇的對話標頭，供路由器工作階段親和性使用 - [PR #52193](https://github.com/BerriAI/litellm/pull/52193)
- 新增選項，可拒絕在不相關模型群組間衝突的原始提供者模型名稱 - [PR #52895](https://github.com/BerriAI/litellm/pull/52895)
- 新增複雜度路由器選擇性的分類器輸出上限，可從儀表板設定 - [PR #52979](https://github.com/BerriAI/litellm/pull/52979)
- 新增透過 Redis 在閘道與 Python Pod 之間共用的冷卻、允許失敗次數與用量 - [PR #53060](https://github.com/BerriAI/litellm/pull/53060)
- 修正當呼叫前防護欄開啟時，以標籤為基礎的路由選擇預設部署的問題 - [PR #50488](https://github.com/BerriAI/litellm/pull/50488)
- 修正 `enforce_fallback_model_access` 檢查用戶端傳送的 `model_group_alias` 而非已儲存者的問題 - [PR #52077](https://github.com/BerriAI/litellm/pull/52077)
- 修正當 `fallback_on_unsupported_params` 為 false 時，413 與 422 `BadRequestError` 仍執行備援的問題 - [PR #52195](https://github.com/BerriAI/litellm/pull/52195)
- 修正優先限制器計入快取讀取 token，並對快取提示詞提早回傳 429 的問題 - [PR #52209](https://github.com/BerriAI/litellm/pull/52209)
- 修正當跨群組備援也失敗時，串流 `/v1/messages` 與 `/v1/responses` 捨棄一個錯誤的問題 - [PR #52217](https://github.com/BerriAI/litellm/pull/52217)
- 修正原生閘道跳過重試、備援與冷卻，並以提供者的模型名稱回應的問題 - [PR #52274](https://github.com/BerriAI/litellm/pull/52274)、[PR #52428](https://github.com/BerriAI/litellm/pull/52428)、[PR #52466](https://github.com/BerriAI/litellm/pull/52466)、[PR #52790](https://github.com/BerriAI/litellm/pull/52790)
- 修正 `/v1/responses`、`/v1/messages` 與 SDK 呼叫上的團隊順序與加權容錯移轉問題 - [PR #53264](https://github.com/BerriAI/litellm/pull/53264)
- 修正一位呼叫者的錯誤憑證讓共用部署對其他所有呼叫者進入冷卻的問題 - [PR #53431](https://github.com/BerriAI/litellm/pull/53431)
- 修正最不忙碌群組上並行的 `/vertex_ai/*` 呼叫全都命中同一部署的問題 - [PR #53588](https://github.com/BerriAI/litellm/pull/53588)
- 將 `silent_model` 鏡像改為用戶端無法再以中繼資料中的 `is_silent_experiment` 選擇退出 - [PR #52083](https://github.com/BerriAI/litellm/pull/52083)
- 將未比對的 `content_policy_fallbacks` 改為遞補至 `context_window_fallbacks` 等其他備援 - [PR #52132](https://github.com/BerriAI/litellm/pull/52132)
- 改進自動路由器，在沒有觀測資料時跳過頻繁的復原查詢 - [PR #52523](https://github.com/BerriAI/litellm/pull/52523)

### 快取 {#caching}

- 新增選項，可將嵌入排除在回應快取之外 - [PR #52902](https://github.com/BerriAI/litellm/pull/52902)
- 修正快取命中為 `vertex_location: global` 的部署記錄 `us-central1` 的問題 - [PR #52150](https://github.com/BerriAI/litellm/pull/52150)
- 修正當 `ssl: false` 與 `ssl_check_hostname` 一併設定時，非同步 Redis 呼叫失敗的問題 - [PR #52344](https://github.com/BerriAI/litellm/pull/52344)
- 修正使用 Redis 快取設定 `cache_params.default_redis_ttl` 時 Proxy 啟動崩潰的問題 - [PR #52440](https://github.com/BerriAI/litellm/pull/52440)
- 修正快取查詢忽略 `Cache-Control` 的 `no-cache` 與 `no-store` 請求標頭的問題 - [PR #52840](https://github.com/BerriAI/litellm/pull/52840)
- 修正快取的 `responses` 呼叫在大型 base64 圖片上重複記錄成功的問題 - [PR #52852](https://github.com/BerriAI/litellm/pull/52852)
- 修正 OpenTelemetry 追蹤導致重複請求無法命中回應快取的問題 - [PR #52971](https://github.com/BerriAI/litellm/pull/52971)
- 修正重複快取的 Anthropic Responses SDK 呼叫時發生錯誤的問題 - [PR #53188](https://github.com/BerriAI/litellm/pull/53188)
- 修正快取命中變更工具呼叫完成上已儲存的 `finish_reason` 的問題 - [PR #53236](https://github.com/BerriAI/litellm/pull/53236)
- 改進大型請求的快取鍵雜湊，並修正降低 `max_tokens` 時快取未命中的問題 - [PR #52267](https://github.com/BerriAI/litellm/pull/52267)

### 部署 {#deployment}

- 在 Helm 圖表中為閘道 ConfigMap 新增 `labels` 與 `annotations` - [PR #44061](https://github.com/BerriAI/litellm/pull/44061)
- 新增以 `--control-plane` 啟動的控制平面，可管理具備叢集用量與稽核記錄接收端的資料平面 - [PR #49654](https://github.com/BerriAI/litellm/pull/49654)、[PR #49655](https://github.com/BerriAI/litellm/pull/49655)、[PR #49656](https://github.com/BerriAI/litellm/pull/49656)、[PR #49657](https://github.com/BerriAI/litellm/pull/49657)、[PR #49658](https://github.com/BerriAI/litellm/pull/49658)、[PR #49659](https://github.com/BerriAI/litellm/pull/49659)、[PR #49660](https://github.com/BerriAI/litellm/pull/49660)、[PR #49661](https://github.com/BerriAI/litellm/pull/49661)、[PR #49662](https://github.com/BerriAI/litellm/pull/49662)、[PR #51762](https://github.com/BerriAI/litellm/pull/51762)
- 新增 FIPS 140-3 Proxy Docker 映像 - [PR #50330](https://github.com/BerriAI/litellm/pull/50330)
- 新增支援 `include_litellm_headers: false`，可省略 `x-litellm-*` 回應標頭，先前此設定遭到忽略 - [PR #52949](https://github.com/BerriAI/litellm/pull/52949)
- 修正 Rust 閘道將 config.yaml 中的 `os.environ/` 參照以字面文字傳送的問題 - [PR #52025](https://github.com/BerriAI/litellm/pull/52025)
- 修正當結構描述更新停用時，啟動結構描述漂移檢查永不回報漂移的問題 - [PR #52435](https://github.com/BerriAI/litellm/pull/52435)
- 修正唯讀根目錄上遷移成功後 Helm 遷移 Job 遭 OOMKilled 的問題，此問題自 v1.105.1 起出現 - [PR #52460](https://github.com/BerriAI/litellm/pull/52460)
- 修正讀取複本重新連線逾時後，`/health/readiness` 與 `/key/info` 錯誤持續存在的問題 - [PR #52592](https://github.com/BerriAI/litellm/pull/52592)
- 修正 Postgres 拒絕連線時失敗緩慢與就緒恢復延遲的問題 - [PR #52617](https://github.com/BerriAI/litellm/pull/52617)
- 修正 Docker 映像啟動後遺留殭屍 `node` 處理程序的問題 - [PR #52642](https://github.com/BerriAI/litellm/pull/52642)
- 修正 Rust 閘道開啟的 Postgres 連線超過設定上限的問題 - [PR #52729](https://github.com/BerriAI/litellm/pull/52729)
- 修正使用 Unix socket Postgres 的 Proxy 因遷移鎖定 URL 捨棄 `host` 查詢參數而無法啟動的問題，此問題自 v1.108.0 起出現 - [PR #52797](https://github.com/BerriAI/litellm/pull/52797)
- 修正 psycopg 無法載入 libpq 時遷移工作崩潰的問題 - [PR #53146](https://github.com/BerriAI/litellm/pull/53146)
- 將 `fips_mode` 改為以 FIPS 提供者的 AES-256-GCM 加密已儲存的秘密 - [PR #51429](https://github.com/BerriAI/litellm/pull/51429)
- 將 Rust 閘道改為以 Python Proxy 的方式讀取設定值與 YAML - [PR #52023](https://github.com/BerriAI/litellm/pull/52023)
- 將 `fips_mode` 改為在沒有至少 112 位元的 `LITELLM_SALT_KEY` 時拒絕啟動 - [PR #52099](https://github.com/BerriAI/litellm/pull/52099)
- 將 FIPS 映像改為從 Chainguard apk 安裝 cryptography、grpcio 與 libpq，以支援 FIPS 模組 TLS - [PR #52997](https://github.com/BerriAI/litellm/pull/52997)

### 效能 {#performance}

- 新增原生 Rust 閘道處理主金鑰與虛擬金鑰的 `/v1/messages`，包括 `models` 清單與上限 - [PR #52813](https://github.com/BerriAI/litellm/pull/52813)、[PR #52839](https://github.com/BerriAI/litellm/pull/52839)、[PR #53015](https://github.com/BerriAI/litellm/pull/53015)、[PR #53332](https://github.com/BerriAI/litellm/pull/53332)、[PR #53333](https://github.com/BerriAI/litellm/pull/53333)
- 透過依 tokenizer 快取 token 計數，提高長提示詞的請求速度 - [PR #51904](https://github.com/BerriAI/litellm/pull/51904)
- 透過每個區塊只解碼一次，提高 OpenAI 相容串流速度 - [PR #51905](https://github.com/BerriAI/litellm/pull/51905)
- 改進擁有大型憑證資料表的 Proxy 上的設定重新載入，不再停滯請求 - [PR #52305](https://github.com/BerriAI/litellm/pull/52305)
- 透過不再保留無人讀取的完整回應副本，改進記憶體使用 - [PR #52524](https://github.com/BerriAI/litellm/pull/52524)
- 透過快取應用程式定義查詢而非每次查詢 Postgres，改進推論請求 - [PR #52688](https://github.com/BerriAI/litellm/pull/52688)
- 透過只讀取每個請求候選部署的冷卻狀態，改進大型路由器的路由延遲 - [PR #52913](https://github.com/BerriAI/litellm/pull/52913)

## 文件更新 {#documentation-updates}

- 新增撰寫 v2 回呼的使用者指南 - [PR #52076](https://github.com/BerriAI/litellm/pull/52076)

## 測試、CI 與內部變更 {#tests-ci-and-internal-changes}

未曾發佈的迴歸修正、測試與 CI 變更、相依性升級與內部重構。

- 新增 gemini-3.1-pro-preview flex 層級成本追蹤案例 - [PR #47845](https://github.com/BerriAI/litellm/pull/47845)
- 新增 gpt-6.1-terra 的 tier 1 成本追蹤案例，並同步測試套件價格欄位 - [PR #49587](https://github.com/BerriAI/litellm/pull/49587)
- 以真實模型名稱作為團隊模型執行 codex，包含往返與壓縮 - [PR #49896](https://github.com/BerriAI/litellm/pull/49896)
- 以真實模型名稱在快速模式下執行 codex - [PR #49899](https://github.com/BerriAI/litellm/pull/49899)
- 清理路由、riva、最不忙碌、Proxy 快取與提示詞範本輔助函式中新增的技術債 - [PR #50192](https://github.com/BerriAI/litellm/pull/50192)
- 讓建構子 stub 可供 mypy 使用，並在 CI 中加以保護 - [PR #50354](https://github.com/BerriAI/litellm/pull/50354)
- 新增 Azure GPT flex 服務層級成本追蹤案例 - [PR #50634](https://github.com/BerriAI/litellm/pull/50634)
- 為驗證快取鍵加上型別，並讓快取一律保持原生 - [PR #51130](https://github.com/BerriAI/litellm/pull/51130)
- 將失效通道移至原生用戶端 - [PR #51135](https://github.com/BerriAI/litellm/pull/51135)
- 將 /litellm/rust 中的 zip 從 2.4.2 升級至 9.0.5 - [PR #51354](https://github.com/BerriAI/litellm/pull/51354)
- 在 Rust 核心中移植金鑰與 JWT 驗證 - [PR #51374](https://github.com/BerriAI/litellm/pull/51374)
- 將每個請求的未命中、結算與關閉排空追蹤從 Python 移至 Rust - [PR #51384](https://github.com/BerriAI/litellm/pull/51384)
- 將平行請求限制器 v3 移植為 Rust 回呼 - [PR #51537](https://github.com/BerriAI/litellm/pull/51537)
- 以 Rust 回呼取代 Python 動態速率限制器 v3 - [PR #51540](https://github.com/BerriAI/litellm/pull/51540)
- 共用 Replicate HTTP 用戶端工廠，並宣告 PagerDuty 型別別名 - [PR #51594](https://github.com/BerriAI/litellm/pull/51594)
- 將非驗證寫入器移出驗證快取 - [PR #51599](https://github.com/BerriAI/litellm/pull/51599)
- 新增壅塞觸發的優先佇列控制器 - [PR #51883](https://github.com/BerriAI/litellm/pull/51883)
- 移除速率限制器與 Rust 串流中新增的抑制，並為 Perplexity 快取讀取加上型別 - [PR #51996](https://github.com/BerriAI/litellm/pull/51996)
- 在設定載入已解析之處移除 os.environ/ 剝除 - [PR #52026](https://github.com/BerriAI/litellm/pull/52026)
- 移除已標示跳過的無用測試，並重寫 Redis 緩衝區排空測試 - [PR #52063](https://github.com/BerriAI/litellm/pull/52063)
- 為預期的行為變更更新四個過時的整合與 UI 測試 - [PR #52108](https://github.com/BerriAI/litellm/pull/52108)
- 等待排程重設提交後再讀取重設資料列 - [PR #52128](https://github.com/BerriAI/litellm/pull/52128)
- 支出記錄合約欄位與關閉時的原生排清 - [PR #52151](https://github.com/BerriAI/litellm/pull/52151)
- 在 Rust agents.md 中新增 Python 移植規則 - [PR #52154](https://github.com/BerriAI/litellm/pull/52154)
- 在 OTel v2 主控台測試中將主要的 Langfuse 收集器主機加入允許清單 - [PR #52157](https://github.com/BerriAI/litellm/pull/52157)
- Rust 支出記錄資料列建構器 - [PR #52161](https://github.com/BerriAI/litellm/pull/52161)
- Rust 支出記錄分類帳寫入器 - [PR #52163](https://github.com/BerriAI/litellm/pull/52163)
- 在 Rust 中執行分類帳呼叫後支出計數器步驟 - [PR #52166](https://github.com/BerriAI/litellm/pull/52166)
- 使用者、終端使用者與預算驗證物件的 Rust 儲存庫 - [PR #52170](https://github.com/BerriAI/litellm/pull/52170)
- 透過 Rust 儲存庫讀取虛擬金鑰、JWT 金鑰對應與模型存取群組 - [PR #52173](https://github.com/BerriAI/litellm/pull/52173)
- 新增具型別的代理程式評估（#52143） - [PR #52174](https://github.com/BerriAI/litellm/pull/52174)
- 透過 Rust 儲存庫讀取團隊、團隊成員資格與組織 - [PR #52176](https://github.com/BerriAI/litellm/pull/52176)
- 透過 Rust 儲存庫讀取專案、標籤、存取群組與物件權限 - [PR #52178](https://github.com/BerriAI/litellm/pull/52178)
- Rust 支出記錄回呼 - [PR #52182](https://github.com/BerriAI/litellm/pull/52182)
- 只在篩選器有 beta 可篩選時才載入 Anthropic beta 對應表 - [PR #52188](https://github.com/BerriAI/litellm/pull/52188)
- 在連線中斷恢復後精確比對 FOCUS RequesterDetails 別名 - [PR #52198](https://github.com/BerriAI/litellm/pull/52198)
- 預期模型路由上傳上的批次別名資料列重寫為部署模型 - [PR #52199](https://github.com/BerriAI/litellm/pull/52199)
- 以離線模式執行自有的安全 Proxy，讓 ECB 匯率查詢永不離開測試環境 - [PR #52202](https://github.com/BerriAI/litellm/pull/52202)
- 移除未使用的 MCP、UI 與管理 Rust 路由 - [PR #52221](https://github.com/BerriAI/litellm/pull/52221)
- 在各自的 crate 中解析 Redis 與資料庫，並以 axum state 交給路由 - [PR #52222](https://github.com/BerriAI/litellm/pull/52222)
- 將 Proxy 的中介軟體移植至原生應用程式 - [PR #52223](https://github.com/BerriAI/litellm/pull/52223)
- 標示對帳自動化向實際提供者計費的成本追蹤案例 - [PR #52226](https://github.com/BerriAI/litellm/pull/52226)
- 在啟動時驗證一次 LiteLLM 授權 - [PR #52227](https://github.com/BerriAI/litellm/pull/52227)
- 在兩種模式下提供同一個原生應用程式，在 Python 前方以它回應主金鑰呼叫者的 /v1/messages - [PR #52229](https://github.com/BerriAI/litellm/pull/52229)
- 重用共用的工作階段 id 讀取器，並移除新增的重述註解 - [PR #52250](https://github.com/BerriAI/litellm/pull/52250)
- 在重播測試中使用有效的 base64 Gemini 簽章 fixture - [PR #52311](https://github.com/BerriAI/litellm/pull/52311)
- 將全域政策測試與共用的對等 Proxy 隔離 - [PR #52318](https://github.com/BerriAI/litellm/pull/52318)
- 不再要求 safeguards 呼叫等待 Anthropic beta 對應表 - [PR #52329](https://github.com/BerriAI/litellm/pull/52329)
- 忽略 picomatch GHSA-fc5q-39xc-vjpf 7 天 - [PR #52337](https://github.com/BerriAI/litellm/pull/52337)
- 為成本追蹤對帳自動化標示 Anthropic 案例 - [PR #52358](https://github.com/BerriAI/litellm/pull/52358)
- 在內部參數線路巡覽中涵蓋提示詞管理標記與 Vispark - [PR #52363](https://github.com/BerriAI/litellm/pull/52363)
- 給予自動路由器基準 Prisma 用戶端測試環境的啟動預算 - [PR #52364](https://github.com/BerriAI/litellm/pull/52364)
- 透過 Redis 協調壅塞佇列 - [PR #52367](https://github.com/BerriAI/litellm/pull/52367)
- 預期 Proxy 現在為語音計費傳送的 sse stream_format - [PR #52392](https://github.com/BerriAI/litellm/pull/52392)
- 大型主體 400 使用者案例與混合路徑記憶體浸泡測試，涵蓋已逃逸的迴歸 - [PR #52404](https://github.com/BerriAI/litellm/pull/52404)
- 在 #47790 標頭修正後重新校準額外負擔 p50 上限 - [PR #52410](https://github.com/BerriAI/litellm/pull/52410)
- 在拒絕的請求記錄後快照記錄 - [PR #52422](https://github.com/BerriAI/litellm/pull/52422)
- 涵蓋 modify_params 下工具回合的適應性思考 - [PR #52425](https://github.com/BerriAI/litellm/pull/52425)
- 以 Rust 儲存庫假物件支援已對應的 JWT 部署設定檔案例 - [PR #52442](https://github.com/BerriAI/litellm/pull/52442)
- 驗證 Projects 授權通知與頁面內容 - [PR #52454](https://github.com/BerriAI/litellm/pull/52454)
- 給予 responses_2rps 專屬的額外負擔 p50 上限 - [PR #52459](https://github.com/BerriAI/litellm/pull/52459)
- 只對有證據的破壞性變更要求破壞性變更標記，並對 LLM 翻譯 PR 要求即時證據 - [PR #52465](https://github.com/BerriAI/litellm/pull/52465)
- 為 Prisma 連線池拆分調整團隊刪除鎖定探測規模 - [PR #52481](https://github.com/BerriAI/litellm/pull/52481)
- 在完成橋接中保留單一物件輸入 - [PR #52483](https://github.com/BerriAI/litellm/pull/52483)
- 為 Prisma 連線池拆分調整並行首次 JWT 呼叫 Proxy 的規模 - [PR #52486](https://github.com/BerriAI/litellm/pull/52486)
- 清理 2026-11-18 新增的技術債 - [PR #52491](https://github.com/BerriAI/litellm/pull/52491)
- 將主機交給每次路由呼叫，而非保留在路由器上 - [PR #52509](https://github.com/BerriAI/litellm/pull/52509)
- 刪除無人呼叫的路由器程式碼 - [PR #52516](https://github.com/BerriAI/litellm/pull/52516)
- 為 Rust 連線共用調整測試環境連線池規模，並停止路由器匯入 Proxy - [PR #52532](https://github.com/BerriAI/litellm/pull/52532)
- 轉發 SSE 區塊而不遺失任何位元組 - [PR #52544](https://github.com/BerriAI/litellm/pull/52544)
- 停止在每個 PR 上執行根項目上限 - [PR #52579](https://github.com/BerriAI/litellm/pull/52579)
- 在 pull request 上執行一組核心單元、lint 與煙霧測試工作，其餘在 main 上執行 - [PR #52582](https://github.com/BerriAI/litellm/pull/52582)
- 新增 gpt-6.2-sol、gpt-6.2-astra 與 azure_ai claude-opus-5-5 的 tier 1 成本追蹤案例 - [PR #52587](https://github.com/BerriAI/litellm/pull/52587)
- 將核心路由器單元工作拆為三個 - [PR #52594](https://github.com/BerriAI/litellm/pull/52594)
- 給予群組刪除鎖定測試兩個 Prisma 連線 - [PR #52607](https://github.com/BerriAI/litellm/pull/52607)
- 只在推送至 main 時執行 LiteLLM Rust DB，並涵蓋發布線 PR - [PR #52609](https://github.com/BerriAI/litellm/pull/52609)
- 在共用的翻譯路由上要求即時 QA - [PR #52631](https://github.com/BerriAI/litellm/pull/52631)
- 在擷取前初始化 JSON 啟動資料庫 - [PR #52650](https://github.com/BerriAI/litellm/pull/52650)
- 為每個測試隔離已植入的名冊 - [PR #52652](https://github.com/BerriAI/litellm/pull/52652)
- 從成本對應表推導轉錄費用 - [PR #52653](https://github.com/BerriAI/litellm/pull/52653)
- 將 pull request 關卡壓縮至五分鐘內 - [PR #52660](https://github.com/BerriAI/litellm/pull/52660)
- 支出記錄期間支出總和的 Rust 儲存庫 - [PR #52661](https://github.com/BerriAI/litellm/pull/52661)
- 穩定不穩定的提示詞快取偵測器單元測試 - [PR #52671](https://github.com/BerriAI/litellm/pull/52671)
- 將 Rust 連線池拒絕探測移至 FailFastPool 後方的 RefusalWatch - [PR #52675](https://github.com/BerriAI/litellm/pull/52675)
- 在 Rust 儲存庫假物件中植入備援預算 - [PR #52685](https://github.com/BerriAI/litellm/pull/52685)
- 重新校準小型主體 Postgres 陳述式上限 - [PR #52686](https://github.com/BerriAI/litellm/pull/52686)
- 預期 #52599 遺留過時的測試中，橋接的系統提示詞作為輸入訊息 - [PR #52693](https://github.com/BerriAI/litellm/pull/52693)
- 預期系統提示詞為第一則 Responses 輸入訊息 - [PR #52697](https://github.com/BerriAI/litellm/pull/52697)
- 避免在 regex 覆蓋中耗盡遞迴 - [PR #52706](https://github.com/BerriAI/litellm/pull/52706)
- 跨 PR 推送重用 Rust 橋接建置，並重新整理 Cargo 快取 - [PR #52718](https://github.com/BerriAI/litellm/pull/52718)
- 拆分 core-router 與 core-auth-spend 分片 - [PR #52719](https://github.com/BerriAI/litellm/pull/52719)
- 在僅含測試的 PR 上跳過 unit-core 分片 - [PR #52720](https://github.com/BerriAI/litellm/pull/52720)
- 給予每次 Lakera 中斷突發呼叫專屬的提示詞 - [PR #52730](https://github.com/BerriAI/litellm/pull/52730)
- 整合 Pod CPU 區間，讓 cpu_seconds_per_request 不再低估 - [PR #52735](https://github.com/BerriAI/litellm/pull/52735)
- 等待非同步上傳失敗報告後再檢查它 - [PR #52737](https://github.com/BerriAI/litellm/pull/52737)
- 在 usage-based-v2 RPM 呼叫前測試中固定時鐘 - [PR #52746](https://github.com/BerriAI/litellm/pull/52746)
- 升級 litellm-enterprise 0.1.86 -&gt; 0.1.87、litellm-proxy-extras 0.4.117 -&gt; 0.4.119、litellm 1.111.0 -&gt; 1.112.0 - [PR #52748](https://github.com/BerriAI/litellm/pull/52748)
- 在比較 TPM 序列前排空已佇列的路由器會計 - [PR #52750](https://github.com/BerriAI/litellm/pull/52750)
- 在驗證 fixture 中使用正式快取 - [PR #52754](https://github.com/BerriAI/litellm/pull/52754)
- 透過 Rust 儲存庫路由 JWT 佈建寫入 - [PR #52756](https://github.com/BerriAI/litellm/pull/52756)
- 依 Databricks DBU 費率為 databricks system.ai.gpt-6-2-astra 與 gpt-6-2-sol 定價 - [PR #52762](https://github.com/BerriAI/litellm/pull/52762)
- 在共用的線路 fixture 中比對已儲存的請求 - [PR #52765](https://github.com/BerriAI/litellm/pull/52765)
- 透過 Rust 儲存庫新增 JWT 團隊成員 - [PR #52766](https://github.com/BerriAI/litellm/pull/52766)
- 清除 365 個檔案中 1146 則 basedpyright `Any` 錯誤 - [PR #52768](https://github.com/BerriAI/litellm/pull/52768)
- 修復在 main 完整執行中失敗的單元測試 - [PR #52769](https://github.com/BerriAI/litellm/pull/52769)
- 跨 PR 推送重用 Rust 橋接建置，並重新整理 Cargo 快取（#52718） - [PR #52770](https://github.com/BerriAI/litellm/pull/52770)
- 預期圖片用量中的快取欄位 - [PR #52777](https://github.com/BerriAI/litellm/pull/52777)
- 透過 Rust 儲存庫插入稽核記錄 - [PR #52779](https://github.com/BerriAI/litellm/pull/52779)
- 在 Rust 中新增 StandardLoggingPayload 型別 - [PR #52783](https://github.com/BerriAI/litellm/pull/52783)
- 預期 Gemini 圖片編輯用量中的快取欄位 - [PR #52798](https://github.com/BerriAI/litellm/pull/52798)
- 清理提供者設定載入器與提示詞輔助函式中新增的技術債 - [PR #52817](https://github.com/BerriAI/litellm/pull/52817)
- 從 config.yaml 下的 `LITELLM_&lt;KEY&gt;` 讀取由環境變數支援的 litellm_settings 鍵 - [PR #52822](https://github.com/BerriAI/litellm/pull/52822)
- 將 Gemini Flash 別名從已退役的 gemini-2.5-flash 移開 - [PR #52823](https://github.com/BerriAI/litellm/pull/52823)
- 在 JWT 快取主機呼叫中命名 keyspace - [PR #52830](https://github.com/BerriAI/litellm/pull/52830)
- 以具型別的鍵命名每個驗證快取物件 - [PR #52831](https://github.com/BerriAI/litellm/pull/52831)
- 在請求型別上命名一次 Messages 主體欄位 - [PR #52836](https://github.com/BerriAI/litellm/pull/52836)
- 將 RoutingStrategy 與 RoutingGroupSpec 移出 router-core - [PR #52847](https://github.com/BerriAI/litellm/pull/52847)
- 在圖片用量中將 null 的快取 token 計數讀為 0 - [PR #52857](https://github.com/BerriAI/litellm/pull/52857)
- 對附帶 complete_response 的空 Invoke 串流回傳回應 - [PR #52862](https://github.com/BerriAI/litellm/pull/52862)
- 將未回應的 RSS 擷取回報為探測未完成，而非工作者死亡 - [PR #52867](https://github.com/BerriAI/litellm/pull/52867)
- 新增 Azure gpt-6.2-sol 與 Mantle gpt-6.2-sol、gpt-6.2-astra 及 gpt-6.1-terra 的 tier 1 成本追蹤案例 - [PR #52871](https://github.com/BerriAI/litellm/pull/52871)
- 對齊已儲存的 Responses 橋接 fixture - [PR #52894](https://github.com/BerriAI/litellm/pull/52894)
- 在每日活動期望中納入快取與利潤欄位 - [PR #52897](https://github.com/BerriAI/litellm/pull/52897)
- 在圖片路由 fixture 中納入快取與 SVG 欄位 - [PR #52898](https://github.com/BerriAI/litellm/pull/52898)
- 在 Gemini TPM/RPM 檢查中跳過 gemini/genie-4 - [PR #52900](https://github.com/BerriAI/litellm/pull/52900)
- 讓應用程式關聯預算遷移可重複執行 - [PR #52909](https://github.com/BerriAI/litellm/pull/52909)
- 在每種請求形狀上驗證翻譯與成本修正 - [PR #52911](https://github.com/BerriAI/litellm/pull/52911)
- 在 pull request 觸及 proxy-extras 時執行 proxy-extras 測試 - [PR #52917](https://github.com/BerriAI/litellm/pull/52917)
- 重新產生提供者端點支援 - [PR #52918](https://github.com/BerriAI/litellm/pull/52918)
- 清除過時提供者檔案背後的兩項程式碼品質失敗 - [PR #52921](https://github.com/BerriAI/litellm/pull/52921)
- 從模型中心移除未使用的 agentSnippets - [PR #52931](https://github.com/BerriAI/litellm/pull/52931)
- 從合規提示詞移除未使用的 getCategories - [PR #52932](https://github.com/BerriAI/litellm/pull/52932)
- 從模型中心組件移除未使用的 EndpointField - [PR #52933](https://github.com/BerriAI/litellm/pull/52933)
- 移除未使用的回呼查詢輔助函式 - [PR #52934](https://github.com/BerriAI/litellm/pull/52934)
- 從 MCP 工具移除未使用的 validateToolDisplayName - [PR #52935](https://github.com/BerriAI/litellm/pull/52935)
- 在 re 快取遭逐出時保持線性掃描測試穩定 - [PR #52940](https://github.com/BerriAI/litellm/pull/52940)
- 在每日活動儲存庫 goldens 中納入快取與利潤欄位 - [PR #52944](https://github.com/BerriAI/litellm/pull/52944)
- 在下一個備援測試前排空串流記錄 - [PR #52945](https://github.com/BerriAI/litellm/pull/52945)
- 在 Windows 上建置金鑰檔案版本 - [PR #52951](https://github.com/BerriAI/litellm/pull/52951)
- 在組織管理員支出記錄篩選上記錄界限 - [PR #52961](https://github.com/BerriAI/litellm/pull/52961)
- 將 Claude Platform 參數移至 AwsParams 與 VertexParams 旁 - [PR #52966](https://github.com/BerriAI/litellm/pull/52966)
- 在 litellm-proxy sdist 中附上授權公開金鑰 - [PR #52970](https://github.com/BerriAI/litellm/pull/52970)
- 縮減 zh-CN 相關測試執行，並以英文撰寫測試 - [PR #52993](https://github.com/BerriAI/litellm/pull/52993)
- 從原生儲存區提供動態速率限制器的作用中團隊 - [PR #52995](https://github.com/BerriAI/litellm/pull/52995)
- 將指令碼化驗證與 Rust 路由對齊 - [PR #53001](https://github.com/BerriAI/litellm/pull/53001)
- 隔離原生備援冷卻狀態 - [PR #53002](https://github.com/BerriAI/litellm/pull/53002)
- 在每次推論呼叫周圍透過單一原生階段執行回呼 - [PR #53011](https://github.com/BerriAI/litellm/pull/53011)
- 預期客戶範圍中的軟性預算期間 - [PR #53017](https://github.com/BerriAI/litellm/pull/53017)
- 從已排空的期間支出中移除僅限 Redis 的欄位 - [PR #53022](https://github.com/BerriAI/litellm/pull/53022)
- 阻止反向 Proxy 緩衝 Rust SSE 串流 - [PR #53025](https://github.com/BerriAI/litellm/pull/53025)
- 如 Proxy 所為，優先於 x-api-key 讀取 api-key 標頭 - [PR #53026](https://github.com/BerriAI/litellm/pull/53026)
- 新增 databricks-gemini-nano-banana-2-1 - [PR #53027](https://github.com/BerriAI/litellm/pull/53027)
- 修正四個不穩定的路由器與 S3 記錄單元測試 - [PR #53034](https://github.com/BerriAI/litellm/pull/53034)
- 等待 WebSocket 崩潰測試，不設期限 - [PR #53035](https://github.com/BerriAI/litellm/pull/53035)
- 移除過去一天新增的敘述註解 - [PR #53053](https://github.com/BerriAI/litellm/pull/53053)
- 將客戶應用程式快取家族命名為 AuthObjects - [PR #53088](https://github.com/BerriAI/litellm/pull/53088)
- 移除 databricks-gemini-nano-banana-2-1，直到 Databricks 記錄該端點為止 - [PR #53108](https://github.com/BerriAI/litellm/pull/53108)
- 重新校準 Postgres 尖峰連線上限 - [PR #53121](https://github.com/BerriAI/litellm/pull/53121)
- 重新產生 Together AI 語音的提供者端點支援 - [PR #53124](https://github.com/BerriAI/litellm/pull/53124)
- 在預算重設測試中提供用量快取 - [PR #53128](https://github.com/BerriAI/litellm/pull/53128)
- 斷言兩個專案快取逐出金鑰 - [PR #53129](https://github.com/BerriAI/litellm/pull/53129)
- 將轉錄工作階段置於兩個工作者上 - [PR #53141](https://github.com/BerriAI/litellm/pull/53141)
- 升級 litellm-enterprise 0.1.87 -&gt; 0.1.88、litellm-proxy-extras 0.4.119 -&gt; 0.4.120 - [PR #53143](https://github.com/BerriAI/litellm/pull/53143)
- 保留 Rust 儲存庫現在傳送的 JWT 對應插入 - [PR #53144](https://github.com/BerriAI/litellm/pull/53144)
- 從 typing_extensions 匯入 TypedDict，讓 Lens Proxy 測試在 Python 3.10 上通過 - [PR #53148](https://github.com/BerriAI/litellm/pull/53148) {/* keep-python-version */}
- 移除 Postgres 尖峰連線量測 - [PR #53154](https://github.com/BerriAI/litellm/pull/53154)
- 以寬鬆的用戶端 p50 上限，依回應時間與 CPU 為大型主體案例把關 - [PR #53155](https://github.com/BerriAI/litellm/pull/53155)
- 將狀態與掛鉤快取類別豁免於金鑰家族檢查 - [PR #53157](https://github.com/BerriAI/litellm/pull/53157)
- 不要將 Lens 自身的分析呼叫以追蹤形式傳回 Lens - [PR #53158](https://github.com/BerriAI/litellm/pull/53158)
- 移除已提交的 Lens 審查螢幕截圖 - [PR #53169](https://github.com/BerriAI/litellm/pull/53169)
- 阻止偽造的 Authorization 標頭在操作者 OAuth 部署上記錄零支出 - [PR #53170](https://github.com/BerriAI/litellm/pull/53170)
- 隔離匯出器的 Prometheus 計數器 - [PR #53172](https://github.com/BerriAI/litellm/pull/53172)
- 讓 Nova 嵌入的 transform_response 保持為單純轉發器 - [PR #53183](https://github.com/BerriAI/litellm/pull/53183)
- 驗證串流逾時而不使用實際時鐘延遲 - [PR #53189](https://github.com/BerriAI/litellm/pull/53189)
- 新增一致性表格，以及 messages 設定的一套版面、命名與順序 - [PR #53199](https://github.com/BerriAI/litellm/pull/53199)
- 將 messages 設定拆為四個部分，並在單一管線中建置請求 - [PR #53203](https://github.com/BerriAI/litellm/pull/53203)
- 將 anthropic 家族設定寫為 anthropic 加上具名主機編輯 - [PR #53204](https://github.com/BerriAI/litellm/pull/53204)
- 等待事件，而非以一秒期限處理已關閉的 socket 資料列 - [PR #53228](https://github.com/BerriAI/litellm/pull/53228)
- 從觀察到的報告證明未列出的上傳狀態不會重試 - [PR #53229](https://github.com/BerriAI/litellm/pull/53229)
- 給予標籤更新假物件一個資料庫交易 - [PR #53230](https://github.com/BerriAI/litellm/pull/53230)
- 清除 main 上的程式碼品質失敗 - [PR #53237](https://github.com/BerriAI/litellm/pull/53237)
- 停止 Bedrock invoke 中斷測試假設每個遭切斷的串流都全額計費 - [PR #53239](https://github.com/BerriAI/litellm/pull/53239)
- 宣告 GPT-Live 與翻譯端點 - [PR #53277](https://github.com/BerriAI/litellm/pull/53277)
- 在 Rust 目錄中接受 Live 工作階段路由 - [PR #53279](https://github.com/BerriAI/litellm/pull/53279)
- 從驗證物件金鑰家族下的驗證快取讀取預算期間 - [PR #53287](https://github.com/BerriAI/litellm/pull/53287)
- 為 reject_unregistered_guardrails 重新產生儀表板 API 型別 - [PR #53289](https://github.com/BerriAI/litellm/pull/53289)
- 考量分類帳寫入器的保留量 - [PR #53293](https://github.com/BerriAI/litellm/pull/53293)
- 預期 CLI 登入重新導向 - [PR #53294](https://github.com/BerriAI/litellm/pull/53294)
- 給予 pin 測試的 proxy_server stub 一般設定讀取器 - [PR #53295](https://github.com/BerriAI/litellm/pull/53295)
- 斷言分類帳回呼計數，不受線路命令順序影響 - [PR #53317](https://github.com/BerriAI/litellm/pull/53317)
- 在大型上傳重寫測試中只量測上傳路徑的配置 - [PR #53318](https://github.com/BerriAI/litellm/pull/53318)
- 在防護欄選擇退出測試中 stub 即時簽署 - [PR #53319](https://github.com/BerriAI/litellm/pull/53319)
- 透過單一驅動程式提供推論路由，該驅動程式也會向路由器回報它們 - [PR #53324](https://github.com/BerriAI/litellm/pull/53324)
- 在 Rust 中塑造快取的虛擬金鑰，並透過單一 Python 路徑載入它 - [PR #53325](https://github.com/BerriAI/litellm/pull/53325)
- 透過核心進行驗證並攜帶其呼叫者 - [PR #53342](https://github.com/BerriAI/litellm/pull/53342)
- 更新 Rust 支出記錄寫入器遺留過時的兩個支出測試 - [PR #53363](https://github.com/BerriAI/litellm/pull/53363)
- 移除 Lens 0.2.0 不再使用的 Lens 支出記錄接線 - [PR #53380](https://github.com/BerriAI/litellm/pull/53380)
- 在儀表板工作階段金鑰失效時停止 MCP 授權登入循環 - [PR #53383](https://github.com/BerriAI/litellm/pull/53383)
- 在內部參數對話路由矩陣中涵蓋 ResetData - [PR #53398](https://github.com/BerriAI/litellm/pull/53398)
- 在 pull request 上再次執行快速 lint 檢查，不編譯 Rust - [PR #53421](https://github.com/BerriAI/litellm/pull/53421)
- 預期每個元件上只有記錄上傳路由退役 - [PR #53424](https://github.com/BerriAI/litellm/pull/53424)
- 將冷儲存輔助函式的支出記錄定型為 mapping - [PR #53430](https://github.com/BerriAI/litellm/pull/53430)
- 涵蓋記錄處理常式，因為已退役的追蹤處理常式已移除 - [PR #53433](https://github.com/BerriAI/litellm/pull/53433)
- 以 Mapping 為冷儲存輔助函式加上型別，讓 ruff 在 main 上通過 - [PR #53436](https://github.com/BerriAI/litellm/pull/53436)
- 阻止在組織中使用每個模型上限建立金鑰時回傳 500 - [PR #53447](https://github.com/BerriAI/litellm/pull/53447)
- 將 Anthropic messages 純量輔助函式移至 python-compat - [PR #53456](https://github.com/BerriAI/litellm/pull/53456)
- 修正 Prometheus 已儲存憑證 401 儲存格中的競爭問題 - [PR #53460](https://github.com/BerriAI/litellm/pull/53460)
- 列出儀表板永不翻譯的詞彙 - [PR #53467](https://github.com/BerriAI/litellm/pull/53467)
- 將模型能力旗標保留在成本對應表中 - [PR #53468](https://github.com/BerriAI/litellm/pull/53468)
- 從成本對應表規則中移除函式名稱 - [PR #53470](https://github.com/BerriAI/litellm/pull/53470)
- 在剩餘的支出計數器測試中斷言分類帳回呼計數，不受線路命令順序影響 - [PR #53471](https://github.com/BerriAI/litellm/pull/53471)
- 預期記錄上傳路由退役，且無金鑰的追蹤上傳回傳 401 - [PR #53474](https://github.com/BerriAI/litellm/pull/53474)
- 將另外七個頁面移至版面框架 - [PR #53477](https://github.com/BerriAI/litellm/pull/53477)
- 遮罩每個測試的動詞，讓引導防護欄無法遮蔽相鄰測試 - [PR #53479](https://github.com/BerriAI/litellm/pull/53479)
- 在編輯將 PR 的手寫說明重設為預留位置時還原它 - [PR #53486](https://github.com/BerriAI/litellm/pull/53486)
- 讓儀表板版面繪製頁面框架 - [PR #53496](https://github.com/BerriAI/litellm/pull/53496)
- 為轉發路由更新 OTLP 上傳測試與 API 型別 - [PR #53517](https://github.com/BerriAI/litellm/pull/53517)
- 為用量讀取可能落入的兩個分鐘植入 io token 計數器 - [PR #53518](https://github.com/BerriAI/litellm/pull/53518)
- 等待被保留的串流本身，再傳送其旁的請求 - [PR #53519](https://github.com/BerriAI/litellm/pull/53519)
- 預設匯出 Claude Code 模型呼叫主體 - [PR #53520](https://github.com/BerriAI/litellm/pull/53520)
- 停止預設匯出 Claude Code 模型呼叫主體（#53520） - [PR #53529](https://github.com/BerriAI/litellm/pull/53529)
- 預期無金鑰的記錄上傳如無金鑰的追蹤上傳般回傳 401 - [PR #53530](https://github.com/BerriAI/litellm/pull/53530)
- 等待團隊封鎖抵達對等 Proxy，再預期新的團隊金鑰遭到拒絕 - [PR #53532](https://github.com/BerriAI/litellm/pull/53532)
- 將七個全高頁面移至版面框架 - [PR #53536](https://github.com/BerriAI/litellm/pull/53536)
- 在 UI 規格中符合更名後的 Virtual Key 與 Admin 標籤 - [PR #53542](https://github.com/BerriAI/litellm/pull/53542)
- 預期 Create Key 團隊下拉選單中只有可建立金鑰的團隊 - [PR #53543](https://github.com/BerriAI/litellm/pull/53543)
- 符合 Skills Hub 搜尋預留位置 - [PR #53544](https://github.com/BerriAI/litellm/pull/53544)
- 預期管理頁面上的 Admin Settings 標題 - [PR #53545](https://github.com/BerriAI/litellm/pull/53545)
- 預期分頁上方頁面標題中的 Models 重新整理動作 - [PR #53549](https://github.com/BerriAI/litellm/pull/53549)
- 從新程式碼中移除敷衍註解與字串 getattr - [PR #53552](https://github.com/BerriAI/litellm/pull/53552)
- 修正 GPT-Live 附加路由遺留失敗的三個單元測試 - [PR #53574](https://github.com/BerriAI/litellm/pull/53574)
- 預期預算更新測試中的結轉防護 - [PR #53575](https://github.com/BerriAI/litellm/pull/53575)
- 在 68 個檔案中以已驗證的型別取代 Unknown - [PR #53642](https://github.com/BerriAI/litellm/pull/53642)
- 給予記錄器模組單一職責，並依關注點拆分它 - [PR #53690](https://github.com/BerriAI/litellm/pull/53690)
- 將秘密遮蔽器移出追蹤 crate - [PR #53709](https://github.com/BerriAI/litellm/pull/53709)
- 在一處為 Rust 目標選擇 Python 記錄器 - [PR #53713](https://github.com/BerriAI/litellm/pull/53713)
- 移除未使用的 sink_layer 與記錄巨集重新匯出 - [PR #53739](https://github.com/BerriAI/litellm/pull/53739)
- 為新的 dict 回傳加上型別，並在團隊清單成員資格中移除字串 getattr - [PR #53771](https://github.com/BerriAI/litellm/pull/53771)
- 等待捨棄警告記錄後再檢查它 - [PR #53842](https://github.com/BerriAI/litellm/pull/53842)
- 預期 Vertex Gemini 對話回應上的預設服務層級 - [PR #53847](https://github.com/BerriAI/litellm/pull/53847)
- 巡覽 Perplexity Orchestrator 對話路由的內部參數 - [PR #53856](https://github.com/BerriAI/litellm/pull/53856)
- 以外來簽署區塊驅動思考簽章重試 - [PR #53874](https://github.com/BerriAI/litellm/pull/53874)
- 預期在內容前遭捨棄的 /v1/messages 嘗試沒有輸出 token - [PR #53885](https://github.com/BerriAI/litellm/pull/53885)
- 為預期的變更更新過時的整合與 e2e 期望 - [PR #53940](https://github.com/BerriAI/litellm/pull/53940)
- 在 Proxy 預先建立記錄物件時，按部署的自訂定價計費 - [PR #53994](https://github.com/BerriAI/litellm/pull/53994)
- 在非同步 cache_control 注入前轉換 Pydantic 訊息 - [PR #54055](https://github.com/BerriAI/litellm/pull/54055)
- 在 rc/1.112.0 上升級版本 - [PR #54114](https://github.com/BerriAI/litellm/pull/54114)
- 再次預期分頁列上的 Models 重新整理動作（rc/1.112.0） - [PR #54206](https://github.com/BerriAI/litellm/pull/54206)
- 預期每個指令碼化 assistants 錯誤狀態上的轉發上游參數 - [PR #54092](https://github.com/BerriAI/litellm/pull/54092)
- 預期上下文視窗錯誤上轉發的提供者代碼 - [PR #54111](https://github.com/BerriAI/litellm/pull/54111)
- 預期 Responses 串流錯誤上提供者的 `flex_unavailable` 代碼 - [PR #54112](https://github.com/BerriAI/litellm/pull/54112)
- 預期串流頂層 ChatGPT 速率限制上轉發的提供者代碼 - [PR #54202](https://github.com/BerriAI/litellm/pull/54202)
- 在支出記錄對等測試中開啟 Rust 資料庫 - [PR #52923](https://github.com/BerriAI/litellm/pull/52923)
- 將 Vertex Claude Code e2e 儲存格從 Sonnet 4.5 移至 Sonnet 4.6 - [PR #54246](https://github.com/BerriAI/litellm/pull/54246)
- 將 Claude Code e2e 矩陣移至 Opus、Sonnet 與 Haiku 5.5、Fable 5.2 與 GPT-6 - [PR #54305](https://github.com/BerriAI/litellm/pull/54305)
- 將這些測試更新回溯移植至 rc/1.112.0 - [PR #55008](https://github.com/BerriAI/litellm/pull/55008)

### 依擁有權領域統計 PR {#pr-roll-up-by-ownership-area}

依擁有權領域統計 PR（總計：760）

- 其他：267
- 模型與提供者：146
- UI：76
- 效能：68
- LLM API 端點：59
- 支出／預算／速率限制：49
- 驗證與管理：45
- 記錄：24
- 防護欄：16
- MCP：9
- 文件：1

## 新貢獻者 {#new-contributors}

- [@abesticode](https://github.com/abesticode) 首次貢獻於 [PR #51014](https://github.com/BerriAI/litellm/pull/51014)
- [@ANAMASGARD](https://github.com/ANAMASGARD) 首次貢獻於 [PR #52520](https://github.com/BerriAI/litellm/pull/52520)
- [@Ayushshuklai](https://github.com/Ayushshuklai) 首次貢獻於 [PR #52295](https://github.com/BerriAI/litellm/pull/52295)
- [@bofenghuang](https://github.com/bofenghuang) 首次貢獻於 [PR #51611](https://github.com/BerriAI/litellm/pull/51611)
- [@drweber](https://github.com/drweber) 首次貢獻於 [PR #48373](https://github.com/BerriAI/litellm/pull/48373)
- [@DucNgn](https://github.com/DucNgn) 首次貢獻於 [PR #52359](https://github.com/BerriAI/litellm/pull/52359)
- [@edvinsq](https://github.com/edvinsq) 首次貢獻於 [PR #53038](https://github.com/BerriAI/litellm/pull/53038)
- [@ellisc42](https://github.com/ellisc42) 首次貢獻於 [PR #53416](https://github.com/BerriAI/litellm/pull/53416)
- [@izzybn](https://github.com/izzybn) 首次貢獻於 [PR #53418](https://github.com/BerriAI/litellm/pull/53418)
- [@kabooboo](https://github.com/kabooboo) 首次貢獻於 [PR #46222](https://github.com/BerriAI/litellm/pull/46222)
- [@kirosvi](https://github.com/kirosvi) 首次貢獻於 [PR #44061](https://github.com/BerriAI/litellm/pull/44061)
- [@minhtuan-ne](https://github.com/minhtuan-ne) 首次貢獻於 [PR #49260](https://github.com/BerriAI/litellm/pull/49260)
- [@nicolasmota](https://github.com/nicolasmota) 首次貢獻於 [PR #51457](https://github.com/BerriAI/litellm/pull/51457)
- [@omarboukherys](https://github.com/omarboukherys) 首次貢獻於 [PR #49682](https://github.com/BerriAI/litellm/pull/49682)
- [@owen-hj](https://github.com/owen-hj) 首次貢獻於 [PR #53406](https://github.com/BerriAI/litellm/pull/53406)
- [@pradeep-ramola](https://github.com/pradeep-ramola) 首次貢獻於 [PR #43501](https://github.com/BerriAI/litellm/pull/43501)
- [@rhea-tk](https://github.com/rhea-tk) 首次貢獻於 [PR #53407](https://github.com/BerriAI/litellm/pull/53407)
- [@Shanmukh-l33t](https://github.com/Shanmukh-l33t) 首次貢獻於 [PR #52840](https://github.com/BerriAI/litellm/pull/52840)
- [@stanley-zhou](https://github.com/stanley-zhou) 首次貢獻於 [PR #50020](https://github.com/BerriAI/litellm/pull/50020)
- [@TheRealKraken](https://github.com/TheRealKraken) 首次貢獻於 [PR #50819](https://github.com/BerriAI/litellm/pull/50819)
- [@ULLAS-7](https://github.com/ULLAS-7) 首次貢獻於 [PR #52852](https://github.com/BerriAI/litellm/pull/52852)
- [@vansh-one](https://github.com/vansh-one) 首次貢獻於 [PR #41192](https://github.com/BerriAI/litellm/pull/41192)
- [@vikashmaddi-sarvam](https://github.com/vikashmaddi-sarvam) 首次貢獻於 [PR #52012](https://github.com/BerriAI/litellm/pull/52012)
- [@xinglan163](https://github.com/xinglan163) 首次貢獻於 [PR #51720](https://github.com/BerriAI/litellm/pull/51720)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.111.0...v1.112.0

