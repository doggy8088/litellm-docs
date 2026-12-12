---
title: "LiteLLM v1.114.0rc3 修復 /v1/messages 串流支出並加速 tools/list"
description: "串流的 /v1/messages 呼叫重新計費輸入與快取 token、MCP tools/list 回傳更快，且 proxy extra 改為安裝 meteorjson 取代 orjson。"
slug: "v1-114-0-rc-3"
date: 2026-12-12T00:25:18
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
docker.litellm.ai/berriai/litellm:1.114.0-rc.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.0rc3'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.114.0-rc.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0-rc.3) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.114.0-rc.3` 是 1.114.0 的第三個候選版本，建立在 [`v1.114.0-rc.2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2) 之上。`v1.114.0-rc.3` 標籤指向 [`4e7ef06`](https://github.com/BerriAI/litellm/commit/4e7ef0699c97557f7c7c605e924865d5a208b471)。

:::danger 破壞性變更

相較於 [`v1.114.0-rc.2`](/release_notes/v1.114.0rc2/v1-114-0-rc-2)，升級時需要採取行動的變更。

**`proxy` extra 現在改為安裝 `meteorjson` 取代 `orjson`，且代理程式會在啟動時匯入 `meteorjson`。**若 pip 升級時未包含該 extra，例如 `pip install litellm==1.114.0rc3`，就不會安裝 `meteorjson`，代理程式會因 `ModuleNotFoundError: No module named 'meteorjson'` 而無法啟動。請改用 `pip install 'litellm[proxy]==1.114.0rc3'` 升級。Docker 映像已內含它。請參閱 [PR #57948](https://github.com/BerriAI/litellm/pull/57948)。

:::

### 變更內容 {#whats-changed}

- **Messages API：**修復 `/v1/messages` 串流在最終用量將輸入與快取計數傳送為 null 或 0 時只計費輸出 token 的問題（自 v1.113.0-rc.1 起損壞）- [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP：**改善 `tools/list` 速度；在伺服器與工具眾多時，每次列出最多會多花約一秒 - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **部署：**將 `proxy` extra 改為安裝 `meteorjson` 取代 `orjson` - [PR #57948](https://github.com/BerriAI/litellm/pull/57948)

每項變更都是回移至 1.114 候選版本線的修正，連結如上。MCP 變更也包含在 [`v1.112.4`](/release_notes/v1.112.4/v1-112-4) 中。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.114.0-rc.2...v1.114.0-rc.3
