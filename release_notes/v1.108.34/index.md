---
title: "LiteLLM v1.108.34 (LTS) 收緊 SSO 電子郵件比對並修復防護欄"
description: "首次 SSO 與 JWT 登入僅以完全相符的電子郵件連結到未連結的使用者，/v1/messages 上的防護欄保持 Claude Code 系統提示詞完整。"
slug: "v1-108-34"
date: 2026-12-23T04:55:09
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

`v1.108.34` 是 1.108 LTS 發行線上的修補版本。`lts` 映像檔標籤一律指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可停留在最新的 LTS 修補版本。請參閱 [LTS pilot](/docs/enterprise/lts_pilot)。

:::

## 部署此版本 {#deploy-this-version}

<Tabs>
<TabItem value="docker" label="Docker">

```bash
docker run \
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.108.34
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.34'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.108.34`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.108.34)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

自 [`v1.108.33`](/release_notes/v1.108.33/v1-108-33) 以來，升級時需要採取行動的變更。

**首次 SSO 或 JWT 登入僅以電子郵件連結到具有該完全相符電子郵件的未連結使用者。**當登入 ID 是新的時，LiteLLM 會尋找具有相同電子郵件的使用者。當您的身分提供者傳送 `email_verified: false`，或該使用者已經連結到另一個登入 ID 時，它不再連結到該使用者。此人會改為取得一個新使用者，若已有其他使用者使用該電子郵件，則不帶電子郵件。使用 JWT 驗證時，僅在 `user_id_upsert` 開啟時才會建立新使用者，否則登入將找不到使用者。已經連結的登入會繼續運作，而不傳送 `email_verified` 宣告的身分提供者仍可連結未連結的使用者。若您事先建立使用者，且您的身分提供者將電子郵件標記為未驗證，請在升級前設定環境變數 `LITELLM_EMAIL_FALLBACK_LINKS_ANY_USER=true`。它會還原所有先前的比對方式。請參閱 [PR #60606](https://github.com/BerriAI/litellm/pull/60606)。

:::

`v1.108.34` 是建構於 [`v1.108.33`](/release_notes/v1.108.33/v1-108-33) 之上的修補版本。它加入 `LITELLM_EMAIL_FALLBACK_LINKS_ANY_USER` 設定，且不含資料庫遷移。`v1.108.34` 標籤指向 [`39b29fd`](https://github.com/BerriAI/litellm/commit/39b29fdb4cf452cab80f26acdf8976e9db3e867b)。

### 變更內容 {#whats-changed}

- **Vertex AI 與 Gemini：**加入 `gemini_` 成本對應旗標，讓新的 Gemini 模型無需升級 LiteLLM 即可運作 - [PR #59827](https://github.com/BerriAI/litellm/pull/59827)
- **防護欄：**修復 `/v1/messages` 上的防護欄丟棄 Claude Code 的計費標頭，並重複未遮蔽的最後一個系統區塊，此問題自 v1.108.13 起發生 - [PR #60110](https://github.com/BerriAI/litellm/pull/60110)、[PR #60176](https://github.com/BerriAI/litellm/pull/60176)
- **記錄與可觀測性：**修復提供者錯誤詳細資料（例如 Azure 內容篩選結果）未出現在支出記錄、OTel span 與 Logs UI 中的問題 - [PR #59647](https://github.com/BerriAI/litellm/pull/59647)
- **金鑰、團隊與驗證：**將首次 SSO 與 JWT 登入變更為以完全相符的電子郵件比對，且僅連結到沒有其他登入 id 的使用者 - [PR #60606](https://github.com/BerriAI/litellm/pull/60606)
- **部署：**透過將 Wolfi 基礎映像檔更新至 glibc 2.44-r39 來改善 Docker 映像檔 - [PR #60783](https://github.com/BerriAI/litellm/pull/60783)
- **效能：**修復當 Postgres 在 AWS RDS Proxy 後方執行時，支出追蹤釘住資料庫連線的問題，此問題自 v1.106.0 起發生 - [PR #60603](https://github.com/BerriAI/litellm/pull/60603)

每項變更都在 1.108 LTS 發行線上，連結如上。登入變更也隨 [`v1.111.0`](/release_notes/v1.111.0/v1-111-0) 及後續版本推出。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.33...v1.108.34
