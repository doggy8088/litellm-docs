---
title: "LiteLLM v1.113.1 修復 /v1/messages 備援定價與委派代理程式存取"
description: "/v1/messages 上的重試與備援會依其到達的部署計費，委派的受管理代理程式不再回傳 403，而 Bedrock /v1/messages 不再於認證即將到期時失敗。"
slug: "v1-113-1"
date: 2026-12-09T23:01:48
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
docker.litellm.ai/berriai/litellm:1.113.1
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install litellm==1.113.1
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.1`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.113.1)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

`v1.113.1` 是 [`v1.113.0`](/release_notes/v1.113.0/v1-113-0) 之上的修補版本。沒有新的資料庫遷移。`v1.113.1` 標籤指向 [`b257ce8`](https://github.com/BerriAI/litellm/commit/b257ce835f4d3fc73fdc7e6a0f6691262a57ca72)。

### 有哪些變更 {#whats-changed}

- **AWS Bedrock：** 修復了容器認證即將到期時 `/v1/messages` 最長失敗一分鐘的問題，此問題自 v1.111.0 起存在 - [PR #56283](https://github.com/BerriAI/litellm/pull/56283)
- **成本追蹤與定價：** 修復了 `/v1/messages` 重試與備援以錯誤部署的價格計費的問題，此問題自 v1.113.0 起存在 - [PR #57490](https://github.com/BerriAI/litellm/pull/57490)
- **記錄與可觀測性：** 修復了 proxy 在 `ddtrace-run` 下執行時 OTel v2 不匯出伺服器 span 的問題，此問題自 v1.108.0 起存在 - [PR #54016](https://github.com/BerriAI/litellm/pull/54016)
- **金鑰、團隊與驗證：** 修復了開啟以角色為基礎的存取控制時，每個委派的受管理代理程式呼叫都回傳 403 的問題 - [PR #57293](https://github.com/BerriAI/litellm/pull/57293)
- **效能：** 透過提供預先編譯的 Python 位元組碼，改善了 Docker 映像啟動 - [PR #57613](https://github.com/BerriAI/litellm/pull/57613)
- **其他：** 將封鎖 URL 的訊息改為指名具有優先權的 `user_url_allowed_hosts` 設定 - [PR #57253](https://github.com/BerriAI/litellm/pull/57253)

每項變更都是回溯移植至上方連結的 1.113 穩定線。

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.0...v1.113.1
