---
title: "LiteLLM v1.108.26（LTS）修正 Bedrock Invoke 服務層級與小寫 bearer 驗證"
description: "Bedrock Invoke 呼叫會傳送並按所請求的服務層級計費，Vertex 串流函式呼叫引數恢復正常，Bearer 驗證方式不論大小寫都能通過驗證。"
slug: "v1-108-26"
date: 2026-12-05T21:02:33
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

`v1.108.26` 是 1.108 LTS 系列的修補版本。`lts` 映像標籤一律指向最新的 LTS 版本，因此請拉取 `docker.litellm.ai/berriai/litellm:lts` 以保持在最新的 LTS 修補版本。請參閱 [LTS 試點](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.26
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.108.26
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.26`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.26) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.108.26` 是接在 [`v1.108.25`](/release_notes/v1.108.25/v1-108-25) 之上的修補版本。沒有新的資料庫遷移。`v1.108.26` 標籤指向 [`becf435`](https://github.com/BerriAI/litellm/commit/becf435df0e7d5579527808429943d6a76af3561)。

### 變更內容 {#whats-changed}

- **AWS Bedrock：**修正 Invoke 呼叫忽略所請求的服務層級、改以預設費率而非實際提供層級計費的問題 - [PR #56381](https://github.com/BerriAI/litellm/pull/56381)
- **AWS Bedrock：**將缺少 `base_model` 的 inference profile ARN 所觸發的 thinking 400 錯誤改為在訊息中指明 `base_model` 為修正方式 - [PR #53488](https://github.com/BerriAI/litellm/pull/53488)
- **Vertex AI 與 Gemini：**修正 `json_schema` 的 `anyOf` 分支鍵名不同時，Gemini 批次資料列失敗的問題 - [PR #55296](https://github.com/BerriAI/litellm/pull/55296)
- **Vertex AI 與 Gemini：**修正開啟 `streamFunctionCallArguments` 時，串流發生 `KeyError: 'args'` 且 `/health` 檢查失敗的問題 - [PR #56164](https://github.com/BerriAI/litellm/pull/56164)
- **批次與檔案：**修正開啟 `track_unmanaged_batch_cost` 時，未受管理的批次成本會落在檢查已完成批次的那把 key 上的問題 - [PR #55639](https://github.com/BerriAI/litellm/pull/55639)
- **金鑰、團隊與驗證：**修正 realtime 與 HTTP 路由上，`Authorization` 驗證方式使用 `bearer` 或 `BEARER` 時回傳 401 與 403 的問題 - [PR #53259](https://github.com/BerriAI/litellm/pull/53259)

每項變更皆已回移至 1.108 LTS 系列，連結如上。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.25...v1.108.26
