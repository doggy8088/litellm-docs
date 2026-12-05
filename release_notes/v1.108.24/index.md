---
title: "LiteLLM v1.108.24（LTS）讓 reasoning_effort none 在 Claude 5 上關閉思考功能，並新增 Zoom Scribe"
description: "reasoning_effort none 現在會在 Claude 5 上關閉思考功能，Bedrock Converse 會在工具結構描述中保留 null，並新增 Zoom Scribe 語音轉文字功能。"
slug: "v1-108-24"
date: 2026-12-03T20:30:00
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

`v1.108.24` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.24
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.24
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.24`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.24) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.24` 是接在 [`v1.108.23`](/release_notes/v1.108.23/v1-108-23) 之上的修補版本。沒有新的資料庫遷移。`v1.108.24` 標籤指向 [`f9a22c3`](https://github.com/BerriAI/litellm/commit/f9a22c3948627df7bd010a6687ced8e4e78ca948)。

### 須採取的行動 {#action-required}

- **Anthropic：**請在接收 `reasoning_effort: "none"` 的 Opus 5.5、Fable 與 Mythos 部署上設定 `drop_params: true`，否則這些請求會回傳 400 - [PR #55852](https://github.com/BerriAI/litellm/pull/55852)

### 變更內容 {#whats-changed}

- **Anthropic：**修正 `reasoning_effort="xhigh"` 在比模型清單更新的 Claude 5 以上模型上遭到拒絕的問題 - [PR #55917](https://github.com/BerriAI/litellm/pull/55917)
- **Anthropic：**將 Claude 5 上的 `reasoning_effort: "none"` 改為關閉思考功能，而不是讓思考功能保持開啟並計費 - [PR #55852](https://github.com/BerriAI/litellm/pull/55852)
- **AWS Bedrock：**修正 Converse 從工具結構描述中移除 `null` 的問題，讓模型可以針對可為空的欄位回答 `null`，此問題自 v1.80.10 起存在 - [PR #55777](https://github.com/BerriAI/litellm/pull/55777)
- **其他提供者：**新增 `mistral/zai-glm-5-4`，含定價與 `reasoning_effort` 支援 - [PR #55797](https://github.com/BerriAI/litellm/pull/55797)
- **其他提供者：**修正將聊天工具傳送至 Perplexity 自家代理程式模型時回傳 400 的問題 - [PR #55872](https://github.com/BerriAI/litellm/pull/55872)
- **Responses API：**修正將 Gemini 工具呼叫（含 thought signature）重播至 OpenAI、Azure 或 Bedrock Mantle 時回傳 400 的問題 - [PR #55822](https://github.com/BerriAI/litellm/pull/55822)
- **Responses API：**修正 Codex 傳送沒有呼叫 ID 的心跳工具結果時，Claude 回傳 400 的問題 - [PR #55824](https://github.com/BerriAI/litellm/pull/55824)
- **Realtime：**在 `/v1/realtime` 上新增 ElevenLabs `scribe_v3_live` 轉錄功能 - [PR #56039](https://github.com/BerriAI/litellm/pull/56039)
- **嵌入、影像與音訊：**在 `/v1/audio/transcriptions` 上新增 Zoom Scribe 語音轉文字功能 - [PR #55885](https://github.com/BerriAI/litellm/pull/55885)
- **成本追蹤與定價：**修正請求在花費計數器重設後立即抵達時，預算內客戶卻收到 `ExceededBudget` 的問題 - [PR #52806](https://github.com/BerriAI/litellm/pull/52806)、[PR #55907](https://github.com/BerriAI/litellm/pull/55907)
- **管理員介面：**修正 `/ui` 重新導向指向代理程式改寫 Host 標頭後方內部主機名稱的問題 - [PR #55827](https://github.com/BerriAI/litellm/pull/55827)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.23...v1.108.24
