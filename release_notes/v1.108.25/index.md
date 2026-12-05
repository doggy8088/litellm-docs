---
title: "LiteLLM v1.108.25（LTS）修正串流 SDK 成本與 GitHub Copilot 登入問題"
description: "串流 SDK 呼叫再次回報成本，GitHub Copilot 自訂應用程式與 GHE.com 登入恢復正常，/v1beta/agents 現在會拒絕隨請求傳入的 Gemini 端點。"
slug: "v1-108-25"
date: 2026-12-04T22:07:05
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

`v1.108.25` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.25
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.25
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.25`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.25) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.25` 是接在 [`v1.108.24`](/release_notes/v1.108.24/v1-108-24) 之上的修補版本。沒有新的資料庫遷移。`v1.108.25` 標籤指向 [`973f752`](https://github.com/BerriAI/litellm/commit/973f7521576e9476b78dc4fe4161f9a667042670)。

### 須採取的行動 {#action-required}

- **Vertex AI 與 Gemini：**請在代理程式上設定 `GEMINI_API_BASE`，不要在 `/v1beta/agents` 上隨請求傳入 `api_base` - [PR #56322](https://github.com/BerriAI/litellm/pull/56322)

### 變更內容 {#whats-changed}

- **Vertex AI 與 Gemini：**將 `/v1beta/agents` 改為在請求於 `litellm_params_template` 中設定 Gemini 端點時回傳 400 - [PR #56322](https://github.com/BerriAI/litellm/pull/56322)
- **其他提供者：**新增 `lite credentials connect`，讓開發人員可以從 CLI 連結自己的 GitHub Copilot 帳戶 - [PR #51757](https://github.com/BerriAI/litellm/pull/51757)
- **其他提供者：**修正 GitHub Copilot 共用登入搭配自訂 GitHub App 時，每個請求都以 403 失敗的問題 - [PR #50126](https://github.com/BerriAI/litellm/pull/50126)
- **其他提供者：**修正設定自訂 GitHub 用戶端 ID 時，GitHub Copilot 個別使用者連線失敗的問題 - [PR #50116](https://github.com/BerriAI/litellm/pull/50116)
- **其他提供者：**修正 GHE.com 租戶上的 GitHub Copilot 共用登入，讓請求抵達該租戶的 Copilot API - [PR #54366](https://github.com/BerriAI/litellm/pull/54366)
- **其他提供者：**修正重播工具呼叫時 `ollama_chat` 發生錯誤的問題，該工具呼叫的引數包含多個黏合在一起的 JSON 物件 - [PR #56086](https://github.com/BerriAI/litellm/pull/56086)
- **Responses API：**修正橋接的 `/v1/responses` 搭配部分額外主體欄位時，回傳 500 `got multiple values for keyword argument` 的問題 - [PR #56085](https://github.com/BerriAI/litellm/pull/56085)
- **成本追蹤與定價：**修正串流 SDK 呼叫在串流結束後回報 `response_cost` 為 0.0 的問題 - [PR #56110](https://github.com/BerriAI/litellm/pull/56110)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.24...v1.108.25
