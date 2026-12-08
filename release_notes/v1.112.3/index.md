---
title: "LiteLLM v1.112.3 修正 verify-ca 資料庫連線與支出寫入問題"
description: "當資料庫 URL 使用 sslmode=verify-ca 時，帶金鑰的請求不再回傳 503；共用單一 Postgres 的代理程式機群也不再耗盡連線。"
slug: "v1-112-3"
date: 2026-12-07T21:02:44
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
docker.litellm.ai/berriai/litellm:1.112.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.3
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.112.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.3) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.112.3` 是接在 [`v1.112.2`](/release_notes/v1.112.2/v1-112-2) 之上的修補版本。沒有新的資料庫遷移。`v1.112.3` 標籤指向 [`33a09e3`](https://github.com/BerriAI/litellm/commit/33a09e37dae57e9d8e4ef9e709a4cfb31c41d333)。

### 變更內容 {#whats-changed}

- **部署：**修正當資料庫 URL 使用 `sslmode=verify-ca` 時，帶金鑰的請求回傳 503 `no_db_connection` 的問題，此問題自 v1.112.0 起存在 - [PR #56043](https://github.com/BerriAI/litellm/pull/56043)、[PR #56307](https://github.com/BerriAI/litellm/pull/56307)
- **部署：**修正共用單一 Postgres 的代理程式機群在寫入支出時耗盡連線的問題，此問題自 v1.111.0 起存在 - [PR #56621](https://github.com/BerriAI/litellm/pull/56621)

每項變更皆已回移至 1.112 穩定系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.2...v1.112.3
