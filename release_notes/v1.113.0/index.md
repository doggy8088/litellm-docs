---
title: "LiteLLM v1.113.0 新增輸入與輸出 token 速率限制及 LDAP 群組同步"
description: "新增每個金鑰與每個團隊的模型輸入與輸出 token 限制、LDAP 群組同步至團隊、每個金鑰、使用者與團隊的語意快取覆寫，以及華為雲 MaaS 提供者。"
slug: "v1-113-0"
date: 2026-12-08T22:14:56
authors:
  - name: Krrish Dholakia
    title: CEO, LiteLLM
    url: https://www.linkedin.com/in/krish-d/
    image_url: https://pbs.twimg.com/profile_images/1298587542745358340/DZv3Oj-h_400x400.jpg
  - name: Ishaan Jaff
    title: CTO, LiteLLM
    url: https://www.linkedin.com/in/reffajnaahsi/
    image_url: https://avatars.githubusercontent.com/u/1613813310264340481/lz54oEiB_400x400.jpg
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
docker.litellm.ai/berriai/litellm:1.113.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.0
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.113.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.0) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

本說明將 `v1.113.0` 與前一個穩定版本 `v1.112.0` 比較。rc.1 之後加入發行線的變更——包括 rc.2 以及穩定標籤之前回溯移植的修復——列在[納入 v1.113.0-rc.1 切版之後的變更](#included-after-the-v11130-rc1-cut)之下。

面向客戶的變更列在最前面。測試、CI 與內部變更列在底部。

:::danger Breaking Changes

自 [`v1.112.0`](/release_notes/v1.112.0/v1-112-0)（前一個穩定版本）以來的變更，升級時需要採取行動。

**當參數捨棄功能關閉時，透過 Responses API 路由至 OpenAI 模型的 `/v1/messages` 請求若包含 `container`、`top_k`、`inference_geo` 或不受支援的工具 `allowed_callers` 值，現在會回傳 HTTP 400。**`allowed_callers: ["direct"]` 的工具仍可運作。為確保既有用戶端繼續運作，請在相關部署上設定 `drop_params: true`。LiteLLM 將如 v1.113.0 之前一樣捨棄不受支援的欄位。

在 `config.yaml` 中，將 `drop_params: true` 加入 `model_list` 內該部署既有的 `litellm_params`，然後重新啟動 proxy 以載入設定。

```yaml
model_list:
  - model_name: my-openai-model
    litellm_params:
      model: openai/gpt-5-mini
      api_key: os.environ/OPENAI_API_KEY
      drop_params: true
```

對於資料庫支援的部署，請在 Admin UI 中開啟該模型，選取 **Edit Settings**，將 `"drop_params": true` 加入 **LiteLLM Params** JSON，然後選取 **Save Changes**。若要全 proxy 啟用，請在 `config.yaml` 的 `litellm_settings` 下設定 `drop_params: true`。請參閱 [Drop Unsupported Params](/docs/completion/drop_params)。

用戶端也可以直接在請求中省略不受支援的欄位。作為同一變更的一部分，1 小時快取標記會以 2 倍寫入 OpenAI 的 12 小時快取，而金鑰允許清單、工具政策與內容防護欄現在適用於任何模型上的 MCP。請參閱 [PR #54173](https://github.com/BerriAI/litellm/pull/54173)。

**非管理員金鑰需要在 `allowed_passthrough_routes` 中加入 `/watsonx` 與 `/langfuse`。** 這些傳遞路由會以 proxy 自身的憑證轉發，過去任何有效的金鑰都可以使用它們。非管理員金鑰現在會失去 `/watsonx` 與 `/langfuse`，直到管理員授予該路由，因此請為使用這些路由的金鑰將兩個路由都加入 `allowed_passthrough_routes`。請參閱 [PR #55007](https://github.com/BerriAI/litellm/pull/55007)。

**設定中自訂防護欄路徑命名了執行個體時，proxy 會拒絕啟動。** 過去命名執行個體的防護欄路徑會被靜默跳過，因此 proxy 看似健康地啟動，但防護欄從未執行。這類設定現在會停止啟動並使 `--validate_config` 失敗。請將自訂防護欄路徑指向類別，而非執行個體。請參閱 [PR #50838](https://github.com/BerriAI/litellm/pull/50838)。

**`/typesafe/...` 傳遞路由已移除，現在會回應 404。** 請將呼叫端移至 `/v1/systemone`（使用原生請求主體）或 `/v1/decisions`（使用 OpenAI 格式的主體）。請參閱 [PR #52165](https://github.com/BerriAI/litellm/pull/52165)。

**當請求在 `litellm_params_template` 中設定 Gemini 端點時，`/v1beta/agents` 會回應 400。** 請改為在 proxy 上設定 `GEMINI_API_BASE`，不要逐請求傳送 `api_base`。請參閱 [PR #56319](https://github.com/BerriAI/litellm/pull/56319)。

:::

## 重點摘要 {#key-highlights}

- **Token 速率限制**：v3 速率限制器中每個金鑰與每個團隊的模型輸入與輸出 token 限制（ITPM/OTPM）
- **LDAP 群組同步**：LDAP 群組同步至團隊成員資格，寫入開啟時，LDAP 對相符的團隊具有權威性
- **語意快取控制**：每個金鑰、使用者與團隊的語意快取開關、相似度閾值與 TTL 覆寫
- **Lens**：已驗證的 SDK 回呼會將追蹤傳送至 Lens，無需手動設定 OTLP
- **新提供者**：華為雲 MaaS，附成本對應定價
- **啟動**：使用資料庫的 proxy 在 Python 3.10 與 prisma 0.13+ 上不再於啟動時當機，自 v1.111.0 起損壞 {/* keep-python-version */}
- **Worker 回收**：Worker 回收時，池化 keep-alive 連線上的請求不再被捨棄，自 v1.107.0 起損壞
- **Redis**：Redis 連線數不再每 10 分鐘攀升，因為非同步連線池已重複使用
- **Presidio**：串流與非串流工具呼叫中的 PII 現在會被遮罩
- **Prometheus**：使用 `PROMETHEUS_MULTIPROC_DIR` 或獨立的指標連接埠時，直方圖與指標已恢復，自 v1.110.0 起損壞

## 納入 v1.113.0-rc.1 切版之後的變更 {#included-after-the-v11130-rc1-cut}

- 當請求在 `litellm_params_template` 中設定 Gemini 端點時，`/v1beta/agents` 會回應 400，因此請改為在 proxy 上設定 `GEMINI_API_BASE`（rc.2） - [PR #56319](https://github.com/BerriAI/litellm/pull/56319)
- 帶金鑰的請求在拒絕資料庫啟動參數的自管 PgBouncer 之後不再失敗。此問題自 v1.112.0 起損壞 - [PR #56231](https://github.com/BerriAI/litellm/pull/56231)、[PR #56306](https://github.com/BerriAI/litellm/pull/56306)
- 帶金鑰的請求在使用 `sslmode=verify-ca` 時不再回傳 503 `no_db_connection`，包括 IAM 或 Entra token 重新整理重建資料庫 URL 之後。此問題自 v1.112.0 起損壞 - [PR #56043](https://github.com/BerriAI/litellm/pull/56043)、[PR #56307](https://github.com/BerriAI/litellm/pull/56307)、[PR #56308](https://github.com/BerriAI/litellm/pull/56308)
- 共用 Postgres 的 proxy 一次最多傳送兩個支出批次，因此支出交付不再使資料庫過載。此問題自 v1.111.0 起損壞 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)、[PR #56622](https://github.com/BerriAI/litellm/pull/56622)
- proxy 與遷移工作能在根檔案系統唯讀且沒有可寫入暫存目錄的 pod 上啟動 - [PR #55719](https://github.com/BerriAI/litellm/pull/55719)、[PR #55932](https://github.com/BerriAI/litellm/pull/55932)
- 多個複本同時重新整理同一使用者的 token 時，MCP OAuth 工作階段不再中斷，且被撤銷的存取 token 會重新整理一次，而非失敗 - [PR #54808](https://github.com/BerriAI/litellm/pull/54808)、[PR #54814](https://github.com/BerriAI/litellm/pull/54814)、[PR #56934](https://github.com/BerriAI/litellm/pull/56934)
- MCP OAuth 重新整理中斷與錯誤的用戶端密鑰不再提示登入，也不再在 500 與 503 之間循環 - [PR #54810](https://github.com/BerriAI/litellm/pull/54810)、[PR #56934](https://github.com/BerriAI/litellm/pull/56934)
- 已失效的 MCP OAuth 授權不再顯示為已連線，且失敗的重新整理或緩慢的中斷連線不再抹除較新的登入 - [PR #54812](https://github.com/BerriAI/litellm/pull/54812)、[PR #54816](https://github.com/BerriAI/litellm/pull/54816)、[PR #56934](https://github.com/BerriAI/litellm/pull/56934)
- 受管理的 MCP OAuth 重新驗證會回傳登入挑戰，而非 200 工具錯誤 - [PR #54815](https://github.com/BerriAI/litellm/pull/54815)、[PR #56934](https://github.com/BerriAI/litellm/pull/56934)
- `runwayml/kling_4` 4K 片段以 4K 費率計費，而非已到期的 720p 促銷費率 - [PR #56286](https://github.com/BerriAI/litellm/pull/56286)、[PR #56985](https://github.com/BerriAI/litellm/pull/56985)

## 新增提供者與端點 {#new-providers-and-endpoints}

### 新增提供者（1 個新提供者） {#new-providers-1-new-provider}

| 提供者 | 支援的 LiteLLM 端點 | 說明 |
| --- | --- | --- |
| 華為雲 MaaS | `/v1/chat/completions`、`/v1/responses`、`/v1/messages` | `huawei_maas/` 下的 GLM 5.3、GLM 5.2 與 DeepSeek V4.1 Flash，附成本對應定價 |

## 新模型 / 已更新模型 {#new-models--updated-models}

#### 新模型支援（45 個新型錄項目） {#new-model-support-45-new-catalog-entries}

數量為與 `v1.112.0` 相比的新型錄識別碼，包含別名與區域變體。價格為此版本內附的數值，以美元計，執行階段定價對應重新載入時可能會更新。

| 提供者 | 模型 | 上下文視窗 | 輸入（$/每 100 萬 token） | 輸出（$/每 100 萬 token） | 功能 / 特殊定價 |
| --- | --- | --- | --- | --- | --- |
| Amazon Bedrock | `us-gov.openai.gpt-5.6-cyber` | 922,000 | $16.875 | $101.25 | 聊天；推理；視覺；工具呼叫 |
| Databricks | `databricks/databricks-gemini-nano-banana-2-1` | 131,072 | $1.87502 | $9.37503 | 聊天；視覺；提示快取；每 100 萬個圖像輸出 token $37.49998 |
| Databricks | `databricks/databricks-kimi-k3-1-pro-fast` | 1,048,576 | $1.99997 | $9.99999 | 聊天；推理；視覺；工具呼叫；提示快取 |
| Databricks | `databricks/system.ai.gemini-4-neon` | 1,048,576 | $3 | $15 | 聊天；推理；視覺；工具呼叫；提示快取；音訊輸入；影片輸入 |
| ElevenLabs | `elevenlabs/scribe_v2_realtime` | - | - | - | 轉錄；音訊輸入；每秒輸入 $0.000061 |
| ElevenLabs | `elevenlabs/scribe_v2_realtime/keyterms` | - | - | - | 轉錄；每秒輸入 $0.000014 |
| fal.ai | `fal_ai/krea/v3/edit/lora` | - | - | - | 圖像生成；視覺；每張圖片 $0.26 |
| fal.ai | `fal_ai/krea/v3/text-to-image/lora` | - | - | - | 圖像生成；每張圖片 $0.12 |
| fal.ai | `fal_ai/recraft/vectorize/pro` | - | - | - | 圖像生成；視覺；每張圖片 $0.04 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/models/glm-5p3-spot` | 1,048,576 | $0.7 | $2.2 | 聊天；推理；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/models/hy4-flash` | 524,288 | $0.07 | $0.281 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/models/inkling-2-small` | 1,048,576 | $0.3 | $1 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/models/qwen4-max` | 262,144 | $1.5 | $4.5 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/glm-5p3-flash-flex` | 1,048,576 | $0.075 | $0.25 | 聊天；視覺；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/glm-5p3-flex` | 1,048,576 | $0.7 | $2.2 | 聊天；推理；工具呼叫；提示快取；結構化輸出 |
| Fireworks AI | `fireworks_ai/accounts/fireworks/routers/kimi-k3p1-pro-ultrafast` | 1,048,576 | $5 | $25 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出 |
| 華為雲 MaaS | `huawei_maas/deepseek-v4.1-flash` | 1,000,000 | $0.3 | $1.2 | 聊天；推理；視覺；工具呼叫；提示快取 |
| 華為雲 MaaS | `huawei_maas/deepseek-v4.1-flash-1017` | 1,000,000 | $0.3 | $1.2 | 聊天；推理；視覺；工具呼叫；提示快取 |
| 華為雲 MaaS | `huawei_maas/glm-5.2` | 1,000,000 | $1.4 | $4.4 | 聊天；推理；工具呼叫 |
| 華為雲 MaaS | `huawei_maas/glm-5.3` | 1,000,000 | $1.4 | $4.4 | 聊天；推理；工具呼叫；提示快取 |
| MiniMax | `minimax/MiniMax-H3-Image` | - | $2.3 | - | 圖像生成；每 100 萬個圖像輸出 token $3.8 |
| MiniMax | `minimax/MiniMax-H3-Image-Highspeed` | - | $2.3 | - | 圖像生成；每 100 萬個圖像輸出 token $7.6 |
| Nace | `nace/parse-high` | - | - | - | OCR；每頁 $0.007 |
| Nace | `nace/parse-low` | - | - | - | OCR；每頁 $0.0035 |
| Nace | `nace/parse-medium` | - | - | - | OCR；每頁 $0.005 |
| NVIDIA NIM | `nvidia_nim/moonshotai/kimi-k3.1-pro` | - | - | - | 聊天 |
| OpenAI | `gpt-6-astra-healthcare` | 922,000 | $10 | $50 | Responses；推理；視覺；工具呼叫；提示快取；結構化輸出；PDF 輸入；電腦操作；網頁搜尋 |
| OpenAI | `gpt-6.1-sol-healthcare` | 922,000 | $2 | $10 | Responses；推理；視覺；工具呼叫；提示快取；結構化輸出；PDF 輸入；電腦操作；網頁搜尋 |
| OpenAI | `gpt-6.2-astra-healthcare` | 922,000 | $8 | $40 | Responses；推理；視覺；工具呼叫；提示快取；結構化輸出；PDF 輸入；電腦操作；網頁搜尋 |
| OpenAI | `gpt-6.2-sol-healthcare` | 922,000 | $2 | $10 | Responses；推理；視覺；工具呼叫；提示快取；結構化輸出；PDF 輸入；電腦操作；網頁搜尋 |
| Together AI | `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1017-fast` | 1,048,576 | $0.6 | $2.4 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出 |
| Vertex AI | `vertex_ai/gemini-4-neon-cyber-permissive` | 1,048,576 | $3 | $15 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出；PDF 輸入；電腦操作；網頁搜尋；音訊輸入；影片輸入 |
| Volcengine | `volcengine/dola-seedream-5-0-flash-260915` | - | - | - | 圖像生成；每張圖片 $0.018 |
| Volcengine | `volcengine/dola-seedream-5-0-pro-260628` | - | - | - | 圖像生成；每張圖片 $0.09 |
| Volcengine | `volcengine/dola-seedream-5-5-261028` | - | - | - | 圖像生成；每張圖片 $0.035 |
| Volcengine | `volcengine/doubao-seedream-4-0-20260415` | - | - | - | 圖像生成；每張圖片 $0.028571 |
| Volcengine | `volcengine/doubao-seedream-4-0-260415` | - | - | - | 圖像生成；每張圖片 $0.028571 |
| Volcengine | `volcengine/doubao-seedream-5-0-flash-260915` | - | - | - | 圖像生成；每張圖片 $0.017143 |
| Volcengine | `volcengine/doubao-seedream-5-0-pro-260628` | - | - | - | 圖像生成；每張圖片 $0.085714 |
| Volcengine | `volcengine/doubao-seedream-5-5-261028` | - | - | - | 圖像生成；每張圖片 $0.032857 |
| Volcengine | `volcengine/seedream-4-0-250828` | - | - | - | 圖像生成；每張圖片 $0.03 |
| Volcengine | `volcengine/seedream-4-5-251128` | - | - | - | 圖像生成；每張圖片 $0.04 |
| Volcengine | `volcengine/seedream-5-0-lite-260128` | - | - | - | 圖像生成；每張圖片 $0.035 |
| xAI | `xai/grok-4.6-latest` | 500,000 | $2 | $6 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出；網頁搜尋 |
| xAI | `xai/grok-4.7-latest` | 500,000 | $2 | $6 | 聊天；推理；視覺；工具呼叫；提示快取；結構化輸出；網頁搜尋 |

### Amazon Bedrock {#amazon-bedrock}

- 新增 Claude Opus 4.5 模型的 2027 年 5 月 23 日終止支援日期 - [PR #53933](https://github.com/BerriAI/litellm/pull/53933)
- 新增 Bedrock GovCloud `us-gov.openai.gpt-5.6-cyber` 的模型卡片價格定價 - [PR #54277](https://github.com/BerriAI/litellm/pull/54277)
- 在 Rust 閘道上新增 Claude 在 `bedrock_mantle` 提供者上的原生定價與服務 - [PR #54946](https://github.com/BerriAI/litellm/pull/54946)
- 修正 Bedrock 模型探索忽略已設定的控制平面端點的問題 - [PR #50840](https://github.com/BerriAI/litellm/pull/50840)
- 修正共用 `$defs` 的小型 Bedrock 工具造成一分鐘 worker 停滯的問題 - [PR #51137](https://github.com/BerriAI/litellm/pull/51137)
- 修正 `api_base` 為空或執行階段端點為空的 Bedrock 部署失敗的問題 - [PR #51244](https://github.com/BerriAI/litellm/pull/51244)
- 修正 Bedrock invoke `/v1/messages` 上電腦與瀏覽器工具組的 400 錯誤 - [PR #51756](https://github.com/BerriAI/litellm/pull/51756)
- 修正過期的 AWS SSO 登入或缺少設定檔回傳 500 而非 401 的問題 - [PR #53362](https://github.com/BerriAI/litellm/pull/53362)
- 修正 Bedrock Nova 2 上 OpenAI SDK embeddings 的 `encoding_format` 400 錯誤 - [PR #53755](https://github.com/BerriAI/litellm/pull/53755)
- 修正 `bedrock/invoke/<id>` 與 `bedrock/converse/<id>` 模型的 Bedrock 傳遞 `UnknownOperationException` - [PR #53836](https://github.com/BerriAI/litellm/pull/53836)
- 修正 Bedrock Invoke、Mantle 與 Databricks 上 `server-side-fallback` beta 的 `/v1/messages` 400 錯誤 - [PR #53857](https://github.com/BerriAI/litellm/pull/53857)
- 修正 Bedrock 備援上轉發的 Anthropic 金鑰取代 IAM 驗證的問題 - [PR #54209](https://github.com/BerriAI/litellm/pull/54209)
- 修正包含 `propertyNames` 的 Mantle gemma-4 工具結構描述 400 錯誤 - [PR #54214](https://github.com/BerriAI/litellm/pull/54214)
- 修正傳遞 Bedrock Mantle Messages 呼叫記錄 $0 或以 Anthropic 費率計費的問題 - [PR #54236](https://github.com/BerriAI/litellm/pull/54236)
- 修正僅設定 token 價格的部署上 Nova 音訊與影片 embeddings 計費 $0 的問題，自 v1.112.0 起損壞 - [PR #54304](https://github.com/BerriAI/litellm/pull/54304)
- 修正 Claude Code 在對話中途加入工具並使用 `inline-tools-2026-09-15` 時 Bedrock Invoke 的 400 錯誤 - [PR #55032](https://github.com/BerriAI/litellm/pull/55032)

### Anthropic {#anthropic}

- 在成本對應中新增 `claude-opus-4-5` 的 2027 年 1 月 22 日退役日期 - [PR #53883](https://github.com/BerriAI/litellm/pull/53883)
- 修正混合 Claude 與 Gemini 群組傳送未簽署 thinking 區塊時，Claude 在 `/v1/messages` 上的 400 錯誤 - [PR #51793](https://github.com/BerriAI/litellm/pull/51793)
- 修正 safeguards 分類器與壓縮摘要呼叫記錄在隨機工作階段 id 之下的問題 - [PR #53405](https://github.com/BerriAI/litellm/pull/53405)
- 修正格式錯誤的 `thinking_blocks` 造成的 500 錯誤，現在會回應 400 並指明該欄位 - [PR #53762](https://github.com/BerriAI/litellm/pull/53762)
- 修正錯誤訊框跟在 `message_start` 之後時記錄 1 個幻影輸出 token 的問題，現在記錄 0 - [PR #53914](https://github.com/BerriAI/litellm/pull/53914)
- 修正 Anthropic 快取 token 未計入用量型路由所用回應 token 總數的問題 - [PR #53999](https://github.com/BerriAI/litellm/pull/53999)
- 修正訊息歷史中出現清單或物件 advisor 區塊 id 時的 500 錯誤 - [PR #54167](https://github.com/BerriAI/litellm/pull/54167)
- 修正 Anthropic 備援上繼承的 Anthropic 金鑰取代已設定的 bearer 憑證的問題 - [PR #54271](https://github.com/BerriAI/litellm/pull/54271)
- 修正串流 `/v1/messages`、`/anthropic` 傳遞與 Foundry Claude 的速率限制量測未更新的問題 - [PR #54373](https://github.com/BerriAI/litellm/pull/54373)

### Azure {#azure}

- 修正串流 Azure 聊天捨棄 `prompt_filter_results` 與結束區塊 `content_filter_results` 的問題 - [PR #50932](https://github.com/BerriAI/litellm/pull/50932)
- 修正傳遞至新 Azure AI Search 索引時，在每個執行個體同步前會以 500 失敗的問題 - [PR #51098](https://github.com/BerriAI/litellm/pull/51098)
- 修正非同步 Azure 轉錄忽略部署的 `api_version` 的問題 - [PR #53400](https://github.com/BerriAI/litellm/pull/53400)
- 修正模型符合非 Azure 群組時 `/azure/...` 傳遞回應 500 的問題，自 v1.109.1 起損壞 - [PR #53904](https://github.com/BerriAI/litellm/pull/53904)
- 修正 `azure_ai/kimi-k3.1-pro` 限制為 1,000,000 個輸入與 262,144 個輸出 token - [PR #54057](https://github.com/BerriAI/litellm/pull/54057)
- 修正四個 Azure gpt-chat-latest 模型的棄用日期以符合退役時程 - [PR #54555](https://github.com/BerriAI/litellm/pull/54555)
- 修正頁面範圍重疊時 Azure Document Intelligence 輸出過度使用記憶體的問題 - [PR #54568](https://github.com/BerriAI/litellm/pull/54568)
- 修正 `azure_ai` 部署在 `/v1/messages` 上用戶端 `anthropic-beta` 標頭被捨棄的問題 - [PR #55113](https://github.com/BerriAI/litellm/pull/55113)
- 將五個 `azure_ai` 模型的退役日期改為 Azure 所說明的較晚日期 - [PR #54067](https://github.com/BerriAI/litellm/pull/54067)、[PR #54184](https://github.com/BerriAI/litellm/pull/54184)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 在聊天完成上新增 Gemini 頁面與試算表切片選項及 Files API 參照 - [PR #52611](https://github.com/BerriAI/litellm/pull/52611)
- 新增 `vertex_ai/gemini-4-neon-cyber-permissive` 的成本追蹤 - [PR #53896](https://github.com/BerriAI/litellm/pull/53896)
- 新增四個 Vertex Gemini 圖像模型的 Flex 圖像輸出 token 價格 - [PR #54718](https://github.com/BerriAI/litellm/pull/54718)
- 修正 Gemini 圖像拒絕回傳 200 與 `data: []` 的問題，現在會回傳錯誤 - [PR #29125](https://github.com/BerriAI/litellm/pull/29125)
- 修正 Gemini TTS 在 `format: pcm16` 時回傳 WAV，以及 `/v1/audio/speech` 上標頭重複的問題 - [PR #51145](https://github.com/BerriAI/litellm/pull/51145)
- 修正最後一則使用者訊息為空時較新 Gemini 模型的 400 錯誤 - [PR #51311](https://github.com/BerriAI/litellm/pull/51311)
- 修正缺少圖像或提示時 Vertex Imagen 圖像編輯回傳 `ValueError` 而非 400 `BadRequestError` 的問題 - [PR #52538](https://github.com/BerriAI/litellm/pull/52538)
- 修正 Gemini 圖像 `size` 與 `imageConfig` 被忽略的問題，無法對應的值現在會回傳 400 - [PR #53580](https://github.com/BerriAI/litellm/pull/53580)
- 修正格式錯誤且無輸出的 Gemini 批次行被回報為成功的問題 - [PR #53957](https://github.com/BerriAI/litellm/pull/53957)
- 修正 Gemini embedding `video_metadata` 未取樣任何影格的問題，現在會回應 400 而非 500 - [PR #54086](https://github.com/BerriAI/litellm/pull/54086)
- 修正 Gemini Chat Completions 拒絕 `tool_choice` 值 `validated` 的問題 - [PR #54191](https://github.com/BerriAI/litellm/pull/54191)
- 修正 Gemini TTS 聊天完成上 `wav` 作為 `audio.format` 的 400 錯誤 - [PR #54289](https://github.com/BerriAI/litellm/pull/54289)
- 修正 `gemini/gemini-2.5-flash-image` Flex 圖像輸出 token 以標準費率計費的問題 - [PR #54331](https://github.com/BerriAI/litellm/pull/54331)
- 修正後續輪次的 `cache_control` 僅快取該輪次的問題，該問題導致 Gemini 400 或錯誤答案，自 v1.105.0 起損壞 - [PR #54434](https://github.com/BerriAI/litellm/pull/54434)
- 修正用戶端提早中斷連線時 `streamGenerateContent` 呼叫缺少成功記錄與支出的問題 - [PR #54545](https://github.com/BerriAI/litellm/pull/54545)
- 修正 Gemini 4 模型上附 `cache_control` 的 `/v1/messages` 以 400 失敗的問題 - [PR #54999](https://github.com/BerriAI/litellm/pull/54999)
- 將 `/gemini` 上的 `GET /v1beta/files` 改為僅列出呼叫金鑰擁有的檔案，管理員仍可看到全部 - [PR #54308](https://github.com/BerriAI/litellm/pull/54308)
- 透過串流請求主體改善並行 Vertex 圖像編輯的記憶體使用 - [PR #53877](https://github.com/BerriAI/litellm/pull/53877)

### OpenAI {#openai}

- 新增四個 OpenAI Healthcare 模型設定與定價，以便追蹤支出 - [PR #54199](https://github.com/BerriAI/litellm/pull/54199)
- 修正 `gpt-chat-latest` 與 `chat-latest` 模型上的 `max_tokens` 400 錯誤與 Claude Code 失敗 - [PR #51151](https://github.com/BerriAI/litellm/pull/51151)
- 修正透過 `/openai` 的 Agents API 工作階段呼叫記錄 $0 支出的問題，預算現在會生效 - [PR #51237](https://github.com/BerriAI/litellm/pull/51237)
- 修正 `background: true` 傳遞回應記錄 $0 而非向建立金鑰計費的問題 - [PR #53586](https://github.com/BerriAI/litellm/pull/53586)
- 修正傳送 `markup` 檔案時 GPT Image 2.5 `image_edit` 的 400 錯誤 - [PR #53815](https://github.com/BerriAI/litellm/pull/53815)
- 修正 `drop_params` 未套用至 `openai/` 聊天、Responses 與 `/v1/messages` 上推理物件的問題 - [PR #53865](https://github.com/BerriAI/litellm/pull/53865)
- 修正 o3 `reasoning_effort` 為 minimal 或 none 的問題，現在會隨 `drop_params` 捨棄或明確拒絕 - [PR #54066](https://github.com/BerriAI/litellm/pull/54066)
- 修正 `chat-latest` 最大輸入 token，現在為 272000 而非 400000 - [PR #54260](https://github.com/BerriAI/litellm/pull/54260)
- 修正圖像編輯在命名 LiteLLM 檔案 id 時失敗的問題，改為傳送部署的 OpenAI 檔案 id - [PR #54274](https://github.com/BerriAI/litellm/pull/54274)
- 修正 OpenAI 傳遞呼叫在支出與預算中忽略部署自訂 `model_info` 價格的問題 - [PR #54551](https://github.com/BerriAI/litellm/pull/54551)

### 其他提供者 {#other-providers}

- 在 `/v1/images/generations` 與 `/v1/images/edits` 上新增 MiniMax-H3-Image 支援，附支出追蹤 - [PR #50881](https://github.com/BerriAI/litellm/pull/50881)
- 新增 Nace `nace/parse-*` 文件解析作為 `/v1/ocr` 上的 OCR 提供者，附支出追蹤 - [PR #52519](https://github.com/BerriAI/litellm/pull/52519)
- 新增 `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1017-fast` 的成本追蹤 - [PR #53906](https://github.com/BerriAI/litellm/pull/53906)
- 新增 `databricks/databricks-gpt-5-nano` 的 2026 年 12 月 11 日退役日期 - [PR #53907](https://github.com/BerriAI/litellm/pull/53907)
- 新增 fal.ai `fal_ai/recraft/vectorize/pro` 與 FLUX 3 Max 影片促銷定價至 12 月 7 日 - [PR #53974](https://github.com/BerriAI/litellm/pull/53974)
- 為另外 19 個 Perplexity Agent API 模型新增函式工具支援，新模型預設取得工具 - [PR #54047](https://github.com/BerriAI/litellm/pull/54047)
- 新增 Volcengine Ark Seedream 圖像生成、編輯與定價 - [PR #54076](https://github.com/BerriAI/litellm/pull/54076)
- 新增華為雲 MaaS 提供者，附成本對應定價 - [PR #54225](https://github.com/BerriAI/litellm/pull/54225)
- 新增 Fireworks Qwen4 Max 與 Hy4 Flash 無伺服器定價，請求不再以 $0 追蹤 - [PR #54237](https://github.com/BerriAI/litellm/pull/54237)
- 新增 Fal Krea 3 LoRA 文字轉圖像與編輯模型的定價 - [PR #54380](https://github.com/BerriAI/litellm/pull/54380)
- 新增 xAI `grok-4.6-latest` 與 `grok-4.7-latest` 的定價，以及 `xai/grok-4.6` 的批次價格 - [PR #54381](https://github.com/BerriAI/litellm/pull/54381)
- 新增 Fireworks Inkling 2 Small 定價，其請求不再以 $0 追蹤 - [PR #54499](https://github.com/BerriAI/litellm/pull/54499)
- 新增 Fireworks GLM 5.3 Flex、GLM 5.3 Flash Flex 與 GLM 5.3 Spot 定價 - [PR #54560](https://github.com/BerriAI/litellm/pull/54560)
- 將 Databricks Gemini Nano Banana 2.1、Gemini 4 Neon 與 Kimi K3.1 Pro Fast 加入模型成本對應 - [PR #54745](https://github.com/BerriAI/litellm/pull/54745)
- 在成本對應中新增 xAI `grok-code-fast` 與 `grok-code-fast-1-0825` 的退役日期 - [PR #54764](https://github.com/BerriAI/litellm/pull/54764)
- 修正 OpenRouter 串流捨棄僅攜帶 `reasoning_details` 的區塊的問題，例如 Claude 的 thinking 簽章 - [PR #48412](https://github.com/BerriAI/litellm/pull/48412)
- 修正串流 vLLM 聊天捨棄 `prompt_token_ids`，以及訊息記錄關閉時支出列儲存提示文字的問題 - [PR #51087](https://github.com/BerriAI/litellm/pull/51087)
- 修正 DeepSeek V4 在 `/v1/messages` 上忽略 `output_config.effort` 與 `thinking` 的問題 - [PR #51317](https://github.com/BerriAI/litellm/pull/51317)
- 修正訊息包含 HTML 或純文字文件時 GitHub Copilot 的 `invalid_pdf_request` 錯誤 - [PR #53554](https://github.com/BerriAI/litellm/pull/53554)
- 修正 Ollama 模型資訊查詢忽略呼叫的 `api_base` 與 `api_key` 的問題，並新增重試 - [PR #53830](https://github.com/BerriAI/litellm/pull/53830)
- 修正 Perplexity agent 模型在聊天完成上拒絕或捨棄函式工具的問題 - [PR #53952](https://github.com/BerriAI/litellm/pull/53952)
- 修正 `drop_params` 開啟時 Mistral 拒絕未知訊息欄位的問題 - [PR #53962](https://github.com/BerriAI/litellm/pull/53962)、[PR #54040](https://github.com/BerriAI/litellm/pull/54040)
- 修正 `nvidia_nim/` 聊天呼叫上 `logprobs` 與 `top_logprobs` 的 400 錯誤 - [PR #54008](https://github.com/BerriAI/litellm/pull/54008)
- 修正 OpenRouter 模型的空上下文視窗與輸出限制，現在改為讀取 OpenRouter 的型錄 - [PR #54046](https://github.com/BerriAI/litellm/pull/54046)
- 修正串流 watsonx 聊天呼叫回報預估 token 數而非提供者用量資料的問題 - [PR #54052](https://github.com/BerriAI/litellm/pull/54052)
- 修正 Fireworks `hy4-flash` 最大輸入 token，現在為 524288 而非 262144 - [PR #54265](https://github.com/BerriAI/litellm/pull/54265)
- 修正 `zai/glm-5.3` 上 `reasoning_effort` 與 `/v1/messages` thinking 的 400 錯誤 - [PR #54279](https://github.com/BerriAI/litellm/pull/54279)
- 修正 ghe.com 共用登入的 GitHub Copilot 請求失敗的問題，自 v1.110.0 起損壞 - [PR #54366](https://github.com/BerriAI/litellm/pull/54366)
- 修正成本對應中 Baseten DeepSeek-V4.1-Flash-Fast 被列為支援回應結構描述的問題 - [PR #54669](https://github.com/BerriAI/litellm/pull/54669)
- 修正 DashScope rerank 儘管已設定費率卻回報 $0 成本的問題 - [PR #54801](https://github.com/BerriAI/litellm/pull/54801)
- 促銷結束後，將 Together AI `together_ai/Qwen/Qwen4-Max` 的定價改為一般費率 - [PR #53973](https://github.com/BerriAI/litellm/pull/53973)
- 將四個 Together AI 模型的棄用日期改為 2026-12-09 - [PR #54558](https://github.com/BerriAI/litellm/pull/54558)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 修正分叉的 `/v1/responses` 工作階段重播每一輪而非僅重播其祖先輪次的問題 - [PR #49519](https://github.com/BerriAI/litellm/pull/49519)
- 修正 Responses WebSocket 關閉後 TPM 受限金鑰的 429 錯誤，自 v1.107.0 起損壞 - [PR #51086](https://github.com/BerriAI/litellm/pull/51086)
- 修正縮短的工具名稱在 `/v1/responses` 上的回覆、工具權限與支出記錄中解析不一致的問題 - [PR #53269](https://github.com/BerriAI/litellm/pull/53269)
- 修正 Responses 請求橋接至聊天完成時，過長工具呼叫 ID 的失敗 - [PR #53390](https://github.com/BerriAI/litellm/pull/53390)
- 修正 Responses WebSocket 輪次跳過 HTTP 請求會命中的部署 `itpm` 限制的問題 - [PR #53594](https://github.com/BerriAI/litellm/pull/53594)
- 修正偽造的 `/v1/responses` 串流之後備援時的 `invalid_encrypted_content` 400 錯誤 - [PR #53746](https://github.com/BerriAI/litellm/pull/53746)
- 修正 Responses WebSocket 在開啟時被拒絕時，`max_parallel_requests` 槽位仍被佔用的問題 - [PR #53902](https://github.com/BerriAI/litellm/pull/53902)
- 修正 Responses 上串流工具呼叫引數以 JSON 物件而非字串送達的問題 - [PR #53953](https://github.com/BerriAI/litellm/pull/53953)
- 修正 `/v1/responses` 上的 `background_options` 在送達 OpenAI 之前被捨棄的問題 - [PR #53991](https://github.com/BerriAI/litellm/pull/53991)
- 修正超過 64 個字元的重播工具名稱與共用 MCP 標籤的防護欄編輯造成的 400 與 500 錯誤 - [PR #54240](https://github.com/BerriAI/litellm/pull/54240)
- 修正已取消原生 `/v1/responses` 串流的支出，改為使用提供者回報的用量 - [PR #54752](https://github.com/BerriAI/litellm/pull/54752)
- 修正取消或刪除背景回應後，其提供者串流仍在執行的問題 - [PR #54789](https://github.com/BerriAI/litellm/pull/54789)
- 將聊天橋接 `/v1/responses` 上未知的 `previous_response_id` 改為回應 400 - [PR #53766](https://github.com/BerriAI/litellm/pull/53766)

### 聊天完成 {#chat-completions}

- 修正 OpenAI SDK 3 上聊天完成缺少 `access_programs` 與提示快取欄位的問題 - [PR #51814](https://github.com/BerriAI/litellm/pull/51814)
- 修正代管 vLLM 與 Azure 就地改寫呼叫者自身的 `messages` 部分的問題 - [PR #51841](https://github.com/BerriAI/litellm/pull/51841)
- 修正串流聊天區塊在最後一個區塊之前省略 `finish_reason: null` 的問題，Mistral SDK 會拒絕此情形 - [PR #53876](https://github.com/BerriAI/litellm/pull/53876)
- 修正閘道聊天用量捨棄 Python proxy 回報的欄位的問題 - [PR #54166](https://github.com/BerriAI/litellm/pull/54166)
- 修正系統優先 Qwen 部署上對話中途系統訊息的 400 錯誤 - [PR #54347](https://github.com/BerriAI/litellm/pull/54347)
- 修正 `azure_ai`、`databricks` 與 Vertex Model Garden 上中途上游中斷顯示為乾淨 `stop` 的問題 - [PR #54443](https://github.com/BerriAI/litellm/pull/54443)
- 修正透過 Responses API 橋接的聊天串流中拒絕文字遺失的問題 - [PR #54496](https://github.com/BerriAI/litellm/pull/54496)
- 修正 Vertex Mistral、Jamba 與 watsonx 上在結束後立即斷線時非同步串流出錯的問題 - [PR #54565](https://github.com/BerriAI/litellm/pull/54565)

### Anthropic Messages API {#anthropic-messages-api}

- 在 `/v1/messages` 上新增每個部署的 `deferred_tools` 處理，以在非 Anthropic 模型上保持提示快取 - [PR #54183](https://github.com/BerriAI/litellm/pull/54183)
- 將已設定的模型說明加入 Anthropic 格式的模型清單 - [PR #54282](https://github.com/BerriAI/litellm/pull/54282)
- 在 Rust 閘道上於 `/v1/messages` 串流 `message_delta` 事件中新增 `usage.cost` - [PR #55155](https://github.com/BerriAI/litellm/pull/55155)
- 修正通往 OpenAI 的 `/v1/messages` 忽略 `thinking: disabled`、`display`、`between_tools` 與 `output_config.effort` 的問題 - [PR #49765](https://github.com/BerriAI/litellm/pull/49765)
- 修正非 Claude 模型上 `/v1/messages` 在 thinking 預算旁忽略 `output_config.effort` 的問題 - [PR #49846](https://github.com/BerriAI/litellm/pull/49846)
- 修正網頁搜尋輪次達到 `max_agentic_loops` 時的空白答案，以及後續輪次捨棄 `max_tokens` 的問題 - [PR #54053](https://github.com/BerriAI/litellm/pull/54053)
- 修正 `/v1/messages` 上空的使用者或系統文字區塊，現在會像 Anthropic 一樣回應 400 - [PR #54165](https://github.com/BerriAI/litellm/pull/54165)
- 修正遭封鎖的串流 `/v1/messages` 呼叫記錄為成功且輸出 token 為 0、支出為 $0 的問題 - [PR #54238](https://github.com/BerriAI/litellm/pull/54238)
- 修正重試開啟時 `/v1/messages` 上的 `message_start` 會被保留到第一個內容差異才送出的問題，自 v1.106.0 起損壞 - [PR #54319](https://github.com/BerriAI/litellm/pull/54319)
- 修正 vLLM 上的 Claude Code 因 `tool_use` id 被改寫而在一次工具呼叫後停止的問題，自 v1.91.0 起損壞 - [PR #54468](https://github.com/BerriAI/litellm/pull/54468)
- 修正 Rust 閘道提供的答案缺少 `x-litellm-key-max-budget` 標頭的問題 - [PR #54617](https://github.com/BerriAI/litellm/pull/54617)
- 修正 Rust 閘道上 `metadata.user_id` 中指名的終端使用者跳過預算與模型檢查的問題 - [PR #54818](https://github.com/BerriAI/litellm/pull/54818)
- 修正 Rust 閘道提供的 `/v1/messages` 答案缺少 `x-litellm-response-cost` 標頭的問題 - [PR #54963](https://github.com/BerriAI/litellm/pull/54963)
- 將啟用 `enable_pre_call_checks` 的 `/v1/messages` 改為保持原生，且 400 不再列出 token 數量 - [PR #53039](https://github.com/BerriAI/litellm/pull/53039)
- 變更經 Responses API 路由至 OpenAI 模型的 `/v1/messages`，在參數捨棄功能關閉時以 HTTP 400 拒絕 `container`、`top_k` 與 `inference_geo` - [PR #54173](https://github.com/BerriAI/litellm/pull/54173)
- 將 `/v1/messages` 改為在 thinking 未回報 token 數時將 `reasoning_tokens` 記錄為 0 - [PR #54954](https://github.com/BerriAI/litellm/pull/54954)
- 改善 Rust 閘道以原生方式將 `safeguards` 轉發給提供者，如 Claude Code 自動模式所傳送 - [PR #55110](https://github.com/BerriAI/litellm/pull/55110)

### 即時 {#realtime}

- 在 `/v1/realtime` 上新增 `elevenlabs/scribe_v2_realtime` 即時轉錄，附支出追蹤 - [PR #48984](https://github.com/BerriAI/litellm/pull/48984)
- 新增 Gnani Prisma v2.5 與 v3.0 即時轉錄 - [PR #53828](https://github.com/BerriAI/litellm/pull/53828)
- 修正 `/v1/realtime` 工作階段期間金鑰、團隊、標籤、代理程式與專案的 TPM 限制被忽略的問題 - [PR #53689](https://github.com/BerriAI/litellm/pull/53689)

### 圖像、音訊與 embeddings {#images-audio-and-embeddings}

- 修正文字轉語音忽略提供者自身的 API 金鑰變數的問題 - [PR #39522](https://github.com/BerriAI/litellm/pull/39522)
- 修正 `text`、`srt` 與 `vtt` 轉錄回傳 JSON 而非純文字的問題 - [PR #53255](https://github.com/BerriAI/litellm/pull/53255)
- 修正傳送至 OpenAI 與 Azure、附圖像連結的 JSON 格式圖像編輯上的 400 與 500 錯誤 - [PR #53864](https://github.com/BerriAI/litellm/pull/53864)
- 修正 `stream=true` 時圖像生成與編輯的 500 錯誤 - [PR #53966](https://github.com/BerriAI/litellm/pull/53966)
- 修正提供者回報 0 個 token 的 embeddings 的 TPM 限制不收費的問題 - [PR #54088](https://github.com/BerriAI/litellm/pull/54088)
- 修正 Vertex、Gemini 與 SageMaker Cohere 的 embedding `extra_body` 欄位落在錯誤路徑的問題 - [PR #54273](https://github.com/BerriAI/litellm/pull/54273)

### 批次與檔案 {#batches-and-files}

- 修正 Bedrock 批次擷取與取消總是將 `/v1/chat/completions` 回報為端點的問題 - [PR #50784](https://github.com/BerriAI/litellm/pull/50784)
- 修正為多個 `litellm_proxy/*` 目標上傳的檔案在除了一個目標外的所有目標上以 400 失敗的問題 - [PR #54181](https://github.com/BerriAI/litellm/pull/54181)
- 將逾時的檔案與批次建立改為不再重新傳送給提供者 - [PR #51315](https://github.com/BerriAI/litellm/pull/51315)
- 將一般提供者檔案上傳與清單改為僅涵蓋上傳團隊的檔案 - [PR #53084](https://github.com/BerriAI/litellm/pull/53084)

### 向量儲存 {#vector-stores}

- 修正請求主體中傳送的向量儲存 id 造成的提供者 400 錯誤 - [PR #51209](https://github.com/BerriAI/litellm/pull/51209)

### 計算 token {#count-tokens}

- 修正僅含內容主體的 `/utils/token_counter` 500 錯誤，無法讀取的 `contents` 現在會回傳 400 - [PR #50710](https://github.com/BerriAI/litellm/pull/50710)
- 修正 `/utils/token_counter` 上無法讀取的內容區塊造成的 500 錯誤，現在會回傳 400 並指明該區塊 - [PR #53829](https://github.com/BerriAI/litellm/pull/53829)
- 修正附備援區塊的歷史記錄上 `/utils/token_counter` 與 `/v1/messages/count_tokens` 的 400 錯誤 - [PR #54006](https://github.com/BerriAI/litellm/pull/54006)

## 管理端點 / UI {#management-endpoints--ui}

### 管理員 UI {#admin-ui}

- 新增成本最佳化分頁與篩選器，並保存於 URL 中 - [PR #41463](https://github.com/BerriAI/litellm/pull/41463)
- 新增 MCP 伺服器分頁、篩選器與開啟的伺服器狀態，並保存於 URL 中 - [PR #41471](https://github.com/BerriAI/litellm/pull/41471)
- 將 Reco 防護欄卡片與標誌加入 Guardrail Garden - [PR #50745](https://github.com/BerriAI/litellm/pull/50745)
- 在用量頁面匯出對話框中新增 PDF 匯出 - [PR #53951](https://github.com/BerriAI/litellm/pull/53951)
- 在新增模型時，將 Responses 加入 Test Connect 的模式選項 - [PR #55001](https://github.com/BerriAI/litellm/pull/55001)
- 修正中文儀表板翻譯內建提示詞與角色名稱的問題，並補齊 54 個缺少的翻譯 - [PR #52994](https://github.com/BerriAI/litellm/pull/52994)、[PR #53254](https://github.com/BerriAI/litellm/pull/53254)
- 修正新頁面標頭下方頁面版面、按鈕位置與分頁底線位移的問題 - [PR #54097](https://github.com/BerriAI/litellm/pull/54097)
- 修正頁面可見性隱藏首頁時內部使用者被導向首頁的問題 - [PR #54563](https://github.com/BerriAI/litellm/pull/54563)
- 修正選單列反白時徽章文字（例如 Lens 旁的 Beta 徽章）變空白的問題 - [PR #54987](https://github.com/BerriAI/litellm/pull/54987)
- 從工作區切換器中的客戶管理移除 Beta 徽章 - [PR #54510](https://github.com/BerriAI/litellm/pull/54510)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 新增 LDAP 群組同步至團隊成員資格，寫入開啟時，LDAP 對相符的團隊具有權威性 - [PR #50130](https://github.com/BerriAI/litellm/pull/50130)
- 為 AI API 服務帳號金鑰新增安全的預設路由，包含讀取自身支出與金鑰資訊 - [PR #54027](https://github.com/BerriAI/litellm/pull/54027)
- 新增從控制平面一次設定、橫跨資料平面的全叢集團隊預算 - [PR #54056](https://github.com/BerriAI/litellm/pull/54056)
- 為拒絕靜態 API 金鑰的推論提供者新增 OAuth 用戶端憑證 - [PR #54101](https://github.com/BerriAI/litellm/pull/54101)
- 在 v3 速率限制器中新增每個金鑰與每個團隊的模型輸入與輸出 token 限制（ITPM/OTPM） - [PR #54311](https://github.com/BerriAI/litellm/pull/54311)
- 新增依視窗顯示剩餘客戶、組織與成員預算的自選回應標頭 - [PR #54483](https://github.com/BerriAI/litellm/pull/54483)
- 在 Rust 閘道上新增原生 JWT 驗證，包含團隊與使用者查詢 - [PR #54579](https://github.com/BerriAI/litellm/pull/54579)、[PR #54580](https://github.com/BerriAI/litellm/pull/54580)、[PR #54581](https://github.com/BerriAI/litellm/pull/54581)、[PR #54600](https://github.com/BerriAI/litellm/pull/54600)、[PR #54708](https://github.com/BerriAI/litellm/pull/54708)、[PR #54842](https://github.com/BerriAI/litellm/pull/54842)、[PR #54844](https://github.com/BerriAI/litellm/pull/54844)、[PR #54851](https://github.com/BerriAI/litellm/pull/54851)、[PR #54853](https://github.com/BerriAI/litellm/pull/54853)、[PR #54856](https://github.com/BerriAI/litellm/pull/54856)、[PR #54870](https://github.com/BerriAI/litellm/pull/54870)
- 修正 SCIM 使用者寫入覆寫並行群組推送所新增團隊的問題 - [PR #50785](https://github.com/BerriAI/litellm/pull/50785)
- 修正 SSO 為 SAML 時 Claude Code 閘道與 `lite login` 登入永遠無法完成的問題 - [PR #51473](https://github.com/BerriAI/litellm/pull/51473)
- 修正金鑰或團隊 `metadata.logging` 以 JSON 字串傳送時每次呼叫都出現 HTTP 500 的問題 - [PR #51719](https://github.com/BerriAI/litellm/pull/51719)
- 修正 SCIM PATCH `remove` 無值或無篩選器時未清除使用者群組或群組成員的問題 - [PR #51784](https://github.com/BerriAI/litellm/pull/51784)
- 修正請求命中冷支出計數器時，預算內的客戶被 `ExceededBudget` 拒絕的問題 - [PR #52806](https://github.com/BerriAI/litellm/pull/52806)
- 修正非管理員在建立金鑰時可以設定 `spend` 的問題 - [PR #53596](https://github.com/BerriAI/litellm/pull/53596)
- 修正管理員 `oidc/env/...` api_key 參照在批次取消、OCR、`/v1/messages` 等處回傳 401 的問題 - [PR #53678](https://github.com/BerriAI/litellm/pull/53678)
- 修正失敗的 `/team/new` 遺留成員預算、模型別名或權限列的問題 - [PR #53763](https://github.com/BerriAI/litellm/pull/53763)
- 修正兩位管理員同時指派時團隊僅顯示一個存取群組的問題 - [PR #53840](https://github.com/BerriAI/litellm/pull/53840)
- 修正 `.local`、`.test` 與其他特殊用途網域電子郵件的一般 SSO 登入失敗的問題 - [PR #54026](https://github.com/BerriAI/litellm/pull/54026)
- 修正團隊預設成員的臨時預算增加保留預設 `max_budget` 舊副本的問題 - [PR #54307](https://github.com/BerriAI/litellm/pull/54307)
- 修正 `/v1/messages` 上大型 `system` 提示詞與 `/v1/responses` 上 `instructions` 的 TPM 限制超標問題 - [PR #54318](https://github.com/BerriAI/litellm/pull/54318)
- 修正中繼呼叫在無速率限制視窗開啟的情況下收取 token 後，請求超出 `tpm_limit` 的問題 - [PR #54401](https://github.com/BerriAI/litellm/pull/54401)
- 修正以文字傳送的 `team_ids_jwt_field` JWT 宣告被讀取為無團隊的問題 - [PR #54841](https://github.com/BerriAI/litellm/pull/54841)
- 修正儲存空白的預設團隊預算會清除團隊成員預算上限的問題 - [PR #54933](https://github.com/BerriAI/litellm/pull/54933)
- 將 `/watsonx` 與 `/langfuse` 傳遞改為非管理員金鑰需要 `allowed_passthrough_routes` - [PR #55007](https://github.com/BerriAI/litellm/pull/55007)

### Lens {#lens}

- 新增 Lens 追蹤控制項，以及金鑰與團隊頁面上的 Lens 分頁 - [PR #53191](https://github.com/BerriAI/litellm/pull/53191)
- 新增內嵌 Lens 的自動模型金鑰佈建 - [PR #53900](https://github.com/BerriAI/litellm/pull/53900)
- 將虛擬金鑰別名與使用者電子郵件加入閘道轉發的 Lens 追蹤 - [PR #54952](https://github.com/BerriAI/litellm/pull/54952)
- 新增已驗證的 SDK 回呼，將追蹤傳送至 Lens，無需手動設定 OTLP - [PR #55012](https://github.com/BerriAI/litellm/pull/55012)
- 在內嵌 Lens 導覽中新增 Monitor、Improve 與 Workspace 群組，以及未讀 Findings 徽章 - [PR #55045](https://github.com/BerriAI/litellm/pull/55045)
- 修正以 `x-api-key`、`api-key` 與其他金鑰標頭傳送的金鑰在 Lens 路由上的 401 錯誤 - [PR #53810](https://github.com/BerriAI/litellm/pull/53810)
- 修正內嵌 Lens 拒絕可用的儀表板登入或挑選不同帳號的問題 - [PR #54248](https://github.com/BerriAI/litellm/pull/54248)
- 修正 `GET /v1/traces/agents` 總是回傳 400 `Invalid trace query` 的問題 - [PR #55016](https://github.com/BerriAI/litellm/pull/55016)
- 將 `/ui/lens/` 改為使用閘道側邊欄與主題切換 - [PR #53887](https://github.com/BerriAI/litellm/pull/53887)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 修正 Bedrock `during_call` 防護欄重新掃描歷史記錄，而非遵循 `only_scan_new_messages` 的問題 - [PR #53258](https://github.com/BerriAI/litellm/pull/53258)
- 修正回傳工具的防護欄改寫每個 `/v1/messages` 工具並捨棄 `web_search` 的問題 - [PR #53290](https://github.com/BerriAI/litellm/pull/53290)
- 修正已從設定移除的防護欄的 Guardrails Monitor 詳細頁面 - [PR #53315](https://github.com/BerriAI/litellm/pull/53315)
- 修正 Presidio 未遮罩串流與非串流工具呼叫中 PII 的問題 - [PR #53396](https://github.com/BerriAI/litellm/pull/53396)
- 修正 Bedrock `during_call` 防護欄在 `/v1/messages` 上跳過系統提示詞與工具結果的問題 - [PR #53507](https://github.com/BerriAI/litellm/pull/53507)
- 修正異常 `/v1/messages` 串流框架下遭拒絕的工具呼叫送達用戶端的問題 - [PR #53673](https://github.com/BerriAI/litellm/pull/53673)
- 修正 Claude 與 Gemini 別名模型名稱上 `/v1/messages` 的 `cache_control` 被捨棄的問題 - [PR #53742](https://github.com/BerriAI/litellm/pull/53742)
- 修正已遮罩答案保留拼出原始詞彙的 vLLM token id 與 logprobs 的問題 - [PR #53758](https://github.com/BerriAI/litellm/pull/53758)
- 修正輸出防護欄在聊天與 Responses（包含串流與 WebSocket 訊框）上跳過拒絕文字的問題 - [PR #54039](https://github.com/BerriAI/litellm/pull/54039)
- 修正 Bedrock 防護欄工具呼叫掃描將封鎖記錄為通過，並跳過 Gemini `generateContent` 工具呼叫的問題 - [PR #54169](https://github.com/BerriAI/litellm/pull/54169)
- 修正內容篩選器跳過單一物件 `parts` 的 `generateContent` 輪次，以及未檢查的工具呼叫引數與結果的問題，自 v1.109.0 起損壞 - [PR #54359](https://github.com/BerriAI/litellm/pull/54359)
- 修正 Presidio `logging_only` 模式遮罩用戶端回應並緩衝串流的問題 - [PR #54502](https://github.com/BerriAI/litellm/pull/54502)
- 修正一般防護欄 `request_headers` 包含 `connection` 等逐跳標頭的問題 - [PR #55080](https://github.com/BerriAI/litellm/pull/55080)
- 將啟動改為在自訂防護欄路徑命名執行個體時失敗，且 `--validate_config` 會將其判為失敗 - [PR #50838](https://github.com/BerriAI/litellm/pull/50838)
- 改善 Presidio 串流首個訊框等待時間，以降低有多個前導訊框的串流 CPU 使用 - [PR #54379](https://github.com/BerriAI/litellm/pull/54379)

### 記錄與可觀測性 {#logging-and-observability}

- 新增 Mixpanel OpenTelemetry v2 預設回呼 - [PR #49999](https://github.com/BerriAI/litellm/pull/49999)
- 在 `litellm_settings.callbacks` 列出 `prometheus` 時，新增 Rust 閘道中的 Prometheus 指標記錄 - [PR #53712](https://github.com/BerriAI/litellm/pull/53712)
- 將 Luca 加入一般 API 相容記錄回呼 - [PR #53899](https://github.com/BerriAI/litellm/pull/53899)
- 新增失敗稽核記錄寫入的重試，以及計算仍遺失項目的指標 - [PR #54417](https://github.com/BerriAI/litellm/pull/54417)
- 新增停用背景服務 span 的 OTel 設定，讓工作不再建立獨立追蹤 - [PR #54478](https://github.com/BerriAI/litellm/pull/54478)
- 為 Rust 閘道提供的呼叫新增原生 `s3_v2` 記錄 - [PR #54535](https://github.com/BerriAI/litellm/pull/54535)
- 修正閘道回應的請求未出現在每日閘道請求總數中的問題 - [PR #53704](https://github.com/BerriAI/litellm/pull/53704)
- 修正支出記錄在防護欄欄位中儲存 `REDACTED_BY_LITELM`，以及記錄頁面因此當機的問題 - [PR #53912](https://github.com/BerriAI/litellm/pull/53912)
- 修正 `langfuse` 回呼未將 base64 圖像上傳至媒體儲存，導致追蹤大小膨脹的問題，自 v1.104.0-rc.1 起損壞 - [PR #53934](https://github.com/BerriAI/litellm/pull/53934)
- 修正遭拒絕請求的 Langfuse 記錄將完整提示詞複製到模型參數中的問題 - [PR #54084](https://github.com/BerriAI/litellm/pull/54084)
- 修正遭拒絕的 `/v1/responses`、`/v1/completions` 與 `/v1/embeddings` 請求記錄佔位提示詞的問題 - [PR #54122](https://github.com/BerriAI/litellm/pull/54122)
- 修正 Prometheus 備援指標上 `None` 自訂中繼資料標籤的問題 - [PR #54197](https://github.com/BerriAI/litellm/pull/54197)
- 修正使用 `PROMETHEUS_MULTIPROC_DIR` 或獨立指標連接埠時缺少 Prometheus 直方圖與指標的問題，自 v1.110.0 起損壞 - [PR #54393](https://github.com/BerriAI/litellm/pull/54393)
- 修正收集器開啟時，防護欄相符的提示文字在無記錄請求的支出記錄中仍保留的問題 - [PR #54479](https://github.com/BerriAI/litellm/pull/54479)
- 修正設定自訂 Prometheus 標籤時 `litellm_deployment_cooled_down` 未記錄任何內容的問題 - [PR #54488](https://github.com/BerriAI/litellm/pull/54488)
- 修正已完成請求的誤報掛起請求警示，以及舊項目掩蓋真正掛起項目的問題 - [PR #54493](https://github.com/BerriAI/litellm/pull/54493)
- 修正未設定接收者電子郵件時預算警示引發 `ValueError` 且永遠無法送達 Slack 或 MS Teams 的問題 - [PR #54505](https://github.com/BerriAI/litellm/pull/54505)
- 修正從管理員 UI 或資料庫設定，或在 Redis 重播時，`disable_spend_logs` 被忽略的問題 - [PR #54526](https://github.com/BerriAI/litellm/pull/54526)
- 修正匯出為具名追蹤根節點的 Langfuse OTel 呼叫上 `dropped_attributes` 讀數為 0 的問題 - [PR #54599](https://github.com/BerriAI/litellm/pull/54599)
- 修正 Rust 閘道提供的呼叫支出記錄中缺少使用者代理標籤的問題 - [PR #54940](https://github.com/BerriAI/litellm/pull/54940)
- 修正 `/v1/messages` 失敗的 proxy 請求指標上 `client_ip` 與 `user_agent` 標籤顯示 `None` 的問題 - [PR #55070](https://github.com/BerriAI/litellm/pull/55070)
- 修正串流記錄的 `response.model` 在模型第一個斜線處被截斷，或遺失 Bedrock ARN 前綴的問題 - [PR #55086](https://github.com/BerriAI/litellm/pull/55086)
- 將 `/v1/messages` 與 `/anthropic` 記錄改為對 base64 來源使用大小佔位符 - [PR #54161](https://github.com/BerriAI/litellm/pull/54161)
- 將 `langfuse_otel` 改為把共用 `metadata.trace_id` 的呼叫歸入同一個 Langfuse 追蹤 - [PR #54408](https://github.com/BerriAI/litellm/pull/54408)
- 將 OTel 改為預設把背景工作服務 span 歸入每次執行一個追蹤 - [PR #54513](https://github.com/BerriAI/litellm/pull/54513)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 新增 Fireworks Kimi K3.1 Pro Ultra-fast 的定價 - [PR #54627](https://github.com/BerriAI/litellm/pull/54627)
- 修正附 `output_format` svg 的 `/v1/responses` `image_generation` 呼叫上 `svg_usage` token 未計費的問題 - [PR #53813](https://github.com/BerriAI/litellm/pull/53813)
- 修正缺少的音訊批次價格退回文字定價，而非音訊費率一半的問題 - [PR #53867](https://github.com/BerriAI/litellm/pull/53867)
- 修正直接 AI21 Jamba SDK 呼叫未回傳成本的問題 - [PR #53868](https://github.com/BerriAI/litellm/pull/53868)
- 修正 rerank 回應捨棄提供者用量與回報成本的問題 - [PR #53893](https://github.com/BerriAI/litellm/pull/53893)
- 修正成本對應重新載入未將新模型加入 `litellm.model_list` 與 `model_list_set` 的問題 - [PR #54058](https://github.com/BerriAI/litellm/pull/54058)
- 修正 Responses `image_generation` 工具圖像忽略部署自訂定價的問題 - [PR #54303](https://github.com/BerriAI/litellm/pull/54303)
- 修正 `use_spend_logs_ledger: false` 時 `no-log` 請求未計入金鑰與團隊支出的問題 - [PR #54309](https://github.com/BerriAI/litellm/pull/54309)
- 修正部署 id 與另一提供者模型相符時，批次與失敗成本忽略部署自訂定價的問題 - [PR #54427](https://github.com/BerriAI/litellm/pull/54427)
- 修正圖像生成與編輯呼叫支出記錄中缺少 `metadata.cost_breakdown` 的問題 - [PR #54470](https://github.com/BerriAI/litellm/pull/54470)
- 修正小寫 `together_ai/thinkingmachines/inkling` 成本對應列保留舊棄用日期的問題 - [PR #54573](https://github.com/BerriAI/litellm/pull/54573)
- 修正 `azure_ai` 部署被重新路由至 `azure`，並以自訂 `LITELLM_MODEL_COST_MAP_URL` 計費錯誤的問題 - [PR #54771](https://github.com/BerriAI/litellm/pull/54771)
- 修正用戶端或提供者提早截斷的 `/v1/messages` 串流在 Rust 閘道上未收費的問題 - [PR #54989](https://github.com/BerriAI/litellm/pull/54989)
- 將 `/model/cost_map/source` 與失敗的成本對應重新載入改為省略 URL 的查詢字串與使用者資訊 - [PR #52804](https://github.com/BerriAI/litellm/pull/52804)
- 改善失敗的支出批次處理，以避免跨 pod 的列鎖定等待與逾時 - [PR #53925](https://github.com/BerriAI/litellm/pull/53925)
- 改善設定 `litellm_settings.cost_discount_config` 時 Rust 閘道的請求服務 - [PR #55087](https://github.com/BerriAI/litellm/pull/55087)

## MCP 閘道 {#mcp-gateway}

- 在 `/token`、`/register` 與 `/authorize` 上新增 OAuth 錯誤的 proxy 記錄項目 - [PR #52401](https://github.com/BerriAI/litellm/pull/52401)
- 為共用 OAuth 應用程式的具名 MCP 憑證新增分開快取的 OAuth token - [PR #53506](https://github.com/BerriAI/litellm/pull/53506)
- 新增在 MCP 伺服器上儲存每個伺服器的 `events` 設定，跨伺服器編輯保留 - [PR #53602](https://github.com/BerriAI/litellm/pull/53602)
- 新增驗證，拒絕同一伺服器內僅大小寫不同的具名 MCP 憑證 - [PR #53621](https://github.com/BerriAI/litellm/pull/53621)
- 新增編輯具名 MCP 憑證時保留已儲存的密鑰 - [PR #53634](https://github.com/BerriAI/litellm/pull/53634)
- 將 MCP 伺服器 OAuth 設定加入 Terraform `litellm_mcp_server` 資源 - [PR #53862](https://github.com/BerriAI/litellm/pull/53862)
- 新增 `mcp_info.resource_uri_match: path_only` 選項，用於路由彙總 `resources/read` 呼叫 - [PR #54486](https://github.com/BerriAI/litellm/pull/54486)
- 將 Granola 與 Attio 加入 MCP 型錄，並為代管 OAuth 伺服器預選 OAuth - [PR #54490](https://github.com/BerriAI/litellm/pull/54490)
- 修正 `config.yaml` MCP 伺服器的工具顯示名稱與說明覆寫被捨棄的問題 - [PR #52380](https://github.com/BerriAI/litellm/pull/52380)
- 修正儲存在資料庫中時 `require_key_mcp_access_defined` 被忽略的問題 - [PR #52414](https://github.com/BerriAI/litellm/pull/52414)
- 修正具名 MCP 憑證在主金鑰輪替後仍以舊金鑰加密的問題 - [PR #53671](https://github.com/BerriAI/litellm/pull/53671)
- 修正 `drop_params` 下強制代管 MCP `tool_choice` 仍送達提供者的問題 - [PR #53697](https://github.com/BerriAI/litellm/pull/53697)
- 修正 `GET /authorize` 刪除 `PROXY_ADMIN_ID` 管理員的儀表板 cookie 的問題 - [PR #53844](https://github.com/BerriAI/litellm/pull/53844)
- 修正僅 YAML 的 MCP 閘道在每次請求時重新載入型錄的問題，自 v1.106.0 起損壞 - [PR #53989](https://github.com/BerriAI/litellm/pull/53989)
- 修正聊天拒絕儀表板檢視者團隊已獲授權的 MCP 伺服器的問題 - [PR #54316](https://github.com/BerriAI/litellm/pull/54316)
- 修正 MCP 工具呼叫提早釋放請求的槽位與預算保留，並向金鑰額外加入 TPM token 的問題 - [PR #54469](https://github.com/BerriAI/litellm/pull/54469)
- 修正儀表板工作階段的 `Authorization` 在聊天與回應時送達 MCP 防護欄與 `extra_headers` 伺服器的問題 - [PR #54587](https://github.com/BerriAI/litellm/pull/54587)
- 修正用戶端 IP 在頁面之間變更時 MCP 型錄分頁失敗的問題 - [PR #55121](https://github.com/BerriAI/litellm/pull/55121)
- 修正 MCP OAuth 授權捨棄 `offline_access` 重新整理範圍的問題，自 v1.107.0 起損壞 - [PR #55123](https://github.com/BerriAI/litellm/pull/55123)
- 透過批次讀取 YAML 伺服器的 OAuth 用戶端改善排程 MCP 重新載入 - [PR #54091](https://github.com/BerriAI/litellm/pull/54091)
- 透過快取上游擁有者探索並限制緩慢伺服器，改善彙總 `/mcp` resources/read - [PR #54487](https://github.com/BerriAI/litellm/pull/54487)
- 透過在資料庫修訂版本未變更時跳過型錄重建，改善排程 MCP 重新整理 - [PR #54514](https://github.com/BerriAI/litellm/pull/54514)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 修正對每個查詢代理程式的聊天、`/v1/responses` 與 `/v1/messages` 呼叫計費 $0 的問題 - [PR #51808](https://github.com/BerriAI/litellm/pull/51808)

### SDK {#sdk}

- 修正 `from litellm.router import Router` 匯入 proxy 的問題 - [PR #54251](https://github.com/BerriAI/litellm/pull/54251)

### 其他 {#other}

- 新增 `preserve_trace_context`，在傳遞路由上原樣轉發呼叫者追蹤標頭 - [PR #53275](https://github.com/BerriAI/litellm/pull/53275)
- 在 Rust 閘道上新增更多 `x-litellm-*` 呼叫詳細回應標頭 - [PR #53998](https://github.com/BerriAI/litellm/pull/53998)
- 修正 HTTP/2 連線收到優雅 GOAWAY 時 500 或重複搜尋請求的問題，自 v1.109.0 起損壞 - [PR #51278](https://github.com/BerriAI/litellm/pull/51278)
- 修正 `litellm --test` 以 `ValueError: Invalid test value` 失敗（自 v1.61.17 起損壞），以及 `--health` 的 401 問題 - [PR #53866](https://github.com/BerriAI/litellm/pull/53866)
- 修正 Redis 交易緩衝區開啟時，工具探索寫入對每個 worker 停止的問題 - [PR #53886](https://github.com/BerriAI/litellm/pull/53886)
- 修正無法連線的 OCR `document_url` 或 `image_url` 回傳提供者 500 而非 400 的問題 - [PR #54215](https://github.com/BerriAI/litellm/pull/54215)
- 修正中繼 `error.provider_specific_fields` 中憑證命名欄位的遮罩 - [PR #54302](https://github.com/BerriAI/litellm/pull/54302)
- 將 `lite models list` 改為按字母順序列印模型，並以 `--no-sort` 保留 proxy 順序 - [PR #51248](https://github.com/BerriAI/litellm/pull/51248)
- 將預設 API 參照改為 Scalar，並移除 ReDoc - [PR #53063](https://github.com/BerriAI/litellm/pull/53063)
- 移除 `/typesafe/...` 傳遞路由，改用 `/v1/systemone` 與 `/v1/decisions` - [PR #52165](https://github.com/BerriAI/litellm/pull/52165)

## 效能 / 負載平衡 / 可靠性改善 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增在背景健康檢查中跳過遭封鎖部署的選項 - [PR #52761](https://github.com/BerriAI/litellm/pull/52761)
- 在 Rust 閘道上新增設定 `litellm_params.tags` 的部署原生服務，並以這些標籤記錄 - [PR #54941](https://github.com/BerriAI/litellm/pull/54941)
- 修正接近限制的提示詞與提供者接受的 PDF 的本機 400 錯誤，改為使用每個部署的 tokenizer - [PR #49764](https://github.com/BerriAI/litellm/pull/49764)
- 修正 PDF token 預估拒絕 Gemini 與 OpenAI 接受的請求的問題，自 v1.106.0 起損壞 - [PR #54208](https://github.com/BerriAI/litellm/pull/54208)
- 修正上下文視窗拒絕後的閘道重試在另一拼寫下重用相同 Bedrock 模型的問題 - [PR #54791](https://github.com/BerriAI/litellm/pull/54791)
- 將 `enable_pre_call_checks` 開啟時的上下文視窗 400 錯誤改為在另一模型群組部署上重試 - [PR #54157](https://github.com/BerriAI/litellm/pull/54157)
- 改善 `enforce_model_rate_limits`，使其留在閘道內，並在拒絕時回傳 `retry-after` - [PR #53061](https://github.com/BerriAI/litellm/pull/53061)

### 快取 {#caching}

- 新增每個金鑰、使用者與團隊的語意快取開關、相似度閾值與 TTL 覆寫 - [PR #53905](https://github.com/BerriAI/litellm/pull/53905)
- 新增金鑰、使用者、團隊與全域範圍的精確比對回應快取 `enabled` 與 `ttl` 設定 - [PR #54041](https://github.com/BerriAI/litellm/pull/54041)
- 新增部署設定，選擇請求可覆寫的 `cache` 控制項 - [PR #54219](https://github.com/BerriAI/litellm/pull/54219)
- 修正重複使用非同步連線池後，Redis 連線數每 10 分鐘攀升的問題 - [PR #34871](https://github.com/BerriAI/litellm/pull/34871)
- 修正快取回應在 `extra_body` 不同的請求之間共用的問題 - [PR #53898](https://github.com/BerriAI/litellm/pull/53898)
- 修正非串流 `/v1/messages` 快取命中缺少快取金鑰標頭的問題 - [PR #54217](https://github.com/BerriAI/litellm/pull/54217)
- 修正重新整理的記憶體內快取回應保留舊到期時間而非請求 TTL 的問題 - [PR #54270](https://github.com/BerriAI/litellm/pull/54270)
- 修正同步 embedding 呼叫在非同步批次寫入的快取項目上當機的問題 - [PR #54281](https://github.com/BerriAI/litellm/pull/54281)
- 修正附快取設定的金鑰按請求選擇快取命名空間，而非使用自身命名空間的問題，自 v1.111.0 起損壞 - [PR #54295](https://github.com/BerriAI/litellm/pull/54295)
- 修正受限 Redis 使用者的 redis-semantic 快取因升級 `redisvl` 至 0.26.0 而無法建置的問題 - [PR #54410](https://github.com/BerriAI/litellm/pull/54410)
- 修正橋接聊天請求上訊息限制處快取被錯誤啟用或停用的問題 - [PR #54500](https://github.com/BerriAI/litellm/pull/54500)
- 修正原生 Redis 儲存忽略 `cache_params.namespace` 的問題，導致共用 Redis 限制與冷卻衝突，自 v1.110.0 起損壞 - [PR #55138](https://github.com/BerriAI/litellm/pull/55138)
- 透過釋放呼叫者框架而不使用循環 GC，改善 Redis 快取記錄的記憶體使用 - [PR #54105](https://github.com/BerriAI/litellm/pull/54105)

### 部署 {#deployment}

- 在設定資料庫時，新增 Rust 閘道的支出記錄寫入 - [PR #53710](https://github.com/BerriAI/litellm/pull/53710)
- 在設定 `general_settings.allowed_routes` 時，新增原生閘道服務 - [PR #53794](https://github.com/BerriAI/litellm/pull/53794)
- 為金鑰與團隊記錄回呼新增僅寫入 Terraform 變數 - [PR #53861](https://github.com/BerriAI/litellm/pull/53861)
- 新增 proxy `config.yaml` 檔案的 linter 腳本 - [PR #53863](https://github.com/BerriAI/litellm/pull/53863)
- 在 Helm chart 中為後端與 ui 新增 KEDA ScaledObjects - [PR #53875](https://github.com/BerriAI/litellm/pull/53875)
- 在 AWS 與 GCP Terraform 模組中新增可選的私人 ingress - [PR #54212](https://github.com/BerriAI/litellm/pull/54212)
- 在設定 `general_settings.allowed_ips` 時，新增原生閘道服務 - [PR #54387](https://github.com/BerriAI/litellm/pull/54387)
- 新增 `user_api_key_cache_ttl` 與 `user_api_key_cache_max_size` 的閘道支援 - [PR #54523](https://github.com/BerriAI/litellm/pull/54523)
- 在 Rust 閘道上新增 `general_settings.disable_budget_reservation` 支援 - [PR #54615](https://github.com/BerriAI/litellm/pull/54615)
- 修正請求記錄索引建置期間升級阻擋支出記錄寫入的問題 - [PR #49667](https://github.com/BerriAI/litellm/pull/49667)
- 修正分割後過時的支出總數，以及檢視阻擋舊支出記錄資料表清理的問題 - [PR #50828](https://github.com/BerriAI/litellm/pull/50828)
- 修正獨立閘道在 `drop_params`、`reasoning_auto_summary` 與 `request_timeout` 上 501，以及逾時時 500 的問題 - [PR #51236](https://github.com/BerriAI/litellm/pull/51236)
- 修正 Terraform 中 `litellm_team` 更新清除團隊記錄回呼的問題 - [PR #51708](https://github.com/BerriAI/litellm/pull/51708)
- 修正 Terraform 在 `litellm_model` 上拒絕 `responses`、`realtime` 與其他模式的問題 - [PR #52374](https://github.com/BerriAI/litellm/pull/52374)
- 修正 Rust 閘道支出記錄列未歸入呼叫者工作階段之下的問題 - [PR #53748](https://github.com/BerriAI/litellm/pull/53748)
- 修正支出記錄分割建立阻擋 `SpendLogs` 插入的問題 - [PR #53858](https://github.com/BerriAI/litellm/pull/53858)
- 修正 Terraform AWS 與 GCP 閘道未載入管理員 UI 中新增模型的問題 - [PR #53860](https://github.com/BerriAI/litellm/pull/53860)
- 修正 Worker 回收時池化 keep-alive 連線上的請求被捨棄的問題，自 v1.107.0 起損壞 - [PR #53882](https://github.com/BerriAI/litellm/pull/53882)、[PR #53908](https://github.com/BerriAI/litellm/pull/53908)
- 修正分割 runbook 將新支出記錄留在 DEFAULT 分割區的問題 - [PR #53894](https://github.com/BerriAI/litellm/pull/53894)
- 修正 SQL_ASCII 編碼 Postgres 資料庫上的 proxy 啟動失敗 - [PR #53965](https://github.com/BerriAI/litellm/pull/53965)
- 修正匯入的 `litellm_model` Terraform 資源在更新時遺失其路由模型的問題 - [PR #54226](https://github.com/BerriAI/litellm/pull/54226)
- 修正遷移在部署時間限制處停止後，`P3009` 阻擋啟動的問題 - [PR #54284](https://github.com/BerriAI/litellm/pull/54284)
- 修正使用資料庫的 proxy 在 Python 3.10 與 prisma 0.13+ 上於啟動時當機的問題，自 v1.111.0 起損壞 - [PR #54416](https://github.com/BerriAI/litellm/pull/54416) {/* keep-python-version */}
- 將原生閘道改為在設定 `LITELLM_MODEL_COST_MAP_URL` 時載入遠端成本對應 - [PR #53555](https://github.com/BerriAI/litellm/pull/53555)
- 將預設 uvicorn keep-alive 改為 95 秒，讓負載平衡器先關閉閒置連線 - [PR #53879](https://github.com/BerriAI/litellm/pull/53879)
- 改善無法讀取的 `litellm_settings.drop_params` 記錄，以說明哪些用戶端保持開啟 - [PR #54083](https://github.com/BerriAI/litellm/pull/54083)
- 改善 `lint_config` 以檢查 `model_info`，並回報模型所需的設定 - [PR #54290](https://github.com/BerriAI/litellm/pull/54290)

### 效能 {#performance}

- 在速率限制器計入呼叫之前，為 Rust 閘道上有預算的金鑰新增原生預算檢查 - [PR #54622](https://github.com/BerriAI/litellm/pull/54622)、[PR #54625](https://github.com/BerriAI/litellm/pull/54625)
- 透過提供內附成本對應並在背景重新整理遠端成本對應，改善 `import litellm` 啟動 - [PR #52795](https://github.com/BerriAI/litellm/pull/52795)
- 改善成員眾多團隊的聊天請求延遲 - [PR #53909](https://github.com/BerriAI/litellm/pull/53909)
- 透過首次使用時才載入即時與提供者成本程式碼，改善 `import litellm` 時間 - [PR #54344](https://github.com/BerriAI/litellm/pull/54344)
- 透過匯入時不再解析內附成本對應，改善 `import litellm` 時間 - [PR #54515](https://github.com/BerriAI/litellm/pull/54515)
- 改善 Rust 閘道以原生方式服務附團隊、擁有者、專案或組織的金鑰 - [PR #54778](https://github.com/BerriAI/litellm/pull/54778)、[PR #54869](https://github.com/BerriAI/litellm/pull/54869)、[PR #54873](https://github.com/BerriAI/litellm/pull/54873)、[PR #54874](https://github.com/BerriAI/litellm/pull/54874)、[PR #54875](https://github.com/BerriAI/litellm/pull/54875)、[PR #54876](https://github.com/BerriAI/litellm/pull/54876)、[PR #54882](https://github.com/BerriAI/litellm/pull/54882)、[PR #54883](https://github.com/BerriAI/litellm/pull/54883)
- 改善 Rust 閘道以原生方式為不受限終端使用者以 `metadata.user_id` 服務 `/v1/messages` 請求 - [PR #54826](https://github.com/BerriAI/litellm/pull/54826)
- 改善 Rust 閘道處理 Claude Code 模型 id（例如 `<name>[1m]`）的方式，而非退回 Python - [PR #54974](https://github.com/BerriAI/litellm/pull/54974)
- 改善透過 Rust 閘道串流 `/v1/messages` 回應時的 CPU 與記憶體使用 - [PR #55055](https://github.com/BerriAI/litellm/pull/55055)、[PR #55061](https://github.com/BerriAI/litellm/pull/55061)、[PR #55065](https://github.com/BerriAI/litellm/pull/55065)

## 文件更新 {#documentation-updates}

- 退役 cosign.pub 並記錄無金鑰 release 簽署 - [PR #53884](https://github.com/BerriAI/litellm/pull/53884)
- 釐清非受管回呼的 logging_callback 擁有權 - [PR #53895](https://github.com/BerriAI/litellm/pull/53895)

## 測試、CI 與內部變更 {#tests-ci-and-internal-changes}

從未進入版本的迴歸修正、測試與 CI 變更、相依性升級與內部重構。

- 新增呼叫名稱超過 64 個字元的 mcp 工具的 codex 列 - [PR #49826](https://github.com/BerriAI/litellm/pull/49826)
- 從 PR head 攜帶的路徑執行 lint 工具 - [PR #52119](https://github.com/BerriAI/litellm/pull/52119)
- 從呼叫者傳入的資料檢查驗證核心中的請求主體 - [PR #52238](https://github.com/BerriAI/litellm/pull/52238)
- `/v1/messages` Claude 提供者的候選列與定價快照 - [PR #52472](https://github.com/BerriAI/litellm/pull/52472)
- 以 Rust 為 Claude token 呼叫、預算保留與驗證價格檢查計價 - [PR #52484](https://github.com/BerriAI/litellm/pull/52484)
- 以 Rust 路由中的原生 `/v1/messages` 呼叫計價，並將收據交給記錄 - [PR #52624](https://github.com/BerriAI/litellm/pull/52624)
- 透過 Source trait 與 RemoteSource 擷取 - [PR #52786](https://github.com/BerriAI/litellm/pull/52786)
- 透過它新增共用重新整理與重新載入 - [PR #52801](https://github.com/BerriAI/litellm/pull/52801)
- 以原生計算為 generic_cost_per_token 計價 - [PR #52816](https://github.com/BerriAI/litellm/pull/52816)
- 移除未使用的 digitsOnly - [PR #53241](https://github.com/BerriAI/litellm/pull/53241)
- 移除未使用的 MAX_CHAT_ATTACHMENT_COUNT - [PR #53242](https://github.com/BerriAI/litellm/pull/53242)
- 移除未使用的 decisionsExample - [PR #53244](https://github.com/BerriAI/litellm/pull/53244)
- 移除未使用的 POLICY_OPTIONS - [PR #53245](https://github.com/BerriAI/litellm/pull/53245)
- 移除未使用的 CLASSIFICATION_RUBRIC_KEYS - [PR #53246](https://github.com/BerriAI/litellm/pull/53246)
- 移除未使用的 AUTO_ROUTER_MODES - [PR #53247](https://github.com/BerriAI/litellm/pull/53247)
- 移除未使用的 isCodeInterpreterEvent - [PR #53248](https://github.com/BerriAI/litellm/pull/53248)
- 移除未使用的 COLOR_BG_LIGHT、SPACING_SMALL 與 SPACING_XXLARGE - [PR #53249](https://github.com/BerriAI/litellm/pull/53249)
- 移除未使用的 SESSION_ID_QUERY_PARAM - [PR #53250](https://github.com/BerriAI/litellm/pull/53250)
- 移除未使用的 RowTitle - [PR #53251](https://github.com/BerriAI/litellm/pull/53251)
- 移除未使用的 DEFAULT_RANGE_HOURS 與 isLive - [PR #53252](https://github.com/BerriAI/litellm/pull/53252)
- 移除未使用的 financialFrameworkMeta 與 insultsFrameworkMeta - [PR #53253](https://github.com/BerriAI/litellm/pull/53253)
- 透過 MessagesRoute::machine 執行 python 橋接，並將解碼結果作為一個計畫傳遞 - [PR #53367](https://github.com/BerriAI/litellm/pull/53367)
- 透過 rust 儲存庫讀取驗證預取擁有者列 - [PR #53452](https://github.com/BerriAI/litellm/pull/53452)
- 以無密鑰序列化定義驗證設定檔型別 - [PR #53502](https://github.com/BerriAI/litellm/pull/53502)
- 新增可為空的 MCP 驗證設定檔儲存 - [PR #53503](https://github.com/BerriAI/litellm/pull/53503)
- 為一般伺服器權限固定預設憑證 - [PR #53504](https://github.com/BerriAI/litellm/pull/53504)
- 清除 35 個檔案中的 basedpyright Any 錯誤 - [PR #53599](https://github.com/BerriAI/litellm/pull/53599)
- 為 Events 擴充功能建立線路合約模型 - [PR #53601](https://github.com/BerriAI/litellm/pull/53601)
- 在 62 個檔案中以已驗證型別取代 Unknown - [PR #53647](https://github.com/BerriAI/litellm/pull/53647)
- 以驗證權限讀取已儲存的設定檔授權 - [PR #53663](https://github.com/BerriAI/litellm/pull/53663)
- 新增授權解析與正規化輔助程式 - [PR #53680](https://github.com/BerriAI/litellm/pull/53680)
- 在 225 個檔案中以已驗證型別取代 Unknown - [PR #53687](https://github.com/BerriAI/litellm/pull/53687)
- 告知回呼呼叫者、回應的部署、時間與所用 id - [PR #53703](https://github.com/BerriAI/litellm/pull/53703)
- 為已服務的呼叫建置支出記錄回呼的輸入 - [PR #53706](https://github.com/BerriAI/litellm/pull/53706)
- 以 rust 回應支出記錄回呼的主機呼叫 - [PR #53708](https://github.com/BerriAI/litellm/pull/53708)
- 在 390 個檔案中以已驗證型別取代 Unknown - [PR #53715](https://github.com/BerriAI/litellm/pull/53715)
- 在驗證核心中決定 proxy 的 IP 與路由允許清單 - [PR #53741](https://github.com/BerriAI/litellm/pull/53741)
- 在 245 個檔案中以已驗證型別取代 Unknown - [PR #53774](https://github.com/BerriAI/litellm/pull/53774)
- 將模型速率限制計數器加入 RouterCache - [PR #53789](https://github.com/BerriAI/litellm/pull/53789)
- 持有一個成本對應並在每次請求時讀取 - [PR #53798](https://github.com/BerriAI/litellm/pull/53798)
- 在 86 個檔案中以已驗證型別取代 Unknown - [PR #53803](https://github.com/BerriAI/litellm/pull/53803)
- 在舊版支出追蹤檔案中以已驗證型別取代 Unknown - [PR #53833](https://github.com/BerriAI/litellm/pull/53833)
- 移除五個未使用的儀表板宣告 - [PR #53834](https://github.com/BerriAI/litellm/pull/53834)
- 驗證回呼成本可用性並記錄排序 - [PR #53852](https://github.com/BerriAI/litellm/pull/53852)
- 將模型、組織、專案、技能、工具政策、用量與警示移至版面框架 - [PR #53880](https://github.com/BerriAI/litellm/pull/53880)
- 為 lens_enabled 與純文字轉錄重新產生儀表板 API 型別 - [PR #53888](https://github.com/BerriAI/litellm/pull/53888)
- 將另外六個頁面與根路由移至版面框架 - [PR #53891](https://github.com/BerriAI/litellm/pull/53891)
- 為 preserve_explicit_oauth_settings 重新產生 OpenAPI 快照與儀表板 API 型別 - [PR #53901](https://github.com/BerriAI/litellm/pull/53901)
- 在另外 82 個檔案中以已驗證型別取代 Unknown - [PR #53918](https://github.com/BerriAI/litellm/pull/53918)
- 提高閒置 worker RSS 預算 - [PR #53919](https://github.com/BerriAI/litellm/pull/53919)
- 將客戶入口網站移至版面框架 - [PR #53921](https://github.com/BerriAI/litellm/pull/53921)
- 清除 main 上的 rust-test 與 rust-wheel 失敗 - [PR #53922](https://github.com/BerriAI/litellm/pull/53922)
- 等待 Rust 清理警告送達 Python 記錄後再對其斷言 - [PR #53930](https://github.com/BerriAI/litellm/pull/53930)
- 在 URL 連接主機 proxy 測試中將 beta 標頭對應保持在本地 - [PR #53932](https://github.com/BerriAI/litellm/pull/53932)
- 讓 Health 借用其快取 - [PR #53948](https://github.com/BerriAI/litellm/pull/53948)
- 為支出計數器分類帳測試的驗證快取提供雙倍的團隊欄位讀取 - [PR #53958](https://github.com/BerriAI/litellm/pull/53958)
- 將 worker 每分鐘結果保留在僅結果型別中 - [PR #53961](https://github.com/BerriAI/litellm/pull/53961)
- 預期橋接輪次在呼叫者工作階段測試中僅重播自身路徑 - [PR #53970](https://github.com/BerriAI/litellm/pull/53970)
- 將每次呼叫的記錄保留在工作區域變數中 - [PR #53976](https://github.com/BerriAI/litellm/pull/53976)
- 預期在納入的中繼資料欄位測試中總是保留先前的回應 id - [PR #53981](https://github.com/BerriAI/litellm/pull/53981)
- 拒絕裸 tokio::spawn - [PR #53982](https://github.com/BerriAI/litellm/pull/53982)
- 記錄已服務的嘗試 - [PR #53984](https://github.com/BerriAI/litellm/pull/53984)
- 從呼叫記錄呈現回應標頭 - [PR #53988](https://github.com/BerriAI/litellm/pull/53988)
- 透過單一 Rust 路由表分類可計費請求 - [PR #53996](https://github.com/BerriAI/litellm/pull/53996)
- 將 optional_pre_call_checks 定型為列舉 - [PR #54000](https://github.com/BerriAI/litellm/pull/54000)
- 將 reported_failure 移至 Core - [PR #54001](https://github.com/BerriAI/litellm/pull/54001)
- 在一處讀取部署自身的 cooldown_time - [PR #54019](https://github.com/BerriAI/litellm/pull/54019)
- 為設定、模型與憑證資料表新增儲存庫 - [PR #54020](https://github.com/BerriAI/litellm/pull/54020)
- 在設定文件之上分層 LiteLLM_Config 設定列 - [PR #54021](https://github.com/BerriAI/litellm/pull/54021)
- 將設定建置的狀態保留在可交換單元中 - [PR #54022](https://github.com/BerriAI/litellm/pull/54022)
- 將資料庫模型與憑證合併至設定模型清單 - [PR #54023](https://github.com/BerriAI/litellm/pull/54023)
- 新增 litellm-at-rest crate，用於資料庫值的 salt-key 加密 - [PR #54025](https://github.com/BerriAI/litellm/pull/54025)
- 從設定檔加上儲存在資料庫中的設定啟動 - [PR #54034](https://github.com/BerriAI/litellm/pull/54034)
- 命名優先順序、lar1 與提供者預算路由策略 - [PR #54035](https://github.com/BerriAI/litellm/pull/54035)
- 以找到的輔助程式而非固定呼叫次數檢查 Prisma CRUD 掃描 - [PR #54036](https://github.com/BerriAI/litellm/pull/54036)
- 在未簽署 thinking 測試中將具型別的 litellm_params 傳遞給 DeepSeek messages 轉換 - [PR #54037](https://github.com/BerriAI/litellm/pull/54037)
- 為 Responses background_options 重新產生儀表板 API 型別 - [PR #54038](https://github.com/BerriAI/litellm/pull/54038)
- 按間隔重新載入儲存在資料庫中的設定並切換至該設定 - [PR #54042](https://github.com/BerriAI/litellm/pull/54042)
- 在 bearer token 測試中，預期 AWS 設定檔缺少時出現驗證錯誤 - [PR #54044](https://github.com/BerriAI/litellm/pull/54044)
- 在另外 131 個檔案中以已驗證型別取代 Unknown - [PR #54045](https://github.com/BerriAI/litellm/pull/54045)
- 在串流傳遞測試中持有第一個模擬伺服器 - [PR #54051](https://github.com/BerriAI/litellm/pull/54051)
- 當 proxy 在 Redis 上宣布變更時再次讀取已儲存的設定 - [PR #54054](https://github.com/BerriAI/litellm/pull/54054)
- 在 Vertex 區域提升測試中關閉非同步 OpenAI 用戶端 - [PR #54062](https://github.com/BerriAI/litellm/pull/54062)
- 在 tests/e2e/codex 中新增 Codex 相容性表、Vertex AI 欄與五列 - [PR #54065](https://github.com/BerriAI/litellm/pull/54065)
- 在 162 個檔案中以已驗證型別取代 Unknown - [PR #54089](https://github.com/BerriAI/litellm/pull/54089)
- 將每個未對應至金鑰的 JWT 視為其身分而終止 - [PR #54098](https://github.com/BerriAI/litellm/pull/54098)
- 將上下文視窗呼叫前階段拆分為自己的模組 - [PR #54108](https://github.com/BerriAI/litellm/pull/54108)
- 移除多餘的可計費路由註解 - [PR #54109](https://github.com/BerriAI/litellm/pull/54109)
- 在另外 131 個檔案中以已驗證型別取代 Unknown - [PR #54119](https://github.com/BerriAI/litellm/pull/54119)
- 將區域與參數呼叫前階段拆分為自己的模組 - [PR #54124](https://github.com/BerriAI/litellm/pull/54124)
- 在 118 個檔案中為裸 dict 標頭參數提供已驗證型別 - [PR #54154](https://github.com/BerriAI/litellm/pull/54154)
- 在 132 個檔案中為裸 dict optional_params 與 litellm_params 參數提供已驗證型別 - [PR #54175](https://github.com/BerriAI/litellm/pull/54175)
- 從 /get/ui_settings 文件字串中刪除過時的驗證註記 - [PR #54178](https://github.com/BerriAI/litellm/pull/54178)
- 在 72 個檔案中為裸 dict data 與 request_data 參數提供已驗證型別 - [PR #54192](https://github.com/BerriAI/litellm/pull/54192)
- 在各處以 aws-lc-rs 執行 rustls，並新增 fips 功能 - [PR #54196](https://github.com/BerriAI/litellm/pull/54196)
- 以 AuthObject.user 鍵入名冊修復測試的快取使用者 - [PR #54200](https://github.com/BerriAI/litellm/pull/54200)
- 在 36 個檔案中為未定型別的 kwargs 與 args 參數提供已驗證型別 - [PR #54203](https://github.com/BerriAI/litellm/pull/54203)
- 再次預期分頁列上的模型重新整理動作 - [PR #54205](https://github.com/BerriAI/litellm/pull/54205)
- 將串流 Vertex 圖像讀取為其已完成事件 - [PR #54210](https://github.com/BerriAI/litellm/pull/54210)
- 將 rust-wheel messages 測試更新為 main 目前的行為 - [PR #54223](https://github.com/BerriAI/litellm/pull/54223)
- 以控制項的倍數限制爆發拒絕時間，讓負載執行器無法使其失敗 - [PR #54224](https://github.com/BerriAI/litellm/pull/54224)
- 在憑證與 Redis 產生器防護測試中註冊提供者 OAuth 參數與 token 快取 - [PR #54228](https://github.com/BerriAI/litellm/pull/54228)
- 在型錄費率測試中告知成本查詢 Whisper 列已變更 - [PR #54252](https://github.com/BerriAI/litellm/pull/54252)
- 在比較之前等待 Rust 限制器的佇列記錄行 - [PR #54257](https://github.com/BerriAI/litellm/pull/54257)
- 承認資料庫依已儲存物件持有 - [PR #54266](https://github.com/BerriAI/litellm/pull/54266)
- 在 64 個檔案中為 messages、tools 與其他重複裸容器參數提供已驗證型別 - [PR #54268](https://github.com/BerriAI/litellm/pull/54268)
- 在 FIPS 映像中使用其 fips 功能建置 Rust 橋接 - [PR #54285](https://github.com/BerriAI/litellm/pull/54285)
- 在用量拒絕備援測試中固定用量分鐘 - [PR #54299](https://github.com/BerriAI/litellm/pull/54299)
- 在請求範圍 rpm 檢查測試中固定用量分鐘 - [PR #54300](https://github.com/BerriAI/litellm/pull/54300)
- 在群組用量測試中固定用量分鐘 - [PR #54301](https://github.com/BerriAI/litellm/pull/54301)
- 升級 litellm-enterprise 0.1.88 -> 0.1.90、litellm-proxy-extras 0.4.120 -> 0.4.122、litellm 1.112.0 -> 1.113.0 - [PR #54314](https://github.com/BerriAI/litellm/pull/54314)
- 停止將已移除 /typesafe 傳遞前綴上的 404 計為閘道請求 - [PR #54317](https://github.com/BerriAI/litellm/pull/54317)
- 在 133 個檔案中為裸 dict、list 與 tuple 回傳提供已驗證型別 - [PR #54321](https://github.com/BerriAI/litellm/pull/54321)
- 在分類帳關閉時，將無記錄請求內容排除在支出記錄之外 - [PR #54322](https://github.com/BerriAI/litellm/pull/54322)
- 為支出記錄列定價 messages 呼叫 - [PR #54329](https://github.com/BerriAI/litellm/pull/54329)
- 在 s3_v2 黃金酬載中記錄 output_cost_per_image_token_flex - [PR #54334](https://github.com/BerriAI/litellm/pull/54334)
- 從 huawei_maas 列中捨棄 max_tokens，並在成本對應 PR 上執行成本對應測試 - [PR #54338](https://github.com/BerriAI/litellm/pull/54338)
- 在驗證預取整合夾具中開啟 rust 資料庫 - [PR #54339](https://github.com/BerriAI/litellm/pull/54339)
- 在其工作階段開啟之前讀取已終止部署的嘗試時鐘 - [PR #54340](https://github.com/BerriAI/litellm/pull/54340)
- 在 fail-closed 設定儲存測試中斷言之前，等待 rust 拒絕記錄 - [PR #54341](https://github.com/BerriAI/litellm/pull/54341)
- 在 77 個檔案中為裸 dict、list 與 set 回傳、區域變數與常數提供已驗證型別 - [PR #54343](https://github.com/BerriAI/litellm/pull/54343)
- 預期團隊的提供者檔案清單由 proxy 以其自身上傳回應 - [PR #54346](https://github.com/BerriAI/litellm/pull/54346)
- 以 Google 真實的 400 回應格式錯誤的 Gemini 計數儲存格 - [PR #54350](https://github.com/BerriAI/litellm/pull/54350)
- 將 Caller 設為憑證加上其所屬對象 - [PR #54351](https://github.com/BerriAI/litellm/pull/54351)
- 在共用記錄測試中跨分鐘變更讀取失敗用量 - [PR #54356](https://github.com/BerriAI/litellm/pull/54356)
- 逐步檢查華為雲 MaaS 聊天路由的內部參數 - [PR #54360](https://github.com/BerriAI/litellm/pull/54360)
- 涵蓋 OpenAI 與 Bedrock Mantle 上的多輪 GPT-6.2 提示快取 - [PR #54361](https://github.com/BerriAI/litellm/pull/54361)
- 將編輯客戶對話框移至表單套件 - [PR #54368](https://github.com/BerriAI/litellm/pull/54368)
- 註解資料庫夾具產生器腳本 - [PR #54375](https://github.com/BerriAI/litellm/pull/54375)
- 將金鑰模型存取檢查移入 authz/models - [PR #54392](https://github.com/BerriAI/litellm/pull/54392)
- 在 /v1/messages 與 /ocr 讀取之前檢查請求主體 - [PR #54398](https://github.com/BerriAI/litellm/pull/54398)
- 像 Python 一樣從已儲存的一般設定套用 require_key_mcp_access_defined - [PR #54402](https://github.com/BerriAI/litellm/pull/54402)
- 將模型存取拒絕保留在 error.rs 中 - [PR #54419](https://github.com/BerriAI/litellm/pull/54419)
- 在 AWS-LC FIPS 模組中雜湊虛擬金鑰 - [PR #54423](https://github.com/BerriAI/litellm/pull/54423)
- 為 Prisma 從原始碼建置 OpenSSL 3.5 LTS - [PR #54426](https://github.com/BerriAI/litellm/pull/54426)
- 為遭保留的串流取消測試提供備援，讓路由器仍保留 message_start - [PR #54433](https://github.com/BerriAI/litellm/pull/54433)
- 將 MCP Tool Search、MCP Semantic Filter 與 Web Search Interception 設定移至表單套件 - [PR #54449](https://github.com/BerriAI/litellm/pull/54449)
- 將 chatgpt deprecation_source 指向 learn.chatgpt.com/docs/models - [PR #54454](https://github.com/BerriAI/litellm/pull/54454)
- 轉發為單一物件的 Responses 輸入，而非以 500 失敗 - [PR #54472](https://github.com/BerriAI/litellm/pull/54472)
- 以失敗前讀取的時鐘比較失敗批次的重試時間 - [PR #54474](https://github.com/BerriAI/litellm/pull/54474)
- 預期遭拒絕的 /v1/messages 串流重試現在結束時出現的錯誤事件 - [PR #54475](https://github.com/BerriAI/litellm/pull/54475)
- 將管理員顯示設定遷移至表單套件 - [PR #54506](https://github.com/BerriAI/litellm/pull/54506)
- 將 AI Hub 可見性表單移至表單套件 - [PR #54512](https://github.com/BerriAI/litellm/pull/54512)
- 新增 rust 缺少的酬載鍵與 python 黃金值 - [PR #54516](https://github.com/BerriAI/litellm/pull/54516)
- 將金鑰的支出、預算與中繼資料帶入呼叫記錄 - [PR #54517](https://github.com/BerriAI/litellm/pull/54517)
- 記錄記錄酬載讀取的請求事實 - [PR #54518](https://github.com/BerriAI/litellm/pull/54518)
- 在呼叫記錄上保留請求訊息與參數的記錄副本 - [PR #54519](https://github.com/BerriAI/litellm/pull/54519)
- 保留已服務的 messages 回應供記錄酬載使用 - [PR #54520](https://github.com/BerriAI/litellm/pull/54520)
- 以 python 記錄的方式記錄呼叫失敗情形 - [PR #54521](https://github.com/BerriAI/litellm/pull/54521)
- 讀取請求執行分鐘內的用量 - [PR #54525](https://github.com/BerriAI/litellm/pull/54525)
- 從呼叫記錄建置標準記錄酬載 - [PR #54527](https://github.com/BerriAI/litellm/pull/54527)
- 將成本與模型切換表單遷移至表單套件 - [PR #54531](https://github.com/BerriAI/litellm/pull/54531)
- 以掃描順序儲存兩個群組，而非斷言 Postgres 選擇的順序 - [PR #54532](https://github.com/BerriAI/litellm/pull/54532)
- 以主機鍵入延遲登錄，在 LITELLM_DISABLE_LAZY_LOADING 下載入全部 - [PR #54539](https://github.com/BerriAI/litellm/pull/54539)
- 為 customer_budget_response_headers 重新產生儀表板 API 型別 - [PR #54541](https://github.com/BerriAI/litellm/pull/54541)
- 將快取、協調 Redis 與記錄設定移至表單套件 - [PR #54547](https://github.com/BerriAI/litellm/pull/54547)
- 像 Rust 金鑰儲存庫一樣以 +00:00 寫入假金鑰儲存的時間戳記 - [PR #54550](https://github.com/BerriAI/litellm/pull/54550)
- 在混合 itpm 與 rpm 限制測試中固定時鐘，讓分鐘翻轉無法移動其 rpm 計數器 - [PR #54554](https://github.com/BerriAI/litellm/pull/54554)
- 在已儲存的細目中將每張圖片的固定成本預期為輸出成本 - [PR #54556](https://github.com/BerriAI/litellm/pull/54556)
- 將 MCP 操作表單遷移至表單套件 - [PR #54557](https://github.com/BerriAI/litellm/pull/54557)
- 將通知設定表單移至表單套件 - [PR #54559](https://github.com/BerriAI/litellm/pull/54559)
- 將記錄回呼表單遷移至表單套件 - [PR #54562](https://github.com/BerriAI/litellm/pull/54562)
- 將客戶階層表單移至表單套件 - [PR #54566](https://github.com/BerriAI/litellm/pull/54566)
- 保持串流記錄處理常式在無 fastapi 的情況下可匯入 - [PR #54570](https://github.com/BerriAI/litellm/pull/54570)
- 將路由器設定表單移至表單套件 - [PR #54571](https://github.com/BerriAI/litellm/pull/54571)
- 將技能與提示詞編輯器表單移至表單套件 - [PR #54577](https://github.com/BerriAI/litellm/pull/54577)
- 在 Caller 中新增 Credential::Jwt、Via、JwtActor 與 JwtStamp - [PR #54578](https://github.com/BerriAI/litellm/pull/54578)
- 清除 21 個檔案中的 102 個 basedpyright Any 錯誤 - [PR #54586](https://github.com/BerriAI/litellm/pull/54586)
- 透過 str-or-None 輔助程式定型參數模型的 get 與讀取鍵及基礎 URL - [PR #54589](https://github.com/BerriAI/litellm/pull/54589)
- 移除八個未使用的儀表板區域變數 - [PR #54591](https://github.com/BerriAI/litellm/pull/54591)
- 在有界執行逾時測試中僅計算遭捨棄的防護欄工作 - [PR #54593](https://github.com/BerriAI/litellm/pull/54593)
- 從 Belongs 讀取限制器與模型容量的呼叫者 - [PR #54605](https://github.com/BerriAI/litellm/pull/54605)
- 在 AWS-LC FIPS 模組中雜湊 Azure 與 GCP 憑證快取鍵 - [PR #54606](https://github.com/BerriAI/litellm/pull/54606)
- 在記錄詳細檢視器中內嵌 Tailwind 樣式 - [PR #54607](https://github.com/BerriAI/litellm/pull/54607)
- 從 Belongs 規劃呼叫者的預算計數器 - [PR #54609](https://github.com/BerriAI/litellm/pull/54609)
- 將 messages 模型傳送給 python，由 python 翻譯給 python - [PR #54610](https://github.com/BerriAI/litellm/pull/54610)
- 無 api key 時解析 bedrock 與 vertex 憑證 - [PR #54611](https://github.com/BerriAI/litellm/pull/54611)
- 像 python 一樣，在用戶端離開後排空 bedrock invoke 串流 - [PR #54612](https://github.com/BerriAI/litellm/pull/54612)
- 以原生方式在 vertex ai、bedrock 與 mantle 上服務 claude - [PR #54613](https://github.com/BerriAI/litellm/pull/54613)
- 在支出記錄上標記呼叫者所屬對象 - [PR #54614](https://github.com/BerriAI/litellm/pull/54614)
- 以驗證快取持有團隊的形狀讀取團隊 - [PR #54616](https://github.com/BerriAI/litellm/pull/54616)
- 透過具列下限的支出讀取器讀取預算計數器 - [PR #54619](https://github.com/BerriAI/litellm/pull/54619)
- 定型回應模型上的 dict 式存取子及其讀取位置 - [PR #54620](https://github.com/BerriAI/litellm/pull/54620)
- 將防護欄與政策表單遷移至表單套件 - [PR #54621](https://github.com/BerriAI/litellm/pull/54621)
- 在 PR 範本中將 Caveats 移出 Details，置於手寫說明正下方 - [PR #54626](https://github.com/BerriAI/litellm/pull/54626)
- 將成員資格表單移至表單套件 - [PR #54629](https://github.com/BerriAI/litellm/pull/54629)
- 定型 videos、skills、evals、vector store 與 container 進入點中的 kwargs 讀取 - [PR #54630](https://github.com/BerriAI/litellm/pull/54630)
- 為欄位輔助程式提供模組，並為每個快取記錄提供檔案 - [PR #54632](https://github.com/BerriAI/litellm/pull/54632)
- 以驗證快取持有專案的形狀讀取專案 - [PR #54635](https://github.com/BerriAI/litellm/pull/54635)
- 以驗證快取持有團隊成員資格的形狀讀取團隊成員資格 - [PR #54638](https://github.com/BerriAI/litellm/pull/54638)
- 以驗證快取持有終端使用者的形狀讀取終端使用者 - [PR #54639](https://github.com/BerriAI/litellm/pull/54639)
- 以驗證快取持有組織的形狀讀取組織 - [PR #54641](https://github.com/BerriAI/litellm/pull/54641)
- 以驗證快取持有使用者的形狀讀取使用者 - [PR #54642](https://github.com/BerriAI/litellm/pull/54642)
- 以通用 Refreshed 載體取代 CachedTeam - [PR #54648](https://github.com/BerriAI/litellm/pull/54648)
- 將驗證快取的記錄項目命名為 records 而非 cached - [PR #54649](https://github.com/BerriAI/litellm/pull/54649)
- 命名遭拒絕巢狀列所屬的欄位 - [PR #54651](https://github.com/BerriAI/litellm/pull/54651)
- 定型 responses、images、realtime、files、rerank、batches 與 fine-tuning 進入點中的 kwargs 讀取 - [PR #54653](https://github.com/BerriAI/litellm/pull/54653)
- 移除 2026-11-25 新增的新鮮抑制與動態 getattr - [PR #54662](https://github.com/BerriAI/litellm/pull/54662)
- 從 OSV 掃描中捨棄已撤回 picomatch 建議的 ignore 項目 - [PR #54673](https://github.com/BerriAI/litellm/pull/54673)
- 以別名讀取團隊 - [PR #54675](https://github.com/BerriAI/litellm/pull/54675)
- 定型用量型路由器策略、rag、批次完成與完成橋接中的 kwargs 讀取 - [PR #54679](https://github.com/BerriAI/litellm/pull/54679)
- 定型 Braintrust、Datadog、Langsmith、Literal AI 與一般 API 記錄器中的 kwargs 讀取 - [PR #54686](https://github.com/BerriAI/litellm/pull/54686)
- 定型 assistants 清單、建立與刪除進入點的 kwargs - [PR #54687](https://github.com/BerriAI/litellm/pull/54687)
- 定型 Logging.update_from_kwargs 與 Logfire 記錄器 kwargs 的參數 - [PR #54693](https://github.com/BerriAI/litellm/pull/54693)
- 像 Python 一樣保持 datetime 的偏移量 - [PR #54695](https://github.com/BerriAI/litellm/pull/54695)
- 將物件權限列讀取為單一型別 - [PR #54696](https://github.com/BerriAI/litellm/pull/54696)
- 僅採用 UserAPIKeyAuth 採用的金鑰角色與區域 - [PR #54697](https://github.com/BerriAI/litellm/pull/54697)
- 定型 embedding、transcription 與 speech 的 kwargs 讀取，以及完成分派上下文的容器 - [PR #54703](https://github.com/BerriAI/litellm/pull/54703)
- 在 SDK 已記錄金鑰身分測試中僅讀取測試自身的呼叫 - [PR #54705](https://github.com/BerriAI/litellm/pull/54705)
- 定型 Prometheus 記錄器成功、失敗與每個金鑰速率限制路徑上的 kwargs 讀取 - [PR #54711](https://github.com/BerriAI/litellm/pull/54711)
- 定型未從中讀取憑證的提供者的完成分派上下文 optional_params - [PR #54716](https://github.com/BerriAI/litellm/pull/54716)
- 定型共用 HTTP 處理常式中 Responses、Skills 與 Files 路徑的標頭與主體 - [PR #54720](https://github.com/BerriAI/litellm/pull/54720)
- 定型搜尋與 rerank validate_environment 基礎方法及其提供者覆寫的標頭 - [PR #54727](https://github.com/BerriAI/litellm/pull/54727)
- 在三個路由器核心測試中跨分鐘翻轉讀取分鐘區間用量 - [PR #54728](https://github.com/BerriAI/litellm/pull/54728)
- 在保留呼叫者 id 時，拒絕 tool_call_id 非字串的工具訊息 - [PR #54735](https://github.com/BerriAI/litellm/pull/54735)
- 在受控時鐘上執行外部截止終止測試 - [PR #54741](https://github.com/BerriAI/litellm/pull/54741)
- 定型共用 HTTP 用戶端請求方法及其呼叫者的 json、標頭與參數 - [PR #54743](https://github.com/BerriAI/litellm/pull/54743)
- 預期 Vertex Flex 支出的 Flex 圖像輸出費率 - [PR #54746](https://github.com/BerriAI/litellm/pull/54746)
- 定型共用 Azure、Tencent 與 Vertex 標頭輔助程式，以及向量儲存與圖像編輯 validate_environment 方法的標頭 - [PR #54747](https://github.com/BerriAI/litellm/pull/54747)
- 讓效能警示掃描在測試執行的每次通過之前到期 - [PR #54748](https://github.com/BerriAI/litellm/pull/54748)
- 每天執行三次整合與 MCP 相依性解析 - [PR #54749](https://github.com/BerriAI/litellm/pull/54749)
- 在標準執行器上對每個 PR 執行完整單元與煙霧測試矩陣 - [PR #54750](https://github.com/BerriAI/litellm/pull/54750)
- 定型 proxy CLI 覆寫全域變數，以及 Gemini agents 端點的 proxy 匯入 - [PR #54753](https://github.com/BerriAI/litellm/pull/54753)
- 減少每個 pull request 啟動的工作數 - [PR #54757](https://github.com/BerriAI/litellm/pull/54757)
- 定型 get_secret 的回傳 - [PR #54765](https://github.com/BerriAI/litellm/pull/54765)
- 將部署與路由表單遷移至表單套件 - [PR #54767](https://github.com/BerriAI/litellm/pull/54767)
- 定型 decode 的回傳與 15 個防護欄 get_config_model 覆寫 - [PR #54775](https://github.com/BerriAI/litellm/pull/54775)
- 準備驗證主機以讀取金鑰旁邊的列 - [PR #54780](https://github.com/BerriAI/litellm/pull/54780)
- 將 prompt_estimate 移出 host，因為它不回應 hostcall - [PR #54783](https://github.com/BerriAI/litellm/pull/54783)
- 讓 21 個不穩定的單元測試具決定性 - [PR #54785](https://github.com/BerriAI/litellm/pull/54785)
- 以 tracing 而非主機呼叫從核心 crate 記錄 - [PR #54788](https://github.com/BerriAI/litellm/pull/54788)
- 在計算嘗試次數之前，等待假儲存桶記錄逾時的上傳 - [PR #54792](https://github.com/BerriAI/litellm/pull/54792)
- 預期已建立端點上已儲存的 preserve_trace_context 旗標 - [PR #54794](https://github.com/BerriAI/litellm/pull/54794)
- 再次讓 rust-test 與 rust-wheel CI 工作通過 - [PR #54797](https://github.com/BerriAI/litellm/pull/54797)
- 格式化 oauth 迴歸測試檔案 - [PR #54806](https://github.com/BerriAI/litellm/pull/54806)
- 定型重新整理協調器結果 - [PR #54807](https://github.com/BerriAI/litellm/pull/54807)
- 定型 oauth token 端點結果 - [PR #54809](https://github.com/BerriAI/litellm/pull/54809)
- 在 auth-store 中以登入讀取使用者 - [PR #54822](https://github.com/BerriAI/litellm/pull/54822)
- 在 auth-store 中寫入使用者的登入插入、電子郵件回填與角色 - [PR #54823](https://github.com/BerriAI/litellm/pull/54823)
- 在 auth-store 中新增與移除團隊成員 - [PR #54825](https://github.com/BerriAI/litellm/pull/54825)
- 在 auth-store 中為 team_id_upsert 插入團隊 - [PR #54828](https://github.com/BerriAI/litellm/pull/54828)
- 從 Datadog 與 rerank 標頭中移除新鮮的可變 ok 抑制 - [PR #54830](https://github.com/BerriAI/litellm/pull/54830)
- 將團隊成員移除與預設團隊加入移植至儲存庫 - [PR #54845](https://github.com/BerriAI/litellm/pull/54845)
- 將 team_id_upsert 團隊插入移植至儲存庫 - [PR #54846](https://github.com/BerriAI/litellm/pull/54846)
- 讀取登入解析到的使用者而不連結它 - [PR #54868](https://github.com/BerriAI/litellm/pull/54868)
- 將 rust-test 工作改為 45 分鐘而非 30 分鐘 - [PR #54891](https://github.com/BerriAI/litellm/pull/54891)
- 移除 beautifulsoup4 與未執行的 Bedrock 定價爬蟲 - [PR #54903](https://github.com/BerriAI/litellm/pull/54903)
- 在應用程式群組測試清理中先鎖定應用程式群組列 - [PR #54919](https://github.com/BerriAI/litellm/pull/54919)
- 在每個原生儲存上新增 `flush_local`，讓測試工具可重設即時處理程序 - [PR #54921](https://github.com/BerriAI/litellm/pull/54921)
- 提高整合 vitest 層級的非同步等待上限 - [PR #54922](https://github.com/BerriAI/litellm/pull/54922)
- 預期遭拒絕請求已記錄輸入中的 Langfuse 媒體參照 - [PR #54928](https://github.com/BerriAI/litellm/pull/54928)
- 在整備檢查期間保持資料庫關閉 - [PR #54931](https://github.com/BerriAI/litellm/pull/54931)
- 將 audioop 的已編譯模組加入 FIPS 映像的已審查清單 - [PR #54934](https://github.com/BerriAI/litellm/pull/54934)
- 升級 litellm-enterprise 0.1.90 -> 0.1.91、litellm-proxy-extras 0.4.122 -> 0.4.123 - [PR #54949](https://github.com/BerriAI/litellm/pull/54949)
- 再次讓 rust-lint 在 main 上通過 - [PR #54956](https://github.com/BerriAI/litellm/pull/54956)
- 記錄每次嘗試執行的部署 - [PR #54969](https://github.com/BerriAI/litellm/pull/54969)
- 在 pull request 上掃描 FIPS 映像 venv 中未審查的原生二進位檔 - [PR #54985](https://github.com/BerriAI/litellm/pull/54985)
- 為工具子處理程序逾時使用已校準的案例預算 - [PR #54991](https://github.com/BerriAI/litellm/pull/54991)
- 在計算檔案用量計數器 span 之前等待請求 span - [PR #54992](https://github.com/BerriAI/litellm/pull/54992)
- 停止讓 rc 版本讀取器測試依賴儲存庫自身的版本 - [PR #55004](https://github.com/BerriAI/litellm/pull/55004)
- 在 model_info 限制對等測試中跨分鐘變更讀取串流用量 - [PR #55009](https://github.com/BerriAI/litellm/pull/55009)
- 保留靜默上游代理，直到發出三次 keepalive ping - [PR #55029](https://github.com/BerriAI/litellm/pull/55029)
- 為同步批次快取夾具提供其他測試不共用的 Redis 位址 - [PR #55030](https://github.com/BerriAI/litellm/pull/55030)
- 將密鑰視為文字之上的檢視來尋找 - [PR #55071](https://github.com/BerriAI/litellm/pull/55071)
- 在正則自動機上搜尋密鑰模式，以字面閘門後的回顧搜尋 - [PR #55072](https://github.com/BerriAI/litellm/pull/55072)
- 將 Bedrock 模型 id 拼寫移入 llms-types - [PR #55073](https://github.com/BerriAI/litellm/pull/55073)
- 保持無須隱藏的記錄值原樣 - [PR #55074](https://github.com/BerriAI/litellm/pull/55074)
- 將 Claude Code 列出的模型 id 保留在單一 Rust crate 中 - [PR #55075](https://github.com/BerriAI/litellm/pull/55075)
- 在兩個預算重設視窗測試中固定時鐘 - [PR #55127](https://github.com/BerriAI/litellm/pull/55127)
- 定型其他一般設定 - [PR #55147](https://github.com/BerriAI/litellm/pull/55147)
- 升級 litellm-enterprise 0.1.91 -> 0.1.92 - [PR #55214](https://github.com/BerriAI/litellm/pull/55214)
- 捨棄過時的 Vertex xfail，並在 Codex 網頁搜尋列中符合 Bedrock 新的拒絕措辭 - [PR #55291](https://github.com/BerriAI/litellm/pull/55291)
- 避免 lite help 中的 SDK 匯入循環 - [PR #55316](https://github.com/BerriAI/litellm/pull/55316)
- 在呼叫者收到的檔案 id 之下記錄模型路由的上傳 - [PR #55331](https://github.com/BerriAI/litellm/pull/55331)
- 將 Anthropic 電腦工具與工具搜尋測試移出已退役的 claude-sonnet-4-5 - [PR #55409](https://github.com/BerriAI/litellm/pull/55409)
- 在 30 天預算重設視窗中允許 31 天的月份 - [PR #55560](https://github.com/BerriAI/litellm/pull/55560)
- 在 rc/1.113.0 上將 VTT 轉錄讀取為純文字 - [PR #55625](https://github.com/BerriAI/litellm/pull/55625)
- 在 rc/1.113.0 上將 Anthropic tokenizer 隨 litellm-proxy sdist 出貨 - [PR #55643](https://github.com/BerriAI/litellm/pull/55643)
- 加入重新整理修復所依賴的反應式 MCP OAuth token 儲存區 - [PR #54813](https://github.com/BerriAI/litellm/pull/54813)
- 在 MCP 測試中預期 OAuth 重新整理，並在上游 401 時重試 - [PR #55638](https://github.com/BerriAI/litellm/pull/55638)、[PR #56979](https://github.com/BerriAI/litellm/pull/56979)
- 將 MLflow 與 semver 鎖定更新回溯移植到 rc/1.113.0 - [PR #55785](https://github.com/BerriAI/litellm/pull/55785)、[PR #56891](https://github.com/BerriAI/litellm/pull/56891)
- 將 Wolfi 基礎映像重新整理至 OpenSSL 4.0.4 - [PR #56890](https://github.com/BerriAI/litellm/pull/56890)

### PR 依擁有權領域彙整 {#pr-roll-up-by-ownership-area}

依擁有權領域的 PR（總計：641）

- 其他：241
- 模型與提供者：95
- 效能：72
- LLM API 端點：58
- UI：44
- 驗證與管理：35
- 記錄：32
- MCP：26
- 支出 / 預算 / 速率限制：21
- 防護欄：15
- 文件：2

## 新貢獻者 {#new-contributors}

- [@ar-hox](https://github.com/ar-hox) 在 [PR #54393](https://github.com/BerriAI/litellm/pull/54393) 中首次貢獻
- [@cf3901646](https://github.com/cf3901646) 在 [PR #48412](https://github.com/BerriAI/litellm/pull/48412) 中首次貢獻
- [@loffing](https://github.com/loffing) 在 [PR #54052](https://github.com/BerriAI/litellm/pull/54052) 中首次貢獻
- [@nickguo](https://github.com/nickguo) 在 [PR #54105](https://github.com/BerriAI/litellm/pull/54105) 中首次貢獻
- [@Qunlay1](https://github.com/Qunlay1) 在 [PR #53899](https://github.com/BerriAI/litellm/pull/53899) 中首次貢獻
- [@RecoLabs-YaronBratspiess](https://github.com/RecoLabs-YaronBratspiess) 在 [PR #50745](https://github.com/BerriAI/litellm/pull/50745) 中首次貢獻
- [@SaladDay](https://github.com/SaladDay) 在 [PR #50881](https://github.com/BerriAI/litellm/pull/50881) 中首次貢獻
- [@sandy-sachin7](https://github.com/sandy-sachin7) 在 [PR #53813](https://github.com/BerriAI/litellm/pull/53813) 中首次貢獻
- [@shrimanasa](https://github.com/shrimanasa) 在 [PR #52538](https://github.com/BerriAI/litellm/pull/52538) 中首次貢獻

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.0...v1.113.0
