---
title: "LiteLLM v1.113.2、v1.114.0rc2 與 v1.108.30 修復 Fireworks router 支出記錄"
description: "串流回應會計入部署的 tpm 限制，Vertex AI rank 與 Lyria pass-through 呼叫也會記錄其支出。"
slug: "v1-108-30"
date: 2026-12-11T01:39:21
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

`v1.108.30` 是 1.108 LTS 線上的修補版本。`lts` 映像標籤永遠指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可保持在最新的 LTS 修補版本。請參閱 [LTS 試行](/docs/enterprise/lts_pilot)。

:::

:::danger 重大變更

來自 [`v1.108.29`](/release_notes/v1.108.29/v1-108-29)、升級時需要採取行動的變更。

**`proxy` extra 現在安裝 `meteorjson` 取代 `orjson`，proxy 會在啟動時匯入 `meteorjson`。** 未包含該 extra 的 pip 升級，例如 `pip install litellm==1.108.30`，不會安裝 `meteorjson`，因此 proxy 會以 `ModuleNotFoundError: No module named 'meteorjson'` 啟動失敗。請使用 `pip install 'litellm[proxy]==1.108.30'` 升級。Docker 映像已包含它。請參閱 [PR #57934](https://github.com/BerriAI/litellm/pull/57934)。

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
docker.litellm.ai/berriai/litellm:1.108.30
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.30'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.108.30`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.108.30)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.30` 是 [`v1.108.29`](/release_notes/v1.108.29/v1-108-29) 之上的修補版本。它不新增資料庫遷移。`v1.108.30` 標籤指向 [`a8c882b`](https://github.com/BerriAI/litellm/commit/a8c882b193316cc4d2299ad3d71471ece13c8c46)。

### 有哪些變更 {#whats-changed}

- **OpenAI：** 修復了未帶 `response_format` 的 `gpt-transcribe` 音訊轉錄以 400 失敗的問題 - [PR #57931](https://github.com/BerriAI/litellm/pull/57931)
- **Vertex AI 與 Gemini：** 修復了 Discovery Engine rank pass-through 呼叫記錄零支出的問題 - [PR #55284](https://github.com/BerriAI/litellm/pull/55284)
- **Vertex AI 與 Gemini：** 修復了 Lyria pass-through `generateContent` 與 Interactions 呼叫記錄 $0 支出的問題，現在依片段計費 - [PR #55825](https://github.com/BerriAI/litellm/pull/55825)
- **其他提供者：** 修復了 Fireworks router 支出記錄：現在顯示實際服務的模型，而不是 `auto`，以及 Fireworks 回報的成本 - [PR #57642](https://github.com/BerriAI/litellm/pull/57642)
- **路由與備援：** 修復了在 `enforce_model_rate_limits` 下串流回應未計入部署 `tpm` 限制的問題 - [PR #57854](https://github.com/BerriAI/litellm/pull/57854)
- **部署：** 將 `proxy` extra 改為安裝 `meteorjson` 取代 `orjson` - [PR #57934](https://github.com/BerriAI/litellm/pull/57934)

每項變更都是回溯移植至 1.108 LTS 線，連結如上。Fireworks 變更也隨 [`v1.113.2`](/release_notes/v1.113.2/v1-113-2) 與 [`v1.114.0rc2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2) 發佈。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.29...v1.108.30
