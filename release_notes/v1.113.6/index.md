---
title: "LiteLLM v1.113.6 修復已儲存模型編輯以及金鑰與團隊存取檢查"
description: "具有 provider_affinity_header 或 daily_reset_time 的已儲存模型可以再次編輯與刪除，成本對照表價格也能在設定日期切換。"
slug: "v1-113-6"
date: 2026-12-17T04:32:51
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
docker.litellm.ai/berriai/litellm:1.113.6
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.113.6'
```

</TabItem>
</Tabs>

此版本以 [`ghcr.io/berriai/litellm:v1.113.6`](https://github.com/BerriAI/litellm/pkgs/container/litellm) 發佈。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.113.6) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

:::danger[重大變更]

來自 [`v1.113.5`](/release_notes/v1.113.5/v1-113-5) 且升級時需要處理的變更。

**團隊提交的防護欄只會在提交該防護欄的團隊所發出的請求上執行。**以前，一個團隊註冊的防護欄會在每個團隊的請求上執行。升級後，其他團隊的請求會略過該防護欄。設定 `general_settings.team_guardrails_apply_to_all_teams: true` 可讓該防護欄套用到每個團隊。已載入的防護欄會在下一次從資料庫同步時取得此設定。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**團隊提交的防護欄的 `api_key` 與 `api_base` 中的 `os.environ/` 參照會保持原樣。**以前，代理伺服器會以其自身環境的值取代它們，就像對 `config.yaml` 中的防護欄所做的一樣。依賴這類參照的團隊防護欄現在會傳送字面文字，其呼叫將會失敗。請在防護欄上儲存實際值，或設定 `general_settings.team_guardrails_resolve_os_environ: true`。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**`/audit` 端點需要 proxy admin 或 proxy admin viewer 角色。**其他每個角色都會收到 403，並附上 `Only proxy admins can access audit logs.`。請將這兩個角色之一授予讀取稽核記錄的使用者與金鑰。請參閱 [PR #57202](https://github.com/BerriAI/litellm/pull/57202)。

**只有 proxy admin 可以將 `opted_out_global_guardrails` 加入金鑰或團隊。**團隊管理員或內部使用者若透過金鑰或團隊中繼資料加入它，將會被拒絕。已存在的退出設定保持原樣。設定 `general_settings.allow_non_admin_guardrail_opt_outs: true` 可讓其他角色再次加入它們。請參閱 [PR #57158](https://github.com/BerriAI/litellm/pull/57158)。

**精確回應快取項目會依呼叫者分別保存。**以前，傳送相同請求的兩把金鑰會共用一份快取回應。現在每把金鑰都讀寫自己的項目，因此在許多金鑰傳送相同請求的情況下，預期快取命中會減少、提供者呼叫會增加。在 `cache_params` 下設定 `exact_cache_scope: team`，可在一個團隊的金鑰之間共用項目。語意快取不變。請參閱 [PR #57168](https://github.com/BerriAI/litellm/pull/57168)。

**當 `custom_auth_run_common_checks` 開啟時，金鑰模型允許清單會套用到自訂驗證金鑰。**自訂驗證金鑰若其 `models` 清單未包含所請求的模型，將會被拒絕。請加入金鑰需要的模型，或設定 `general_settings.custom_auth_enforce_key_models: false`。請參閱 [PR #57144](https://github.com/BerriAI/litellm/pull/57144)。

**金鑰模型允許清單與備援檢查會套用到具有已儲存 `config` 的金鑰。**以前，這類金鑰會略過這兩項檢查。請將金鑰呼叫的每個模型與備援模型加入金鑰的 `models` 清單。請參閱 [PR #57149](https://github.com/BerriAI/litellm/pull/57149)。

**專案向量儲存允許清單會套用到 `/v1/rag/query` 與其他向量儲存路由。**專案金鑰若查詢其專案允許清單之外的向量儲存，將會被拒絕。請將該向量儲存加入專案。請參閱 [PR #57446](https://github.com/BerriAI/litellm/pull/57446)。

**使用 `true_passthrough` 驗證的 stdio MCP 伺服器需要 LiteLLM 金鑰。**以前，呼叫者無需 LiteLLM 登入即可存取它們。stdio 伺服器沒有檢查呼叫者的上游，因此請傳送 LiteLLM 金鑰，或設定 `general_settings.mcp_stdio_true_passthrough_key_sign_in: false`。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**以 `api_key` 傳送的 JSON 認證文件需要 `allow_client_side_credentials`。**在主體或轉送的 `x-api-key` 標頭中以 JSON 物件作為 `api_key` 傳送的請求將會被拒絕。設定 `general_settings.allow_client_side_credentials: true` 可接受這些文件。此設定適用於整個代理伺服器，也允許用戶端進行其他認證與端點覆寫。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**Pass-through 端點會遵循管理 API 接受的每個 `auth` 值。**以前，只有布林值 `auth: true` 會開啟 LiteLLM 金鑰檢查。以 `auth: "true"` 或 `auth: 1` 等值儲存的端點現在需要金鑰。請傳送 LiteLLM 金鑰，或在必須保持開放的端點上設定 `auth: false`。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**在 `/v1/responses` 上於工具集旁命名的 MCP 伺服器，僅限於金鑰已持有的伺服器。**以前，即使金鑰沒有某伺服器的授權，請求中命名的伺服器仍會被加入。請將該伺服器或其存取群組授予金鑰。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**團隊防護欄註冊會拒絕解析為私有、loopback 或 link-local 位址的 `api_base`。**以前，代理伺服器接受任何 `api_base`。現在註冊會對這些主機回傳 400。若要允許受信任的內部主機，請將其加入 `general_settings.user_url_allowed_hosts`。請參閱 [PR #59258](https://github.com/BerriAI/litellm/pull/59258)。

**`x-mcp-debug-outbound-url` 只顯示上游的 scheme、主機與連接埠。**請停止從此標頭讀取路徑、查詢或認證資訊。請參閱 [PR #56446](https://github.com/BerriAI/litellm/pull/56446)。

:::

`v1.113.6` 是建立在 [`v1.113.5`](/release_notes/v1.113.5/v1-113-5) 之上的修補版本。它不新增資料庫遷移。`v1.113.6` 標籤指向 [`f9258a0`](https://github.com/BerriAI/litellm/commit/f9258a05f27a345f7adbe33398af236babb1e221)。

### 變更內容 {#whats-changed}

- **向量儲存：**修復專案向量儲存允許清單未套用到 `/v1/rag/query` 與其他向量儲存路由的問題 - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP：**將 `x-mcp-debug-outbound-url` 改為只顯示上游的 scheme、主機與連接埠 - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- **防護欄：**修復 Lakera `flagged` 判定對於 `category_thresholds` 未涵蓋的類別遭到忽略的問題 - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- **防護欄：**將把 `opted_out_global_guardrails` 加入金鑰與團隊的權限改為僅限 proxy admin - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **快取：**將精確回應快取項目改為依呼叫者分別保存，而非在呼叫者之間共用 - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **成本追蹤與定價：**新增 `scheduled_pricing`，使成本對照表價格能在設定日期切換而無需重新載入 - [PR #55376](https://github.com/BerriAI/litellm/pull/55376)、[PR #56321](https://github.com/BerriAI/litellm/pull/56321)、[PR #56688](https://github.com/BerriAI/litellm/pull/56688)
- **成本追蹤與定價：**修復當排除 `model_map_information` 且 `use_spend_logs_ledger` 關閉時，支出未被記錄的問題 - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
- **金鑰、團隊與驗證：**修復邀請連結在 `expires_at` 之後直到 UTC 午夜仍可使用的問題 - [PR #56445](https://github.com/BerriAI/litellm/pull/56445)
- **金鑰、團隊與驗證：**修復團隊管理員在 `GET /v2/user/info` 上看到某位使用者的每個團隊，而非僅共用團隊的問題 - [PR #56447](https://github.com/BerriAI/litellm/pull/56447)
- **金鑰、團隊與驗證：**修復當 `custom_auth_run_common_checks` 開啟時，金鑰模型允許清單未套用到自訂驗證金鑰的問題 - [PR #57144](https://github.com/BerriAI/litellm/pull/57144)
- **金鑰、團隊與驗證：**修復透過 OAuth2 Proxy 登入的內部使用者在依角色限定範圍的路由上沒有角色的問題 - [PR #57147](https://github.com/BerriAI/litellm/pull/57147)
- **金鑰、團隊與驗證：**修復具有已儲存 `config` 的金鑰略過金鑰模型與備援檢查的問題 - [PR #57149](https://github.com/BerriAI/litellm/pull/57149)
- **金鑰、團隊與驗證：**修復組織管理員能透過 `/user/delete` 與批次刪除來刪除 proxy admin 帳號的問題 - [PR #57155](https://github.com/BerriAI/litellm/pull/57155)
- **金鑰、團隊與驗證：**修復 `/token` 接受為其他目的鑄造的閘道授權碼的問題 - [PR #57187](https://github.com/BerriAI/litellm/pull/57187)
- **金鑰、團隊與驗證：**修復 `/user/info` 在其團隊列中回傳已儲存的團隊回呼設定的問題 - [PR #57445](https://github.com/BerriAI/litellm/pull/57445)
- **金鑰、團隊與驗證：**修復沒有模型清單的個人金鑰顯示整個模型目錄，而非擁有者模型的問題 - [PR #57447](https://github.com/BerriAI/litellm/pull/57447)
- **防護欄：**將團隊提交的防護欄改為只在其自身團隊的請求上執行，設定 `team_guardrails_apply_to_all_teams: true` 可套用到每個團隊 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **防護欄：**將團隊提交的防護欄改為保持 `os.environ/` 參照原樣，設定 `team_guardrails_resolve_os_environ: true` 可解析它們 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **防護欄：**將團隊防護欄註冊改為拒絕解析為私有、loopback 或 link-local 位址的 `api_base` - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **MCP：**將使用 `true_passthrough` 驗證的 stdio MCP 伺服器改為需要 LiteLLM 金鑰 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **MCP：**修復當請求在工具集旁命名 MCP 伺服器時，`/v1/responses` 加入金鑰未持有的伺服器的問題 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **Pass-through：**修復以 `auth: "true"` 或 `auth: 1` 儲存的 pass-through 端點在沒有 LiteLLM 金鑰的情況下被提供服務的問題 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **Pass-through：**修復當呼叫者選取 Langfuse 主機時，Langfuse pass-through 跟隨重新導向至傳出 URL 檢查所拒絕主機的問題 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **金鑰、團隊與驗證：**將以 `api_key` 傳送的 JSON 認證文件改為需要 `allow_client_side_credentials: true` - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **金鑰、團隊與驗證：**修復當 Python 以最佳化模式（`python -O`）執行時，使用者能為其他使用者建立金鑰的問題 - [PR #59258](https://github.com/BerriAI/litellm/pull/59258)
- **金鑰、團隊與驗證：**將 `/audit` 端點改為需要 proxy admin 或 proxy admin viewer 角色 - [PR #57202](https://github.com/BerriAI/litellm/pull/57202)
- **其他：**修復具有 `provider_affinity_header` 或 `daily_reset_time` 的已儲存模型無法更新、封鎖或刪除的問題 - [PR #58749](https://github.com/BerriAI/litellm/pull/58749)

每項變更都是回移至 1.113 穩定系列的修正，連結如上。除了已儲存模型修復之外，每項變更也同時包含在 [`v1.112.8`](/release_notes/v1.112.8/v1-112-8) 中。 {/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.5...v1.113.6
