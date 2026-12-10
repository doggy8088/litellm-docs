---
title: "LiteLLM v1.108.29 (LTS) 為客戶清單分頁，讓 Usage 頁面不再使記憶體飆升"
description: "/customer/list 與 /end_user/list 每頁回傳 50 位客戶，因此開啟 Usage 頁面不再一次載入每位客戶。"
slug: "v1-108-29"
date: 2026-12-09T20:59:52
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

`v1.108.29` 是 1.108 LTS 線上的修補版本。`lts` 映像標籤永遠指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可保持在最新的 LTS 修補版。請參閱 [LTS 試行計畫](/docs/enterprise/lts_pilot)。

:::

:::danger 重大變更

來自 [`v1.108.28`](/release_notes/v1.108.28/v1-108-28)、升級時需要採取行動的變更。

**`/customer/list` 與 `/end_user/list` 現在每頁回傳 50 位客戶。** 先前，一個請求會回傳每位客戶，而開啟 Usage 頁面就會發出該請求。請傳入 `page` 與 `page_size`（1 至 100）並逐頁瀏覽結果，以列出每位客戶。JSON 陣列與管理員權限保持不變。請參閱 [PR #57511](https://github.com/BerriAI/litellm/pull/57511)。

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
docker.litellm.ai/berriai/litellm:1.108.29
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.29
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.108.29`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.108.29)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.29` 是 [`v1.108.28`](/release_notes/v1.108.28/v1-108-28) 之上的修補版本。它不新增資料庫遷移。`v1.108.29` 標籤指向 [`a866eb6`](https://github.com/BerriAI/litellm/commit/a866eb6cbd51fee57e8cd4453688fa533fd8cd7c)。

### 有哪些變更 {#whats-changed}

- **金鑰、團隊與驗證：** 將 `/customer/list` 與 `/end_user/list` 改為每頁回傳 50 位客戶，讓 Usage 頁面不再使記憶體飆升 - [PR #57511](https://github.com/BerriAI/litellm/pull/57511)

此變更是在上方連結的 1.108 LTS 線上進行的。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.28...v1.108.29
