---
title: "LiteLLM v1.108.21（LTS）不再將失敗請求記錄為零成本支出列"
description: "失敗請求不再記錄為支出記錄與每日用量中的零成本資料列。"
slug: "v1-108-21"
date: 2026-11-28T22:09:13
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

`v1.108.21` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.21
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.21
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.21`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.21) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.21` 是接在 [`v1.108.20`](/release_notes/v1.108.20/v1-108-20) 之上的修補版本。沒有新的資料庫遷移。`v1.108.21` 標籤指向 [`230d42e`](https://github.com/BerriAI/litellm/commit/230d42e3a5b81f02dd4d703616b7f69070718a01)。

### 變更內容 {#whats-changed}

- **成本追蹤與定價：**修正失敗請求被記錄為支出記錄與每日用量中零成本資料列的問題 - [PR #54608](https://github.com/BerriAI/litellm/pull/54608)

此變更已回移至 [PR #54986](https://github.com/BerriAI/litellm/pull/54986)。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.20...v1.108.21
