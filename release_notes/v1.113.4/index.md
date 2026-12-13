---
title: "LiteLLM v1.113.4、v1.112.6 與 v1.108.31 修復 Bedrock 快取與支出傳遞"
description: "支出帳本傳遞一次只從一個 pod 套用，且 FIPS 映像會自行開啟 `fips_mode`，並在 FIPS 模組中封存工作階段 token。"
slug: "v1-113-4"
date: 2026-12-13T04:21:57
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
docker.litellm.ai/berriai/litellm:1.113.4
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.4'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.4`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.4) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

`v1.113.4` 是建立在 [`v1.113.3`](/release_notes/v1.113.3/v1-113-3) 之上的修補版本。它不新增資料庫遷移。遷移工作（或代理程式啟動時）會以並行方式在 `LiteLLM_SpendLogDelivery` 上建立兩個新索引，不會鎖定資料表。`v1.113.4` 標籤指向 [`029fbcb`](https://github.com/BerriAI/litellm/commit/029fbcb9e55a50836e76e03880594522aabe6359)。

### 變更內容 {#whats-changed}

- **成本追蹤與定價：**將支出帳本傳遞改為一次只在一個 pod 上執行，且 `LITELLM_ACCOUNTING_DELIVERY_ENABLED=false` 可讓 pod 選擇退出 - [PR #58028](https://github.com/BerriAI/litellm/pull/58028), [PR #58244](https://github.com/BerriAI/litellm/pull/58244)
- **部署：**將 `fips_mode` 改為依建置而定，因此 FIPS 映像一律會執行它，且 `fips_mode` 設定會被忽略 - [PR #58287](https://github.com/BerriAI/litellm/pull/58287)
- **部署：**改善 FIPS 映像，使工作階段與 MCP 狀態 token 在 FIPS 模組內封存 - [PR #58189](https://github.com/BerriAI/litellm/pull/58189)

每項變更都是回移至 1.113 穩定線的修正，連結如上。支出相關變更也包含在 [`v1.112.6`](/release_notes/v1.112.6/v1-112-6) 中。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.3...v1.113.4
