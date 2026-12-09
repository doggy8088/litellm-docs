---
title: "LiteLLM v1.108.28 (LTS) 修復 Bedrock 串流、傳遞與工具呼叫"
description: "Bedrock Mistral 串流回傳文字與用量、Bedrock 傳遞連到正確的模型，Perplexity、Cohere 與 Infinity 呼叫不再失敗。"
slug: "v1-108-28"
date: 2026-12-08T21:49:27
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

`v1.108.28` 是 1.108 LTS 線上的修補版本。`lts` 映像標籤永遠指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 就能保持在最新的 LTS 修補版。請參閱 [LTS 試點計畫](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.28
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.28
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.28`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.28) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.28` 是 [`v1.108.27`](/release_notes/v1.108.27/v1-108-27) 之上的修補版本。它不新增資料庫遷移。`v1.108.28` 標籤指向 [`1c84145`](https://github.com/BerriAI/litellm/commit/1c84145878a550ad64fd81524cb2b09408bc975a)。

### 變更內容 {#whats-changed}

- **AWS Bedrock：**修復 `bedrock/invoke` Mistral 聊天串流不回傳文字或用量，以及含有較早工具呼叫的聊天出現 500 的問題 - [PR #56962](https://github.com/BerriAI/litellm/pull/56962)
- **AWS Bedrock：**修復 Amazon Ergo 在 Converse 上因 `temperature`、`top_p` 與 `stop` 出現 400 的問題，並將 `reasoning_effort` 作為 Ergo 的 effort 傳送 - [PR #57022](https://github.com/BerriAI/litellm/pull/57022)
- **AWS Bedrock：**修復 invoke、converse、region-path 與 profile ARN 模型上的傳遞回傳 `UnknownOperationException` 的問題 - [PR #57055](https://github.com/BerriAI/litellm/pull/57055)
- **AWS Bedrock：**透過將字串工具結果以字串傳送，修復 Bedrock Mantle 在多輪工具呼叫時出現 400 `Invalid 'input'` 的問題 - [PR #57119](https://github.com/BerriAI/litellm/pull/57119)
- **Vertex AI 與 Gemini：**修復微調過的 Vertex 端點與 `litellm_proxy` 模型名稱遺失 Gemini 思考簽章而出現 400 的問題 - [PR #56671](https://github.com/BerriAI/litellm/pull/56671)
- **其他提供者：**修復 Perplexity 嵌入在 `encoding_format` 為 `float` 時以 400 失敗的問題 - [PR #56889](https://github.com/BerriAI/litellm/pull/56889)
- **其他提供者：**修復 Perplexity `base64_binary` 嵌入回傳大小錯誤的問題 - [PR #56904](https://github.com/BerriAI/litellm/pull/56904)
- **其他提供者：**修復 Cohere v2 聊天在請求為工具設定 `strict` 或延續工具輪次時出現 422 的問題 - [PR #56963](https://github.com/BerriAI/litellm/pull/56963)
- **其他提供者：**修復 Infinity 嵌入忽略所請求 `dimensions` 的問題 - [PR #57211](https://github.com/BerriAI/litellm/pull/57211)
- **MCP：**修復重新連線至 token 回報帶前綴範圍的受管理 OAuth MCP 伺服器時出現 `invalid_scope` 的問題 - [PR #57085](https://github.com/BerriAI/litellm/pull/57085)
- **成本追蹤與定價：**修復被封鎖的串流 `/v1/messages` 與聊天呼叫被記錄為成功或 $0 失敗，而非其 token 的問題 - [PR #54275](https://github.com/BerriAI/litellm/pull/54275)

每一項變更都是回溯移植到 1.108 LTS 線，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.27...v1.108.28
