---
title: "LiteLLM v1.112.4 加快 MCP tools/list"
description: "MCP `tools/list` 重用權限查詢，並在沒有防護欄適用時略過防護欄掃描，因此工具清單回傳得更快。"
slug: "v1-112-4"
date: 2026-12-10T04:01:10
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
docker.litellm.ai/berriai/litellm:1.112.4
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.4
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.112.4`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.112.4)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.112.4` 是 [`v1.112.3`](/release_notes/v1.112.3/v1-112-3) 之上的修補版本。沒有新的資料庫遷移。`v1.112.4` 標籤指向 [`67400ee`](https://github.com/BerriAI/litellm/commit/67400ee477f1654dd05bd683e59f66b48261b218)。

### 有哪些變更 {#whats-changed}

- **MCP：** 透過重用權限查詢，並在沒有防護欄適用時略過防護欄掃描，改善了 `tools/list` 延遲 - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)

每項變更都是回溯移植至上方連結的 1.112 穩定線。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.3...v1.112.4
