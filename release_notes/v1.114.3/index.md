---
title: "LiteLLM v1.114.3 修正 Claude 工具呼叫與 pip Admin UI"
description: "多步驟 Claude 工具呼叫不再回傳 400，pip 套件再次提供 Admin UI，內建 PgBouncer 更新至 1.26.2。"
slug: "v1-114-3"
date: 2026-12-25T01:53:52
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
-e LITELLM_MASTER_KEY="sk-<paste-a-long-random-key>" \
-e DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>" \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.114.3
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.3'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.114.3`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.114.3)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

自 [`v1.114.2`](/release_notes/v1.114.2/v1-114-2) 以來，升級時需要採取行動的變更。

**使用支出記錄收集 sidecar 與內建 PgBouncer 的部署：**未開啟此功能的預設部署不受影響。請確認 `DATABASE_URL` 指向的資料庫有密碼，且 URL 包含該密碼。這是上游變更，因為 [PgBouncer 1.26.2](https://github.com/pgbouncer/pgbouncer/releases/tag/pgbouncer_1_26_2) 現在拒絕空密碼。請參閱 [PR #51470](https://github.com/BerriAI/litellm/pull/51470)、[PR #61154](https://github.com/BerriAI/litellm/pull/61154)。

:::

`v1.114.3` 是建構於 [`v1.114.2`](/release_notes/v1.114.2/v1-114-2) 之上的修補版本。它加入 `AZURE_STORAGE_USE_TEAM_PREFIX` 與 `AZURE_STORAGE_USE_KEY_PREFIX` 環境變數，且不含資料庫遷移。`v1.114.3` 標籤指向 [`53b8577`](https://github.com/BerriAI/litellm/commit/53b857700ec03b32d3b55af6942aaa08189a76d2)。

### 變更內容 {#whats-changed}

- **Anthropic：**修正 Claude 在文字之後再次思考、然後呼叫工具時回傳 400 `Invalid signature in thinking block` 的問題 - [PR #60994](https://github.com/BerriAI/litellm/pull/60994)、[PR #61090](https://github.com/BerriAI/litellm/pull/61090)、[PR #61320](https://github.com/BerriAI/litellm/pull/61320)
- **AWS Bedrock：**修正 Converse 上 Claude 在文字之後再次思考、然後呼叫工具時回傳 400 `Invalid signature in thinking block` 的問題 - [PR #61118](https://github.com/BerriAI/litellm/pull/61118)、[PR #61365](https://github.com/BerriAI/litellm/pull/61365)
- **Responses API：**修正 Claude 5.6 模型在 `/v1/responses` 多步驟工具呼叫中回傳 400 `Invalid signature in thinking block` 的問題 - [PR #60872](https://github.com/BerriAI/litellm/pull/60872)
- **路由與備援：**修正 `silent_model` 鏡像在 `/v1/messages` 與 `/v1/responses` 上從未觸發的問題 - [PR #57357](https://github.com/BerriAI/litellm/pull/57357)、[PR #57553](https://github.com/BerriAI/litellm/pull/57553)、[PR #58119](https://github.com/BerriAI/litellm/pull/58119)、[PR #58120](https://github.com/BerriAI/litellm/pull/58120)
- **路由與備援：**修正管理設定了 `provider_affinity_header` 或 `daily_reset_time` 的已儲存模型時發生錯誤的問題 - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)
- **記錄與可觀測性：**新增在 Logs 頁面從 Azure Blob Storage 載入請求與回應主體 - [PR #55502](https://github.com/BerriAI/litellm/pull/55502)、[PR #59082](https://github.com/BerriAI/litellm/pull/59082)
- **記錄與可觀測性：**新增 `azure_storage` 記錄的可選團隊與金鑰資料夾 - [PR #58748](https://github.com/BerriAI/litellm/pull/58748)
- **金鑰、團隊與驗證：**新增從已設定的密鑰管理員讀取 Microsoft SSO 的 `MICROSOFT_CLIENT_SECRET` - [PR #58155](https://github.com/BerriAI/litellm/pull/58155)
- **部署：**修正 pip 安裝時 `/ui` 回傳 404，因為套件沒有 Admin UI 檔案，自 v1.114.0 起損壞 - [PR #60755](https://github.com/BerriAI/litellm/pull/60755)
- **部署：**將內建 PgBouncer 從 1.26.0 變更為 1.26.2，它拒絕空密碼登入 - [PR #51470](https://github.com/BerriAI/litellm/pull/51470)、[PR #61154](https://github.com/BerriAI/litellm/pull/61154)
- **部署：**改善 Docker 映像，將其 Wolfi 基礎更新至 glibc 2.44-r39 - [PR #60782](https://github.com/BerriAI/litellm/pull/60782)

每項變更都是回移植至 1.114 穩定線的變更，連結如上。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.114.2...v1.114.3
