---
title: "LiteLLM v1.113.3 與 v1.112.5 修復支出傳遞重試積壓"
description: "支出總額在大量重試積壓下仍能跟上、Bedrock Runtime 為 OpenAI GPT 模型保留 `web_search`，且 `fips_mode` 加密在 FIPS 模組內執行。"
slug: "v1-113-3"
date: 2026-12-12T04:38:40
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
docker.litellm.ai/berriai/litellm:1.113.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.3'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.3) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 破壞性變更

相較於 [`v1.113.2`](/release_notes/v1.113.2/v1-113-2)，升級時需要採取行動的變更。

**`proxy` extra 現在改為安裝 `meteorjson` 取代 `orjson`，且代理程式會在啟動時匯入 `meteorjson`。**若 pip 升級時未包含該 extra，例如 `pip install litellm==1.113.3`，就不會安裝 `meteorjson`，代理程式會因 `ModuleNotFoundError: No module named 'meteorjson'` 而無法啟動。請改用 `pip install 'litellm[proxy]==1.113.3'` 升級。Docker 映像已內含它。請參閱 [PR #57958](https://github.com/BerriAI/litellm/pull/57958)。

**Bedrock Runtime Responses API 現在會為 OpenAI GPT 模型轉發 `web_search` 工具，而非將其丟棄。**若呼叫者的 IAM 角色缺少 `bedrock-websearch:InvokeSearch`，且其用戶端預設會傳送 `web_search`（例如 Codex），現在會從 Bedrock 收到 403。請授予該角色 `bedrock-websearch:InvokeSearch`，或停止傳送該工具。請參閱 [PR #58019](https://github.com/BerriAI/litellm/pull/58019)。

**`use_spend_logs_ledger: false` 現在也會停止支出傳遞的排空、重試掃描與清理。**先前，已在帳本中排隊的支出仍會在背景套用到金鑰、團隊、使用者與每日總額。現在，這些支出會被排除在這些總額之外，直到您將 `use_spend_logs_ledger` 設回 `true`。請參閱 [PR #58203](https://github.com/BerriAI/litellm/pull/58203)。

:::

`v1.113.3` 是建立在 [`v1.113.2`](/release_notes/v1.113.2/v1-113-2) 之上的修補版本。它不新增資料庫遷移。遷移工作（或代理程式啟動時）會以並行方式在 `LiteLLM_SpendLogDelivery` 上建立一個新索引，不會鎖定資料表。`v1.113.3` 標籤指向 [`a6bac0c`](https://github.com/BerriAI/litellm/commit/a6bac0cd02848d38d8f936271e6a6aa2810706ff)。

### 變更內容 {#whats-changed}

- **AWS Bedrock：**修復 Bedrock Runtime Responses API 為 OpenAI GPT 模型丟棄 `web_search` 工具的問題 - [PR #58019](https://github.com/BerriAI/litellm/pull/58019)
- **Messages API：**修復 `/v1/messages` 串流在最終用量將輸入與快取計數傳送為 null 或 0 時只計費輸出 token 的問題（自 v1.113.0 起損壞）- [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP：**改善 `tools/list` 速度；在伺服器與工具眾多時，每次列出最多會多花約一秒 - [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **成本追蹤與定價：**修復大量支出傳遞等待重試時，金鑰、團隊與使用者支出落後的問題（自 v1.111.0 起損壞）- [PR #54530](https://github.com/BerriAI/litellm/pull/54530), [PR #55601](https://github.com/BerriAI/litellm/pull/55601), [PR #56057](https://github.com/BerriAI/litellm/pull/56057), [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- **成本追蹤與定價：**將 `use_spend_logs_ledger: false` 改為同時停止傳遞排空、重試掃描與清理 - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **部署：**新增 `LITELLM_FIPS_MODE`，可在設定載入前開啟 `fips_mode`，且 botocore 現在會在 FIPS 提供者中簽署 - [PR #57378](https://github.com/BerriAI/litellm/pull/57378)
- **部署：**修復工作階段親和性與 `prompt_cache_alerts` 在 FIPS 映像上失敗的問題 - [PR #57098](https://github.com/BerriAI/litellm/pull/57098), [PR #57099](https://github.com/BerriAI/litellm/pull/57099), [PR #57692](https://github.com/BerriAI/litellm/pull/57692)
- **部署：**將 `proxy` extra 改為安裝 `meteorjson` 取代 `orjson` - [PR #57958](https://github.com/BerriAI/litellm/pull/57958)
- **部署：**改善 `fips_mode`，使 JWT、AWS SigV4、Redis TLS 金鑰與 MCP token 加密都在 FIPS 模組內執行 - [PR #50875](https://github.com/BerriAI/litellm/pull/50875), [PR #54422](https://github.com/BerriAI/litellm/pull/54422), [PR #54429](https://github.com/BerriAI/litellm/pull/54429), [PR #55972](https://github.com/BerriAI/litellm/pull/55972), [PR #56918](https://github.com/BerriAI/litellm/pull/56918), [PR #57376](https://github.com/BerriAI/litellm/pull/57376), [PR #57979](https://github.com/BerriAI/litellm/pull/57979)
- **效能：**透過隨附預先編譯的 Python 位元組碼，改善 FIPS 映像的冷啟動 - [PR #58217](https://github.com/BerriAI/litellm/pull/58217)

每項變更都是回移至 1.113 穩定線的修正，連結如上。支出相關變更也包含在 [`v1.112.5`](/release_notes/v1.112.5/v1-112-5) 中，MCP 變更也包含在 [`v1.112.4`](/release_notes/v1.112.4/v1-112-4) 中。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.2...v1.113.3
