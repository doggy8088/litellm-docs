---
title: "LiteLLM v1.114.0 新增與提供者帳單的支出對帳及首個 token 逾時"
description: "新增將已記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 帳單對帳、附備援的 stream_ttft_timeout、Okta 代理程式綁定，以及 Lyceum 提供者。"
slug: "v1-114-0"
date: 2026-12-16T19:31:19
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
-e LITELLM_MASTER_KEY=sk-<paste-a-long-random-key> \
-e DATABASE_URL=postgresql://<user>:<password>@<host>:5432/<dbname> \
-e STORE_MODEL_IN_DB=True \
-p 4000:4000 \
docker.litellm.ai/berriai/litellm:1.114.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.114.0'
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.114.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.114.0) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

本說明將 `v1.114.0` 與前一個穩定版本 `v1.113.0` 比較。[`v1.113.1`](/release_notes/v1.113.1/v1-113-1) 已發佈的修復列在該頁面。rc.1 之後加入發行線的變更，包括 rc.3 以及穩定標籤之前回溯移植的修復，列在[納入 v1.114.0-rc.1 切版之後的變更](#included-after-the-v11140-rc1-cut)之下。`v1.114.0` 標籤指向 [`e21b548`](https://github.com/BerriAI/litellm/commit/e21b5480b762fceb9caad1ff14c109a17fc7e1e2)。

:::danger Breaking Changes

自 [`v1.113.0`](/release_notes/v1.113.0/v1-113-0)（前一個穩定版本）以來的變更，升級時需要採取行動。

**變更 `gpt-sol-latest` 與 `gpt-astra-latest`，使其解析為 GPT-6.2 並以其費率計費。**若 `gpt-sol-latest` 或 `gpt-astra-latest` 必須保留舊版本，請以舊模型自己的名稱呼叫。請參閱 [PR #56158](https://github.com/BerriAI/litellm/pull/56158)。

**修正 Claude Code effort 被 thinking 預算封頂的問題，並使未指定 effort 的 adaptive thinking 使用 `high`。**請設定預設 effort 以保留 `medium`，因為未指定 effort 的 adaptive thinking 現在使用 `high`，會多計輸出費用。請參閱 [PR #55707](https://github.com/BerriAI/litellm/pull/55707)。

**變更提供者 `latest` 別名，使其在驗證、支出與限制之前先解析為帶版本的設定模型。**請將金鑰、團隊與 JWT 存取權、限制與預算設定在帶版本的模型上，而非其 `latest` 別名。請參閱 [PR #55226](https://github.com/BerriAI/litellm/pull/55226)、[PR #55762](https://github.com/BerriAI/litellm/pull/55762)。

**變更 `/fal_ai` 直通，要求金鑰或團隊上有 `allowed_passthrough_routes`。**請將 `/fal_ai` 加入使用它的金鑰或團隊的 `allowed_passthrough_routes`。請參閱 [PR #56050](https://github.com/BerriAI/litellm/pull/56050)。

**變更 `/user/update`、`/user/bulk_update` 與 `/customer/new` 上的 `model_max_budget`，要求企業授權。**請加入企業授權，或停止將 `model_max_budget` 傳送至 `/user/update`、`/user/bulk_update` 與 `/customer/new`。請參閱 [PR #56058](https://github.com/BerriAI/litellm/pull/56058)。

**修正 `reasoning_effort` 為 none 時無法停用預設會思考的 Claude 5 模型 thinking 的問題。**若用戶端傳送 `reasoning_effort: none`，請在 Opus 5.5、Fable 與 Mythos 部署上設定 `drop_params`。請參閱 [PR #55848](https://github.com/BerriAI/litellm/pull/55848)。

**變更 Azure chat，拒絕不受支援的 reasoning `mode` 物件，除非 `drop_params` 將其捨棄。**請從 Azure 請求中移除不受支援的 reasoning `mode` 值，或設定 `drop_params`。請參閱 [PR #56418](https://github.com/BerriAI/litellm/pull/56418)。

**`proxy` extra 現在安裝 `meteorjson` 取代 `orjson`，且 proxy 在啟動時匯入 `meteorjson`。**省略該 extra 的 pip 升級（例如 `pip install litellm==1.114.0`）不會安裝 `meteorjson`，因此 proxy 會以 `ModuleNotFoundError: No module named 'meteorjson'` 啟動失敗。請以 `pip install 'litellm[proxy]==1.114.0'` 升級。Docker 映像檔已包含它。請參閱 [PR #57948](https://github.com/BerriAI/litellm/pull/57948)。

**變更支出追蹤，使 Python 服務的請求回到支出佇列，除非設定 `use_spend_logs_ledger: true`。**請設定 `use_spend_logs_ledger: true`，使每個請求都保留在 SpendLogs 帳本上。請參閱 [PR #58604](https://github.com/BerriAI/litellm/pull/58604)。

**團隊提交的防護欄僅在提交該防護欄的團隊的請求上執行。**先前，一個團隊註冊的防護欄會在每個團隊的請求上執行。升級後，其他團隊的請求會略過該防護欄。請設定 `general_settings.team_guardrails_apply_to_all_teams: true`，使防護欄保留在每個團隊上。已載入的防護欄會在下次自資料庫同步時取得此設定。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**團隊提交的防護欄 `api_key` 與 `api_base` 中的 `os.environ/` 參照保持原樣。**先前，proxy 會以自身環境的值取代它們，如同對 `config.yaml` 中的防護欄所做的一樣。依賴此類參照的團隊防護欄現在會傳送字面文字，其呼叫會失敗。請在防護欄上儲存真實值，或設定 `general_settings.team_guardrails_resolve_os_environ: true`。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**`/audit` 端點要求 proxy admin 或 proxy admin viewer 角色。**其他每個角色都會得到 403 與 `Only proxy admins can access audit logs.`。請將這兩個角色之一授予讀取稽核記錄的使用者與金鑰。請參閱 [PR #57202](https://github.com/BerriAI/litellm/pull/57202)。

**只有 proxy admin 能將 `opted_out_global_guardrails` 加入金鑰或團隊。**團隊管理員或內部使用者透過金鑰或團隊中繼資料加入它會被拒絕。已存在的退出設定保持不變。請設定 `general_settings.allow_non_admin_guardrail_opt_outs: true`，使其他角色能再次加入它們。請參閱 [PR #57158](https://github.com/BerriAI/litellm/pull/57158)。

**精確回應快取項目依呼叫者分別保留。**先前，傳送相同請求的兩把金鑰共用一個快取回應。現在每把金鑰讀寫自己的項目，因此在許多金鑰傳送相同請求之處，快取命中會減少、提供者呼叫會增加。請在 `cache_params` 下設定 `exact_cache_scope: team`，在一個團隊的金鑰之間共用項目。語意快取不變。請參閱 [PR #57168](https://github.com/BerriAI/litellm/pull/57168)。

**當 `custom_auth_run_common_checks` 開啟時，金鑰模型允許清單適用於 custom auth 金鑰。**其 `models` 清單未包含所請求模型的 custom auth 金鑰會被拒絕。請加入金鑰需要的模型，或設定 `general_settings.custom_auth_enforce_key_models: false`。請參閱 [PR #57144](https://github.com/BerriAI/litellm/pull/57144)。

**金鑰模型允許清單與備援檢查適用於帶有已儲存 `config` 的金鑰。**先前，此類金鑰會略過這兩項檢查。請將金鑰呼叫的每個模型與備援模型加入金鑰的 `models` 清單。請參閱 [PR #57149](https://github.com/BerriAI/litellm/pull/57149)。

**專案向量存放區允許清單適用於 `/v1/rag/query` 與其他向量存放區路由。**查詢其專案允許清單之外向量存放區的專案金鑰會被拒絕。請將該向量存放區加入專案。請參閱 [PR #57446](https://github.com/BerriAI/litellm/pull/57446)。

**使用 `true_passthrough` 驗證的 stdio MCP 伺服器要求 LiteLLM 金鑰。**先前，呼叫者無需 LiteLLM 登入即可到達它們。stdio 伺服器沒有檢查呼叫者的上游，因此請傳送 LiteLLM 金鑰，或設定 `general_settings.mcp_stdio_true_passthrough_key_sign_in: false`。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**以 `api_key` 傳送的 JSON 認證文件需要 `allow_client_side_credentials`。**在主體或轉發的 `x-api-key` 標頭中以 JSON 物件作為 `api_key` 傳送的請求會被拒絕。請設定 `general_settings.allow_client_side_credentials: true` 以接受這些文件。此設定為 proxy 全域，也允許用戶端的其他認證與端點覆寫。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**直通端點遵循管理 API 接受的每個 `auth` 值。**先前，只有布林值 `auth: true` 會開啟 LiteLLM 金鑰檢查。以 `auth: "true"` 或 `auth: 1` 等值儲存的端點現在要求金鑰。請傳送 LiteLLM 金鑰，或在必須保持開放的端點上設定 `auth: false`。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**在 `/v1/responses` 上於 toolset 旁命名的 MCP 伺服器，僅限金鑰已持有的伺服器。**先前，請求中命名的伺服器即使金鑰沒有其授權也會被加入。請將該伺服器或其存取群組授予金鑰。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**團隊防護欄註冊拒絕解析為私人、loopback 或 link-local 位址的 `api_base`。**先前，proxy 接受任何 `api_base`。現在註冊會對這些主機回傳 400。若要允許受信任的內部主機，請將其加入 `general_settings.user_url_allowed_hosts`。請參閱 [PR #58928](https://github.com/BerriAI/litellm/pull/58928)。

**`x-mcp-debug-outbound-url` 僅顯示上游的 scheme、主機與連接埠。**請停止從此標頭讀取路徑、查詢或認證。請參閱 [PR #56446](https://github.com/BerriAI/litellm/pull/56446)。

:::

## 重點摘要 {#key-highlights}

- **成本追蹤與定價**：新增將已記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 提供者帳單對帳的功能 - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- **路由與備援**：新增 `stream_ttft_timeout`，限制到首個串流輸出的時間並觸發備援 - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- **代理程式**：新增 Okta 應用程式綁定至儀表板代理程式詳細檢視 - [PR #53606](https://github.com/BerriAI/litellm/pull/53606)、[PR #53607](https://github.com/BerriAI/litellm/pull/53607)、[PR #53609](https://github.com/BerriAI/litellm/pull/53609)、[PR #53613](https://github.com/BerriAI/litellm/pull/53613)、[PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- **其他提供者**：新增 Lyceum 作為內建的 OpenAI 相容提供者，附成本記錄 - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- **效能**：修正 proxy pod 因一次排空支出傳遞而耗盡 Postgres 連線的問題，自 v1.111.0 起損壞 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)
- **其他**：修正逾時負載下健康請求出現 `Bad file descriptor` 500 `Connection error` 的問題，方式為要求 uvloop 0.23.0 - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- **路由與備援**：修正使用 `model_group_alias` 的請求不會嘗試備援的問題 - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- **記錄與可觀測性**：修正 Langfuse OTel v2 根 observation 儘管有遮蔽與 `mask_input` 仍記錄原始提示與回覆的問題，自 v1.101.0 起損壞 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- **金鑰、團隊與驗證**：修正快取的 master key 將一位最終使用者的預算與速率限制帶給後續最終使用者的問題 - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)

## 納入 v1.114.0-rc.1 切版之後的變更 {#included-after-the-v11140-rc1-cut}

- **部署：**新增更安全的滾動升級：捨棄或交換金鑰的遷移會等到每個 pod 都已在新版本上一小時（rc.2）- [PR #57621](https://github.com/BerriAI/litellm/pull/57621)
- **部署：**修正 v1.114.0-dev.2 中加寬的每日團隊支出金鑰，升級後現在會自行回到七欄（rc.2）- [PR #57678](https://github.com/BerriAI/litellm/pull/57678)
- **其他提供者：**修正 Fireworks router 支出記錄：現在顯示所服務的模型而非 `auto`，以及 Fireworks 回報的成本（rc.2）- [PR #57642](https://github.com/BerriAI/litellm/pull/57642)
- **Messages API：**修正 `/v1/messages` 串流在最終 usage 將輸入與快取計數傳送為 null 或 0 時僅計費輸出 token 的問題，自 v1.113.0-rc.1 起損壞（rc.3）- [PR #57279](https://github.com/BerriAI/litellm/pull/57279)
- **MCP：**改善 `tools/list` 速度，在許多伺服器與工具時每次列出累計約一秒（rc.3）- [PR #56880](https://github.com/BerriAI/litellm/pull/56880)
- **部署：**變更 `proxy` extra，安裝 `meteorjson` 取代 `orjson`（rc.3）- [PR #57948](https://github.com/BerriAI/litellm/pull/57948)
- **向量存放區：**修正專案向量存放區允許清單未適用於 `/v1/rag/query` 與其他向量存放區路由的問題 - [PR #57446](https://github.com/BerriAI/litellm/pull/57446)
- **MCP：**修正 `fips_mode` 開啟時 MCP bridge 授權在 FIPS 提供者之外封存的問題 - [PR #57979](https://github.com/BerriAI/litellm/pull/57979)
- **防護欄：**變更將 `opted_out_global_guardrails` 加入金鑰與團隊，僅限 proxy admin - [PR #57158](https://github.com/BerriAI/litellm/pull/57158)
- **快取：**修正帶用戶端 ID 的 Azure Redis 未使用 AKS Workload Identity，導致 worker 錯過彼此金鑰的問題 - [PR #58394](https://github.com/BerriAI/litellm/pull/58394)
- **快取：**變更精確回應快取項目依呼叫者分別保留，而非跨呼叫者共用 - [PR #57168](https://github.com/BerriAI/litellm/pull/57168)
- **成本追蹤與定價：**修正 `use_spend_logs_ledger: false` 仍在每次 flush 時執行支出傳遞排空與重試的問題 - [PR #58203](https://github.com/BerriAI/litellm/pull/58203)
- **成本追蹤與定價：**變更支出追蹤，使 Python 服務的請求回到支出佇列，除非設定 `use_spend_logs_ledger: true` - [PR #58604](https://github.com/BerriAI/litellm/pull/58604)
- **成本追蹤與定價：**變更支出帳本傳遞改由一個 leader pod 排空，並提供 `LITELLM_ACCOUNTING_DELIVERY_ENABLED` 以退出 - [PR #58244](https://github.com/BerriAI/litellm/pull/58244)
- **金鑰、團隊與驗證：**修正邀請連結在 `expires_at` 之後仍可使用至 UTC 午夜的問題 - [PR #56445](https://github.com/BerriAI/litellm/pull/56445)
- **金鑰、團隊與驗證：**修正團隊管理員在 `GET /v2/user/info` 上看到使用者所有團隊而非僅共用團隊的問題 - [PR #56447](https://github.com/BerriAI/litellm/pull/56447)
- **金鑰、團隊與驗證：**修正新虛擬金鑰的 401 與 PgBouncer 等交易池化器後方的啟動失敗，自 v1.112.0 起損壞 - [PR #56466](https://github.com/BerriAI/litellm/pull/56466)、[PR #58069](https://github.com/BerriAI/litellm/pull/58069)
- **金鑰、團隊與驗證：**修正 `custom_auth_run_common_checks` 開啟時金鑰模型允許清單未適用於 custom auth 金鑰的問題 - [PR #57144](https://github.com/BerriAI/litellm/pull/57144)
- **金鑰、團隊與驗證：**修正透過 OAuth2 Proxy 登入的內部使用者在角色範圍路由上沒有角色的問題 - [PR #57147](https://github.com/BerriAI/litellm/pull/57147)
- **金鑰、團隊與驗證：**修正帶有已儲存 `config` 的金鑰略過金鑰模型與備援檢查的問題 - [PR #57149](https://github.com/BerriAI/litellm/pull/57149)
- **金鑰、團隊與驗證：**修正組織管理員能透過 `/user/delete` 與批次刪除來刪除 proxy admin 帳號的問題 - [PR #57155](https://github.com/BerriAI/litellm/pull/57155)
- **金鑰、團隊與驗證：**修正 `/token` 接受為其他用途鑄造的閘道授權碼的問題 - [PR #57187](https://github.com/BerriAI/litellm/pull/57187)
- **金鑰、團隊與驗證：**修正 `/user/info` 在其團隊列中回傳已儲存的團隊回呼設定的問題 - [PR #57445](https://github.com/BerriAI/litellm/pull/57445)
- **金鑰、團隊與驗證：**修正沒有模型清單的個人金鑰顯示整個模型目錄而非擁有者模型的問題 - [PR #57447](https://github.com/BerriAI/litellm/pull/57447)
- **金鑰、團隊與驗證：**修正金鑰與團隊存取設定對 MCP 工具選擇、直通與團隊防護欄適用不一致的問題 - [PR #58930](https://github.com/BerriAI/litellm/pull/58930)
- **金鑰、團隊與驗證：**變更 `/audit` 端點，要求 proxy admin 或 proxy admin viewer 角色 - [PR #57202](https://github.com/BerriAI/litellm/pull/57202)
- **防護欄：**變更團隊提交的防護欄僅在其自己團隊的請求上執行，設定 `team_guardrails_apply_to_all_teams: true` 可套用至每個團隊 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **防護欄：**變更團隊提交的防護欄保持 `os.environ/` 參照原樣，設定 `team_guardrails_resolve_os_environ: true` 可解析它們 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **防護欄：**變更團隊防護欄註冊，拒絕解析為私人、loopback 或 link-local 位址的 `api_base` - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **MCP：**變更使用 `true_passthrough` 驗證的 stdio MCP 伺服器，要求 LiteLLM 金鑰 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **MCP：**修正請求在 toolset 旁命名 MCP 伺服器時 `/v1/responses` 加入金鑰未持有的伺服器的問題 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **直通：**修正以 `auth: "true"` 或 `auth: 1` 儲存的直通端點在無 LiteLLM 金鑰下被服務的問題 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **直通：**修正呼叫者選擇 Langfuse 主機時，Langfuse 直通跟隨重新導向至出站 URL 檢查拒絕的主機的問題 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **金鑰、團隊與驗證：**變更以 `api_key` 傳送的 JSON 認證文件，要求 `allow_client_side_credentials: true` - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **金鑰、團隊與驗證：**修正 Python 以最佳化模式（`python -O`）執行時使用者能為其他使用者建立金鑰的問題 - [PR #58928](https://github.com/BerriAI/litellm/pull/58928)
- **部署：**修正 FIPS 映像檔在 AWS-LC FIPS 模組之外解密 Redis TLS 用戶端金鑰的問題 - [PR #55972](https://github.com/BerriAI/litellm/pull/55972)
- **部署：**修正原生資料庫池忽略 `connect_timeout` 與 `database_connect_timeout` 的問題 - [PR #56443](https://github.com/BerriAI/litellm/pull/56443)
- **部署：**修正 FIPS 映像檔中 Moyai 連線碼在 FIPS 提供者之外簽署的問題 - [PR #56918](https://github.com/BerriAI/litellm/pull/56918)
- **部署：**修正 FIPS 映像檔上 session affinity 與 `prompt_cache_alerts` 失敗的問題 - [PR #57098](https://github.com/BerriAI/litellm/pull/57098)、[PR #57099](https://github.com/BerriAI/litellm/pull/57099)、[PR #57692](https://github.com/BerriAI/litellm/pull/57692)
- **部署：**修正 `fips_mode` 開啟時 AWS SigV4 簽署在 FIPS 模組之外執行的問題 - [PR #57376](https://github.com/BerriAI/litellm/pull/57376)、[PR #57378](https://github.com/BerriAI/litellm/pull/57378)
- **部署：**變更啟動行為，Rust 資料庫池無法連線時啟動失敗，而非對金鑰請求回傳 503 - [PR #56427](https://github.com/BerriAI/litellm/pull/56427)
- **部署：**變更 FIPS 映像檔 session 與 MCP 狀態權杖改用 FIPS 提供者，因此使用者升級後需重新登入 - [PR #58189](https://github.com/BerriAI/litellm/pull/58189)
- **部署：**變更 `fips_mode` 隨 FIPS 映像檔本身開啟，而非透過設定 - [PR #58285](https://github.com/BerriAI/litellm/pull/58285)
- **效能：**修正舊版記錄器在每個請求上收集 finalizer 造成的記憶體成長 - [PR #58121](https://github.com/BerriAI/litellm/pull/58121)
- **效能：**改善支出傳遞重試，加入到期重試索引與分離的 claim lane - [PR #54530](https://github.com/BerriAI/litellm/pull/54530)

rc.2 變更新增資料庫遷移。一個新欄位記錄每個 pod 已發佈的最新遷移，一個破壞性遷移將每日團隊支出唯一金鑰回復為七欄。該破壞性遷移會等到每個 pod 都已在此版本上一小時，然後在合併與重新索引期間鎖定 `LiteLLM_DailyTeamSpend`，因此支出寫入會短暫在其後等待。在從未執行 `v1.114.0-dev.2` 的資料庫上，它不改變任何東西。

## 新模型 / 已更新模型 {#new-models--updated-models}

### Amazon Bedrock {#amazon-bedrock}

- 新增 Bedrock 上的 Amazon Ergo-1.0 至成本對應，涵蓋 global 與 us 推論設定檔 - [PR #55517](https://github.com/BerriAI/litellm/pull/55517)
- 新增 Bedrock Daybreak Blue GPT-6 Sol 與 Luna 至成本對應 - [PR #55551](https://github.com/BerriAI/litellm/pull/55551)
- 新增 Bedrock `openai.gpt-6-cyber`，附 us、global 與 Mantle 列的定價 - [PR #55594](https://github.com/BerriAI/litellm/pull/55594)
- 新增警告：Bedrock 應用程式推論設定檔 ARN 沒有 `base_model` 且記錄 $0 支出時發出 - [PR #55634](https://github.com/BerriAI/litellm/pull/55634)
- 改善沒有 `base_model` 的推論設定檔 ARN 的 thinking 400，使其指出 `base_model` - [PR #53487](https://github.com/BerriAI/litellm/pull/53487)
- 變更 GovCloud Opus 5 與 Opus 4.8 設定檔，對 `json_schema` 請求使用原生結構化輸出 - [PR #55864](https://github.com/BerriAI/litellm/pull/55864)
- 修正即使設定 `drop_params`，Bedrock 仍拒絕不受支援的 `service_tier` 值的問題 - [PR #48860](https://github.com/BerriAI/litellm/pull/48860)
- 修正中斷的 Bedrock `/v1/chat/completions` 串流支出少計的問題 - [PR #54542](https://github.com/BerriAI/litellm/pull/54542)
- 修正 S3 Vectors 知識庫命中共用一個檔名的問題，`file_id` 現在是檔案 uri - [PR #54575](https://github.com/BerriAI/litellm/pull/54575)
- 修正 `gpt-5.6-luna`、`gpt-5.6-terra` 與 `gpt-5.4` 的 Bedrock GovCloud 價格，使其符合 AWS 模型卡片 - [PR #55326](https://github.com/BerriAI/litellm/pull/55326)
- 修正傳送 `extra_body` 時 Bedrock Converse 回傳 400 的問題 - [PR #55398](https://github.com/BerriAI/litellm/pull/55398)
- 修正 Bedrock Converse 在 chat、Responses 與 `/v1/messages` 上從工具結構描述中移除 `null` 值的問題，自 v1.80.10 起損壞 - [PR #55598](https://github.com/BerriAI/litellm/pull/55598)
- 修正 `/v1/messages` 為 Bedrock Nova 模型移除 `cache_control` 的問題 - [PR #55813](https://github.com/BerriAI/litellm/pull/55813)
- 修正原生 Llama 串流遺失 token 計數且回報錯誤結束原因的問題 - [PR #55890](https://github.com/BerriAI/litellm/pull/55890)
- 修正 `bedrock/openai/<model>` 串流回傳空 delta 與零 usage 的問題 - [PR #56149](https://github.com/BerriAI/litellm/pull/56149)
- 修正 Bedrock Runtime 與 Mantle 上已儲存 Responses 的 get、cancel 與 delete - [PR #56150](https://github.com/BerriAI/litellm/pull/56150)
- 修正 117 個模型的 Bedrock flex 與 priority 層級請求以標準費率計費的問題 - [PR #56374](https://github.com/BerriAI/litellm/pull/56374)
- 修正 `bedrock/mantle/` 模型的 token 計數先傳送失敗請求，且在 Mantle 部署上回傳 404 或 400 的問題 - [PR #56414](https://github.com/BerriAI/litellm/pull/56414)
- 修正 Qwen3 與較新 Mistral 模型在 Bedrock Invoke 上回傳 400 `missing field messages` 的問題 - [PR #56664](https://github.com/BerriAI/litellm/pull/56664)
- 修正 `bedrock/invoke` Mistral Large 2407 與 Pixtral Large 串流不回傳文字或 usage 的問題 - [PR #56670](https://github.com/BerriAI/litellm/pull/56670)

### Anthropic {#anthropic}

- 變更 `claude-opus-4-8`，以 `drop_params` 捨棄 `speed=fast`，因為 Anthropic 已移除 fast mode - [PR #55288](https://github.com/BerriAI/litellm/pull/55288)
- 修正 Anthropic 不計費的拒絕仍收取支出的問題 - [PR #54722](https://github.com/BerriAI/litellm/pull/54722)
- 修正 `drop_params` 下未配對 advisor 區塊被無聲移除，以及歷史移除較慢的問題 - [PR #55260](https://github.com/BerriAI/litellm/pull/55260)
- 修正 `drop_params` 未在拒絕它的 Claude 模型上移除每則訊息的 `output_config.effort` 的問題 - [PR #55803](https://github.com/BerriAI/litellm/pull/55803)
- 修正 `reasoning_effort` 為 none 時無法停用預設會思考的 Claude 5 模型 thinking 的問題 - [PR #55848](https://github.com/BerriAI/litellm/pull/55848)
- 修正比成本對應更新的 Claude 5+ 模型拒絕 `reasoning_effort` `xhigh` 的問題 - [PR #55880](https://github.com/BerriAI/litellm/pull/55880)
- 修正捨棄 `thinking` 但保留 `clear_thinking_20251015` 時 Anthropic 回傳 400 的問題 - [PR #55928](https://github.com/BerriAI/litellm/pull/55928)
- 修正來自 `api.anthropic.com` 以外直通主機的拒絕以 $0 記錄的問題 - [PR #55941](https://github.com/BerriAI/litellm/pull/55941)

### Azure {#azure}

- 變更 Azure chat，優先使用部署的 Entra 認證而非 ambient 金鑰，Foundry 的 API 金鑰為選填 - [PR #55821](https://github.com/BerriAI/litellm/pull/55821)
- 變更 Azure chat，拒絕不受支援的 reasoning `mode` 物件，除非 `drop_params` 將其捨棄 - [PR #56418](https://github.com/BerriAI/litellm/pull/56418)
- 修正 `azure/gpt-6.1-terra` 上 `reasoning_effort: none` 回傳 400 的問題 - [PR #55750](https://github.com/BerriAI/litellm/pull/55750)
- 修正使用設定 Entra ID 認證的 Azure 檔案與微調呼叫回傳 500 的問題 - [PR #55908](https://github.com/BerriAI/litellm/pull/55908)
- 修正 `DeepSeek-V4-Flash-0731` 與四列 Cohere 的 `azure_ai` 淘汰日期 - [PR #56098](https://github.com/BerriAI/litellm/pull/56098)
- 修正 Azure AI Claude 上以 id 查詢的回應呼叫回傳 id 格式錯誤而非不受支援錯誤的問題，自 v1.103.2 起損壞 - [PR #56146](https://github.com/BerriAI/litellm/pull/56146)
- 修正請求傳送 `n=1` 時 Azure MAI 影像編輯回傳 400 的問題 - [PR #56148](https://github.com/BerriAI/litellm/pull/56148)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 新增 `gemini/gemini-4-live` 與 `gemini/gemini-4-live-translate` 的成本追蹤 - [PR #55746](https://github.com/BerriAI/litellm/pull/55746)
- 新增 `vertex_ai/deepseek-ai/deepseek-v4.1-flash-1017-maas` 的成本追蹤 - [PR #55747](https://github.com/BerriAI/litellm/pull/55747)
- 新增 `usage.cost` 至 `GET /v1beta/interactions/{id}` 上已完成的 Google Interactions 狀態讀取 - [PR #56090](https://github.com/BerriAI/litellm/pull/56090)
- 新增 `vertex_ai/gemini-3.5-transcribe` 的逐字時間戳、說話者與時長 - [PR #56147](https://github.com/BerriAI/litellm/pull/56147)
- 改善 Vertex 批次上傳錯誤，列出 BigQuery 無法載入的每個金鑰與巢狀層級 - [PR #55319](https://github.com/BerriAI/litellm/pull/55319)
- 變更 `gemini/gemini-4-argon` 與 `gemini/gemini-4-carbon` 為 2026 年 12 月價格，為先前費率的兩倍 - [PR #55276](https://github.com/BerriAI/litellm/pull/55276)、[PR #55357](https://github.com/BerriAI/litellm/pull/55357)、[PR #55358](https://github.com/BerriAI/litellm/pull/55358)
- 修正 Vertex `gemini-3.5-transcribe-live` 即時工作階段在音訊優先用戶端上以 1007 關閉的問題 - [PR #54657](https://github.com/BerriAI/litellm/pull/54657)
- 修正串流 Vertex 與 Gemini Interactions 直通呼叫記錄 0 token 與 $0 支出的問題 - [PR #55217](https://github.com/BerriAI/litellm/pull/55217)
- 修正 `/model_group/info` 對 Gemini 2.5 與 3.x 模型回傳 null `supported_reasoning_efforts` 的問題 - [PR #55246](https://github.com/BerriAI/litellm/pull/55246)
- 修正 Gemini 音訊與影片片段欄位在 chat completions 與 Responses 呼叫上被捨棄的問題 - [PR #55283](https://github.com/BerriAI/litellm/pull/55283)
- 修正 Discovery Engine rank 直通呼叫記錄零支出的問題 - [PR #55284](https://github.com/BerriAI/litellm/pull/55284)
- 修正 Vertex Gemini 批次列在具有不同金鑰的 `json_schema` `anyOf` 分支上失敗的問題 - [PR #55294](https://github.com/BerriAI/litellm/pull/55294)
- 修正背景 Interactions 直通呼叫記錄 $0 的問題，方式為向建立它們的金鑰計費 - [PR #55311](https://github.com/BerriAI/litellm/pull/55311)
- 修正失敗的 Vertex 批次回傳 `errors: null` 而非作業錯誤的問題 - [PR #55340](https://github.com/BerriAI/litellm/pull/55340)
- 修正 Gemini 影像生成拒絕原生 `b64_json` 且回傳 null 影像呈現設定的問題 - [PR #55388](https://github.com/BerriAI/litellm/pull/55388)
- 修正串流 `/v1/messages` 與 `:streamGenerateContent` 請求記錄缺少 Vertex `responseId` 的問題 - [PR #55577](https://github.com/BerriAI/litellm/pull/55577)
- 修正 Vertex 直通 Lyria 音樂呼叫記錄 $0 支出的問題 - [PR #55825](https://github.com/BerriAI/litellm/pull/55825)
- 修正帶 `streamFunctionCallArguments` 的 Vertex Gemini 串流出現 `KeyError: 'args'` 的問題 - [PR #55886](https://github.com/BerriAI/litellm/pull/55886)
- 修正 Vertex `deepseek-v4.1-flash` MaaS 列的 `max_output_tokens` 高於 Vertex 接受值的問題 - [PR #56042](https://github.com/BerriAI/litellm/pull/56042)
- 修正 interaction 輪詢請求將 Gemini 或 Vertex 認證傳送至提供者自身以外主機的問題 - [PR #56049](https://github.com/BerriAI/litellm/pull/56049)
- 修正 Vertex MaaS 模型以錯誤主體回應 HTTP 200 時出現 `500 APIConnectionError: 'choices'` 的問題 - [PR #56093](https://github.com/BerriAI/litellm/pull/56093)
- 修正 `enable_pre_call_checks` 因 `tool_call_id` thought signature 而拒絕有效 Gemini 工具對話的問題 - [PR #56178](https://github.com/BerriAI/litellm/pull/56178)
- 修正 `gemini-omni-1.1-flash` 影片輸出多計約 45% 的問題，現在以 Omni 1.2 費率定價 - [PR #56179](https://github.com/BerriAI/litellm/pull/56179)
- 修正 Vertex 省略 usage 時原生 Vertex Live 轉錄未計費的問題 - [PR #56315](https://github.com/BerriAI/litellm/pull/56315)
- 修正 `vertex_ai/gemini-3.5-transcribe` 的文字輸入 token 以 $0 計費的問題 - [PR #56330](https://github.com/BerriAI/litellm/pull/56330)
- 修正 Vertex Claude `/v1/messages` 後續回合重複計費提示快取寫入的問題 - [PR #56544](https://github.com/BerriAI/litellm/pull/56544)
- 修正 `/v1/audio/speech` 對 Gemini TTS 模型忽略 `instructions` 的問題 - [PR #56592](https://github.com/BerriAI/litellm/pull/56592)
- 移除 Imagen 影像生成支援，因為 Google 已淘汰這些模型 - [PR #55892](https://github.com/BerriAI/litellm/pull/55892)

### OpenAI {#openai}

- 修正傳送無 `content` 的僅 reasoning 助理訊息時 `/v1/chat/completions` 回傳 400 的問題 - [PR #55539](https://github.com/BerriAI/litellm/pull/55539)、[PR #55615](https://github.com/BerriAI/litellm/pull/55615)
- 修正 `gpt-6-cyber` 超過 272K 輸入 token 的快取寫入以短上下文費率計費的問題 - [PR #55847](https://github.com/BerriAI/litellm/pull/55847)
- 修正 OpenAI 萬用字元模型探索忽略 `check_provider_endpoint`、閘道子路徑與 `OPENAI_BASE_URL` 的問題 - [PR #55863](https://github.com/BerriAI/litellm/pull/55863)

### 其他提供者 {#other-providers}

- 新增在 `/v1/messages` 上將 Copilot 支援的 `anthropic-beta` 標頭轉發至 `github_copilot` - [PR #54099](https://github.com/BerriAI/litellm/pull/54099)
- 新增 Fireworks Inkling 2 Mini 定價，使請求不再以 $0 支出記錄 - [PR #55170](https://github.com/BerriAI/litellm/pull/55170)
- 新增 Fal `bytedance/seed-audio-1.5/video-translation` 定價，每分鐘影片 $0.90 - [PR #55206](https://github.com/BerriAI/litellm/pull/55206)
- 新增 Replicate `prunaai/p-video-2-pro-lipsync` 定價 - [PR #55354](https://github.com/BerriAI/litellm/pull/55354)
- 新增 SAP 訊息的 `reasoning_content` 支援 - [PR #55404](https://github.com/BerriAI/litellm/pull/55404)
- 新增 Gnani Timbre 文字轉語音模型 `gnani/timbre-v3.0` 與 `gnani/timbre-v2.5` 至 `/v1/audio/speech` - [PR #55586](https://github.com/BerriAI/litellm/pull/55586)
- 新增 `huawei_maas/deepseek-v4.1-flash-1017` 的結構化輸出支援旗標 - [PR #55620](https://github.com/BerriAI/litellm/pull/55620)
- 新增 Lyceum 作為內建的 OpenAI 相容提供者，附成本記錄 - [PR #55796](https://github.com/BerriAI/litellm/pull/55796)
- 新增 Mistral `mistral/zai-glm-5-4` 定價，使支出被追蹤且 `reasoning_effort` 被接受 - [PR #55797](https://github.com/BerriAI/litellm/pull/55797)
- 新增 Runway `runwayml/eleven_v4_turbo` 文字轉語音定價 - [PR #55808](https://github.com/BerriAI/litellm/pull/55808)
- 新增 `nvidia_nim/thinkingmachines/inkling-2-small` 的模式、限制與能力旗標 - [PR #55859](https://github.com/BerriAI/litellm/pull/55859)
- 新增 `together_ai/stepfun-ai/Step-5` 定價與精確的 `together_ai/tencent/Hy4` 價格 - [PR #55860](https://github.com/BerriAI/litellm/pull/55860)
- 新增 Zoom Scribe 語音轉文字至 `/v1/audio/transcriptions` - [PR #55885](https://github.com/BerriAI/litellm/pull/55885)
- 新增 Tripo、Meshy 與 Hunyuan 3D 模型的 `/fal_ai` 定價，來自 fal 的可計費單位 - [PR #55888](https://github.com/BerriAI/litellm/pull/55888)
- 新增 Seltz 作為 `search()` 與 `search_tools` 的搜尋提供者 - [PR #55925](https://github.com/BerriAI/litellm/pull/55925)
- 新增 Fal FLUX 3.1 Image 與 FLUX 3.1 Image Fast 定價 - [PR #56080](https://github.com/BerriAI/litellm/pull/56080)
- 新增 Cloudflare Workers AI 影像生成至 `/v1/images/generations` - [PR #56145](https://github.com/BerriAI/litellm/pull/56145)
- 變更五個現在僅在專用端點上服務的模型的 Together 成本對應項目 - [PR #54618](https://github.com/BerriAI/litellm/pull/54618)
- 變更 W&B `DeepSeek-V4.1-Flash` 輸出價格為每 1M token $0.59 - [PR #56129](https://github.com/BerriAI/litellm/pull/56129)
- 修正傳送 `keyterms` 或其他清單參數時 ElevenLabs 轉錄以 400 失敗的問題 - [PR #53374](https://github.com/BerriAI/litellm/pull/53374)
- 修正透過 Responses bridge 以 responses 模式呼叫每位使用者的 GitHub Copilot 模型時回傳 400 的問題 - [PR #54093](https://github.com/BerriAI/litellm/pull/54093)
- 修正 GitHub Copilot 忽略以文字區塊傳送的系統指示的問題，方式為將僅文字的指示以單一字串傳送 - [PR #54094](https://github.com/BerriAI/litellm/pull/54094)
- 修正 GitHub Copilot 提示快取讀取與寫入計數未出現在 usage 中的問題 - [PR #54096](https://github.com/BerriAI/litellm/pull/54096)
- 修正 GitHub Copilot Chat 拒絕 Artifact 工具 Unicode regex 模式的問題 - [PR #54103](https://github.com/BerriAI/litellm/pull/54103)
- 修正 Cohere v2 chat 對帶 `strict` 的工具與重播的工具呼叫 `index` 回傳 422 的問題 - [PR #55254](https://github.com/BerriAI/litellm/pull/55254)
- 修正 Baseten `baseten-bison-latest` 輸入限制，現在為 135168 token 而非 32768 - [PR #55267](https://github.com/BerriAI/litellm/pull/55267)
- 修正 Perplexity agent 模型以 400 拒絕 chat 工具與 `web_search_options` 的問題 - [PR #55310](https://github.com/BerriAI/litellm/pull/55310)
- 修正 `runwayml/kling_4` 定價為表列費率，因為 Runway 促銷已結束 - [PR #55355](https://github.com/BerriAI/litellm/pull/55355)
- 修正 `hosted_vllm` rerank 請求總是花費 $0 的問題 - [PR #55433](https://github.com/BerriAI/litellm/pull/55433)
- 修正 OpenRouter 僅影像模型在影像生成與影像編輯上回傳 404 的問題 - [PR #55627](https://github.com/BerriAI/litellm/pull/55627)
- 修正 `github_copilot` token 限制回報 200k，而 Copilot 接受約 1M 的問題 - [PR #55765](https://github.com/BerriAI/litellm/pull/55765)
- 修正重播帶黏連 JSON 引數的 Ollama 工具呼叫以 500 或 400 失敗的問題 - [PR #55781](https://github.com/BerriAI/litellm/pull/55781)
- 修正 Perplexity 對空 `content` 助理訊息回傳 400 的問題 - [PR #55841](https://github.com/BerriAI/litellm/pull/55841)
- 修正 `databricks/system.ai.kimi-k3` 以 $0 追蹤的問題，方式為加入其價格 - [PR #55861](https://github.com/BerriAI/litellm/pull/55861)
- 修正對 `aiohttp_openai/` 模型的非同步 `stream: true` 呼叫回傳 500 的問題，自 v1.57.2 起損壞 - [PR #55876](https://github.com/BerriAI/litellm/pull/55876)
- 修正 Mistral `model_length` 停止回傳 `finish_reason` `stop` 而非 `length` 的問題 - [PR #55998](https://github.com/BerriAI/litellm/pull/55998)
- 修正帶 token 價格的 DeepInfra rerank 請求記錄 $0 支出的問題 - [PR #56115](https://github.com/BerriAI/litellm/pull/56115)
- 修正 Baseten `GLM-5.4` 快取輸入價格為每 1M token $0.18 - [PR #56199](https://github.com/BerriAI/litellm/pull/56199)
- 修正 Moonshot Kimi K3 `tool_choice`，使具名與 `required` 選擇強制工具呼叫 - [PR #56335](https://github.com/BerriAI/litellm/pull/56335)
- 修正 GitHub 緩慢時 GitHub Copilot 共用登入使 worker 上每個請求停滯的問題，自 v1.110.0 起損壞 - [PR #56338](https://github.com/BerriAI/litellm/pull/56338)
- 修正 `/mistral` 直通在 chat completions 上捨棄用戶端 `metadata` 的問題 - [PR #56520](https://github.com/BerriAI/litellm/pull/56520)
- 修正託管 vLLM 每請求 `metrics` 未出現在最終串流 usage 區塊中的問題 - [PR #56535](https://github.com/BerriAI/litellm/pull/56535)
- 修正串流 Snowflake chat 模型回報估計 token 而非 Snowflake 回傳 usage 的問題 - [PR #56541](https://github.com/BerriAI/litellm/pull/56541)
- 修正已淘汰的 ai& DeepSeek V4 Pro 與 Qwen3.6 27B 模型未出現在 `/model/deprecations` 的問題 - [PR #56600](https://github.com/BerriAI/litellm/pull/56600)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 變更橋接 chat completions 上的 `background: true`，除非提供者即時串流它，否則拒絕 - [PR #54357](https://github.com/BerriAI/litellm/pull/54357)
- 變更已遮蔽工作階段上的 `previous_response_id` 後續請求回傳 400，而非捨棄先前回合 - [PR #54636](https://github.com/BerriAI/litellm/pull/54636)
- 變更橋接 `/v1/responses` 對沒有 `role` 的訊息回傳 400，而非將其視為使用者回合 - [PR #56421](https://github.com/BerriAI/litellm/pull/56421)
- 修正 `/v1/responses` 記錄捨棄 `function_call` 與 `function_call_output` 輸入項目的問題 - [PR #54253](https://github.com/BerriAI/litellm/pull/54253)
- 修正 Responses 與即時回合在舊版限制器上未因 TPM 被拒絕的問題 - [PR #55315](https://github.com/BerriAI/litellm/pull/55315)
- 修正 Claude 網路搜尋回合之後 `/v1/responses` 後續請求回傳 400 的問題 - [PR #55327](https://github.com/BerriAI/litellm/pull/55327)
- 修正 Responses WebSocket 回合未計費或未強制執行團隊 PTU 份額的問題 - [PR #55339](https://github.com/BerriAI/litellm/pull/55339)
- 修正帶額外主體欄位的橋接 `/v1/responses` 回傳 500 `got multiple values for keyword argument` 的問題 - [PR #55348](https://github.com/BerriAI/litellm/pull/55348)
- 修正路由至 Claude 時無呼叫 id 的 Codex 心跳回傳 400 的問題 - [PR #55369](https://github.com/BerriAI/litellm/pull/55369)
- 修正串流直通 `/v1/responses` 記錄的 null 呼叫 id 與 `stream`，自 v1.98.0 起損壞 - [PR #55468](https://github.com/BerriAI/litellm/pull/55468)
- 修正將帶 thought signature 的 Gemini 工具呼叫重播至 OpenAI、Azure 或 Bedrock Mantle 時回傳 400 的問題 - [PR #55725](https://github.com/BerriAI/litellm/pull/55725)
- 修正橋接至 chat 提供者的 `/v1/responses` 上 `usage.speed` 被捨棄的問題 - [PR #55767](https://github.com/BerriAI/litellm/pull/55767)
- 修正非串流 `/v1/responses` 上 `usage.cost` 為 null 的問題 - [PR #55845](https://github.com/BerriAI/litellm/pull/55845)
- 修正 Codex 在標準 GPT 項目上缺少 `web_search` 的問題，方式為停用 `use_responses_lite` - [PR #55913](https://github.com/BerriAI/litellm/pull/55913)
- 修正自訂 `openai/<id>` 模型的 Router 部署拒絕 `reasoning.effort` 的問題 - [PR #56048](https://github.com/BerriAI/litellm/pull/56048)
- 修正 `/v1/responses` 400 `invalid_encrypted_content`，方式為不帶加密 reasoning 重送一次 - [PR #56096](https://github.com/BerriAI/litellm/pull/56096)
- 修正 `mode: responses` 健康檢查忽略 `health_check_max_tokens` 的問題 - [PR #56384](https://github.com/BerriAI/litellm/pull/56384)

### Chat Completions {#chat-completions}

- 新增警告記錄：`drop_params: true` 捨棄不受支援的參數時發出 - [PR #55906](https://github.com/BerriAI/litellm/pull/55906)
- 變更扁平後端錯誤主體，轉送純 `error.message`、`error.param` 與後端自己的 `type` - [PR #55166](https://github.com/BerriAI/litellm/pull/55166)
- 變更 opencode 請求預設開啟 `drop_params`，而非回傳 400 - [PR #55912](https://github.com/BerriAI/litellm/pull/55912)
- 修正未知 chat 內容部分類型或類型錯誤的 completions `prompt` 回傳 500 的問題，現在回傳 400 - [PR #55003](https://github.com/BerriAI/litellm/pull/55003)
- 修正 vLLM 與 Azure 文字模型在帶 `response_format` 或 `tools` 的 `/v1/completions` 上回傳 500 的問題 - [PR #55158](https://github.com/BerriAI/litellm/pull/55158)
- 修正 chat 工具結果為純字串時嚴格 Responses 後端回傳 422 的問題 - [PR #55224](https://github.com/BerriAI/litellm/pull/55224)
- 修正請求主體中超過 64 位元的 JSON 整數被四捨五入的問題，使精確數字到達提供者 - [PR #55400](https://github.com/BerriAI/litellm/pull/55400)
- 修正非清單 `messages` 或 `input` 回傳 500 的問題，現在回傳指出欄位的 400 - [PR #56180](https://github.com/BerriAI/litellm/pull/56180)

### Anthropic Messages API {#anthropic-messages-api}

- 新增閘道為將 `model_info.mode` 設定為 `chat` 或 `completion` 的部署提供 `/v1/messages` - [PR #55457](https://github.com/BerriAI/litellm/pull/55457)
- 改善設定 `encrypted_content_affinity` 時的 `/v1/messages` 處理，不再將所有請求傳送至 Python - [PR #56233](https://github.com/BerriAI/litellm/pull/56233)
- 修正 Claude Code effort 被 thinking 預算封頂的問題，並使未指定 effort 的 adaptive thinking 使用 `high` - [PR #55707](https://github.com/BerriAI/litellm/pull/55707)
- 修正橋接 `/v1/messages` 對缺少或無效角色回傳 500 `'role'` 的問題，現在回傳 400 - [PR #56416](https://github.com/BerriAI/litellm/pull/56416)

### Realtime {#realtime}

- 新增 `/v1/realtime` 上的 `session.reasoning.effort` 作為 Gemini Live thinking 層級 - [PR #55869](https://github.com/BerriAI/litellm/pull/55869)
- 新增 `/v1/realtime` 上的 `elevenlabs/scribe_v3_live` 即時轉錄 - [PR #56030](https://github.com/BerriAI/litellm/pull/56030)

### 影像、音訊與 embeddings {#images-audio-and-embeddings}

- 修正 OpenAI 每字元語音支出忽略空白字元的問題 - [PR #53297](https://github.com/BerriAI/litellm/pull/53297)
- 修正 Gemini 與 Vertex 影像編輯以及 Bedrock 與 Azure AI FLUX 影像生成的 `b64_json` 回傳 400 的問題 - [PR #55855](https://github.com/BerriAI/litellm/pull/55855)

### 批次與檔案 {#batches-and-files}

- 新增 `model_info` 中的 `batch_enqueued_token_limit`，在呼叫者之間共用每個模型的一個批次 token 預算 - [PR #55618](https://github.com/BerriAI/litellm/pull/55618)
- 變更 `POST /v1/batches` 對另一把金鑰或團隊上傳的 `input_file_id` 回傳 403 - [PR #55617](https://github.com/BerriAI/litellm/pull/55617)
- 修正透過團隊核准的上傳的 Bedrock 檔案讀取失敗的問題 - [PR #55529](https://github.com/BerriAI/litellm/pull/55529)
- 修正 `track_unmanaged_batch_cost` 向檢查已完成未受管理批次的人計費而非其建立者的問題 - [PR #55632](https://github.com/BerriAI/litellm/pull/55632)
- 修正 `POST /openai/batches` 與 Azure 批次路由接受另一位呼叫者 `input_file_id` 的問題 - [PR #56047](https://github.com/BerriAI/litellm/pull/56047)
- 修正不傳送 `purpose` 的 Anthropic SDK 上傳至 `/anthropic/v1/files` 回傳 422 的問題 - [PR #56166](https://github.com/BerriAI/litellm/pull/56166)
- 修正 Azure 模型群組直通路由上批次輸入檔案擁有權檢查被略過的問題 - [PR #56296](https://github.com/BerriAI/litellm/pull/56296)

### 計算 token {#count-tokens}

- 修正 `/utils/token_counter` 對 `input_audio` 內容區塊回傳 400 的問題 - [PR #55862](https://github.com/BerriAI/litellm/pull/55862)
- 修正 xAI grok token 計數使用 OpenAI tokenizer 的問題 - [PR #56661](https://github.com/BerriAI/litellm/pull/56661)

## 管理端點 / UI {#management-endpoints--ui}

### Admin UI {#admin-ui}

- 新增 [BETA] Enable Moyai 管理設定以隱藏 Moyai - [PR #49976](https://github.com/BerriAI/litellm/pull/49976)
- 新增移除組織成員前的輸入確認 - [PR #54943](https://github.com/BerriAI/litellm/pull/54943)
- 新增搜尋框與提供者篩選至 LLM Credentials 分頁 - [PR #55002](https://github.com/BerriAI/litellm/pull/55002)
- 新增 Prompt Caching 分頁至 Usage 頁面，比較跨模型的快取命中率 - [PR #55251](https://github.com/BerriAI/litellm/pull/55251)
- 新增團隊頁面動作，為每位成員建立一把金鑰 - [PR #55328](https://github.com/BerriAI/litellm/pull/55328)
- 新增儀表板中的 Okta 代理程式身分註冊與編輯 - [PR #55556](https://github.com/BerriAI/litellm/pull/55556)、[PR #55557](https://github.com/BerriAI/litellm/pull/55557)、[PR #55558](https://github.com/BerriAI/litellm/pull/55558)
- 新增多選批次動作至團隊的金鑰表格 - [PR #55583](https://github.com/BerriAI/litellm/pull/55583)
- 新增 Bulk add members 按鈕至團隊 Members 分頁 - [PR #55612](https://github.com/BerriAI/litellm/pull/55612)
- 新增每模型 TPM 與 RPM 限制編輯器至金鑰建立與編輯表單 - [PR #56019](https://github.com/BerriAI/litellm/pull/56019)
- 新增升級後向 proxy admin 顯示的閘道 Wrapped 回顧 - [PR #56107](https://github.com/BerriAI/litellm/pull/56107)
- 新增所選時區至 Request Logs 篩選與時間戳 - [PR #56575](https://github.com/BerriAI/litellm/pull/56575)
- 改善模型表格填滿頁面高度並提供每頁 100 列 - [PR #53051](https://github.com/BerriAI/litellm/pull/53051)
- 變更 Budgets 頁面文字，說明預算適用於金鑰、客戶、組織、專案與標籤 - [PR #55772](https://github.com/BerriAI/litellm/pull/55772)
- 變更 Create Key 表單，將預算與速率限制欄位分組至可摺疊區段下 - [PR #55826](https://github.com/BerriAI/litellm/pull/55826)
- 變更 Budgets 頁面副標題，將預算描述為可重用範本 - [PR #56339](https://github.com/BerriAI/litellm/pull/56339)
- 變更 LiteLLM Wrapped 從 Home 開啟，附更多洞察與 LinkedIn 及 X 分享 - [PR #56352](https://github.com/BerriAI/litellm/pull/56352)
- 變更 Usage 提示快取警示，連結至快取開關並標記較少模型 - [PR #56356](https://github.com/BerriAI/litellm/pull/56356)
- 修正工作階段分組列的支出記錄 Cost 排序使用工作階段總計 - [PR #55232](https://github.com/BerriAI/litellm/pull/55232)
- 修正呼叫者離開後 Logs 查詢仍執行，以及 Prisma 讀取逾時出現空白 500 的問題 - [PR #55366](https://github.com/BerriAI/litellm/pull/55366)
- 修正多 worker proxy 上新建立的 auto router 未重新載入就不顯示在清單中的問題 - [PR #55664](https://github.com/BerriAI/litellm/pull/55664)
- 修正預算視窗提示說每週視窗在週日而非週一重置的問題 - [PR #55878](https://github.com/BerriAI/litellm/pull/55878)
- 修正模型設定自訂定價時 Test Connect 以驗證錯誤失敗的問題 - [PR #55887](https://github.com/BerriAI/litellm/pull/55887)
- 修正元件化部署上 `GET /wrapped/summary` 回傳 404 的問題 - [PR #56436](https://github.com/BerriAI/litellm/pull/56436)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 新增 Okta on-behalf-of 權杖的已驗證 actor chain 歸因，以及拒絕格式錯誤的 actor claim - [PR #53449](https://github.com/BerriAI/litellm/pull/53449)、[PR #53610](https://github.com/BerriAI/litellm/pull/53610)、[PR #53611](https://github.com/BerriAI/litellm/pull/53611)、[PR #53612](https://github.com/BerriAI/litellm/pull/53612)、[PR #56439](https://github.com/BerriAI/litellm/pull/56439)
- 新增 `authorize_jwt` 中的每次呼叫 audience 覆寫，供每伺服器 MCP audience 使用 - [PR #55146](https://github.com/BerriAI/litellm/pull/55146)
- 新增 Terraform `litellm_team` 資源的 `budget_limits` 支援 - [PR #55240](https://github.com/BerriAI/litellm/pull/55240)
- 新增 `/team/key/bulk_generate`，為每位團隊成員建立一把金鑰 - [PR #55272](https://github.com/BerriAI/litellm/pull/55272)
- 新增環境變數以自訂邀請、金鑰建立與金鑰輪替電子郵件的文字 - [PR #55811](https://github.com/BerriAI/litellm/pull/55811)
- 新增具有 `soft_budget` 的標籤與模型存取群組的 `soft_budget_crossed` 警示 - [PR #56063](https://github.com/BerriAI/litellm/pull/56063)
- 新增透過閘道登入登入，附團隊選擇器與短效 DPoP 綁定認證 - [PR #56258](https://github.com/BerriAI/litellm/pull/56258)
- 新增 `user_role` 至閘道登入 `/token` 回應 - [PR #56347](https://github.com/BerriAI/litellm/pull/56347)
- 變更在 `enforce_team_based_model_access` 下，僅有未知團隊的無模型 JWT 請求回傳 403 - [PR #54929](https://github.com/BerriAI/litellm/pull/54929)
- 變更 `/fal_ai` 直通，要求金鑰或團隊上有 `allowed_passthrough_routes` - [PR #56050](https://github.com/BerriAI/litellm/pull/56050)
- 變更 `/user/update`、`/user/bulk_update` 與 `/customer/new` 上的 `model_max_budget`，要求企業授權 - [PR #56058](https://github.com/BerriAI/litellm/pull/56058)
- 修正 `/organization/member_delete` 使被移除使用者留在組織團隊中且金鑰仍可用的問題 - [PR #49904](https://github.com/BerriAI/litellm/pull/49904)
- 修正 IdP JWKS 端點回應 5xx 或 429 時 JWT 請求回傳 401 的問題，方式為提供過期金鑰 - [PR #52975](https://github.com/BerriAI/litellm/pull/52975)
- 修正金鑰更新與重新產生捨棄 `upperbound_key_generate_params` 限制的問題 - [PR #53369](https://github.com/BerriAI/litellm/pull/53369)
- 修正團隊成員金鑰在 `/key/generate` 上忽略較短的所請求 `duration` 的問題 - [PR #54925](https://github.com/BerriAI/litellm/pull/54925)
- 修正 Entra SCIM 使用者查詢在 409 上迴圈，且不受支援的篩選回傳每位使用者的問題 - [PR #55006](https://github.com/BerriAI/litellm/pull/55006)
- 修正透過 SCIM 的 IdP 群組推送後，團隊未出現在名冊成員使用者記錄中的問題 - [PR #55109](https://github.com/BerriAI/litellm/pull/55109)
- 修正帶 `custom_auth` 且無別名或使用者 id 時每個請求後進行 Postgres 金鑰查詢的問題，自 v1.92.0 起損壞 - [PR #55235](https://github.com/BerriAI/litellm/pull/55235)
- 修正團隊具有每日活動路由權限時團隊成員金鑰呼叫回傳 500 的問題 - [PR #55243](https://github.com/BerriAI/litellm/pull/55243)
- 修正密碼登入與自訂 UI SSO 處理常式上的 CLI 與 Claude Code 閘道登入 - [PR #55334](https://github.com/BerriAI/litellm/pull/55334)
- 修正批次建立的使用者取得永不重置的預設團隊預算而非團隊成員預算的問題 - [PR #55337](https://github.com/BerriAI/litellm/pull/55337)
- 修正一個失敗的預算警示目的地阻擋或延遲傳遞至其他目的地的問題 - [PR #55641](https://github.com/BerriAI/litellm/pull/55641)
- 修正 `/organization/update` 與 `/project/update` 上的 `budget_id` 變更，並使 `/tag/update` 為部分更新 - [PR #55830](https://github.com/BerriAI/litellm/pull/55830)
- 修正輸出開始後用戶端離開未計費串流時出現假 `budget_exceeded` 的問題 - [PR #55871](https://github.com/BerriAI/litellm/pull/55871)
- 修正 `/team/key/bulk_update` 未套用 `/key/update` 的每金鑰權限檢查的問題 - [PR #55882](https://github.com/BerriAI/litellm/pull/55882)
- 修正資料庫停機時 `fail_closed_budget_enforcement` 仍以快取支出准入呼叫的問題 - [PR #55883](https://github.com/BerriAI/litellm/pull/55883)
- 修正 `/user/update` 重送 `internal_user` 角色時重置自訂預算的問題 - [PR #55884](https://github.com/BerriAI/litellm/pull/55884)
- 修正團隊成員預算為 0 或 null 時，具暫時預算增加的成員不受上限限制的問題 - [PR #55938](https://github.com/BerriAI/litellm/pull/55938)
- 修正快取的 master key 將一位最終使用者的預算與速率限制帶給後續最終使用者的問題 - [PR #56015](https://github.com/BerriAI/litellm/pull/56015)
- 修正金鑰產生接受 `required_params` 所列欄位的 null 值的問題 - [PR #56046](https://github.com/BerriAI/litellm/pull/56046)
- 修正排程預算重置在並行編輯後以過期預算清除支出的問題 - [PR #56059](https://github.com/BerriAI/litellm/pull/56059)
- 修正組織、標籤與專案上的 `model_max_budget` 被儲存但未強制執行的問題 - [PR #56069](https://github.com/BerriAI/litellm/pull/56069)
- 修正金鑰 `end_user_budget_id` 上的客戶在該預算視窗關閉時永不重置的問題 - [PR #56074](https://github.com/BerriAI/litellm/pull/56074)
- 修正 `/project/update` 預算編輯改變共用同一預算列的其他專案預算的問題 - [PR #56075](https://github.com/BerriAI/litellm/pull/56075)
- 修正預算警示遺漏硬性拒絕、僅電子郵件設定、過期金鑰支出與軟預算擁有者的問題 - [PR #56113](https://github.com/BerriAI/litellm/pull/56113)
- 修正 `oidc_userinfo_enabled` 未將 UserInfo claim 加入已驗證 JWT，導致團隊對應回傳 403 的問題 - [PR #56162](https://github.com/BerriAI/litellm/pull/56162)
- 修正首次 Admin UI 登入前以 master key 呼叫 `/invitation/new` 失敗的問題 - [PR #56238](https://github.com/BerriAI/litellm/pull/56238)
- 修正非管理員在金鑰 `metadata` 內與 `/key/regenerate` 上設定 `throttle_on_budget_exceeded` 的問題 - [PR #56304](https://github.com/BerriAI/litellm/pull/56304)
- 修正最終使用者預設最大預算未在 master key 請求上保留的問題 - [PR #56314](https://github.com/BerriAI/litellm/pull/56314)
- 修正金鑰的預設最終使用者預算層級關閉並重置該金鑰之外的客戶的問題 - [PR #56328](https://github.com/BerriAI/litellm/pull/56328)
- 修正負載平衡器在閘道前方終止 TLS 時金鑰綁定認證回傳 401 的問題 - [PR #56378](https://github.com/BerriAI/litellm/pull/56378)
- 修正 `baggage` 對應標籤時 `reject_clientside_metadata_tags` 未拒絕 JSON 字串 `metadata.tags` 的問題 - [PR #57623](https://github.com/BerriAI/litellm/pull/57623)

### Lens {#lens}

- 新增儀表板中供使用者與管理員使用的 Lens 隱私控制 - [PR #56062](https://github.com/BerriAI/litellm/pull/56062)、[PR #56084](https://github.com/BerriAI/litellm/pull/56084)
- 新增 Lens 作為 MCP 閘道中的內建 MCP 伺服器 - [PR #56100](https://github.com/BerriAI/litellm/pull/56100)
- 改善 Lens，匯出遙測前在驗證快取中快取使用者隱私決策 - [PR #56401](https://github.com/BerriAI/litellm/pull/56401)
- 改善 Lens，重試停滯的連線並保留所選頁面、受眾、日期與追蹤 - [PR #56482](https://github.com/BerriAI/litellm/pull/56482)
- 修正 Lens 對金鑰或團隊關閉時原生 OTLP 仍透過閘道到達 Lens 的問題 - [PR #56054](https://github.com/BerriAI/litellm/pull/56054)
- 修正 Redis 緩慢期間 Lens 隱私備援，以及排除清單中含 `/` 的使用者 ID - [PR #56559](https://github.com/BerriAI/litellm/pull/56559)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 新增影像附件至防護欄 Test Playground - [PR #55585](https://github.com/BerriAI/litellm/pull/55585)
- 修正 Presidio 略過 `/v1/chat/completions` 與 `/v1/messages` 上請求歷史工具呼叫引數中 PII 的問題 - [PR #55332](https://github.com/BerriAI/litellm/pull/55332)
- 修正使用 Azure 文字審核或 LLM Guard 時串流 chat 區塊出現 `JSONDecodeError` 的問題，自 v1.81.9 起損壞 - [PR #55695](https://github.com/BerriAI/litellm/pull/55695)
- 修正防護欄略過串流 `/a2a/{agent}` 回覆與 A2A 1.0 文字部分的問題 - [PR #55722](https://github.com/BerriAI/litellm/pull/55722)
- 修正 auto mode 分類器捨棄先前使用者核准的問題，並新增分類器提示與逐字稿設定 - [PR #55757](https://github.com/BerriAI/litellm/pull/55757)
- 修正防護欄與 `otel` 回呼一同執行時 `/v1/ocr` 回傳 500 的問題，自 v1.102.0 起損壞 - [PR #55870](https://github.com/BerriAI/litellm/pull/55870)
- 修正 `category_thresholds` 對已標記類別沒有閾值時 Lakera 標記的提示到達模型的問題 - [PR #56108](https://github.com/BerriAI/litellm/pull/56108)
- 修正 `tool_permission` 拒絕重建 Anthropic 串流並遺失 id、usage 與 `mcp_tool_use` 區塊的問題 - [PR #56133](https://github.com/BerriAI/litellm/pull/56133)

### 記錄與可觀測性 {#logging-and-observability}

- 新增已委派代理程式呼叫的已驗證 `agent_actor_chain` 至支出記錄 - [PR #53450](https://github.com/BerriAI/litellm/pull/53450)
- 變更 Datadog 延遲指標為分布，並捨棄空的 `HOSTNAME` 標籤 - [PR #39494](https://github.com/BerriAI/litellm/pull/39494)
- 變更 Datadog `litellm.request.total_latency`，包含驗證與呼叫前 hook 時間 - [PR #55223](https://github.com/BerriAI/litellm/pull/55223)
- 修正單一字串 `callbacks`、`success_callback` 與 `failure_callback` 設定載入錯誤的問題 - [PR #45599](https://github.com/BerriAI/litellm/pull/45599)
- 修正 `JSON_LOGS=true` 時 traceback 以純文字列印，以及每個請求都記錄 token 計數錯誤的問題 - [PR #54603](https://github.com/BerriAI/litellm/pull/54603)
- 修正 `routing_decision.*` Prometheus 標籤讀取為 `None`，且失敗計數器忽略自訂標籤的問題 - [PR #54604](https://github.com/BerriAI/litellm/pull/54604)
- 修正被拒絕的 `/v1/decisions`、`/v1/systemone` 與 `/v1/responses` 呼叫記錄佔位或空白輸入的問題 - [PR #54904](https://github.com/BerriAI/litellm/pull/54904)
- 修正 `litellm_overhead_with_guardrails_latency_metric` 重複計算呼叫前防護欄時間的問題 - [PR #55225](https://github.com/BerriAI/litellm/pull/55225)
- 修正另一個 worker 持有執行鎖時出現虛假的效能警示提早結束警告的問題 - [PR #55370](https://github.com/BerriAI/litellm/pull/55370)
- 修正 Langfuse OTel v2 根 observation 儘管有遮蔽與 `mask_input` 仍記錄原始提示與回覆的問題，自 v1.101.0 起損壞 - [PR #55716](https://github.com/BerriAI/litellm/pull/55716)
- 修正 OTel v2 span 上的金鑰身分忽略 `redact_user_api_key_info: true` 的問題 - [PR #55724](https://github.com/BerriAI/litellm/pull/55724)
- 修正 Langfuse 將請求根與路由 span 計為 generation 而非 span 的問題 - [PR #55726](https://github.com/BerriAI/litellm/pull/55726)
- 修正 `litellm_dynamic_limiter_borrowed_tokens` 略過剛結算請求的問題 - [PR #55846](https://github.com/BerriAI/litellm/pull/55846)
- 修正 OTel 指標讀取器忽略 `OTEL_METRIC_EXPORT_INTERVAL` 的問題 - [PR #55868](https://github.com/BerriAI/litellm/pull/55868)
- 修正前綴雜湊與已記錄提示 token 計數不一致時支出記錄遺失的問題 - [PR #55877](https://github.com/BerriAI/litellm/pull/55877)
- 修正以提早 429 速率限制的金鑰的失敗回呼缺少自訂請求標頭的問題，自 v1.108.11 起損壞 - [PR #56009](https://github.com/BerriAI/litellm/pull/56009)
- 修正 router 中繼資料缺失時支出記錄中空的 `model_group` 與 `model_id` - [PR #56055](https://github.com/BerriAI/litellm/pull/56055)
- 修正訊息遮蔽將 decisions 與擷取回應變成回呼無法讀取的 dict 的問題 - [PR #56152](https://github.com/BerriAI/litellm/pull/56152)
- 修正 interaction 輪詢、刪除、取消與影片內容下載的假回呼失敗錯誤 - [PR #56154](https://github.com/BerriAI/litellm/pull/56154)
- 修正 `LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS=false` 時每請求匯出孤兒 OTel 追蹤的問題 - [PR #56239](https://github.com/BerriAI/litellm/pull/56239)
- 修正速率限制金鑰的 429 失敗回呼遺失呼叫者 `x-litellm-trace-id` 的問題，自 v1.111.0 起損壞 - [PR #56285](https://github.com/BerriAI/litellm/pull/56285)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 新增 `gmi/tencent/hy4-flash` 定價，並修正 Bedrock GovCloud Llama 3 `max_input_tokens` - [PR #55247](https://github.com/BerriAI/litellm/pull/55247)
- 新增將已記錄支出與 OpenAI、Bedrock、Azure 及 Vertex AI 提供者帳單對帳的功能 - [PR #55259](https://github.com/BerriAI/litellm/pull/55259)
- 新增缺失的 Mistral、Perplexity 與 Jina 成本對應列，並更正 Fireworks、NIM、Azure 與 Together 值 - [PR #55279](https://github.com/BerriAI/litellm/pull/55279)
- 新增 `scheduled_pricing`，使成本對應價格在設定日期切換而無需重新載入 - [PR #55376](https://github.com/BerriAI/litellm/pull/55376)
- 新增 Gemini 4 Live、Mistral 與 Nebius GLM-5.4 定價，並更正 Fireworks 與 Together 價格 - [PR #55779](https://github.com/BerriAI/litellm/pull/55779)
- 新增 `scx-ai/GLM-5.4` 與 Azure `grok-4-1-fast` Data Zone 價格，並更正 Azure 與 Mistral 模型資料 - [PR #55875](https://github.com/BerriAI/litellm/pull/55875)
- 新增 2026 年 12 月 23 日淘汰日期至 `chatgpt/gpt-5.6-sol` 與 `chatgpt/gpt-5.6-terra` - [PR #56033](https://github.com/BerriAI/litellm/pull/56033) {/* keep-model-ids */}
- 新增 13 個模型的 Databricks priority 費率，以及 Grok 促銷與長上下文定價 - [PR #56078](https://github.com/BerriAI/litellm/pull/56078)
- 新增 2026-12-18 淘汰日期至 `github_copilot/mai-code-1.1-flash` - [PR #56079](https://github.com/BerriAI/litellm/pull/56079)
- 新增透過 `/fal_ai` 直通計費的另外 43 個 fal 3D 端點定價 - [PR #56091](https://github.com/BerriAI/litellm/pull/56091)
- 新增 4K 費率至 `runwayml/kling_4`，使 4K 生成不再以 720p 費率計費 - [PR #56286](https://github.com/BerriAI/litellm/pull/56286)
- 新增 `price_subscriptions_at_api_rates`，以 API 費率而非 $0 顯示訂閱流量支出 - [PR #56313](https://github.com/BerriAI/litellm/pull/56313)
- 新增 `fal-ai/rife/exr` 定價、Realtime 視覺旗標與 Azure Government 淘汰日期 - [PR #56346](https://github.com/BerriAI/litellm/pull/56346)
- 新增 `together_ai/reflection/Beam-1.0-501B-A23B` 的 2026-12-18 淘汰日期 - [PR #56375](https://github.com/BerriAI/litellm/pull/56375)
- 新增三個 Fal 端點定價，使 `/fal_ai` 停止以 400 拒絕它們 - [PR #56376](https://github.com/BerriAI/litellm/pull/56376)
- 改善重試支出傳遞的追趕，方式為分批套用它們 - [PR #56057](https://github.com/BerriAI/litellm/pull/56057)
- 變更 `gpt-5.6-sol` 定價為 OpenAI 一般價格，因為促銷已結束 - [PR #55425](https://github.com/BerriAI/litellm/pull/55425)
- 變更 Databricks Gemini 4 Argon、Carbon 與 GPT-5.6 Sol 為促銷後價格，並為 Gemini 4 Neon 定價 - [PR #55622](https://github.com/BerriAI/litellm/pull/55622)
- 變更 Perplexity Gemini 4 Agent API 價格，從已到期的入門費率改為現行費率 - [PR #56064](https://github.com/BerriAI/litellm/pull/56064)
- 變更 `gpt-sol-latest` 與 `gpt-astra-latest`，使其解析為 GPT-6.2 並以其費率計費 - [PR #56158](https://github.com/BerriAI/litellm/pull/56158)
- 變更 `scheduled_pricing`，拒絕沒有時間的裸日期 `effective_at` - [PR #56321](https://github.com/BerriAI/litellm/pull/56321)
- 修正僅覆寫服務層級價格的部署將其省略的費率以 $0 計費的問題 - [PR #54476](https://github.com/BerriAI/litellm/pull/54476)
- 修正 Databricks priority 影像費率，並更新許多提供者的模型價格與限制 - [PR #54742](https://github.com/BerriAI/litellm/pull/54742)
- 修正 Responses 服務的 chat 上 `web_search_options` 搜尋僅計費最後一次呼叫的問題 - [PR #55304](https://github.com/BerriAI/litellm/pull/55304)
- 修正錯誤宣稱未定價快取 token 花費 $0 的啟動警告 - [PR #55305](https://github.com/BerriAI/litellm/pull/55305)
- 修正排除 `model_map_information` 且 `use_spend_logs_ledger` 為 false 時支出未記錄的問題 - [PR #55313](https://github.com/BerriAI/litellm/pull/55313)
- 修正用戶端中斷連線時被阻擋的串流未計費或以 $0 計費的問題，自 v1.113.0-rc.1 起損壞 - [PR #55346](https://github.com/BerriAI/litellm/pull/55346)
- 修正成本對應部署上取消或逾時請求的 $0 成本 - [PR #55429](https://github.com/BerriAI/litellm/pull/55429)
- 修正 `standard_logging_payload_excluded_fields` 排除 `metadata` 時 `KeyError: 'metadata'` 捨棄支出列的問題 - [PR #55496](https://github.com/BerriAI/litellm/pull/55496)
- 修正 256k 等未宣告閾值的自訂費率未計費且在 chat completions 上造成 400 的問題 - [PR #55592](https://github.com/BerriAI/litellm/pull/55592)
- 修正一個繁忙團隊的鎖使整批逾時時支出寫入重試積壓成長的問題，自 v1.111.0 起損壞 - [PR #55601](https://github.com/BerriAI/litellm/pull/55601)
- 修正過期的成本對應價格，新增 Baseten GLM-5.4 與 Perplexity Agent 列上的 `supports_web_search` - [PR #55690](https://github.com/BerriAI/litellm/pull/55690)
- 修正 SDK 串流呼叫在串流結束後回報 `response_cost` 為 0.0 的問題 - [PR #55723](https://github.com/BerriAI/litellm/pull/55723)
- 修正 `standard_logging_payload_excluded_fields` 排除 `metadata` 時每模型預算未計費的問題 - [PR #55764](https://github.com/BerriAI/litellm/pull/55764)
- 修正狀態輪詢共用同一 `request_id` 時影片建立支出列被捨棄的問題 - [PR #55773](https://github.com/BerriAI/litellm/pull/55773)
- 修正 Bedrock Nova 提示快取寫入以輸入費率而非 $0 計費的問題 - [PR #55800](https://github.com/BerriAI/litellm/pull/55800)
- 修正其 `model_info` 指出另一個提供者的部署記錄 $0 支出的問題，自 v1.110.0 起損壞 - [PR #55805](https://github.com/BerriAI/litellm/pull/55805)
- 修正 `github_copilot/gemini-4-argon` 以已結束的促銷價格計費，並新增 `nvidia_nim` inkling-2-small - [PR #55829](https://github.com/BerriAI/litellm/pull/55829)
- 修正快取列在更新期間被逐出時使用者、最終使用者與標籤支出遺失的問題 - [PR #55952](https://github.com/BerriAI/litellm/pull/55952)
- 修正 Bedrock `gpt-5.6-sol` 列在促銷結束後仍以促銷費率計費的問題 - [PR #55974](https://github.com/BerriAI/litellm/pull/55974)
- 修正受管理批次成本事件缺少金鑰的專案，使專案支出保持 0 的問題 - [PR #56044](https://github.com/BerriAI/litellm/pull/56044)
- 修正程式碼解譯器請求僅回報一個模型回合而非所有回合的 token 與成本的問題 - [PR #56117](https://github.com/BerriAI/litellm/pull/56117)
- 修正 Databricks Grok 定價，在促銷於 2027 年 1 月 31 日結束時改為一般費率 - [PR #56160](https://github.com/BerriAI/litellm/pull/56160)
- 修正影片生成計費忽略 `litellm_params` 中設定的自訂 `output_cost_per_second` 的問題 - [PR #56253](https://github.com/BerriAI/litellm/pull/56253)
- 修正金鑰更換擁有者後 User Usage 匯出將歷史支出移至新金鑰擁有者的問題 - [PR #56310](https://github.com/BerriAI/litellm/pull/56310)
- 修正 `completion_cost` 忽略上游 proxy 成本與快取命中的問題，現在與支出記錄一致 - [PR #56379](https://github.com/BerriAI/litellm/pull/56379)
- 修正排程目錄價格層級在層級生效時覆寫已註冊固定費率的問題 - [PR #56688](https://github.com/BerriAI/litellm/pull/56688)

## MCP 閘道 {#mcp-gateway}

- 新增從呼叫者已授予設定檔解析每伺服器 MCP 認證 - [PR #54833](https://github.com/BerriAI/litellm/pull/54833)
- 新增上游 MCP HTTP 請求上的 `traceparent` 傳播，使伺服器 span 加入用戶端追蹤 - [PR #55350](https://github.com/BerriAI/litellm/pull/55350)
- 新增選用的 `forward_client_meta`，將用戶端 `params._meta` 傳遞至上游 MCP 伺服器 - [PR #55741](https://github.com/BerriAI/litellm/pull/55741)
- 新增選用的 rerank 模型重新排序 `mcp_tool_search` 結果 - [PR #55799](https://github.com/BerriAI/litellm/pull/55799)
- 變更內建 LiteAdmin MCP 伺服器，以呼叫者的 LiteLLM 認證授權工具 - [PR #55591](https://github.com/BerriAI/litellm/pull/55591)
- 變更 `x-mcp-debug-outbound-url`，僅顯示上游 origin，不含路徑、查詢或認證 - [PR #56446](https://github.com/BerriAI/litellm/pull/56446)
- 修正提示與資源的 MCP OAuth 範圍拒絕說明遺失的問題 - [PR #55550](https://github.com/BerriAI/litellm/pull/55550)
- 修正 MCP `initialize` 沒有請求 ID 時誤導性的 `missing session id` 錯誤 - [PR #56114](https://github.com/BerriAI/litellm/pull/56114)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 新增 `workload_principal_id` 至 Okta 代理程式的代理程式身分綁定 - [PR #51238](https://github.com/BerriAI/litellm/pull/51238)
- 新增 JWT issuer 設定，以選用受管理代理程式的 Okta 代理程式身分 - [PR #53605](https://github.com/BerriAI/litellm/pull/53605)
- 新增 Okta 應用程式綁定至儀表板代理程式詳細檢視 - [PR #53606](https://github.com/BerriAI/litellm/pull/53606)、[PR #53607](https://github.com/BerriAI/litellm/pull/53607)、[PR #53609](https://github.com/BerriAI/litellm/pull/53609)、[PR #53613](https://github.com/BerriAI/litellm/pull/53613)、[PR #53615](https://github.com/BerriAI/litellm/pull/53615)
- 新增 Okta 應用程式身分綁定至代理程式建立、更新與回應模型 - [PR #55553](https://github.com/BerriAI/litellm/pull/55553)、[PR #55554](https://github.com/BerriAI/litellm/pull/55554)、[PR #55555](https://github.com/BerriAI/litellm/pull/55555)
- 新增選用的已驗證呼叫者權杖轉發至 `agentcore_caller_token_runtime_arns` 中的執行階段 - [PR #55595](https://github.com/BerriAI/litellm/pull/55595)
- 變更 `/v1beta/agents`，將請求欄位規則套用至 `litellm_params_template`，使 `api_base` 等欄位回傳 400 - [PR #56311](https://github.com/BerriAI/litellm/pull/56311)
- 修正一個無法讀取的資料庫代理程式列移除每個已載入代理程式的問題 - [PR #53448](https://github.com/BerriAI/litellm/pull/53448)
- 修正具有相同上下文 ID 的 custom-auth 使用者之間共用 AgentCore A2A 工作階段的問題 - [PR #55596](https://github.com/BerriAI/litellm/pull/55596)
- 修正具有自訂必要範圍的 Okta 代理程式 ID-JAG 權杖兌換失敗的問題 - [PR #57292](https://github.com/BerriAI/litellm/pull/57292)

### SDK {#sdk}

- 新增支援 `litellm.search()` 呼叫在 LiteLLM proxy 上註冊的搜尋工具 - [PR #55286](https://github.com/BerriAI/litellm/pull/55286)
- 修正帶 `fallbacks` 或 `model_list` 的 `completion()` 以 `requested_tool_choice` 400 失敗或回傳 `None` 的問題，自 v1.111.0-rc.1 起損壞 - [PR #55227](https://github.com/BerriAI/litellm/pull/55227)
- 修正開啟 `include_cost_in_streaming_usage` 時 SDK Messages 串流出現 `No module named 'orjson'` 的問題 - [PR #55405](https://github.com/BerriAI/litellm/pull/55405)
- 修正 `from litellm.router import Router` 匯入 `litellm.proxy` 的問題 - [PR #56188](https://github.com/BerriAI/litellm/pull/56188)
- 移除匯入時對 `httpx` 與 `APScheduler` 記錄器的強制記錄層級抑制 - [PR #28078](https://github.com/BerriAI/litellm/pull/28078)

### 其他 {#other}

- 新增全域設定，在回應中回傳上游模型名稱而非別名 - [PR #50150](https://github.com/BerriAI/litellm/pull/50150)
- 新增網路搜尋攔截中 `enabled_providers` 的 `*`，並使空清單預設為 Bedrock - [PR #55590](https://github.com/BerriAI/litellm/pull/55590)
- 修正逾時負載下健康請求出現 `Bad file descriptor` 500 `Connection error` 的問題，方式為要求 uvloop 0.23.0 - [PR #54887](https://github.com/BerriAI/litellm/pull/54887)
- 修正對非資料庫失敗的錯誤回傳 503 `no_db_connection` 的問題，自 v1.104.0 起損壞 - [PR #55238](https://github.com/BerriAI/litellm/pull/55238)
- 修正跨 worker 的分頁 `/v2/model/info` 中重複或缺失的部署，並新增 `sortBy=id` - [PR #55307](https://github.com/BerriAI/litellm/pull/55307)
- 修正 multipart 影像上傳至 `/v1/systemone` 回傳 500 的問題 - [PR #55352](https://github.com/BerriAI/litellm/pull/55352)
- 修正價格對應與 beta 標頭重新載入、排程、取消與狀態端點上的空白錯誤原因 - [PR #56111](https://github.com/BerriAI/litellm/pull/56111)
- 修正 decisions 回應回傳後端模型名稱而非所請求模型的問題 - [PR #56153](https://github.com/BerriAI/litellm/pull/56153)
- 修正預算警示重送的問題，方式為記錄傳遞並在重試時重用電子郵件 `Message-ID` - [PR #56341](https://github.com/BerriAI/litellm/pull/56341)
- 修正 `Retry-After` 與其他 HTTPException 標頭從 OpenAI 形狀錯誤中被捨棄的問題 - [PR #56395](https://github.com/BerriAI/litellm/pull/56395)
- 修正被攔截的 `web_search` 上 `allowed_domains` 與 `blocked_domains` 被忽略的問題 - [PR #56533](https://github.com/BerriAI/litellm/pull/56533)

## 效能 / 負載平衡 / 可靠性改善 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增 `stream_ttft_timeout`，限制到首個串流輸出的時間並觸發備援 - [PR #55735](https://github.com/BerriAI/litellm/pull/55735)
- 變更提供者 `latest` 別名，使其在驗證、支出與限制之前先解析為帶版本的設定模型 - [PR #55226](https://github.com/BerriAI/litellm/pull/55226)、[PR #55762](https://github.com/BerriAI/litellm/pull/55762)
- 變更具有相同名稱與標籤的重複 adaptive router 回傳 409，而非儲存隱藏列 - [PR #55412](https://github.com/BerriAI/litellm/pull/55412)
- 修正 least-busy 路由將 router、別名與萬用字元部署視為閒置的問題 - [PR #54171](https://github.com/BerriAI/litellm/pull/54171)
- 修正金鑰被拒絕的 OpenAI 即時部署從不在 router 中冷卻的問題 - [PR #54660](https://github.com/BerriAI/litellm/pull/54660)
- 修正延遲路由工作階段保持釘在已耗盡部署上而非移至備用部署的問題 - [PR #54998](https://github.com/BerriAI/litellm/pull/54998)
- 修正延遲路由跨 worker 少計成功請求與 token 的問題 - [PR #55015](https://github.com/BerriAI/litellm/pull/55015)
- 修正帶已計費 token 的失敗嘗試未計入部署 TPM 與 TPD 限制的問題 - [PR #55450](https://github.com/BerriAI/litellm/pull/55450)
- 修正 router 無法載入的 auto-router 設定被儲存，在 `/model/new` 上造成 500 的問題 - [PR #55573](https://github.com/BerriAI/litellm/pull/55573)
- 修正萬用字元路由使字面 `*` 加倍並比對超過模型名稱中換行的問題，自 v1.110.0-rc.2 起損壞 - [PR #55727](https://github.com/BerriAI/litellm/pull/55727)
- 修正使用 `model_group_alias` 的請求不會嘗試備援的問題 - [PR #55818](https://github.com/BerriAI/litellm/pull/55818)
- 修正以 `model_info.id` 進行的呼叫略過模型群組 TPM 與 RPM 限制的問題 - [PR #55853](https://github.com/BerriAI/litellm/pull/55853)
- 修正本機 TPM 限制觸及 dict 形式備援時回傳 HTTP 500 而非原始 429 的問題 - [PR #56031](https://github.com/BerriAI/litellm/pull/56031)
- 修正 router 因 chat framing token 而拒絕符合上下文視窗的 embeddings 的問題 - [PR #56183](https://github.com/BerriAI/litellm/pull/56183)

### 快取 {#caching}

- 改善 Rust 閘道，原生提供 `/v1/messages` 的 Redis 回應快取並遵循 `supported_call_types` - [PR #55434](https://github.com/BerriAI/litellm/pull/55434)、[PR #55440](https://github.com/BerriAI/litellm/pull/55440)、[PR #55441](https://github.com/BerriAI/litellm/pull/55441)、[PR #55442](https://github.com/BerriAI/litellm/pull/55442)
- 修正 Redis Cluster proxy 每個 worker 每 10 分鐘記錄 `Unclosed` 錯誤的問題，自 v1.106.0 起損壞 - [PR #56204](https://github.com/BerriAI/litellm/pull/56204)

### 部署 {#deployment}

- 新增 `lint_config --strict` 檢查，針對為 null 或引號文字的 `model_info` `supports_*` 旗標 - [PR #55361](https://github.com/BerriAI/litellm/pull/55361)
- 新增 `--reset_pipelined_requests`，在最後回應結束前請求到達時重置連線 - [PR #56367](https://github.com/BerriAI/litellm/pull/56367)
- 改善 proxy 啟動，方式為在 Docker 映像檔中預先編譯 Python 位元組碼 - [PR #57614](https://github.com/BerriAI/litellm/pull/57614)
- 變更 Rust 閘道，獨立執行時拒絕支出記錄保留設定 - [PR #55375](https://github.com/BerriAI/litellm/pull/55375)
- 修正啟動索引檢查在池化資料庫連線上留下 `lock_timeout` 與 `statement_timeout` 變更的問題 - [PR #55233](https://github.com/BerriAI/litellm/pull/55233)
- 修正 Host 重寫 proxy 後方 `/ui` 尾隨斜線重新導向使用上游 Host 標頭的問題 - [PR #55794](https://github.com/BerriAI/litellm/pull/55794)
- 修正 proxy 後方的 `lite` TLS 失敗，方式為對系統信任存放區驗證 - [PR #55817](https://github.com/BerriAI/litellm/pull/55817)
- 修正沒有暫存目錄的唯讀主機上帶 Prometheus 的 proxy 啟動當機 - [PR #56056](https://github.com/BerriAI/litellm/pull/56056)
- 修正重新生成的 worker 以過期權杖進行首次資料庫連線失敗的問題 - [PR #56094](https://github.com/BerriAI/litellm/pull/56094)

### 效能 {#performance}

- 改善代理程式用戶端 JWT 檢查，附未綁定用戶端的短負快取 - [PR #53451](https://github.com/BerriAI/litellm/pull/53451)
- 改善 Usage 使用者報告，以較小批次讀取支出，使長範圍能完成 - [PR #55010](https://github.com/BerriAI/litellm/pull/55010)
- 改善 `import litellm` 時間，方式為減少匯入期間的垃圾收集次數 - [PR #55108](https://github.com/BerriAI/litellm/pull/55108)
- 改善 `import litellm` 時間，方式為首次使用時才載入微調處理常式 - [PR #55210](https://github.com/BerriAI/litellm/pull/55210)
- 改善 `import litellm` 時間，方式為首次使用時才載入 Anthropic `/v1/messages` 程式碼 - [PR #55270](https://github.com/BerriAI/litellm/pull/55270)、[PR #55372](https://github.com/BerriAI/litellm/pull/55372)
- 改善閘道，原生提供 `store_prompts_in_spend_logs: false` 而非將請求傳送至 Python - [PR #55437](https://github.com/BerriAI/litellm/pull/55437)
- 改善閘道，接受 `return_response_headers` 設定而不將請求傳送至 Python - [PR #55439](https://github.com/BerriAI/litellm/pull/55439)
- 改善 `import litellm` 時間，方式為首次使用時才載入 Router - [PR #55537](https://github.com/BerriAI/litellm/pull/55537)
- 改善長提示延遲，方式為在背景支出記錄中計算前綴區塊雜湊 - [PR #55543](https://github.com/BerriAI/litellm/pull/55543)
- 改善 `import litellm` 時間，方式為首次使用時才載入 Files API 處理常式 - [PR #55611](https://github.com/BerriAI/litellm/pull/55611)
- 改善 `model_batch_enqueued_token_limit` 儲存，在沒有池化配置上升時略過完整表格讀取 - [PR #56032](https://github.com/BerriAI/litellm/pull/56032)
- 改善繁忙團隊上的重試支出傳遞，方式為分割批次且不將鎖逾時計為嘗試 - [PR #56232](https://github.com/BerriAI/litellm/pull/56232)
- 修正停用 token 計數時損壞長串流上的 worker 健康檢查停滯 - [PR #56224](https://github.com/BerriAI/litellm/pull/56224)
- 修正 proxy pod 因一次排空支出傳遞而耗盡 Postgres 連線的問題，自 v1.111.0 起損壞 - [PR #56511](https://github.com/BerriAI/litellm/pull/56511)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.113.0...v1.114.0
