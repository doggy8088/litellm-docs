---
title: "LiteLLM v1.108.36（LTS）修正 Claude 工具呼叫與 CLI 登入"
description: "Claude Opus 5.6 與 Sonnet 5.6 在 /v1/responses 上的工具呼叫不再回傳 400，lite login 也能搭配密碼登入與自訂 UI SSO 處理常式運作。"
slug: "v1-108-36"
date: 2026-12-30T01:19:27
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

`v1.108.36` 是 1.108 LTS 線上的修補版本。`lts` 映像標籤永遠指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可維持在最新的 LTS 修補版。請參閱[長期支援](/docs/enterprise/lts_pilot)。

:::

## 部署此版本 {#deploy-this-version}

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.36
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.36'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.108.36`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.108.36)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.36` 是 [`v1.108.35`](/release_notes/v1.108.35/v1-108-35) 之上的修補版本。它不新增任何設定，也沒有資料庫遷移。`v1.108.36` 標籤指向 [`643b9d4`](https://github.com/BerriAI/litellm/commit/643b9d4c9c033f2130da43278fd579b7d2bf6a95)。

### 變更內容 {#whats-changed}

- **Responses API**：修正 Claude Opus 5.6 與 Sonnet 5.6 在一個步驟中有兩個思考區塊後，`/v1/responses` 工具呼叫回傳 400 的問題 - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **金鑰、團隊與驗證**：修正使用密碼登入或自訂 UI SSO 處理常式的 proxy 上，`lite login` 與 Claude Code 登入逾時的問題 - [PR #55334](https://github.com/BerriAI/litellm/pull/55334)
- **部署**：修正啟用 PgBouncer 且資料庫使用者沒有密碼時，支出記錄收集 sidecar 無法啟動的問題，該問題自 v1.108.35 起存在 - [PR #61441](https://github.com/BerriAI/litellm/pull/61441)

## 完整變更紀錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.35...v1.108.36
