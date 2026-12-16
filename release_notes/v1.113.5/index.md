---
title: "LiteLLM v1.113.5 與 v1.112.7 還原支出佇列並修正 PgBouncer 驗證"
description: "一般請求預設回到支出佇列，`silent_model` 也會鏡像 `/v1/messages` 與 `/v1/responses` 流量。"
slug: "v1-113-5"
date: 2026-12-15T04:04:10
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
docker.litellm.ai/berriai/litellm:1.113.5
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.5'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.5`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.5) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

相較於 [`v1.113.4`](/release_notes/v1.113.4/v1-113-4)，升級時需要採取行動的變更。

**當未設定 `use_spend_logs_ledger` 時，一般請求會再次使用支出佇列。** 自 v1.110.0 起，每個請求預設都經過 SpendLogs 分類帳。現在除非 `use_spend_logs_ledger` 為 `true`，否則只有 Rust 閘道與客戶用量請求會使用分類帳。設定 `use_spend_logs_ledger: true` 可讓每個請求都保留在分類帳上。請參閱 [PR #58604](https://github.com/BerriAI/litellm/pull/58604).

**當 Rust 資料庫連線池無法連線時，代理程式不會啟動。** 先前它會啟動、回報資料庫已連線，並對每把虛擬金鑰回應 503 `no_db_connection`。請先修正連線，例如重新簽發一張主機名稱帶尾隨句點的伺服器憑證。`allow_requests_on_db_unavailable: true` 仍允許在連線失敗時以降級模式啟動。 請參閱 [PR #56427](https://github.com/BerriAI/litellm/pull/56427).

**資料庫連線池會在 5 秒後停止無回應的連線嘗試。** 先前它會等待 `pool_timeout`，預設為 60 秒。設定 `database_connect_timeout: 0` 可保留舊的等待方式。 請參閱 [PR #56443](https://github.com/BerriAI/litellm/pull/56443).

:::

`v1.113.5` 是建立在 [`v1.113.4`](/release_notes/v1.113.4/v1-113-4) 之上的修補版本，未新增任何資料庫遷移。`v1.113.5` 標籤指向 [`ebe477d`](https://github.com/BerriAI/litellm/commit/ebe477db33621b20f16c2f4c99522e01242cd334)。

### 變更內容 {#whats-changed}

- **快取：** 修正搭配 AKS Workload Identity 與用戶端 ID 的 Azure Redis，讓每個 worker 都能看到相同的快取金鑰 - [PR #58394](https://github.com/BerriAI/litellm/pull/58394)
- **路由與備援：** 新增 `silent_model` 對 `/v1/messages` 與 `/v1/responses` 的鏡像，不再僅限於 `/v1/chat/completions` - [PR #57357](https://github.com/BerriAI/litellm/pull/57357)
- **路由與備援：** 修正 `silent_model` 鏡像會遺漏主要部署的 `store: false` 的問題 - [PR #58119](https://github.com/BerriAI/litellm/pull/58119)
- **成本追蹤與定價：** 改為由 Python 處理的請求，支出追蹤回到支出佇列，除非設定 `use_spend_logs_ledger: true` - [PR #58604](https://github.com/BerriAI/litellm/pull/58604)
- **金鑰、團隊與驗證：** 修正新虛擬金鑰回傳 401，以及在 PgBouncer 等交易連線池後方啟動失敗的問題，此問題自 v1.112.0 起出現 - [PR #56466](https://github.com/BerriAI/litellm/pull/56466), [PR #58069](https://github.com/BerriAI/litellm/pull/58069)
- **部署：** 改為當 Rust 資料庫連線池無法連線時，代理程式拒絕啟動，而不是讓每把虛擬金鑰都失敗 - [PR #56427](https://github.com/BerriAI/litellm/pull/56427)
- **部署：** 改為資料庫連線池在 5 秒後放棄無回應的連線嘗試，設定 `database_connect_timeout: 0` 可保留舊的等待方式 - [PR #56443](https://github.com/BerriAI/litellm/pull/56443)

每項變更都是回移植到 1.113 穩定線的修正，連結如上。支出、資料庫連線池與 Azure Redis 的變更也包含在 [`v1.112.7`](/release_notes/v1.112.7/v1-112-7) 中。 {/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.4...v1.113.5
