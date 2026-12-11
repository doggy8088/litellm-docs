---
title: "LiteLLM v1.113.2、v1.114.0rc2 與 v1.108.30 修復 Fireworks router 支出記錄"
description: "Fireworks router 呼叫記錄實際服務的模型而非 auto，其支出為 Fireworks 回報的成本。"
slug: "v1-113-2"
date: 2026-12-11T00:00:57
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
docker.litellm.ai/berriai/litellm:1.113.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.2
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.113.2)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.113.2` 是 [`v1.113.1`](/release_notes/v1.113.1/v1-113-1) 之上的修補版本。沒有新的資料庫遷移。`v1.113.2` 標籤指向 [`ef776b9`](https://github.com/BerriAI/litellm/commit/ef776b97d4c4ceca1b03216800cffe9f94bb18a3)。

### 有哪些變更 {#whats-changed}

- **其他提供者：** 修復了 Fireworks router 支出記錄：現在顯示實際服務的模型，而不是 `auto`，以及 Fireworks 回報的成本 - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)

此變更為回溯移植至 1.113 穩定線，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.1...v1.113.2
