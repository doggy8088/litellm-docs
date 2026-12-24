---
title: "LiteLLM v1.108.35 (LTS) 修復防護欄並將 PgBouncer 更新至 1.26.2"
description: "防護欄不再對 /v1/messages 上的 Claude Code 請求回傳 400，內建的 PgBouncer 從 1.26.0 升級至 1.26.2。"
slug: "v1-108-35"
date: 2026-12-23T23:06:11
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

`v1.108.35` 是 1.108 LTS 發行線上的修補版本。`lts` 映像檔標籤一律指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可停留在最新的 LTS 修補版本。請參閱[長期支援](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.35
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.35'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.108.35`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.108.35)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

自 [`v1.108.34`](/release_notes/v1.108.34/v1-108-34) 以來，升級時需要採取行動的變更。

**使用支出記錄收集器 sidecar 與內建 PgBouncer 的部署：**未開啟此功能的預設部署不受影響。請確保 `DATABASE_URL` 指向的資料庫有密碼，且 URL 包含該密碼。這是上游的變更，因為 [PgBouncer 1.26.2](https://github.com/pgbouncer/pgbouncer/releases/tag/pgbouncer_1_26_2) 現在拒絕空密碼。請參閱 [PR #51470](https://github.com/BerriAI/litellm/pull/51470)、[PR #61154](https://github.com/BerriAI/litellm/pull/61154)。

:::

`v1.108.35` 是建構於 [`v1.108.34`](/release_notes/v1.108.34/v1-108-34) 之上的修補版本。它不加入新設定，也不含資料庫遷移。`v1.108.35` 標籤指向 [`dd0360a`](https://github.com/BerriAI/litellm/commit/dd0360afcf918fab09030265685bdd321617f3a7)。

### 變更內容 {#whats-changed}

- **嵌入、影像與音訊：**修正帶有呼叫前防護欄的影像編輯在記憶體中保留每張上傳影像的第二份副本，此問題自 v1.104.0 起發生 - [PR #61120](https://github.com/BerriAI/litellm/pull/61120)
- **防護欄：**修正防護欄因 Claude Code 的計費標頭而對 `/v1/messages` 上的 Claude Code 請求回傳 400，此問題自 v1.108.34 起發生 - [PR #60966](https://github.com/BerriAI/litellm/pull/60966)、[PR #60979](https://github.com/BerriAI/litellm/pull/60979)
- **記錄與可觀測性：**修正當提示詞儲存在支出記錄中時，部分直通請求未出現在支出記錄與金鑰支出中，此問題自 v1.108.34 起發生 - [PR #60865](https://github.com/BerriAI/litellm/pull/60865)
- **部署：**將內建的 PgBouncer 從 1.26.0 變更為 1.26.2，它會拒絕空密碼的登入 - [PR #51470](https://github.com/BerriAI/litellm/pull/51470)、[PR #61154](https://github.com/BerriAI/litellm/pull/61154)
- **部署：**透過將 nginx 更新至 1.31.11、busybox 更新至 1.37.0-r35 來改善 `litellm-ui` 映像檔 - [PR #61177](https://github.com/BerriAI/litellm/pull/61177)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.34...v1.108.35
