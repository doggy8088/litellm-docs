---
title: "LiteLLM v1.108.33 (LTS) 強化 MCP 登入、防護欄輸入與請求檢查"
description: "MCP OAuth 登入僅在允許清單內時才能連到內部主機且不再跟隨重新導向，自訂程式碼防護欄改收到純值，失敗的請求不再計入自訂防護欄成本。"
slug: "v1-108-33"
date: 2026-12-18T02:45:43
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

`v1.108.33` 是 1.108 LTS 發行線上的修補版本。`lts` 映像檔標籤一律指向最新的 LTS 版本，因此拉取 `docker.litellm.ai/berriai/litellm:lts` 即可停留在最新的 LTS 修補版本。請參閱 [LTS pilot](/docs/enterprise/lts_pilot)。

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
docker.litellm.ai/berriai/litellm:1.108.33
```

</TabItem>
<TabItem value="pip" label="Pip">

```bash
pip install 'litellm[proxy]==1.108.33'
```

</TabItem>
</Tabs>

此版本已發佈為 [`ghcr.io/berriai/litellm:v1.108.33`](https://github.com/BerriAI/litellm/pkgs/container/litellm)。請參閱 [GitHub release](https://github.com/BerriAI/litellm/releases/tag/v1.108.33) 與完整的 [releases 頁面](https://github.com/BerriAI/litellm/releases)。

:::danger 重大變更

自 [`v1.108.32`](/release_notes/v1.108.32/v1-108-32) 以來的變更，升級時需要採取行動。

**MCP OAuth 登入僅在您將其加入允許清單時才能連到內部身分提供者。**LiteLLM 現在僅在內部位址的主機位於 `user_url_allowed_hosts` 中時，才會將 MCP OAuth token 與註冊請求傳送至該位置。在您加入之前，升級前新增的 MCP 伺服器、會自動尋找登入 URL 的伺服器（包括以 `issuer` 設定的伺服器），以及 Admin UI 的 Authorize & Fetch Token 按鈕，登入都會失敗。請在升級前將身分提供者的主機名稱加入 `general_settings.user_url_allowed_hosts`，例如 `user_url_allowed_hosts: ["idp.corp.internal"]`。`general_settings` 中的清單會取代 `litellm_settings` 中的整份清單，因此請一併複製您已在該處允許的任何主機。位於公開位址的身分提供者（例如 Okta、Entra ID 與 Auth0）不受影響。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**MCP OAuth 登入會自行查詢每個主機名稱。**若您的閘道僅能透過 HTTP proxy 連上網際網路，MCP OAuth 登入會以 503 失敗，即使是 Okta、Entra ID 或 Auth0 亦然，且允許清單也無濟於事。請設定 `general_settings.user_url_validation: false`，或對於使用用戶端認證的伺服器，在 `config.yaml` 中設定其 `token_url`。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**對外 MCP 請求不再跟隨重新導向。**OAuth token 與註冊請求在遇到任何重新導向時都會失敗，即使導向同一主機亦然。OpenAPI 工具呼叫不再跟隨導向不同主機的重新導向，而 URL 會重新導向至另一主機登入頁面的 MCP 伺服器現在不會顯示任何工具。請將伺服器的 `token_url`、`registration_url` 或基底 URL 設定為最終 URL。登入期間的瀏覽器重新導向（例如您的 OAuth 回呼）不受影響。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**以 OpenAPI 為基礎的 MCP 工具僅在您核准時才會呼叫內部位址。**當規格的 `servers` 欄位列出您未設定的內部位址時，請將該位址設定為伺服器的基底 URL，或將其主機加入 `user_url_allowed_hosts`。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**`general_settings.user_url_validation: false` 可還原上述 MCP 變更的舊行為。**它也會關閉 LiteLLM 對每個對外 URL 的位址檢查，因此建議優先使用允許清單。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**自訂程式碼防護欄改收到純值，而非 LiteLLM 的內部物件。**請求中繼資料現在僅包含文字、數字、清單與字典，原本為 enum 的值則為純字串。`request_data["metadata"]["user_api_key_auth"]` 不再傳入，因此 `metadata["user_api_key_auth"]` 會使請求以 500 失敗，而 `metadata.get("user_api_key_auth")` 會傳回 `None`。串流 `/v1/messages` 請求上的工具呼叫為字典。請從 `request_data["user_id"]`、`request_data["team_id"]` 或 `request_data["end_user_id"]` 讀取呼叫者（扁平的 `metadata["user_api_key_*"]` 金鑰仍可運作），並以字典存取方式讀取工具呼叫，例如 `tc["function"]["name"]`。若要如以往傳入中繼資料，請在防護欄上設定 `full_request_metadata: true`。即使使用此設定，仍不會傳入 `user_api_key_auth`。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**自訂防護欄自身的成本不再於失敗的請求上計費。**記錄回呼僅會看到已計費的防護欄成本。請設定 `general_settings.bill_all_guardrail_entries_on_failure: true`，以如以往計入這些成本。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

**金鑰設定會套用到 `Content-Type` 與內文不符的請求。**例如標示為 `multipart/form-data` 的 JSON 內文，現在會經過金鑰的允許模型與其他金鑰設定，而金鑰不允許的請求會傳回 401 或 403。請傳送與內文相符的 `Content-Type`。請參閱 [PR #59551](https://github.com/BerriAI/litellm/pull/59551)。

:::

`v1.108.33` 是建立在 [`v1.108.32`](/release_notes/v1.108.32/v1-108-32) 之上的修補版本。它新增了 `bill_all_guardrail_entries_on_failure` 與 `full_request_metadata` 設定，且沒有資料庫遷移。`v1.108.33` 標籤指向 [`669f440`](https://github.com/BerriAI/litellm/commit/669f44005e52b6d6b863c638a96bf55140ff63bd)。

### 變更內容 {#whats-changed}

- **MCP：** 變更 OAuth token 與註冊請求，僅在允許清單內時才能連到內部位址 - [PR #59551](https://github.com/BerriAI/litellm/pull/59551), [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **MCP：** 變更 OAuth token 與註冊請求，不再跟隨重新導向 - [PR #59551](https://github.com/BerriAI/litellm/pull/59551), [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **MCP：** 變更 OpenAPI 工具呼叫，不再跟隨導向另一主機的重新導向 - [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **防護欄：** 變更自訂程式碼防護欄，使其收到純值，且不再傳入 `user_api_key_auth` - [PR #59551](https://github.com/BerriAI/litellm/pull/59551), [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **成本追蹤與定價：** 變更失敗的請求，除非開啟 `bill_all_guardrail_entries_on_failure`，否則不計入自訂防護欄成本 - [PR #59551](https://github.com/BerriAI/litellm/pull/59551)
- **金鑰、團隊與驗證：** 修正金鑰設定未套用到 `Content-Type` 與內文不符之請求的問題 - [PR #59551](https://github.com/BerriAI/litellm/pull/59551), [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **其他：** 修正以 UTF-16 傳送的 JSON 請求內文以 400 錯誤失敗的問題 - [PR #59566](https://github.com/BerriAI/litellm/pull/59566)
- **記錄與可觀測性：** 修正欄位型別錯誤的支出記錄列被捨棄的問題，該欄位現在會留空 - [PR #59566](https://github.com/BerriAI/litellm/pull/59566)

每項變更都是回溯移植至 1.108 LTS 發行線的變更，連結如上。相同的 MCP、防護欄與請求變更也隨 [`v1.112.9`](/release_notes/v1.112.9/v1-112-9)、[`v1.113.7`](/release_notes/v1.113.7/v1-113-7) 與 [`v1.114.1`](/release_notes/v1.114.1/v1-114-1) 一同發佈。 {/* keep-version-note */}

## 完整變更記錄 {#full-changelog}

https://github.com/BerriAI/litellm/compare/v1.108.32...v1.108.33
