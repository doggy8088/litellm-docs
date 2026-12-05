---
title: "LiteLLM v1.113.0rc2 將 /v1beta/agents 的 Gemini 端點移至代理程式設定"
description: "/v1beta/agents 現在會拒絕隨請求傳入的 Gemini 端點。請改在代理程式上設定 GEMINI_API_BASE。"
slug: "v1-113-0-rc-2"
date: 2026-12-05T00:43:05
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
docker.litellm.ai/berriai/litellm:1.113.0-rc.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.0rc2
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.113.0-rc.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.0-rc.2) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

已發佈的 GitHub 標籤是 `v1.113.0-rc.2`。它是 1.113.0 目前的候選版本，在 [`v1.113.0-rc.1`](/release_notes/v1.113.0rc1/v1-113-0-rc-1) 之上新增一項變更。沒有新的資料庫遷移。`v1.113.0-rc.2` 標籤指向 [`40b7396`](https://github.com/BerriAI/litellm/commit/40b7396a3052c6c5c03ecf43cea6de076808b46f)。

### 須採取的行動 {#action-required}

- **Vertex AI 與 Gemini：**請在代理程式上設定 `GEMINI_API_BASE`，不要在 `/v1beta/agents` 上隨請求傳入 `api_base` - [PR #56319](https://github.com/BerriAI/litellm/pull/56319)

### 變更內容 {#whats-changed}

- **Vertex AI 與 Gemini：**將 `/v1beta/agents` 改為在請求於 `litellm_params_template` 中設定 Gemini 端點時回傳 400 - [PR #56319](https://github.com/BerriAI/litellm/pull/56319)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.0-rc.1...v1.113.0-rc.2
