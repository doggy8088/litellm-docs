---
title: "LiteLLM v1.112.2 修正 PgBouncer 後方的金鑰驗證與唯讀 Pod 上的啟動問題"
description: "金鑰驗證在自行管理的 PgBouncer 後方再次正常運作，代理程式可以在根檔案系統唯讀的 Pod 上啟動，/v1beta/agents 現在會拒絕隨請求傳入的 Gemini 端點。"
slug: "v1-112-2"
date: 2026-12-04T22:26:26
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
docker.litellm.ai/berriai/litellm:1.112.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.112.2
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.112.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.2) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.112.2` 是接在 [`v1.112.1`](/release_notes/v1.112.1/v1-112-1) 之上的修補版本。沒有新的資料庫遷移。`v1.112.2` 標籤指向 [`9188ff7`](https://github.com/BerriAI/litellm/commit/9188ff7f8306f9be0ccf5f70fd6481d4c80c19ac)。

### 須採取的行動 {#action-required}

- **Vertex AI 與 Gemini：**請在代理程式上設定 `GEMINI_API_BASE`，不要在 `/v1beta/agents` 上隨請求傳入 `api_base` - [PR #56318](https://github.com/BerriAI/litellm/pull/56318)

### 變更內容 {#whats-changed}

- **Vertex AI 與 Gemini：**將 `/v1beta/agents` 改為在請求於 `litellm_params_template` 中設定 Gemini 端點時回傳 400 - [PR #56318](https://github.com/BerriAI/litellm/pull/56318)
- **金鑰、團隊與驗證：**修正自行管理的 PgBouncer 拒絕 `extra_float_digits` 啟動參數時，金鑰驗證失敗的問題，此問題自 v1.112.0 起存在 - [PR #56231](https://github.com/BerriAI/litellm/pull/56231)
- **部署：**修正根檔案系統唯讀且沒有可寫入暫存目錄的 Pod 上的啟動當機問題 - [PR #55719](https://github.com/BerriAI/litellm/pull/55719)

每項變更皆已回移至 1.112 穩定系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.1...v1.112.2
