---
title: "LiteLLM v1.114.2 將支出對帳與提示詞快取警示置於旗標之後"
description: "支出對帳與提示詞快取警示在未設定其實驗旗標時保持關閉，客戶建立再次接受各模型限制，Entra SCIM 可以使用 LiteLLM 使用者 ID。"
slug: "v1-114-2"
date: 2026-12-19T02:35:59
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

:::danger[已知問題 - pip install 的 Admin UI]

透過 `pip install` 安裝時，Admin UI 會回傳 404。Docker 不受影響，API 仍可運作。

已在 [`v1.114.3`](/release_notes/v1.114.3/v1-114-3) 修正。使用 `pip install 'litellm[proxy]==1.114.3'` 升級。

受影響的版本：1.114.0、1.114.1、1.114.2 與 1.115.0。 {/* keep-version-note */}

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
docker.litellm.ai/berriai/litellm:1.114.2
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.2'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.114.2`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.114.2)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

自 [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) 以來，升級時需要採取行動的變更。

**支出對帳僅在設定 `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` 時執行。**未設定時，`GET /spend/capture_rate` 會回傳 404，排定的 `spend_capture_rate_check` 工作會跳過執行，用量頁面也會隱藏提供者成本對帳。請將環境變數設為 `true` 並重新啟動 proxy，以繼續使用它。請參閱 [PR #59822](https://github.com/BerriAI/litellm/pull/59822)。

**提示詞快取警示僅在設定 `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true` 時執行。**未設定時，即使 `general_settings.prompt_cache_alerts: true`，警示也會停止觸發，用量頁面也會隱藏提示詞快取索引標籤及其分析。請將環境變數設為 `true` 並重新啟動 proxy，以繼續使用它。已儲存的內容不會被刪除，因此設定旗標後，您的設定與現有警示會回來。請參閱 [PR #59822](https://github.com/BerriAI/litellm/pull/59822)。

:::

`v1.114.2` 是建構於 [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) 之上的修補版本。它加入 `scim_settings.attribute_mapping.userName` 設定，且不含資料庫遷移。`v1.114.2` 標籤指向 [`262abf4`](https://github.com/BerriAI/litellm/commit/262abf4f94f480c68fa062ce63c3765d0ed68903)。

### 變更內容 {#whats-changed}

- **成本追蹤與定價：**將支出對帳與提示詞快取警示變更為在未開啟其 `LITELLM_ENABLE_EXPERIMENTAL_*` 旗標時保持關閉 - [PR #59822](https://github.com/BerriAI/litellm/pull/59822)
- **Vertex AI 與 Gemini：**將 Gemini 請求處理變更為在模型名稱之前，先從 `gemini_` 成本對應旗標讀取模型行為 - [PR #59507](https://github.com/BerriAI/litellm/pull/59507)
- **金鑰、團隊與驗證：**加入 `scim_settings.attribute_mapping.userName: user_id`，使 Entra SCIM 更新不再遇到 `DuplicateTargetEntries` - [PR #59809](https://github.com/BerriAI/litellm/pull/59809)
- **金鑰、團隊與驗證：**修復當客戶具有各模型 `model_rpm_limit` 或 `model_tpm_limit` 時，`POST /customer/new` 回傳 422 的問題，此問題自 v1.114.1 起發生 - [PR #59803](https://github.com/BerriAI/litellm/pull/59803)

每項變更都是回移植至 1.114 穩定線的變更，連結如上。{/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.114.1...v1.114.2
