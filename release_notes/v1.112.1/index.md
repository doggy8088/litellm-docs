---
title: "LiteLLM v1.112.1 修正權杖刷新失敗後卡住的 MCP OAuth 使用者"
description: "MCP OAuth 使用者在並行權杖刷新、提供者中斷或刷新授權失效後不再卡住。"
slug: "v1-112-1"
date: 2026-12-02T21:32:45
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
docker.litellm.ai/berriai/litellm:1.112.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.1
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.112.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.1) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.112.1` 是接在 [`v1.112.0`](/release_notes/v1.112.0/v1-112-0) 之上的修補版本。沒有新的資料庫遷移。`v1.112.1` 標籤指向 [`acce1a1`](https://github.com/BerriAI/litellm/commit/acce1a113d2a36fa191446b468dbaa8de5187bc7)。

### 變更內容 {#whats-changed}

- **MCP：**修正 MCP OAuth 使用者在並行權杖刷新、提供者中斷或刷新授權失效後卡住的問題 - [PR #55730](https://github.com/BerriAI/litellm/pull/55730)

PR #55730 將 MCP OAuth 修正從 main 回移，範圍為 [PR #54806](https://github.com/BerriAI/litellm/pull/54806) 至 [PR #54816](https://github.com/BerriAI/litellm/pull/54816)。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.0...v1.112.1
