---
title: "LiteLLM v1.108.23（LTS）修正 /v1/messages 首字節過慢與卡住的 MCP OAuth 權杖"
description: "串流 /v1/messages 再次立即送出 message_start，MCP OAuth 刷新不再讓使用者卡住，並新增 Gnani Timbre 文字轉語音。"
slug: "v1-108-23"
date: 2026-12-02T19:37:05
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

`v1.108.23` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.23
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.23
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.23`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.23) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.23` 是接在 [`v1.108.22`](/release_notes/v1.108.22/v1-108-22) 之上的修補版本。沒有新的資料庫遷移。`v1.108.23` 標籤指向 [`7620980`](https://github.com/BerriAI/litellm/commit/7620980c64cfd544eb777218c1b5bd4909aa1150)。

### 須採取的行動 {#action-required}

- **Messages API：**請在非 Claude 部署上設定預設的 `reasoning_effort`，將適應性思考維持在 `medium`，避免產生更多輸出權杖 - [PR #55708](https://github.com/BerriAI/litellm/pull/55708)

### 變更內容 {#whats-changed}

- **Messages API：**修正開啟重試時，串流 `/v1/messages` 的首字節過慢問題；`message_start` 現在會在模型思考時就送達，此問題自 v1.106.0 起存在 - [PR #55603](https://github.com/BerriAI/litellm/pull/55603)
- **Messages API：**變更 `/v1/messages`，在思考預算之外同時傳送用戶端的 effort，並將適應性思考預設為 `high` - [PR #55708](https://github.com/BerriAI/litellm/pull/55708)
- **嵌入、影像與音訊：**在 `/v1/audio/speech` 上新增 Gnani Timbre 文字轉語音（`gnani/timbre-v3.0`、`gnani/timbre-v2.5`） - [PR #55589](https://github.com/BerriAI/litellm/pull/55589)
- **MCP：**修正 MCP OAuth 使用者在並行權杖刷新、提供者中斷或刷新授權失效後卡住的問題 - [PR #55731](https://github.com/BerriAI/litellm/pull/55731)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.22...v1.108.23
