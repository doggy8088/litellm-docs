---
title: "LiteLLM v1.113.4、v1.112.6 與 v1.108.31 修復 Bedrock 快取與支出傳遞"
description: "在 Bedrock 上託管的 OpenAI 聊天模型在開啟 `drop_params` 時保留 `prompt_cache_breakpoint` 標記，因此快取的提示詞以快取費率計費。"
slug: "v1-108-31"
date: 2026-12-13T02:49:38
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

`v1.108.31` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.31
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.31'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.108.31`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.31) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.31` 是建立在 [`v1.108.30`](/release_notes/v1.108.30/v1-108-30) 之上的修補版本。它不新增資料庫遷移。`v1.108.31` 標籤指向 [`e5cc8dd`](https://github.com/BerriAI/litellm/commit/e5cc8dde2b145050fac160509aa610bd740c22e9)。

### 變更內容 {#whats-changed}

- **AWS Bedrock：**修復在 Bedrock 上託管的 OpenAI 聊天模型在開啟 `drop_params` 時丟棄 `prompt_cache_breakpoint` 標記的問題 - [PR #58183](https://github.com/BerriAI/litellm/pull/58183)

此變更為回移至 1.108 LTS 系列的修正，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.30...v1.108.31
