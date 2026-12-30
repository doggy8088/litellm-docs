---
title: "LiteLLM v1.115.0 新增 Gateway Chat、artifacts 與每把金鑰的 IP 限制"
description: "新增持久化的 Gateway Chat、由閘道託管的 artifacts、Antigravity 支援、虛擬金鑰上的 Allowed IPs，以及感知身分的 proxy 登入。"
slug: "v1-115-0"
date: 2026-12-22T21:48:39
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

已在 [`v1.115.1`](/release_notes/v1.115.1/v1-115-1) 修正。使用 `pip install 'litellm[proxy]==1.115.1'` 升級。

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
docker.litellm.ai/berriai/litellm:1.115.0
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.115.0'
```

</TabItem>
</Tabs>

此版本發佈為 [`ghcr.io/berriai/litellm:v1.115.0`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub 版本](https://github.com/BerriAI/litellm/releases/tag/v1.115.0)與完整的[版本頁面](https://github.com/BerriAI/litellm/releases)。

本說明將 `v1.115.0` 與前一個穩定版 [`v1.114.0`](/release_notes/v1.114.0/v1-114-0) 比較，並省略 `v1.114.0` 已推出的變更。在 rc.1 之後加入發行線的變更列在[納入 v1.115.0-rc.1 切版之後的變更](#included-after-the-v11150-rc1-cut)。此版本新增八個資料庫遷移。`v1.115.0` 標籤指向 [`ef506e3`](https://github.com/BerriAI/litellm/commit/ef506e3adba5ac880e315514593d6fa479cfe146)。

:::danger 重大變更

自前一個穩定版 [`v1.114.0`](/release_notes/v1.114.0/v1-114-0) 以來，升級時需要採取行動的變更。

**支出對帳僅在設定 `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` 時執行。**未設定時，`GET /spend/capture_rate` 回傳 404，排程的 `spend_capture_rate_check` 工作會跳過執行，Usage 頁面會隱藏 Provider Cost Reconciliation。將環境變數設定為 `true` 並重新啟動 proxy，即可繼續使用。請參閱 [PR #59838](https://github.com/BerriAI/litellm/pull/59838)。

**提示詞快取警示僅在設定 `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true` 時執行。**未設定時，即使有 `general_settings.prompt_cache_alerts: true`，警示也不再觸發，Usage 頁面會隱藏 Prompt Caching 分頁與其分析。將環境變數設定為 `true` 並重新啟動 proxy，即可繼續使用。已儲存的內容不會被刪除，因此設定旗標後，您的設定與既有警示會回來。請參閱 [PR #59838](https://github.com/BerriAI/litellm/pull/59838)。

**MCP OAuth 登入僅在您將內部身分提供者加入允許清單時才能連到它。**LiteLLM 現在僅在內部位址的主機位於 `user_url_allowed_hosts` 時，才將 MCP OAuth 權杖與註冊請求傳送到該位址。在您加入之前，升級前已新增的 MCP 伺服器、會自動尋找登入 URL 的伺服器（包括以 `issuer` 設定的伺服器），以及 Admin UI 的 Authorize & Fetch Token 按鈕，登入都會失敗。升級前將您的身分提供者主機名稱加入 `general_settings.user_url_allowed_hosts`，例如 `user_url_allowed_hosts: ["idp.corp.internal"]`。`general_settings` 中的清單會取代 `litellm_settings` 中的整個清單，因此請一併複製您已在該處允許的任何主機。位於公開位址的身分提供者，例如 Okta、Entra ID 與 Auth0，不受影響。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**MCP OAuth 登入會自行查詢每個主機名稱。**若您的閘道僅透過 HTTP proxy 連到網際網路，MCP OAuth 登入會以 503 失敗，即使是 Okta、Entra ID 或 Auth0 也一樣，允許清單也幫不上忙。設定 `general_settings.user_url_validation: false`，或對於使用用戶端認證的伺服器，在 `config.yaml` 中設定其 `token_url`。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**出站 MCP 請求不再跟隨重新導向。**OAuth 權杖與註冊請求在任何重新導向時都會失敗，即使導向同一主機也一樣。OpenAPI 工具呼叫不再跟隨導向不同主機的重新導向，而 URL 重新導向到另一主機登入頁面的 MCP 伺服器現在不顯示任何工具。將伺服器的 `token_url`、`registration_url` 或基礎 URL 設定為最終 URL。登入期間的瀏覽器重新導向，例如您的 OAuth 回呼，不受影響。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**以 OpenAPI 為基礎的 MCP 工具僅在您核准時才呼叫內部位址。**當規格的 `servers` 欄位列出您未設定的內部位址時，將該位址設定為伺服器的基礎 URL，或將其主機加入 `user_url_allowed_hosts`。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**`general_settings.user_url_validation: false` 會還原上述 MCP 變更的舊行為。**它也會關閉 LiteLLM 對每個出站 URL 的位址檢查，因此請優先使用允許清單。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**自訂程式碼防護欄接收純值，而非 LiteLLM 的內部物件。**請求中繼資料現在僅包含文字、數字、清單與字典，先前為列舉的值是純字串。`request_data["metadata"]["user_api_key_auth"]` 不再傳入，因此 `metadata["user_api_key_auth"]` 會使請求以 500 失敗，`metadata.get("user_api_key_auth")` 回傳 `None`。串流 `/v1/messages` 請求上的工具呼叫是字典。從 `request_data["user_id"]`、`request_data["team_id"]` 或 `request_data["end_user_id"]` 讀取呼叫者（扁平的 `metadata["user_api_key_*"]` 金鑰仍可運作），並以字典存取方式讀取工具呼叫，例如 `tc["function"]["name"]`。若要像以前一樣傳入中繼資料，在防護欄上設定 `full_request_metadata: true`。即使有此設定，`user_api_key_auth` 仍不會傳入。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**自訂防護欄自身的成本不再在失敗的請求上計費。**記錄回呼僅看到已計費的防護欄成本。設定 `general_settings.bill_all_guardrail_entries_on_failure: true`，即可像以前一樣計費這些成本。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**金鑰設定適用於 `Content-Type` 與主體不符的請求。**例如標記為 `multipart/form-data` 的 JSON 主體，現在會經過金鑰的允許模型與其他金鑰設定，金鑰不允許的請求會回傳 401 或 403。請傳送與主體相符的 `Content-Type`。請參閱 [PR #59547](https://github.com/BerriAI/litellm/pull/59547)。

**修正 `POST /model/update` 丟棄已儲存的 `litellm_params`，例如防護欄、`policies` 與 `request_timeout`。**將 LiteLLM Terraform provider 與 proxy 一併升級，並停止對您想保留的模型參數傳送 `null`。請參閱 [PR #57412](https://github.com/BerriAI/litellm/pull/57412)。

**變更 `/v1/responses`，在先前無聲忽略 reasoning `mode` 與 `context` 的提供者上以 400 拒絕它們。**若 `/v1/responses` 呼叫將 reasoning `mode` 或 `context` 傳送給不支援它們的提供者，請設定 `drop_params`。請參閱 [PR #56415](https://github.com/BerriAI/litellm/pull/56415)。

**新增 `gpt-6.3-astra` 定價，`gpt-astra-latest` 現在指向它。**使用 Pro 模式或 `service_tier: "ultrafast"` 的呼叫在 GPT-6.3 Astra 上回傳 400。以名稱呼叫 `gpt-6.2-astra` 可保留舊版本。請參閱 [PR #58143](https://github.com/BerriAI/litellm/pull/58143)。

**變更 DeepInfra rerank 結果，依相關性分數排序並遵循 `top_n`。**讀取每個 DeepInfra rerank 結果的 `index`，因為結果現在依相關性分數排序。請參閱 [PR #57320](https://github.com/BerriAI/litellm/pull/57320)。

**新增由控制平面管理的全隊模型，它也會重設已漂移的全隊團隊預算。**將資料平面對全隊團隊預算的編輯移入全隊團隊定義，否則控制平面會覆寫它們。請參閱 [PR #55606](https://github.com/BerriAI/litellm/pull/55606)。

:::

若您從 `v1.114.0` 之前的版本升級，也請閱讀 [v1.114.0 重大變更](/release_notes/v1.114.0/v1-114-0)。

1.114 修補版本的兩個變更尚未進入 `v1.115.0`。它們是來自 [`v1.114.2`](/release_notes/v1.114.2/v1-114-2) 的 `scim_settings.attribute_mapping.userName` 設定，以及來自 [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) 在 `/v1/messages`、`generateContent` 與 Interactions 上的 FireRouter 回應標頭。兩者都在 [`v1.115.1`](/release_notes/v1.115.1/v1-115-1) 與 [`v1.116.0`](/release_notes/v1.116.0/v1-116-0) 中。{/* keep-version-note */}

## 重點摘要 {#key-highlights}

- **其他**：新增持久化的 Gateway Chat，附 `litellm.chat` SDK、AI SDK 端點與儀表板聊天 UI - [PR #57323](https://github.com/BerriAI/litellm/pull/57323)
- **MCP**：新增透過 MCP 工具發佈的閘道託管 artifacts，在管理員啟用前保持關閉 - [PR #57337](https://github.com/BerriAI/litellm/pull/57337)
- **其他提供者**：新增 Antigravity 支援，以雙重驗證透過 LiteLLM 轉送 Google 訂閱流量 - [PR #56092](https://github.com/BerriAI/litellm/pull/56092)
- **金鑰、團隊與驗證**：新增 Allowed IPs，將虛擬金鑰限制在特定網路 - [PR #57543](https://github.com/BerriAI/litellm/pull/57543)
- **金鑰、團隊與驗證**：新增感知身分的 proxy JWT 登入，涵蓋 proxy 與儀表板 - [PR #57340](https://github.com/BerriAI/litellm/pull/57340)
- **Admin UI**：新增控制平面上 `/ui/` 的 Admin UI，附選擇器，可從一次登入管理每個資料平面 - [PR #54072](https://github.com/BerriAI/litellm/pull/54072)、[PR #54073](https://github.com/BerriAI/litellm/pull/54073)
- **成本追蹤與定價**：修正用戶端在第一個串流區塊之前中斷連線時遺失支出列的問題 - [PR #56957](https://github.com/BerriAI/litellm/pull/56957)
- **AWS Bedrock**：修正 `model_id` ARN 或 `api_base` 位於另一區域時 Bedrock 的 400 與 403 錯誤，自 v1.112.0 起損壞 - [PR #56604](https://github.com/BerriAI/litellm/pull/56604)
- **路由與備援**：修正已設定的備援目標忽略 `_target_order`，因而重試同一部署的問題，自 v1.110.0 起損壞 - [PR #57401](https://github.com/BerriAI/litellm/pull/57401)

## 納入 v1.115.0-rc.1 切版之後的變更 {#included-after-the-v11150-rc1-cut}

- **MCP：**變更 OAuth 權杖與註冊請求，僅在加入允許清單時才能連到內部位址（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **MCP：**變更 OAuth 權杖與註冊請求，停止跟隨重新導向（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **MCP：**變更 OpenAPI 工具呼叫，停止跟隨導向另一主機的重新導向（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **防護欄：**變更自訂程式碼防護欄接收純值，且不再傳入 `user_api_key_auth`（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **成本追蹤與定價：**變更失敗的請求不計入自訂防護欄成本，除非開啟 `bill_all_guardrail_entries_on_failure`（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **金鑰、團隊與驗證：**修正金鑰設定未適用於 `Content-Type` 與主體不符的請求（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **其他：**修正以 UTF-16 傳送的 JSON 請求主體以 400 錯誤失敗（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **記錄與可觀測性：**修正欄位型別錯誤的支出記錄列被丟棄，該欄位現在留空（rc.2）- [PR #59547](https://github.com/BerriAI/litellm/pull/59547)
- **Vertex AI 與 Gemini：**變更 Gemini 請求處理，在模型名稱之前先從 `gemini_` 成本對應旗標讀取模型行為 - [PR #59507](https://github.com/BerriAI/litellm/pull/59507)
- **成本追蹤與定價：**變更支出對帳與提示詞快取警示保持關閉，除非其 `LITELLM_ENABLE_EXPERIMENTAL_*` 旗標開啟 - [PR #59838](https://github.com/BerriAI/litellm/pull/59838)

MCP、防護欄與請求變更也隨 [`v1.108.33`](/release_notes/v1.108.33/v1-108-33)、[`v1.112.9`](/release_notes/v1.112.9/v1-112-9)、[`v1.113.7`](/release_notes/v1.113.7/v1-113-7) 與 [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) 推出，最後兩個變更在 [`v1.114.2`](/release_notes/v1.114.2/v1-114-2) 中。{/* keep-version-note */}

## 新模型 / 已更新模型 {#new-models--updated-models}

### Amazon Bedrock {#amazon-bedrock}

- 新增 Bedrock 上 `global.openai.gpt-6.3-astra` 與 `us.openai.gpt-6.3-astra` 的成本對應列 - [PR #58146](https://github.com/BerriAI/litellm/pull/58146)
- 新增 2027-05-09 生命週期結束日期至 Bedrock Stability AI 成本對應列 - [PR #58196](https://github.com/BerriAI/litellm/pull/58196)
- 移除 Amazon Nova Canvas 影像轉譯器，因為 AWS 已於 2026 年 9 月 30 日淘汰該模型 - [PR #57634](https://github.com/BerriAI/litellm/pull/57634)
- 修正 Bedrock 與 Vertex Claude 上在 JSON 模式工具呼叫之前撰寫的文字被丟棄的問題 - [PR #48757](https://github.com/BerriAI/litellm/pull/48757)
- 修正 `model_id` ARN 或 `api_base` 位於另一區域時 Bedrock 的 400 與 403 錯誤，自 v1.112.0 起損壞 - [PR #56604](https://github.com/BerriAI/litellm/pull/56604)
- 修正 Responses API 請求在 `tool_choice` 中指定特定函式時 Bedrock 回傳 HTTP 400 的問題 - [PR #56697](https://github.com/BerriAI/litellm/pull/56697)
- 修正 Bedrock 部署在選擇上游端點時忽略其自身的 tools-with-reasoning 設定的問題 - [PR #56961](https://github.com/BerriAI/litellm/pull/56961)
- 修正 Bedrock Converse 上的 Amazon Ergo 對 `temperature`、`top_p` 與 `stop` 回傳 400 的問題 - [PR #57002](https://github.com/BerriAI/litellm/pull/57002)
- 修正 Bedrock 音訊轉錄忽略 `api_key` 與 `AWS_BEARER_TOKEN_BEDROCK` 的問題 - [PR #57516](https://github.com/BerriAI/litellm/pull/57516)
- 修正 `x-pass-` 標頭含有非 ASCII 字元時 Bedrock 直通回傳 500 的問題，自 v1.111.0 起損壞 - [PR #57640](https://github.com/BerriAI/litellm/pull/57640)
- 修正託管的 `web_search` 從傳送至 Bedrock runtime 的 `/v1/responses` 請求中被移除的問題 - [PR #58019](https://github.com/BerriAI/litellm/pull/58019)
- 修正 Bedrock 備援重試中已復原的 400 與 403 錯誤對回呼與標頭隱藏的問題 - [PR #58168](https://github.com/BerriAI/litellm/pull/58168)
- 修正 `/v1/messages` 上沒有 `thinking` 時，Converse Claude 的 `output_config.effort` 被丟棄的問題 - [PR #58221](https://github.com/BerriAI/litellm/pull/58221)

### Anthropic {#anthropic}

- 修正串流請求未在 `metadata.usage_object` 中記錄 `service_tier` 的問題 - [PR #56882](https://github.com/BerriAI/litellm/pull/56882)
- 修正 advisor token 以執行者模型的費率而非 advisor 模型的費率計費的問題 - [PR #57239](https://github.com/BerriAI/litellm/pull/57239)
- 修正 `/v1/messages` 配接器中已復原的 400 重試在記錄與標頭中不可見的問題 - [PR #58175](https://github.com/BerriAI/litellm/pull/58175)
- 修正 Bedrock Opus 4.1 上重播帶有未簽署 thinking 的工具回合時回傳 400 的問題，自 v1.112.0 起損壞 - [PR #58199](https://github.com/BerriAI/litellm/pull/58199)

### Azure {#azure}

- 修正過度編碼的 Azure 請求路徑略過批次輸入檔案擁有權檢查的問題 - [PR #56472](https://github.com/BerriAI/litellm/pull/56472)
- 修正全域 Azure API 金鑰在非聊天端點上覆寫每個部署的 Entra ID 認證的問題 - [PR #57927](https://github.com/BerriAI/litellm/pull/57927)

### Gemini 與 Vertex AI {#gemini-and-vertex-ai}

- 新增營運者列出的 `requester_metadata` 金鑰，作為 Vertex Claude 呼叫上的計費標籤 - [PR #57084](https://github.com/BerriAI/litellm/pull/57084)
- 新增 `vertex_ai/gemini-nano-banana-3` 與 `vertex_ai/gemini-robotics-er-2-streaming-preview` 的定價 - [PR #57189](https://github.com/BerriAI/litellm/pull/57189)
- 新增 `gemini/gemini-nano-banana-3` 的成本追蹤 - [PR #57205](https://github.com/BerriAI/litellm/pull/57205)
- 新增 `gemini/lyria-realtime-exp` 的關閉日期，並更新 3.1 Flash Image 替代模型 - [PR #57236](https://github.com/BerriAI/litellm/pull/57236)
- 修正遺失 thought signature 的已微調 Vertex Gemini 端點，以及 tuple 工具呼叫上的 400 - [PR #56671](https://github.com/BerriAI/litellm/pull/56671)
- 修正格式錯誤的空 Gemini 回覆在錯誤詳細資料中遺失結束原因與 `x-goog-request-id` 的問題 - [PR #56909](https://github.com/BerriAI/litellm/pull/56909)
- 修正擷取原始 Vertex 批次 id 時未記錄成本的問題 - [PR #56923](https://github.com/BerriAI/litellm/pull/56923)
- 修正 `retry_policy` 將 Gemini 影像拒絕與純文字回答作為新的計費呼叫重送的問題，自 v1.113.0-rc.1 起損壞 - [PR #57195](https://github.com/BerriAI/litellm/pull/57195)
- 修正當 Claude 列含有無法連到的影像時，帶有被拒絕行的 Vertex 批次上傳出現緩慢 500 的問題，自 v1.114.0 起損壞 - [PR #57702](https://github.com/BerriAI/litellm/pull/57702)
- 修正 Gemini 影像生成丟棄呼叫者 `labels` 與請求者中繼資料標籤的問題 - [PR #57737](https://github.com/BerriAI/litellm/pull/57737)
- 修正省略 `model` 的 Discovery Engine rank 請求記錄 $0 支出的問題 - [PR #57841](https://github.com/BerriAI/litellm/pull/57841)
- 修正 Gemini Embedding 2 拒絕 WebP、BMP、HEIC、HEIF 與 AVIF 影像的問題 - [PR #58111](https://github.com/BerriAI/litellm/pull/58111)
- 修正 Vertex AI 與 Gemini 重試中已復原的 4xx 提供者錯誤對回呼與標頭隱藏的問題 - [PR #58172](https://github.com/BerriAI/litellm/pull/58172)
- 修正較晚發生的 Google 直通串流失敗以 OpenAI 錯誤框架與 `[DONE]` 結束的問題 - [PR #58327](https://github.com/BerriAI/litellm/pull/58327)

### OpenAI {#openai}

- 新增 `gpt-6.3-astra` 定價，`gpt-astra-latest` 現在指向它 - [PR #58143](https://github.com/BerriAI/litellm/pull/58143)
- 修正重播先前回合的 thinking 區塊時 OpenAI 回傳 `invalid_encrypted_content` 400 的問題 - [PR #54095](https://github.com/BerriAI/litellm/pull/54095)
- 修正 OpenAI 與 Azure 的 Chat Completions 上將 `reasoning_effort` 設定為 `max` 時回傳 400 的問題 - [PR #57540](https://github.com/BerriAI/litellm/pull/57540)
- 修正 Responses bridge 上遺失與錯誤的已丟棄 `reasoning_effort` 警告，自 v1.111.0 起損壞 - [PR #57601](https://github.com/BerriAI/litellm/pull/57601)
- 修正 `partial_images` 未列為受支援的影像生成與編輯參數的問題 - [PR #57909](https://github.com/BerriAI/litellm/pull/57909)

### 其他提供者 {#other-providers}

- 新增 Antigravity 支援，以雙重驗證透過 LiteLLM 轉送 Google 訂閱流量 - [PR #56092](https://github.com/BerriAI/litellm/pull/56092)
- 新增 Fal `alibaba/happy-wan` 文字轉影片與影像轉影片模型的定價 - [PR #56866](https://github.com/BerriAI/litellm/pull/56866)
- 新增 Unity Gateway 上 Databricks `system.ai.amazon-ergo-1-0` 的定價 - [PR #56948](https://github.com/BerriAI/litellm/pull/56948)
- 新增 Meta `meta/muse-ember-1.1` 的成本追蹤 - [PR #57237](https://github.com/BerriAI/litellm/pull/57237)
- 新增 Fireworks GLM 5.3 Flex Spot router 至成本對應，使其不以 Standard 價格計費 - [PR #57407](https://github.com/BerriAI/litellm/pull/57407)
- 新增 Databricks GLM 5.4 與 Gemini 3.7 Flash 淘汰日期至成本對應 - [PR #57413](https://github.com/BerriAI/litellm/pull/57413)
- 新增 `nvidia_nim/thinkingmachines/inkling-2-mini` 至成本對應 - [PR #57437](https://github.com/BerriAI/litellm/pull/57437)
- 新增 OpenRouter 在 `/v1/audio/speech` 上對 `openrouter/` 模型的支援 - [PR #58238](https://github.com/BerriAI/litellm/pull/58238)
- 新增 `resetdata/deepseek/deepseek-v4.1-flash` 至成本對應，修正工具呼叫時的 `UnsupportedParamsError` - [PR #58309](https://github.com/BerriAI/litellm/pull/58309)
- 變更 DeepInfra rerank 結果，依相關性分數排序並遵循 `top_n` - [PR #57320](https://github.com/BerriAI/litellm/pull/57320)
- 修正 `encoding_format` 為 `float` 時 Perplexity 嵌入以 400 失敗的問題 - [PR #56889](https://github.com/BerriAI/litellm/pull/56889)
- 修正 Fireworks rerank 拒絕 `accounts/` 模型路徑的問題 - [PR #56892](https://github.com/BerriAI/litellm/pull/56892)
- 修正沒有 `api_base` 的 Hyperbolic 呼叫回傳 404 的問題，改為使用即時推論主機 - [PR #56894](https://github.com/BerriAI/litellm/pull/56894)
- 修正 Fireworks rerank 丟棄 `instruction` 而非將其作為 `task` 傳送的問題 - [PR #56900](https://github.com/BerriAI/litellm/pull/56900)
- 修正 Runway `gen4_image` 對 `1792x1024` 與 `1024x1792` 尺寸失敗的問題 - [PR #56901](https://github.com/BerriAI/litellm/pull/56901)
- 修正 Perplexity `base64_binary` 嵌入回傳解碼後的 float 而非封裝資料的問題 - [PR #56904](https://github.com/BerriAI/litellm/pull/56904)
- 修正 Groq 轉錄拒絕或丟棄 `timestamp_granularities` 的問題 - [PR #56907](https://github.com/BerriAI/litellm/pull/56907)
- 修正以 HTTP 200 回傳的 MiniMax TTS 錯誤浮現為 `No audio data` 500 的問題 - [PR #56913](https://github.com/BerriAI/litellm/pull/56913)
- 修正 Mistral 轉錄的清單與字典參數，包括 `speaker_references` 以 422 失敗的問題 - [PR #56930](https://github.com/BerriAI/litellm/pull/56930)
- 修正 Fireworks rerank 呼叫記錄為 $0 而非依回報的 token 定價的問題 - [PR #56992](https://github.com/BerriAI/litellm/pull/56992)
- 修正 Infinity 嵌入忽略 `dimensions` 並回傳完整尺寸向量的問題 - [PR #57060](https://github.com/BerriAI/litellm/pull/57060)
- 修正 `encoding_format` 為 `float` 時 Voyage 嵌入回傳 400 的問題 - [PR #57065](https://github.com/BerriAI/litellm/pull/57065)
- 修正 Runway 文字轉語音輪詢忽略自訂 `api_base` 並以 401 失敗的問題 - [PR #57224](https://github.com/BerriAI/litellm/pull/57224)
- 修正 RunwayML 影像輪詢忽略 `api_base` 並透過閘道以 401 失敗的問題 - [PR #57228](https://github.com/BerriAI/litellm/pull/57228)
- 修正 DeepSeek token 計數在其計數路由回應 400 時回傳 400 而非估計值的問題，自 v1.111.0 起損壞 - [PR #57414](https://github.com/BerriAI/litellm/pull/57414)
- 修正 Stability SD3.5 請求忽略所選模型並預設為 `sd3.5-large` 的問題 - [PR #57522](https://github.com/BerriAI/litellm/pull/57522)
- 修正 Recraft 影像編輯忽略 `strength`、`negative_prompt` 與 `style_id` 的問題 - [PR #57532](https://github.com/BerriAI/litellm/pull/57532)
- 修正影像生成時 `image_prompt` 未轉發至 Black Forest Labs 的問題 - [PR #57535](https://github.com/BerriAI/litellm/pull/57535)
- 修正 watsonx chat 拒絕 `max_completion_tokens` 與 `logit_bias` 的問題 - [PR #57537](https://github.com/BerriAI/litellm/pull/57537)
- 修正 Hyperbolic 拒絕 `max_completion_tokens` 且未收到 `stream_options` 的問題 - [PR #57809](https://github.com/BerriAI/litellm/pull/57809)
- 修正 Mistral chat 拒絕或丟棄 `logprobs`、`top_logprobs` 與 `prediction` 的問題 - [PR #57850](https://github.com/BerriAI/litellm/pull/57850)
- 修正 Fal 1440p 與 2160p 影片以 720p 價格計費，以及 Flux 3.1 參考影像以 `image_url` 傳送的問題 - [PR #57906](https://github.com/BerriAI/litellm/pull/57906)
- 修正 Fal H3 Max Turbo 參考轉影片在以 `input_reference` 傳送時一律失敗的問題 - [PR #57982](https://github.com/BerriAI/litellm/pull/57982)
- 修正 `mistral/codestral-embed` 上的 `dimensions` 引發 `UnsupportedParamsError` 的問題 - [PR #58324](https://github.com/BerriAI/litellm/pull/58324)
- 修正 DashScope 影片狀態與內容呼叫的 403，僅在建立時傳送 `X-DashScope-Async` - [PR #58338](https://github.com/BerriAI/litellm/pull/58338)

## LLM API 端點 {#llm-api-endpoints}

### Responses API {#responses-api}

- 變更 `/v1/responses`，在先前無聲忽略 reasoning `mode` 與 `context` 的提供者上以 400 拒絕它們 - [PR #56415](https://github.com/BerriAI/litellm/pull/56415)
- 修正同時進行的 Responses WebSocket 回合超過 `tpm_limit`，且被拒絕的回合缺少 `retry-after` 的問題 - [PR #55344](https://github.com/BerriAI/litellm/pull/55344)
- 修正 chat bridge 上 assistant `thinking` 部分被重播為列印文字而非 reasoning 項目的問題 - [PR #57517](https://github.com/BerriAI/litellm/pull/57517)
- 修正 Responses 串流中斷或中途失敗時 reasoning 輸出未計費的問題 - [PR #57526](https://github.com/BerriAI/litellm/pull/57526)
- 修正 `user_id` 為空的金鑰讀回其自身回應 id 時回傳 403 的問題，自 v1.110.0-rc.1 起損壞 - [PR #57627](https://github.com/BerriAI/litellm/pull/57627)
- 修正帶有 IP 允許清單的金鑰在 Responses WebSocket 第一幀驗證時回傳 403 的問題 - [PR #57632](https://github.com/BerriAI/litellm/pull/57632)
- 修正 Responses WebSocket 工作階段限制關閉時未等待用戶端完成關閉交握的問題 - [PR #57657](https://github.com/BerriAI/litellm/pull/57657)
- 修正防護欄重寫丟棄 `additional_tools`，使提供者未收到任何工具的問題 - [PR #57808](https://github.com/BerriAI/litellm/pull/57808)
- 修正重送的 Gemini 網頁搜尋在每個回合增加約 80 個額外計費輸入 token 的問題，自 v1.112.0-rc.1 起損壞 - [PR #58396](https://github.com/BerriAI/litellm/pull/58396)

### Chat Completions {#chat-completions}

- 修正第一個區塊之前被放棄的串流未取消上游呼叫的問題，自 v1.107.0 起損壞 - [PR #51768](https://github.com/BerriAI/litellm/pull/51768)
- 修正空的串流回覆未傳送 assistant 角色的問題 - [PR #57524](https://github.com/BerriAI/litellm/pull/57524)
- 修正串流提供者錯誤顯示 `b'...'` 主體，以及 Gemini 503 包裝的 429 被回報為 503 的問題 - [PR #57534](https://github.com/BerriAI/litellm/pull/57534)
- 修正被拒絕兩次的 422 回傳 HTTP 200 與 `null` 主體而非上游錯誤的問題 - [PR #57536](https://github.com/BerriAI/litellm/pull/57536)

### Anthropic Messages API {#anthropic-messages-api}

- 新增 Rust 閘道以 `service_callback: [prometheus_system]` 提供 `/v1/messages` - [PR #55782](https://github.com/BerriAI/litellm/pull/55782)、[PR #56843](https://github.com/BerriAI/litellm/pull/56843)、[PR #56844](https://github.com/BerriAI/litellm/pull/56844)、[PR #56845](https://github.com/BerriAI/litellm/pull/56845)、[PR #56847](https://github.com/BerriAI/litellm/pull/56847)、[PR #56849](https://github.com/BerriAI/litellm/pull/56849)、[PR #57132](https://github.com/BerriAI/litellm/pull/57132)
- 新增閘道對指定 `base_model` 的 `/v1/messages` 部署的支援 - [PR #56246](https://github.com/BerriAI/litellm/pull/56246)
- 改善 `/v1/messages` 串流負載，每個 SSE 事件較少喚醒事件迴圈 - [PR #57869](https://github.com/BerriAI/litellm/pull/57869)
- 改善 `/v1/messages`，當 Redis 交易緩衝區開啟時由閘道原生提供 - [PR #58277](https://github.com/BerriAI/litellm/pull/58277)
- 修正 SSE 事件行在冒號後沒有空格時 `/v1/messages` 串流延遲的問題，自 v1.100.0 起損壞 - [PR #56487](https://github.com/BerriAI/litellm/pull/56487)
- 修正 `/v1/messages` 上 `metadata.user_id` 缺少金鑰雜湊戳記，且在 OpenAI bridge 上被覆寫的問題 - [PR #56577](https://github.com/BerriAI/litellm/pull/56577)
- 修正 `/v1/messages` 上可讀的 reasoning 以 `redacted_thinking` 而非 thinking 區塊回傳的問題，自 v1.108.4 起損壞 - [PR #56819](https://github.com/BerriAI/litellm/pull/56819)
- 修正 `/v1/messages` thinking 在釘選為 `model_info.mode: chat` 的 `openai/` 部署上強制使用 `/responses` 的問題 - [PR #56903](https://github.com/BerriAI/litellm/pull/56903)
- 修正使用位置引數的 `anthropic_messages` 呼叫出現快取未命中與錯誤快取答案的問題 - [PR #57679](https://github.com/BerriAI/litellm/pull/57679)
- 修正呼叫者在 `post_call` 防護欄釋放輸出後離開時，`/v1/messages` 串流缺少支出列的問題 - [PR #57706](https://github.com/BerriAI/litellm/pull/57706)
- 修正 `/v1/messages` 上 `openai/<model>` 部署忽略 `thinking_always_on` 並回傳 400 的問題 - [PR #57804](https://github.com/BerriAI/litellm/pull/57804)

### Realtime {#realtime}

- 新增記錄，說明即時 WebRTC 通話的計量 sideband 為何未加入或停止重新加入 - [PR #58027](https://github.com/BerriAI/litellm/pull/58027)
- 修正 Gemini 與 Vertex Live 丟棄 `response.cancel`，使音訊持續串流的問題 - [PR #56925](https://github.com/BerriAI/litellm/pull/56925)

### 影像、音訊與 embeddings {#images-audio-and-embeddings}

- 修正 `encoding_format: "float"` 對 Triton 與 Databricks 嵌入回傳 400 的問題 - [PR #57322](https://github.com/BerriAI/litellm/pull/57322)
- 修正 Deepgram 轉錄未收到 `language` 的問題，因此 `language=multi` 與固定語言現在可運作 - [PR #58323](https://github.com/BerriAI/litellm/pull/58323)
- 修正偵錯記錄開啟時 proxy worker 在影片下載時當機的問題 - [PR #58346](https://github.com/BerriAI/litellm/pull/58346)

### 批次與檔案 {#batches-and-files}

- 修正團隊開啟訊息記錄的 OAuth2 呼叫者的批次明細被遮蔽的問題 - [PR #57278](https://github.com/BerriAI/litellm/pull/57278)
- 修正團隊以相同 ID 重新建立後批次主體被記錄的問題 - [PR #57295](https://github.com/BerriAI/litellm/pull/57295)
- 修正部分行完成後取消的受管理批次未記錄支出的問題 - [PR #57812](https://github.com/BerriAI/litellm/pull/57812)

### 計算 token {#count-tokens}

- 修正 `litellm.token_counter` 在自訂工具呼叫時引發錯誤的問題 - [PR #56240](https://github.com/BerriAI/litellm/pull/56240)
- 修正 `/v1/messages/count_tokens` 對 OpenAI Responses 模型少計呼叫者與部署 `instructions` 的問題，自 v1.111.0 起損壞 - [PR #57913](https://github.com/BerriAI/litellm/pull/57913)

## 管理端點 / UI {#management-endpoints--ui}

### Admin UI {#admin-ui}

- 新增控制平面上 `/ui/` 的 Admin UI，附選擇器，可從一次登入管理每個資料平面 - [PR #54072](https://github.com/BerriAI/litellm/pull/54072)、[PR #54073](https://github.com/BerriAI/litellm/pull/54073)
- 新增 CrowdStrike AIDR 至 Guardrail Garden，附其標誌 - [PR #57596](https://github.com/BerriAI/litellm/pull/57596)
- 新增將 UI Theme 標誌與 favicon 影像上傳至 S3 記錄儲存桶 - [PR #57646](https://github.com/BerriAI/litellm/pull/57646)
- 新增技能 ZIP 與匯入表單在發佈前的 `Scan for threats` 選項 - [PR #57740](https://github.com/BerriAI/litellm/pull/57740)
- 新增擁有者電子郵件與分享按鈕至 artifact 檢視器 - [PR #57878](https://github.com/BerriAI/litellm/pull/57878)
- 新增 Admin UI 中 Teams 與 Internal Users 的 `budget_limits` 與 `model_max_budget` 編輯 - [PR #57976](https://github.com/BerriAI/litellm/pull/57976)
- 新增 artifact 頁面的 Explore 與 Shared with me 檢視，Artifacts 現在開啟您的個人程式庫 - [PR #58005](https://github.com/BerriAI/litellm/pull/58005)、[PR #58150](https://github.com/BerriAI/litellm/pull/58150)
- 新增 Artifacts 程式庫中的建議，對以 Postgres 為後端的 artifacts 使用物件儲存 - [PR #58241](https://github.com/BerriAI/litellm/pull/58241)
- 新增 Share feedback 連結至 Artifacts 程式庫標題列 - [PR #58347](https://github.com/BerriAI/litellm/pull/58347)
- 新增管理員設定，允許 HTML 與 Markdown artifacts 中的外部連結、託管影像與即時資料 - [PR #58405](https://github.com/BerriAI/litellm/pull/58405)
- 變更 Admin UI 表格，從任何非互動儲存格開啟列詳細資料，並支援鍵盤存取 - [PR #45867](https://github.com/BerriAI/litellm/pull/45867)
- 變更 Model Management，使 Add Model 位於標頭，進階設定在一個選單中 - [PR #56973](https://github.com/BerriAI/litellm/pull/56973)
- 移除 Databricks 提供者標籤中的 `(Qwen API)` - [PR #57881](https://github.com/BerriAI/litellm/pull/57881)
- 修正 MCP Connect 分頁片段忽略 `LITELLM_UI_API_DOC_BASE_URL` 的問題 - [PR #48631](https://github.com/BerriAI/litellm/pull/48631)
- 修正新金鑰對話框顯示儀表板位址而非已設定的推論閘道的問題 - [PR #56682](https://github.com/BerriAI/litellm/pull/56682)
- 修正僅一天有時間資料時每日回應時間圖表不顯示任何點的問題 - [PR #56685](https://github.com/BerriAI/litellm/pull/56685)
- 修正 Advanced Settings 中設定每模型預算時 Create Key 失敗的問題 - [PR #56687](https://github.com/BerriAI/litellm/pull/56687)
- 修正獲授 `/key/update` 的成員在團隊金鑰上缺少 Edit Settings 的問題，自 v1.81.0 起損壞 - [PR #57241](https://github.com/BerriAI/litellm/pull/57241)
- 修正 Auto Router 層級下拉選單列出團隊自身模型而非每個 proxy 模型的問題 - [PR #57273](https://github.com/BerriAI/litellm/pull/57273)
- 修正長的側邊欄版本徽章與標誌重疊的問題 - [PR #57344](https://github.com/BerriAI/litellm/pull/57344)
- 修正 Okta 代理程式詳細檢視省略已儲存 workload principal ID 的問題 - [PR #57519](https://github.com/BerriAI/litellm/pull/57519)
- 修正頁面可見性選擇器未提供 Organizations 與 Internal Users 的問題 - [PR #57801](https://github.com/BerriAI/litellm/pull/57801)
- 修正 `/project/info` 回傳空的 `model_spend`，使 Spend by Model 卡片顯示資料 - [PR #57842](https://github.com/BerriAI/litellm/pull/57842)
- 修正成本對帳分頁在最慢的提供者帳單載入前保持空白的問題 - [PR #58266](https://github.com/BerriAI/litellm/pull/58266)
- 修正 usage Top agents 清單忽略 Tokens、Spend 與 Requests 切換的問題 - [PR #58322](https://github.com/BerriAI/litellm/pull/58322)

### 金鑰、團隊與驗證 {#keys-teams-and-authentication}

- 新增 SAML 屬性至 SSO 偵錯頁面，而非顯示 `null` - [PR #55261](https://github.com/BerriAI/litellm/pull/55261)
- 新增將虛擬金鑰寫入 Google Secret Manager，而非無聲略過寫入 - [PR #56083](https://github.com/BerriAI/litellm/pull/56083)
- 新增 `jwt_issuer` 至 Terraform `litellm_jwt_key_mapping` 資源 - [PR #56954](https://github.com/BerriAI/litellm/pull/56954)
- 新增感知身分的 proxy JWT 登入，涵蓋 proxy 與儀表板 - [PR #57340](https://github.com/BerriAI/litellm/pull/57340)
- 新增 Allowed IPs，將虛擬金鑰限制在特定網路 - [PR #57543](https://github.com/BerriAI/litellm/pull/57543)
- 新增團隊與成員的每 AI 工具支出預算，作為標籤預算 - [PR #57557](https://github.com/BerriAI/litellm/pull/57557)
- 新增 `user_email` 與 `user_alias` 至閘道登入 `/token` 回應 - [PR #57595](https://github.com/BerriAI/litellm/pull/57595)
- 新增組織支出跨越預算百分比閾值時寄給所選收件者的電子郵件警示 - [PR #57745](https://github.com/BerriAI/litellm/pull/57745)
- 新增設定，將 Claude 閘道登入釘選至預設團隊，而非顯示團隊下拉選單 - [PR #57907](https://github.com/BerriAI/litellm/pull/57907)
- 新增金鑰別名，或其雜湊的前 12 個字元，至預算警示電子郵件 - [PR #57971](https://github.com/BerriAI/litellm/pull/57971)
- 新增從已設定的密鑰管理員讀取 Microsoft SSO 的 `MICROSOFT_CLIENT_SECRET` - [PR #58155](https://github.com/BerriAI/litellm/pull/58155)
- 變更登入至管理員連接的 Moyai，略過 Approve/Deny 頁面 - [PR #57004](https://github.com/BerriAI/litellm/pull/57004)
- 變更 `/project/*` 與 `/tag/*` 端點，對無法使用的 `budget_duration` 值回傳 400 - [PR #57862](https://github.com/BerriAI/litellm/pull/57862)
- 修正團隊成員已從團隊移除時 `terraform destroy` 失敗的問題 - [PR #54944](https://github.com/BerriAI/litellm/pull/54944)
- 修正重新產生金鑰的客戶在其預設最終使用者預算層級關閉後仍被封鎖的問題 - [PR #56355](https://github.com/BerriAI/litellm/pull/56355)
- 修正直通路由授權與拒絕未比對含有 `..` 區段的請求路徑的問題 - [PR #56494](https://github.com/BerriAI/litellm/pull/56494)
- 修正 `/user/new` 接受非管理員的 `throttle_on_budget_exceeded` 的問題 - [PR #56496](https://github.com/BerriAI/litellm/pull/56496)
- 修正 Moyai 登入在 Skills Hub 清單、下載與上傳時回傳 403 的問題 - [PR #56555](https://github.com/BerriAI/litellm/pull/56555)
- 修正 `/user/update` 與 `/user/bulk_update` 忽略 `"max_parallel_requests": null` 以清除使用者上限的問題 - [PR #57000](https://github.com/BerriAI/litellm/pull/57000)
- 修正管理員中斷連線或取代已連接部署後 Moyai 登入仍繼續的問題 - [PR #57003](https://github.com/BerriAI/litellm/pull/57003)、[PR #57064](https://github.com/BerriAI/litellm/pull/57064)、[PR #57107](https://github.com/BerriAI/litellm/pull/57107)
- 修正多部署群組的金鑰速率限制 429 記錄空的 `model_group` 的問題 - [PR #57515](https://github.com/BerriAI/litellm/pull/57515)
- 修正帶有 `budget_duration` 的 `/project/update` 未儲存 `budget_reset_at`，使專案支出歸零的問題 - [PR #57593](https://github.com/BerriAI/litellm/pull/57593)、[PR #57622](https://github.com/BerriAI/litellm/pull/57622)、[PR #57650](https://github.com/BerriAI/litellm/pull/57650)
- 修正預算重設工作在沒有下次重設時間的預算（例如 `2mo`）處停止的問題 - [PR #57697](https://github.com/BerriAI/litellm/pull/57697)
- 修正沒有使用者列的使用者每次被拒絕的 JWT 都進行資料庫讀取的問題，自 v1.111.0 起損壞 - [PR #57711](https://github.com/BerriAI/litellm/pull/57711)
- 修正使用者登入寫入的 `updated_at` 遵循工作階段時區而非 UTC 的問題 - [PR #58063](https://github.com/BerriAI/litellm/pull/58063)
- 修正格式錯誤的 `callback_settings` 團隊請求回傳 500，包括以 500 取代 401 或 429，自 v1.110.0 起損壞 - [PR #58198](https://github.com/BerriAI/litellm/pull/58198)

### Lens {#lens}

- 新增一個閘道設定來管理 Lens 收集、暫停它或停止訊息擷取 - [PR #57339](https://github.com/BerriAI/litellm/pull/57339)、[PR #57385](https://github.com/BerriAI/litellm/pull/57385)
- 新增 Codex 與 Claude Code 工作階段的工具呼叫與結果至閘道 Lens 追蹤 - [PR #57605](https://github.com/BerriAI/litellm/pull/57605)
- 變更內嵌 Lens，遵循檢視的文件連結，並將檢視與提示詞狀態保留在 URL 中 - [PR #57333](https://github.com/BerriAI/litellm/pull/57333)
- 修正 Chat 工具中選取 LiteLLM Lens，現在可從其列的任何位置運作 - [PR #56935](https://github.com/BerriAI/litellm/pull/56935)
- 修正擷取關閉時 Lens 失敗 span 匯出原始例外文字，以及審核呼叫略過 Off 規則的問題 - [PR #57393](https://github.com/BerriAI/litellm/pull/57393)

## AI 整合 {#ai-integrations}

### 防護欄 {#guardrails}

- 新增 Azure Content Safety 防護欄的 Entra ID 驗證，使資源上的金鑰驗證可關閉 - [PR #55538](https://github.com/BerriAI/litellm/pull/55538)
- 新增防護欄結果的 `litellm_guardrail_actions_total` Prometheus 計數器 - [PR #57902](https://github.com/BerriAI/litellm/pull/57902)
- 新增選擇加入的 `fail_closed` 模式，使提示詞檢查中的未預期錯誤封鎖請求 - [PR #57930](https://github.com/BerriAI/litellm/pull/57930)
- 改善長串流上的 `end_of_stream_only` 防護欄，僅檢查最新的區塊 - [PR #57748](https://github.com/BerriAI/litellm/pull/57748)
- 修正防護欄規則建立對未註冊的 Python 類別回報成功，現在回傳 400 - [PR #56389](https://github.com/BerriAI/litellm/pull/56389)
- 修正 safeguards 分類器遺失最新的代理程式回合，或看到沒有其呼叫的工具結果，自 v1.114.0-dev.1 起損壞 - [PR #58003](https://github.com/BerriAI/litellm/pull/58003)
- 修正政策管線防護欄步驟未出現在 `litellm_guardrail_*` Prometheus 指標中 - [PR #58114](https://github.com/BerriAI/litellm/pull/58114)
- 修正 `apply_guardrail` 呼叫其父項時防護欄執行與封鎖被記錄兩次的問題 - [PR #58134](https://github.com/BerriAI/litellm/pull/58134)
- 修正防護欄回顯向它顯示的清單內容列時，已遮蔽的 `texts` 被丟棄的問題 - [PR #58208](https://github.com/BerriAI/litellm/pull/58208)
- 修正 Bedrock InvokeModel 忽略 `skip_unscannable_attachments` 並封鎖 base64 PDF 的問題 - [PR #58251](https://github.com/BerriAI/litellm/pull/58251)

### 記錄與可觀測性 {#logging-and-observability}

- 新增在 Logs 頁面從 Azure Blob Storage 載入請求與回應主體 - [PR #55502](https://github.com/BerriAI/litellm/pull/55502)
- 新增 OTel 指標 `include_list` 支援，為中繼資料欄位內的值命名 - [PR #56967](https://github.com/BerriAI/litellm/pull/56967)
- 新增 `excluded_services_scope`，將資料存放區 span 排除套用至營運者匯出器 - [PR #57231](https://github.com/BerriAI/litellm/pull/57231)
- 新增 `metric_metadata_keys`，依呼叫者中繼資料金鑰分組 OTel v2 指標 - [PR #57610](https://github.com/BerriAI/litellm/pull/57610)
- 新增 `service_tier` 標籤至 `litellm_proxy_failed_requests_metric` Prometheus 計數器 - [PR #57661](https://github.com/BerriAI/litellm/pull/57661)
- 變更 Prometheus 串流延遲，依解碼時間量測每個輸出 token - [PR #56943](https://github.com/BerriAI/litellm/pull/56943)
- 修正金鑰層級 `litellm_disabled_callbacks` 被忽略的問題，自 v1.81.13 起損壞 - [PR #52982](https://github.com/BerriAI/litellm/pull/52982)
- 修正主體讀取前被速率限制的請求遺失追蹤中繼資料與呼叫者工作階段的問題 - [PR #56497](https://github.com/BerriAI/litellm/pull/56497)
- 修正請求帶有兩個中繼資料桶時支出列丟棄 `agent_id` 與其他代理程式欄位的問題 - [PR #56814](https://github.com/BerriAI/litellm/pull/56814)
- 修正訊息記錄關閉時，已記錄的回應仍透過 `logprobs` 暴露回答文字的問題 - [PR #57227](https://github.com/BerriAI/litellm/pull/57227)
- 修正 `litellm_spend_metric` 在每次擷取時再次計算已完成批次成本的問題 - [PR #57399](https://github.com/BerriAI/litellm/pull/57399)
- 修正 `dynamic_rate_limiter_v3` 查詢每 30 秒記錄 traceback 的問題 - [PR #57518](https://github.com/BerriAI/litellm/pull/57518)
- 修正 `litellm_overhead_latency_metric` 包含呼叫前防護欄時間的問題 - [PR #57554](https://github.com/BerriAI/litellm/pull/57554)
- 修正 proxy 產生的工作階段在旁路呼叫上被算作呼叫者工作階段的問題，自 v1.113.0-rc.1 起損壞 - [PR #57600](https://github.com/BerriAI/litellm/pull/57600)
- 修正 token 計數不同時 Anthropic 與 OpenAI chat 請求遺失前綴區塊雜湊的問題，自 v1.114.0-dev.1 起損壞 - [PR #57617](https://github.com/BerriAI/litellm/pull/57617)
- 修正 Prometheus 失敗與備援指標上 `project_alias` 標籤顯示 `None` 的問題 - [PR #57635](https://github.com/BerriAI/litellm/pull/57635)
- 修正 `/v1/messages` 重試中已復原的提供者 400 錯誤未出現在記錄中的問題 - [PR #57668](https://github.com/BerriAI/litellm/pull/57668)
- 修正 base64 移除後 SQS 與 S3 記錄中空的 Responses API `input_text` 與 `output_text` 內容 - [PR #57914](https://github.com/BerriAI/litellm/pull/57914)
- 修正匯出記錄上的 OpenTelemetry 警告與 `litellm_redacted: null` 屬性 - [PR #58109](https://github.com/BerriAI/litellm/pull/58109)
- 修正成功的 Responses 刪除時 Prometheus traceback 與上升的 `litellm_callback_logging_failures_metric` - [PR #58117](https://github.com/BerriAI/litellm/pull/58117)
- 修正共用 HTTP 與 OpenAI chat 處理器中已復原的 4xx 重試對記錄與回呼隱藏的問題 - [PR #58176](https://github.com/BerriAI/litellm/pull/58176)
- 修正列的 before 或 after 值為清單或純量時 `GET /audit` 與 `GET /audit/{id}` 回傳 500 的問題 - [PR #58187](https://github.com/BerriAI/litellm/pull/58187)
- 修正事件迴圈變更後殘留記錄 worker 工作造成的 asyncio ERROR - [PR #58191](https://github.com/BerriAI/litellm/pull/58191)
- 修正記錄回呼缺少 `prefix_block_hashes`，且雜湊從已遮蔽提示詞計算的問題，自 v1.114.0-dev.1 起損壞 - [PR #58228](https://github.com/BerriAI/litellm/pull/58228)
- 修正快取命中記錄在未遮蔽任何內容的僅記錄防護欄下遺失 vLLM 提示詞欄位的問題，自 v1.113.0-rc.1 起損壞 - [PR #58233](https://github.com/BerriAI/litellm/pull/58233)
- 修正請求主體含有無法複製物件時，可復原重試以 `TypeError` 中止的問題 - [PR #58243](https://github.com/BerriAI/litellm/pull/58243)

## 支出追蹤、預算與速率限制 {#spend-tracking-budgets-and-rate-limiting}

### 成本追蹤 {#cost-tracking}

- 新增 Runway HappyWan 與 HappyWan Prime 影片模型至成本對應 - [PR #56950](https://github.com/BerriAI/litellm/pull/56950)
- 新增北京與廣州定價，並重新整理 Model Studio 與 TokenHub 成本對應列 - [PR #57248](https://github.com/BerriAI/litellm/pull/57248)
- 新增 Fal Flux 3.1 Video、Magi 2 與 Nano Banana 3 的成本對應列，並移除 H3 Max Recast - [PR #57410](https://github.com/BerriAI/litellm/pull/57410)、[PR #57671](https://github.com/BerriAI/litellm/pull/57671)
- 新增 `gpt-6.3-astra` 與 `zai/glm-5.4` 的成本對應項目，並重新整理數個提供者的定價 - [PR #57471](https://github.com/BerriAI/litellm/pull/57471)
- 新增 Fireworks Ember-1 Spot 與 Kimi K3.1 Pro US Spot 的成本對應列 - [PR #57599](https://github.com/BerriAI/litellm/pull/57599)、[PR #57660](https://github.com/BerriAI/litellm/pull/57660)
- 新增成本對應中 wandb DeepSeek-V3.1 與 Nemotron-3-Ultra 的淘汰日期 - [PR #57658](https://github.com/BerriAI/litellm/pull/57658)
- 新增 `gemini/gemini-transcribe-1` 與 `gemini/gemini-transcribe-live-1` 的定價 - [PR #57790](https://github.com/BerriAI/litellm/pull/57790)
- 新增 `together_ai/deepseek-ai/DeepSeek-V4.1-Flash-1017-spot` 至成本對應，採 Together 的價格 - [PR #57951](https://github.com/BerriAI/litellm/pull/57951)
- 新增 Anthropic direct 至提供者成本對帳，除非其實驗旗標開啟，否則保持關閉 - [PR #58339](https://github.com/BerriAI/litellm/pull/58339)
- 變更 `together_ai/zai-org/GLM-5.3` 定價為 Together 新的低 10% 價格 - [PR #57659](https://github.com/BerriAI/litellm/pull/57659)
- 變更 `databricks/databricks-kimi-k3-1-pro-fast` 定價為 Databricks 公佈的費率，為 Pro 費率的兩倍 - [PR #57866](https://github.com/BerriAI/litellm/pull/57866)
- 修正密集的年初至今彙總每日活動請求回傳 HTTP 500 的問題 - [PR #55879](https://github.com/BerriAI/litellm/pull/55879)
- 修正自訂定價部署失敗後影片重試與備援記錄 $0 的問題 - [PR #56495](https://github.com/BerriAI/litellm/pull/56495)
- 修正 Bedrock GLM 5.4、Fal Happy Wan 影片、Perplexity 與 Grok 4.7 定價的成本對應列 - [PR #56836](https://github.com/BerriAI/litellm/pull/56836)
- 修正 Runway `gen4_image` 成本對 1080p 影像記錄為 $0.05 而非 $0.08 的問題 - [PR #56946](https://github.com/BerriAI/litellm/pull/56946)
- 修正用戶端在第一個串流區塊之前中斷連線時遺失支出列的問題 - [PR #56957](https://github.com/BerriAI/litellm/pull/56957)
- 修正主體帶有 `stream` 旗標的 fal 佇列提交略過計費並記錄 $0 的問題 - [PR #57057](https://github.com/BerriAI/litellm/pull/57057)
- 修正 xAI `grok-4.5` 批次請求以 50% 折扣而非 xAI 的 20% 定價的問題 - [PR #57078](https://github.com/BerriAI/litellm/pull/57078)
- 修正客戶刪除與支出會計之間的 `40P01` 死結 - [PR #57088](https://github.com/BerriAI/litellm/pull/57088)
- 修正過時的 Replicate `alibaba/wan-3` 影片價格，並新增 Happy Wan Prime 的定價 - [PR #57156](https://github.com/BerriAI/litellm/pull/57156)
- 修正失敗支出列在 token 估計中忽略工具定義的問題 - [PR #57312](https://github.com/BerriAI/litellm/pull/57312)
- 修正成本對應中 `nvidia_nim/thinkingmachines/inkling-2-mini` 缺少模式、限制與旗標的問題 - [PR #57598](https://github.com/BerriAI/litellm/pull/57598)
- 修正未命名為 `gpt-image` 的逐 token 定價 OpenAI 與 Azure 影像部署計費 $0 的問題 - [PR #57738](https://github.com/BerriAI/litellm/pull/57738)
- 修正 Fal FLUX 3 Max 影片定價仍使用已結束的促銷費率，使支出少計 35% 的問題 - [PR #57775](https://github.com/BerriAI/litellm/pull/57775)
- 修正 Fal Flux 3.1 Fast 影片計費 $0，並更新 Krea V3、Seedream 5.5 與 Recraft V4.1 價格 - [PR #57868](https://github.com/BerriAI/litellm/pull/57868)
- 修正 `disable_responses_id_security: true` 時免費 Responses 讀取與取消未出現在每日請求計數中的問題，自 v1.110.0 起損壞 - [PR #57888](https://github.com/BerriAI/litellm/pull/57888)
- 修正 Fal Vidu Q4 影片成本記錄高於 Fal 計費的問題 - [PR #57895](https://github.com/BerriAI/litellm/pull/57895)
- 修正 `base_model: bedrock/<profile ARN>` 以所服務模型的價格而非 ARN 列計費的問題，自 v1.112.0-rc.1 起損壞 - [PR #58024](https://github.com/BerriAI/litellm/pull/58024)
- 修正 `/openrouter/alpha/extractions` 直通記錄 0 token 與 $0 支出的問題 - [PR #58113](https://github.com/BerriAI/litellm/pull/58113)
- 修正回報 `search_units: 0` 的 rerank 被計費為一次查詢的問題 - [PR #58321](https://github.com/BerriAI/litellm/pull/58321)

## MCP 閘道 {#mcp-gateway}

- 新增 MCP 工具呼叫與工具清單使用呼叫者獲授驗證設定檔的憑證 - [PR #54834](https://github.com/BerriAI/litellm/pull/54834)、[PR #54835](https://github.com/BerriAI/litellm/pull/54835)、[PR #54836](https://github.com/BerriAI/litellm/pull/54836)
- 新增 OAuth 身分綁定設定至 MCP 伺服器管理 API - [PR #54930](https://github.com/BerriAI/litellm/pull/54930)
- 新增轉發至直通 MCP 伺服器的呼叫者權杖的每伺服器 audience 與範圍檢查 - [PR #55568](https://github.com/BerriAI/litellm/pull/55568)
- 新增每伺服器 `guardrails` 設定，將防護欄附加至個別 MCP 伺服器 - [PR #56104](https://github.com/BerriAI/litellm/pull/56104)
- 新增每金鑰與每團隊 `mcp_tool_search` 排名 - [PR #56124](https://github.com/BerriAI/litellm/pull/56124)
- 新增 `mcp_passthrough_trust_team_header`，為直通 MCP 伺服器在支出記錄中記錄 `x-litellm-team-id` - [PR #57148](https://github.com/BerriAI/litellm/pull/57148)
- 新增透過 MCP 工具發佈的閘道託管 artifacts，在管理員啟用前保持關閉 - [PR #57337](https://github.com/BerriAI/litellm/pull/57337)
- 新增 MCP OAuth 狀態無法儲存在 Redis 中，且權限縮減範圍以符合 cookie 時的警告記錄 - [PR #57759](https://github.com/BerriAI/litellm/pull/57759)
- 新增 artifact 搜尋，尋找其他人與呼叫者分享的頁面 - [PR #57884](https://github.com/BerriAI/litellm/pull/57884)
- 新增內建唯讀 `artifacts` MCP 伺服器，用戶端可連接並將其納入工具組 - [PR #57885](https://github.com/BerriAI/litellm/pull/57885)
- 新增變更誰能開啟 artifact 頁面，而無需重新發佈其 HTML - [PR #57896](https://github.com/BerriAI/litellm/pull/57896)
- 新增 Markdown 頁面至閘道 artifacts，與 HTML 並列 - [PR #57985](https://github.com/BerriAI/litellm/pull/57985)
- 新增透過 MCP 將本機 HTML 報告連同其螢幕擷取畫面發佈為一個私人 artifact - [PR #58391](https://github.com/BerriAI/litellm/pull/58391)
- 改善 MCP `tools/list` 速度，透過快取讀取政策，而非每頁重新讀取列 - [PR #50075](https://github.com/BerriAI/litellm/pull/50075)
- 改善 MCP 工具列出，僅讀取一次團隊與權限列，而非每個伺服器讀取一次 - [PR #58158](https://github.com/BerriAI/litellm/pull/58158)
- 修正先前授權範圍使用不同形式時 MCP OAuth 重新授權以 `invalid_scope` 失敗的問題 - [PR #52343](https://github.com/BerriAI/litellm/pull/52343)
- 修正轉發關閉時帶有 `X-Forwarded-For` 的正常 MCP 呼叫記錄 ERROR，現在以 WARNING 記錄 - [PR #53162](https://github.com/BerriAI/litellm/pull/53162)
- 修正已儲存授權有許多範圍時 MCP 伺服器重新連接結束於 "Authentication incomplete" 的問題，自 v1.107.0 起損壞 - [PR #56061](https://github.com/BerriAI/litellm/pull/56061)
- 修正 MCP 工具呼叫對金鑰 RPM 限制計算兩次的問題 - [PR #56480](https://github.com/BerriAI/litellm/pull/56480)
- 修正取消 stdio MCP 工具呼叫使 CPU 核心空轉並讓程序持續執行的問題 - [PR #56916](https://github.com/BerriAI/litellm/pull/56916)
- 修正以 403 `invalid_grant` 拒絕的失效 MCP 重新整理權杖從未清除的問題 - [PR #57280](https://github.com/BerriAI/litellm/pull/57280)
- 修正 IdP JWKS 端點無法連到時 MCP 路由回傳 500 而非 503 的問題 - [PR #57432](https://github.com/BerriAI/litellm/pull/57432)
- 修正一個失敗的上游伺服器破壞正常伺服器彙總 MCP 清單的問題 - [PR #57539](https://github.com/BerriAI/litellm/pull/57539)
- 修正彙總 `tools/call` 在上游 401 時回傳 `Tool not found` 而非需要授權的問題 - [PR #57551](https://github.com/BerriAI/litellm/pull/57551)

## 代理程式、SDK 與其他變更 {#agents-sdk-and-other-changes}

### 代理程式 {#agents}

- 修正串流 A2A 呼叫回報 `llm.is_streaming: False`，且代理程式缺少 `traceparent` 的問題 - [PR #57212](https://github.com/BerriAI/litellm/pull/57212)
- 修正 `a2a/<agent>` chat 串流在 600 秒無聲後結束的問題，改用 A2A 代理程式逾時 - [PR #57219](https://github.com/BerriAI/litellm/pull/57219)
- 修正未安裝 `a2a-sdk` 時 proxy 啟動以 `TypeError: NoneType takes no arguments` 失敗的問題 - [PR #57905](https://github.com/BerriAI/litellm/pull/57905)

### SDK {#sdk}

- 修正未安裝 proxy 相依性的 LiteLLM 上 SDK chat completions 當機的問題 - [PR #57406](https://github.com/BerriAI/litellm/pull/57406)
- 修正 `from litellm.router import Router` 匯入 `litellm.proxy` 的問題 - [PR #57695](https://github.com/BerriAI/litellm/pull/57695)
- 修正 `get_model_info` 對某些模型丟棄成本對應能力金鑰的問題 - [PR #57741](https://github.com/BerriAI/litellm/pull/57741)
- 修正未安裝 `tenacity` 時同步 `num_retries` 隱藏提供者錯誤與 `status_code` 的問題 - [PR #57813](https://github.com/BerriAI/litellm/pull/57813)
- 修正 200 回應帶有 `error` 主體時同步 `completion` 的空錯誤訊息 - [PR #57918](https://github.com/BerriAI/litellm/pull/57918)
- 修正沒有 proxy extras 的僅 SDK 安裝上 `litellm.Router()` 失敗的問題 - [PR #58248](https://github.com/BerriAI/litellm/pull/58248)

### 其他 {#other}

- 新增持久化的 Gateway Chat，附 `litellm.chat` SDK、AI SDK 端點與儀表板聊天 UI - [PR #57323](https://github.com/BerriAI/litellm/pull/57323)
- 新增 `/customer/*` 端點的 `litellm_customer` Terraform 資源與資料來源 - [PR #57875](https://github.com/BerriAI/litellm/pull/57875)、[PR #57877](https://github.com/BerriAI/litellm/pull/57877)
- 新增自訂提供者的原生 `streamGenerateContent` hook - [PR #57904](https://github.com/BerriAI/litellm/pull/57904)
- 新增 artifact 頁面可分享範圍的管理員限制，例如每團隊或僅受邀者 - [PR #57908](https://github.com/BerriAI/litellm/pull/57908)
- 新增從 GitLab 與自託管 Git 主機匯入技能的快取與提供 - [PR #57966](https://github.com/BerriAI/litellm/pull/57966)
- 新增 Skill Hub 中已快取 Git 匯入技能的從來源重新整理，而非重新匯入時的 409 - [PR #58170](https://github.com/BerriAI/litellm/pull/58170)
- 修正同時進行的 CLI helper 花費同一個 PKCE 重新整理權杖並覆寫憑證的問題 - [PR #48046](https://github.com/BerriAI/litellm/pull/48046)
- 修正 `/v1/search` 對表單編碼主體回傳 500，現在回傳 415 - [PR #56897](https://github.com/BerriAI/litellm/pull/56897)
- 修正 OpenAI 背景掃描租用 fal 工作並在共用閘道主機上回傳 404 的問題 - [PR #57049](https://github.com/BerriAI/litellm/pull/57049)
- 修正 OpenCode 將代理程式讀取的每張影像取代為錯誤註記的問題 - [PR #57260](https://github.com/BerriAI/litellm/pull/57260)
- 修正 `POST /model/update` 丟棄已儲存的 `litellm_params`，例如防護欄、`policies` 與 `request_timeout` - [PR #57412](https://github.com/BerriAI/litellm/pull/57412)
- 修正每模型支出查詢失敗或緩慢時 `GET /project/info` 回傳 500 或卡住的問題 - [PR #57936](https://github.com/BerriAI/litellm/pull/57936)
- 修正 `lite` TLS 對 requests 2.32.0 至 2.32.4 中僅在 certifi 的根憑證回傳 `CERTIFICATE_VERIFY_FAILED`，自 v1.114.0-dev.1 起損壞 - [PR #57989](https://github.com/BerriAI/litellm/pull/57989)
- 修正貼上 URL 的分支名稱含有斜線時 `POST /skill-hub/skills/import` 回傳 422 的問題 - [PR #58167](https://github.com/BerriAI/litellm/pull/58167)
- 修正 `lite login` 失敗時以 0 結束，以及逾時提示在非 SSO proxy 上指向 SSO 的問題 - [PR #58402](https://github.com/BerriAI/litellm/pull/58402)

## 效能 / 負載平衡 / 可靠性改善 {#performance--loadbalancing--reliability-improvements}

### 路由與備援 {#routing-and-fallbacks}

- 新增複雜度 router 中最多 32 個自訂 `tier_definitions` 的支援，從 8 個提高 - [PR #57102](https://github.com/BerriAI/litellm/pull/57102)
- 新增 `tpm_counts_cached_tokens`，將提示詞快取讀取排除在部署的 `tpm` 之外 - [PR #57308](https://github.com/BerriAI/litellm/pull/57308)
- 變更新工作階段前往最不忙碌的 Kubernetes pod - [PR #56996](https://github.com/BerriAI/litellm/pull/56996)
- 修正連線重試後無法讀取的串流，上游 4xx 錯誤現在浮現而非 500 - [PR #56173](https://github.com/BerriAI/litellm/pull/56173)
- 修正 auto-router 存取套用與直接存取不同的團隊模型權限的問題 - [PR #57271](https://github.com/BerriAI/litellm/pull/57271)
- 修正所有順序耗盡時有序容錯移轉隱藏第一個部署錯誤的問題 - [PR #57277](https://github.com/BerriAI/litellm/pull/57277)
- 修正自訂路由策略在重試時未收到 `_retry_skipped_deployment_ids` 的問題，自 v1.110.0 起損壞 - [PR #57332](https://github.com/BerriAI/litellm/pull/57332)
- 修正 `silent_model` 鏡像從未在 `/v1/messages` 與 `/v1/responses` 上觸發的問題 - [PR #57357](https://github.com/BerriAI/litellm/pull/57357)
- 修正有序容錯移轉 400 錯誤以 429 到達用戶端的問題 - [PR #57382](https://github.com/BerriAI/litellm/pull/57382)
- 修正已設定的備援目標忽略 `_target_order`，因而重試同一部署的問題，自 v1.110.0 起損壞 - [PR #57401](https://github.com/BerriAI/litellm/pull/57401)
- 修正關閉未讀取的同步 Router 串流使提供者連線保持開啟的問題 - [PR #57512](https://github.com/BerriAI/litellm/pull/57512)
- 修正呼叫者中繼資料在 `/v1/responses` 與 `/v1/messages` 上關閉 `silent_model` 鏡像的問題 - [PR #57553](https://github.com/BerriAI/litellm/pull/57553)
- 修正複雜度 router 親和性在後續呼叫上忽略 `model_group_affinity_config`、TTL 與 repin 設定的問題 - [PR #57803](https://github.com/BerriAI/litellm/pull/57803)
- 修正語意 `AutoRouter` 因嵌入工具結果或 harness 樣板而錯誤路由程式代理程式流量的問題 - [PR #57874](https://github.com/BerriAI/litellm/pull/57874)
- 修正設定 `base_url` 的萬用字元部署不列出任何模型的問題，自 v1.111.0 起損壞 - [PR #57916](https://github.com/BerriAI/litellm/pull/57916)
- 修正以 id、別名或路由群組到達的萬用字元部署將 `*` 作為模型傳送至上游的問題，自 v1.114.0-dev.1 起損壞 - [PR #58038](https://github.com/BerriAI/litellm/pull/58038)
- 修正 silent model 鏡像丟棄主要請求 `store: false` 退出選項的問題 - [PR #58119](https://github.com/BerriAI/litellm/pull/58119)
- 修正工具結構描述欄位命名為 `model` 時略過 silent model 鏡像的問題 - [PR #58120](https://github.com/BerriAI/litellm/pull/58120)
- 修正複雜度 router 中冷啟動呼叫者被取消時重複建立路由索引的問題 - [PR #58124](https://github.com/BerriAI/litellm/pull/58124)
- 修正 router 在每次設定同步時重建每群組加密內容親和性檢查的問題 - [PR #58224](https://github.com/BerriAI/litellm/pull/58224)、[PR #58342](https://github.com/BerriAI/litellm/pull/58342)
- 修正一個 Router 的 `default_fallbacks` 套用至其他 Router，使其在從未設定的備援上重試的問題 - [PR #58483](https://github.com/BerriAI/litellm/pull/58483)
- 修正串流 `/v1/responses` 與 `/v1/completions` 在串流開啟後忽略 `max_parallel_requests` 的問題 - [PR #58488](https://github.com/BerriAI/litellm/pull/58488)

### 快取 {#caching}

- 新增為新連線重新讀取已輪替的 Redis 密碼，避免輪替後的 `WRONGPASS` - [PR #57714](https://github.com/BerriAI/litellm/pull/57714)、[PR #58138](https://github.com/BerriAI/litellm/pull/58138)、[PR #58139](https://github.com/BerriAI/litellm/pull/58139)
- 修正僅影像設定不同的請求共用一個快取項目的問題 - [PR #56887](https://github.com/BerriAI/litellm/pull/56887)

### 部署 {#deployment}

- 新增由控制平面管理的全隊模型，它也會重設已漂移的全隊團隊預算 - [PR #55606](https://github.com/BerriAI/litellm/pull/55606)
- 新增由控制平面依金鑰別名管理的全隊虛擬金鑰限制 - [PR #55616](https://github.com/BerriAI/litellm/pull/55616)
- 新增原生 Global Control Plane 元件至 Helm chart - [PR #55623](https://github.com/BerriAI/litellm/pull/55623)
- 新增 Helm `extraEnvMap` 供分層 values 檔案使用，並保持 `proxy_config` float（如 `4e-06`）的型別 - [PR #56997](https://github.com/BerriAI/litellm/pull/56997)
- 新增跨資料平面的全隊團隊、模型與金鑰刪除與釋放 - [PR #57735](https://github.com/BerriAI/litellm/pull/57735)
- 新增 `GET /api/v1/fleet/drift`，回報每個資料平面上未受管理的物件與欄位漂移 - [PR #57742](https://github.com/BerriAI/litellm/pull/57742)
- 新增 Redis 交易緩衝區清單的 TTL 與最大長度上限，以及 Prometheus 佇列大小量測器 - [PR #57883](https://github.com/BerriAI/litellm/pull/57883)
- 改善 Docker 映像檔大小，移除 1.21 GB 的重複擁有權層 - [PR #57006](https://github.com/BerriAI/litellm/pull/57006)
- 變更 Docker 映像檔使用 Prisma OpenSSL build 3.5.10 - [PR #57523](https://github.com/BerriAI/litellm/pull/57523)
- 修正 pgbouncer 就緒檢查引發錯誤時留下孤兒程序並失去監督的問題 - [PR #57514](https://github.com/BerriAI/litellm/pull/57514)
- 修正沒有 `WORKER_CONFIG` 的服務忽略設定儲存桶並以空模型清單啟動的問題 - [PR #57548](https://github.com/BerriAI/litellm/pull/57548)
- 修正控制平面轉發管理路由，例如 `/v1/access_group`、政策與專案 - [PR #57727](https://github.com/BerriAI/litellm/pull/57727)
- 修正 `litellm` 主控台指令在直接以 `maturin build` 建置的套件上無法啟動的問題，自 v1.111.0-dev.1 起損壞 - [PR #57789](https://github.com/BerriAI/litellm/pull/57789)
- 修正 `lite autoroute stop` 使 proxy worker 程序持續執行且連接埠被占用的問題 - [PR #57844](https://github.com/BerriAI/litellm/pull/57844)
- 修正 `store_model_in_db` 關閉時閘道忽略 admin UI 中儲存的協調 Redis 的問題 - [PR #58295](https://github.com/BerriAI/litellm/pull/58295)、[PR #58306](https://github.com/BerriAI/litellm/pull/58306)
- 修正資料庫中儲存的協調 Redis 僅到達速率限制器，未到達支出計數器與驗證快取的問題 - [PR #58305](https://github.com/BerriAI/litellm/pull/58305)

### 效能 {#performance}

- 新增每部署上游 `keepalive_timeout` - [PR #57898](https://github.com/BerriAI/litellm/pull/57898)
- 改善 Entra JWT 請求，`enable_redis_auth_cache` 開啟時略過未使用的 Redis 讀取 - [PR #56737](https://github.com/BerriAI/litellm/pull/56737)
- 改善成本計算速度，每個模型列僅建立一次價格資料 - [PR #56846](https://github.com/BerriAI/litellm/pull/56846)
- 改善 `import litellm` 時間，僅在第一次文字完成時載入 OpenAI SDK 資源 - [PR #56976](https://github.com/BerriAI/litellm/pull/56976)
- 改善延遲，`LITELLM_RUST_FIRST` 下轉發至 Python 的保持連線請求約減少 44 ms - [PR #57005](https://github.com/BerriAI/litellm/pull/57005)
- 改善封鎖事件迴圈的成本對應重新載入，僅掃描對應一次 - [PR #57581](https://github.com/BerriAI/litellm/pull/57581)
- 改善匯入時間約 90 ms，在首次使用時建立 Interactions 與 logger 結構描述 - [PR #57616](https://github.com/BerriAI/litellm/pull/57616)
- 改善 `import litellm` 時間，在首次使用時載入 OpenAI Assistants SDK 型別 - [PR #57667](https://github.com/BerriAI/litellm/pull/57667)
- 改善 `import litellm` 時間，在首次使用時載入 `requests`、`jinja2` 與 `yaml` - [PR #57856](https://github.com/BerriAI/litellm/pull/57856)
- 改善 JWT 呼叫者，`allow_requests_on_db_unavailable` 開啟時以 Rust 提供服務 - [PR #57910](https://github.com/BerriAI/litellm/pull/57910)
- 改善驗證與速率限制檢查，重用 router 模型群組中繼資料而非每請求重建 - [PR #58385](https://github.com/BerriAI/litellm/pull/58385)
- 修正 router 呼叫前檢查每請求使用約兩倍 CPU 的問題，自 v1.113.0 起損壞 - [PR #57356](https://github.com/BerriAI/litellm/pull/57356)

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.114.0...v1.115.0
