---
title: "LiteLLM v1.113.2、v1.114.0rc2 與 v1.108.30 修復 Fireworks router 支出記錄"
description: "刪除或交換金鑰的遷移會在每個 pod 都執行新版本後等待一小時，Fireworks router 呼叫也會記錄實際服務的模型。"
slug: "v1-114-0-rc-2"
date: 2026-12-11T00:07:28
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
docker.litellm.ai/berriai/litellm:1.114.0-rc.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.114.0rc2
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.114.0-rc.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.114.0-rc.2)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.114.0-rc.2` 是 1.114.0 的第二個發佈候選版，位於 [`v1.114.0-rc.1`](/release_notes/v1.114.0rc1/v1-114-0-rc-1) 之上。`v1.114.0-rc.2` 標籤指向 [`11edd59`](https://github.com/BerriAI/litellm/commit/11edd598963ac9da83cb17fcad53860a4f486990)。

此版本新增資料庫遷移。新欄位記錄每個 pod 已發佈的最新遷移，一項破壞性遷移將每日團隊支出唯一金鑰還原為七欄。該破壞性遷移會等到每個 pod 都在此版本上停留一小時，然後鎖定 `LiteLLM_DailyTeamSpend` 進行合併與重新索引，因此支出寫入會短暫等待。在從未執行 `v1.114.0-dev.2` 的資料庫上，它不改變任何內容。

### 有哪些變更 {#whats-changed}

- **部署：** 新增更安全的滾動升級：刪除或交換金鑰的遷移會等到每個 pod 都在新版本上停留一小時 - [PR #57621](https://github.com/BerriAI/litellm/pull/57621)
- **部署：** 修復了 v1.114.0-dev.2 中加寬的每日團隊支出金鑰，升級後現在會自行還原為七欄 - [PR #57678](https://github.com/BerriAI/litellm/pull/57678)
- **其他提供者：** 修復了 Fireworks router 支出記錄：現在顯示實際服務的模型，而不是 `auto`，以及 Fireworks 回報的成本 - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)

每項變更都是回溯移植至 1.114 發佈候選線，連結如上。Fireworks 變更也隨 [`v1.113.2`](/release_notes/v1.113.2/v1-113-2) 發佈。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.114.0-rc.1...v1.114.0-rc.2
