import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# 服務帳戶 {#service-accounts}

如果您想建立不屬於特定使用者、而是為正式環境專案建立的 Virtual Keys，請使用此功能

為什麼要使用服務帳戶金鑰？
  - 防止使用者被刪除時，金鑰也被刪除。
  - 對金鑰套用團隊限制，而不是團隊成員限制。

## 服務帳戶與一般金鑰 {#service-account-vs-regular-keys}

| 功能 | 一般金鑰 | 服務帳戶金鑰 |
|---------|------------|-------------------|
| `user_id` | 選填 | 一律 `null` |
| `team_id` | 選填 | 必填 |
| 套用的限制 | 視金鑰是個人範圍或團隊範圍而定 | 金鑰與團隊限制，不含個人或團隊成員限制 |
| 使用者被刪除時，金鑰也會被刪除嗎？ | 是 | 否 |
| 中的 `service_account_id` metadata | 未設定 | 一旦設定即不可變更 |
| `team_member_key_duration` | 繼承 | 不繼承 |

:::info 服務帳戶無法擔任管理員角色

服務帳戶金鑰沒有所屬使用者，因此其 `user_id` 一律為 `null`。LiteLLM 會從擁有金鑰的使用者取得金鑰的 proxy 角色，因此這把金鑰永遠不會以 proxy 管理員的身分執行。在其所屬團隊內，它以 `user` 團隊角色執行。在團隊的[成員權限](./access_control.md#team-member-permissions)允許的情況下，它可以在該團隊內建立或更新金鑰，而且永遠不會以團隊管理員的身分執行。

若要進行管理員自動化，請建立專用的內部使用者：為全 proxy 的變更授予 `proxy_admin` 角色，為唯讀工作授予 `proxy_admin_viewer`，為單一團隊的變更授予團隊 `admin` 角色，再產生一把由該使用者擁有的金鑰。刪除使用者也會一併刪除其金鑰，因此請讓此帳戶與任何個人帳戶分開。請參閱[服務帳戶](./multi_tenant_architecture.md#service-accounts)，了解此身分與其他身分的比較方式。

:::

## 預算與限制 {#budgets--limits}

服務帳戶金鑰使用團隊的限制，也可以有自己的限制。請參閱[預算優先順序](./access_management/inheritance.md#budgets)，了解這些上限如何組合。

- 在金鑰上設定 `max_budget`、`tpm_limit` 或 `rpm_limit`，以新增金鑰專屬限制。
- `team_member_key_duration`（一項控制團隊成員金鑰有效期長度的企業功能）不適用於服務帳戶金鑰。

## 使用方式 {#usage}

使用 `/key/service-account/generate` 端點來產生服務帳戶金鑰。

```bash
curl -L -X POST 'http://localhost:4000/key/service-account/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "team_id": "my-unique-team"
}'
```

### `service_account_id` 欄位 {#service_account_id-field}

您可以選擇在 `service_account_id` 中提供 `metadata`，為金鑰提供穩定、可供人類閱讀的識別碼：

```bash
curl -L -X POST 'http://localhost:4000/key/service-account/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "team_id": "my-unique-team",
    "metadata": {
        "service_account_id": "my-ci-pipeline"
    }
}'
```

**不可變更規則。** 一旦 `service_account_id` 設定完成，就無法變更：

| 操作 | 結果 |
|-----------|--------|
| 以不同值覆寫 | `400` 錯誤 |
| 明確設定為 `null` | `400` 錯誤 |
| 傳送 `metadata: null`（會將其清除） | `400` 錯誤 |
| 更新時完全省略 `metadata` | 安全 — 既有值會保留 |
| 重新傳送相同值 | 允許（無操作） |

## AI API 金鑰的預設路由 {#default-routes-for-ai-api-keys}

若要讓新的服務帳戶金鑰讀取自己的花費與金鑰資訊，請在 Admin UI 中選取 **AI APIs**，或對 `POST /key/service-account/generate` 傳送 `"key_type": "llm_api"`。請在 proxy 組態中設定這些路由。花費報告需要 Enterprise 授權。

```yaml
litellm_settings:
  default_key_generate_params:
    allowed_routes:
      - llm_api_routes
      - /key/spend/report
      - /key/info
```

設定的清單必須包含 `llm_api_routes`。符合資格的額外路由為 `/key/spend/report`、`/key/info`、`/key/health`、`/model/info`、`/v1/model/info`、`/v2/model/info` 與 `/model_group/info`。Proxy 會忽略為這些金鑰設定的其他項目，包括管理路由群組與萬用字元。花費報告與金鑰資訊路由的作用範圍限於呼叫的金鑰，即使其他金鑰屬於同一團隊也是如此。

[預設路由](./virtual_keys.md#default-keygenerate-params)會在建立時套用。在 API 中省略 `key_type`，可保留服務帳戶的一般路由行為，包括在團隊授予該權限時建立團隊金鑰的能力。

## 範例 - 針對所有服務帳戶請求要求 `user` 參數 {#example---require-user-param-for-all-service-account-requests}

### 1. 為服務帳戶設定設定 {#1-set-settings-for-service-accounts}

如果您想建立只適用於服務帳戶金鑰的設定，請設定 `service_account_settings`

```yaml
general_settings:
    service_account_settings: 
        enforced_params: ["user"] # this means the "user" param is enforced for all requests made through any service account keys
```

### 2. 在 LiteLLM Proxy Admin UI 建立服務帳戶金鑰 {#2-create-service-account-key-on-litellm-proxy-admin-ui}

<Image img={require('../../img/create_service_account.png')} />

### 3. 測試服務帳戶金鑰  {#3-test-service-account-key}

<Tabs>

<TabItem value="Unsuccessful call" label="Unsuccessful call">

```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer <sk-your-service-account>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "hello"
        }
    ]
}'
```

預期回應

```json
{
  "error": {
    "message": "BadRequest please pass param=user in request body. This is a required param for service account",
    "type": "bad_request_error",
    "param": "user",
    "code": "400"
  }
}
```

</TabItem>

<TabItem value="Successful call" label="Successful call">

```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer <sk-your-service-account>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "hello"
        }
    ],
    "user": "test-user"
}'
```

預期回應

```json
{
  "id": "chatcmpl-ad9595c7e3784a6783b469218d92d95c",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "\n\nHello there, how may I assist you today?",
        "role": "assistant",
        "tool_calls": null,
        "function_call": null
      }
    }
  ],
  "created": 1677652288,
  "model": "{{openai_small}}",
  "object": "chat.completion",
  "system_fingerprint": "fp_44709d6fcb",
  "usage": {
    "completion_tokens": 12,
    "prompt_tokens": 9,
    "total_tokens": 21,
    "completion_tokens_details": null
  },
  "service_tier": null
}
```

</TabItem>

</Tabs>
