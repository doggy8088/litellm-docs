---
title: "LiteLLM v1.111.1 不再將失敗請求記錄為零成本支出列"
description: "失敗請求不再記錄為支出記錄與每日用量中的零成本資料列。"
slug: "v1-111-1"
date: 2026-11-29T00:03:16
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
docker.litellm.ai/berriai/litellm:1.111.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.111.1
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.111.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.111.1) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.111.1` 是接在 [`v1.111.0`](/release_notes/v1.111.0/v1-111-0) 之上的修補版本。沒有新的資料庫遷移。`v1.111.1` 標籤指向 [`5da7b23`](https://github.com/BerriAI/litellm/commit/5da7b2353e560e137bfff716fa7247692fed7883)。

### 變更內容 {#whats-changed}

- **成本追蹤與定價：**修正失敗請求被記錄為支出記錄與每日用量中零成本資料列的問題 - [PR #54608](https://github.com/BerriAI/litellm/pull/54608)

此變更已回移至 [PR #54993](https://github.com/BerriAI/litellm/pull/54993)。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.111.0...v1.111.1
