---
title: "LiteLLM v1.108.22（LTS）修正 Bedrock Converse 的 extra_body、SDK 備援與已取消請求的計費"
description: "Bedrock Converse 再次接受 extra_body，SDK 備援不再回傳 400，已取消的請求改為正常計費。"
slug: "v1-108-22"
date: 2026-12-02T00:12:35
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

:::tip

`v1.108.22` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

:::

## 部署此版本 {#deploy-this-version}

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.22
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.22
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.22`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.22) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.22` 是接在 [`v1.108.21`](/release_notes/v1.108.21/v1-108-21) 之上的修補版本。沒有新的資料庫遷移。`v1.108.22` 標籤指向 [`58fc2f4`](https://github.com/BerriAI/litellm/commit/58fc2f4740dfcacd3d24cd542d628e86b75ddcdd)。

### 變更內容 {#whats-changed}

- **OpenAI：**在 OpenAI 的 Decisions 請求中新增 `prompt_cache_key`、`prompt_cache_options` 與快取中斷點 - [PR #55264](https://github.com/BerriAI/litellm/pull/55264)
- **AWS Bedrock：**修正 S3 Vectors 知識庫搜尋結果中所有命中皆帶有相同檔案名稱、而非其來源文件的問題 - [PR #55265](https://github.com/BerriAI/litellm/pull/55265)
- **AWS Bedrock：**修正 Converse 對任何帶有 `extra_body` 的請求回傳 400 的問題 - [PR #55542](https://github.com/BerriAI/litellm/pull/55542)
- **Vertex AI 與 Gemini：**修正帶有 `cache_control` 的 `/v1/messages` 請求在 Gemini 4 模型上以 400 失敗的問題 - [PR #55342](https://github.com/BerriAI/litellm/pull/55342)
- **Vertex AI 與 Gemini：**修正 Vertex `gemini-3.5-transcribe-live` 即時工作階段以 1007 關閉、且 `/health` 檢查失敗的問題 - [PR #55229](https://github.com/BerriAI/litellm/pull/55229)
- **其他提供者：**為僅於專用端點提供的 5 個 Together 模型新增淘汰日期 - [PR #54624](https://github.com/BerriAI/litellm/pull/54624)
- **其他提供者：**修正 ElevenLabs 轉錄在帶有 `keyterms` 及其他清單、字典或布林參數時回傳 400 的問題 - [PR #54670](https://github.com/BerriAI/litellm/pull/54670)
- **Responses API：**修正橋接聊天模型上 `background: true` 會啟動已計費的執行、卻回傳 500 的問題，現已於事前拒絕 - [PR #54363](https://github.com/BerriAI/litellm/pull/54363)
- **Responses API：**將已遮罩工作階段上的 `previous_response_id` 後續請求改為回傳 400，而非捨棄先前的對話輪次 - [PR #55239](https://github.com/BerriAI/litellm/pull/55239)
- **MCP：**修正用戶端 IP 變更後目錄分頁失敗的問題 - [PR #55384](https://github.com/BerriAI/litellm/pull/55384)
- **MCP：**修正 OAuth 伺服器缺少重新整理權杖、在同意流程中循環、且於重新整理時遺失較新登入的問題 - [PR #55435](https://github.com/BerriAI/litellm/pull/55435)
- **成本追蹤與定價：**修正部署設定按查詢或按權杖計價時，vLLM rerank 請求一律計為 $0 的問題 - [PR #55541](https://github.com/BerriAI/litellm/pull/55541)
- **成本追蹤與定價：**修正已取消（499）與逾時的請求在依成本對照表計價的部署上一律計費 $0 的問題 - [PR #55584](https://github.com/BerriAI/litellm/pull/55584)
- **SDK：**修正自 v1.108.6 起 `fallbacks=` 回傳 400 `Unknown parameter: 'drops_unsupported'`、且 `model_list=` 回傳 `None` 的問題 - [PR #55231](https://github.com/BerriAI/litellm/pull/55231)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.21...v1.108.22
