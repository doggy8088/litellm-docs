---
title: "LiteLLM v1.113.3 與 v1.112.5 修復支出傳遞重試積壓"
description: "當大量支出傳遞等待重試時，金鑰、團隊與使用者的支出總額仍能跟上，且 `use_spend_logs_ledger: false` 會停止傳遞排空。"
slug: "v1-112-5"
date: 2026-12-12T04:17:52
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
docker.litellm.ai/berriai/litellm:1.112.5
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.112.5'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.112.5`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.112.5) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 破壞性變更

相較於 [`v1.112.4`](/release_notes/v1.112.4/v1-112-4)，升級時需要採取行動的變更。

**`proxy` extra 現在改為安裝 `meteorjson` 取代 `orjson`，且代理程式會在啟動時匯入 `meteorjson`。**若 pip 升級時未包含該 extra，例如 `pip install litellm==1.112.5`，就不會安裝 `meteorjson`，代理程式會因 `ModuleNotFoundError: No module named 'meteorjson'` 而無法啟動。請改用 `pip install 'litellm[proxy]==1.112.5'` 升級。Docker 映像已內含它。請參閱 [PR #57973](https://github.com/BerriAI/litellm/pull/57973)。

**`use_spend_logs_ledger: false` 現在也會停止支出傳遞的排空、重試掃描與清理。**先前，已在帳本中排隊的支出仍會在背景套用到金鑰、團隊、使用者與每日總額。現在，這些支出會被排除在這些總額之外，直到您將 `use_spend_logs_ledger` 設回 `true`。請參閱 [PR #58203](https://github.com/BerriAI/litellm/pull/58203)。

:::

`v1.112.5` 是建立在 [`v1.112.4`](/release_notes/v1.112.4/v1-112-4) 之上的修補版本。它不新增資料庫遷移。遷移工作（或代理程式啟動時）會以並行方式在 `LiteLLM_SpendLogDelivery` 上建立一個新索引，不會鎖定資料表。`v1.112.5` 標籤指向 [`8b60bd1`](https://github.com/BerriAI/litellm/commit/8b60bd132a6c801d5873fa2b2a6d1803286d7319)。

### 變更內容 {#whats-changed}

- **成本追蹤與定價：**修復大量支出傳遞等待重試時，金鑰、團隊與使用者支出落後的問題（自 v1.111.0 起損壞）- [PR #53925](https://github.com/BerriAI/litellm/pull/53925), [PR #54530](https://github.com/BerriAI/litellm/pull/54530), [PR #55601](https://github.com/BerriAI/litellm/pull/55601), [PR #56057](https://github.com/BerriAI/litellm/pull/56057), [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- **成本追蹤與定價：**將 `use_spend_logs_ledger: false` 改為同時停止傳遞排空、重試掃描與清理 - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **部署：**將 `proxy` extra 改為安裝 `meteorjson` 取代 `orjson` - [PR #57973](https://github.com/BerriAI/litellm/pull/57973)

每項變更都是回移至 1.112 穩定線的修正，連結如上。支出相關變更也包含在 [`v1.113.3`](/release_notes/v1.113.3/v1-113-3) 中。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.112.4...v1.112.5
