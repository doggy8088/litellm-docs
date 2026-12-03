import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 速率限制 {#rate-limits}

{/* keep-version-note */}

速率限制會限制呼叫者傳送流量的速度。您可以在金鑰、內部使用者、團隊、代理程式或客戶上設定每分鐘 token 上限（`tpm_limit`）與每分鐘請求上限（`rpm_limit`），在金鑰上設定並行請求上限（`max_parallel_requests`），並在金鑰與團隊上設定依模型劃分的上限（`model_tpm_limit`、`model_rpm_limit`）。若要改以美元限制支出，請見[預算](./budgets.md)。[動態速率限制](./dynamic_rate_limit.md)會在金鑰與團隊之間共用模型的容量，[輸入與輸出 token 速率限制](./io_token_rate_limits.md)會在部署上分別限制輸入與輸出 token，[速率限制層級](./rate_limit_tiers.md)則會將可重複使用的上限指派給金鑰。

## 設定速率限制 {#set-rate-limits}

速率限制適用於任何設定 `tpm_limit` 或 `rpm_limit` 的金鑰、使用者或團隊，以及任何設定 `max_parallel_requests` 的金鑰，無論角色為何。主金鑰除非您加以設定，否則沒有限制，因此請使用帶有明確上限的虛擬金鑰進行測試。

### TPM 速率限制類型（輸入／輸出／總計） {#tpm-rate-limit-type-inputoutputtotal}

預設情況下，TPM（每分鐘 token 數）速率限制會計入**總 token 數**（輸入＋輸出）。您可以改為設定為只計入輸入 token 或只計入輸出 token。

請在 `config.yaml` 中設定 `token_rate_limit_type`：

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  token_rate_limit_type: "output"  # Options: "input", "output", "total" (default)
```

| 值 | 說明 |
|-------|-------------|
| `total` | 計入總 token 數（提示＋補全）。**預設行為。** |
| `input` | 只計入提示／輸入 token |
| `output` | 只計入補全／輸出 token |

此設定會全域套用至所有 TPM 速率限制檢查（金鑰、使用者、團隊等）。

### 預估輸出 Token（未附 `max_tokens` 的請求） {#estimated-output-tokens-requests-without-max_tokens}

TPM 上限的執行方式，是在呼叫前先保留 token，並在呼叫後依實際用量進行核對。當請求省略 `max_tokens`／`max_completion_tokens` 時，LiteLLM 必須猜測要保留多少輸出 token，而內建的猜測值是所有金鑰、團隊與模型共用的單一靜態預估值。

這個猜測值在兩個方向上都可能出錯。如果模型實際輸出的量高於預估值，並行請求都會在保留不足的情況下獲准，待其完成後，區間便會超出上限。如果實際輸出的量遠低於預估值，過度保留便會阻擋預算本可服務的請求。

請以 `default_estimated_output_tokens`（單一值）與 `default_estimated_output_tokens_per_model`（模型名稱對應值的對照表）宣告您的模型實際輸出的量。兩者都可以在金鑰與團隊上設定。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "tpm_limit": 1000000,
  "default_estimated_output_tokens": 2048,
  "default_estimated_output_tokens_per_model": {
    "{{openai_large}}": 4096,
    "{{openai_small}}": 1024
  }
}'
```

同樣的兩個欄位也適用於 `/team/new` 與 `/team/update`，且都可以在管理介面的金鑰與團隊設定頁面中編輯。

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "default_estimated_output_tokens": 4096,
  "default_estimated_output_tokens_per_model": {"{{openai_large}}": 8192}
}'
```

**預留輸出額度的解析順序**，第一個符合者勝出：

| 優先順序 | 來源 |
| --- | --- |
| 1 | 請求的 `max_tokens` 或 `max_completion_tokens` |
| 2 | 金鑰的 `default_estimated_output_tokens_per_model[model]` |
| 3 | 金鑰的 `default_estimated_output_tokens` |
| 4 | 團隊的 `default_estimated_output_tokens_per_model[model]` |
| 5 | 團隊的 `default_estimated_output_tokens` |
| 6 | 內建靜態預估值 |

值必須為正整數，管理端點會以 `422` 拒絕其他任何值，並指明違規的欄位。遺失的值，或因直接寫入 `metadata` 而非透過這些欄位而格式錯誤的值，會落入下一個層級，因此未宣告任何值的金鑰，其行為與目前完全相同。內嵌請求不受影響，因為它們不會產生輸出 token。

:::tip
請依該模型觀察到的輸出分布來設定預估值，取 p95 左右，而非其最大上下文。宣告**高於**模型實際輸出量的值，會限制預算本可服務的流量：如果宣告值加上輸入預估值超出請求所對照的上限，每個這類請求都會被拒絕，且 Proxy 會在偵錯層級記錄保留量與上限，讓您了解原因。宣告**低於**模型實際輸出量的值，比完全不宣告更糟，因為保留量屆時會小於內建預估值，更多並行請求會在實際用量落地前獲准。
:::

:::note
Proxy 對於最小適用 TPM 上限低於 4096 的租戶，已有硬性上限，會注入 `max_tokens`，數值為該上限的四分之一。比該上限更大的宣告值會提高上限，因此您絕不會被截斷至低於您所說的模型輸出量。比該上限更小的宣告值會被忽略，因為預估值描述的是典型回應，不得默默截斷長尾。
:::

<Tabs>
<TabItem value="per-team" label="依團隊">

使用 `/team/new` 或 `/team/update`，將速率限制保存下來，套用至團隊的多把金鑰。

```shell
curl --location 'http://0.0.0.0:4000/team/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"team_id": "my-prod-team", "tpm_limit": 20, "rpm_limit": 4}'
```

[**請見 API 參考**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="per-team-model" label="依團隊依模型">

**依模型為團隊設定速率限制**

使用 `model_rpm_limit` 與 `model_tpm_limit`，為團隊設定每個模型的速率限制。這些上限適用於團隊中所有金鑰，並由金鑰繼承，除非在金鑰層級覆寫。

使用 `/team/new` 或 `/team/update`，並以 `model_rpm_limit` 與 `model_tpm_limit` 作為模型名稱對應上限的字典：

```shell
curl --location 'http://0.0.0.0:4000/team/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
  "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
}'
```

**更新已有團隊的依模型上限：**

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
  "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
}'
```

**替代做法：使用 metadata**

您也可以透過 `metadata` 欄位傳遞依模型的上限：

```shell
curl --location 'http://0.0.0.0:4000/team/update' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
  "team_id": "my-prod-team",
  "metadata": {
    "model_rpm_limit": {"{{openai_large}}": 100, "{{openai_small}}": 200},
    "model_tpm_limit": {"{{openai_large}}": 10000, "{{openai_small}}": 20000}
  }
}'
```

**解析順序：** 當金鑰屬於某個團隊時，速率限制的解析順序為：**金鑰 metadata > 金鑰 model_max_budget > 團隊 metadata**。金鑰可以使用自己的 `model_rpm_limit` 或 `model_tpm_limit` 覆寫團隊層級的依模型上限。

#### 依模型速率限制與備援 {#per-model-rate-limits-and-fallbacks}

預設情況下，當請求超出某個金鑰、團隊、組織、專案或客戶的 `model_rpm_limit`／`model_tpm_limit`，且 `router_settings.fallbacks` 中有該模型的項目時，LiteLLM 會在備援模型上重試請求。備援模型會依呼叫者對該模型的依模型上限獲准，且用戶端會從備援收到 200，並附上 `x-litellm-attempted-fallbacks: 1` 與 `x-litellm-fallback-reason: rate_limit:<scope>`，例如當客戶的依模型上限造成跳轉時，原因為 `rate_limit:model_per_end_user`。非依模型劃分的上限，例如客戶或金鑰的整體 `tpm_limit`，仍會在每個模型上回傳 429。

若要讓依模型的金鑰、團隊、組織與專案上限成為回傳 429 的硬性上限，請設定：

```yaml
general_settings:
  disable_fallbacks_on_per_model_rate_limits: true
```

其他本機速率限制（例如金鑰的整體 `rpm_limit`）仍維持現有的備援行為。

**驗證：** 發出 `/chat/completions` 請求，並檢查回應標頭 `x-litellm-key-remaining-requests-{model}` 與 `x-litellm-key-remaining-tokens-{model}`，確認該模型的專屬上限。

[**請見 API 參考**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="per-user" label="依內部使用者">

使用 `/user/new` 或 `/user/update`，將速率限制保存下來，套用至內部使用者的多把金鑰。

```shell
curl --location 'http://0.0.0.0:4000/user/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"user_id": "krrish@berri.ai", "tpm_limit": 20, "rpm_limit": 4}'
```

[**請見 API 參考**](https://docs.litellm.ai/api-reference/#tag/Internal~20User~20management/new_user_user_new_post)

**預期回應**

```json
{
    "key": "sk-sA7VDkyhlQ7m8Gt77Mbt3Q",
    "expires": "2024-01-19T01:21:12.816168",
    "user_id": "krrish@berri.ai"
}
```

</TabItem>
<TabItem value="per-key" label="依金鑰">

如果只想為該金鑰設定，請使用 `/key/generate`。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"max_parallel_requests": 10, "tpm_limit": 20, "rpm_limit": 4}'
```

**預期回應**

```json
{
    "key": "sk-ulGNRXWtv7M0lFnnsQk0wQ",
    "expires": "2024-01-18T20:48:44.297973",
    "user_id": "78c2c8fc-c233-43b9-b0c3-eb931da27b84"  // auto-generated
}
```

</TabItem>
<TabItem value="per-key-model" label="依 API 金鑰依模型">

**依模型為每個 API 金鑰設定速率限制**

設定 `model_rpm_limit` 與 `model_tpm_limit`，即可依模型為每個 API 金鑰設定速率限制。此處的 `{{openai_large}}` 是在 [litellm config.yaml](configs.md) 上設定的 `model_name`。

```shell
curl --location 'http://0.0.0.0:4000/key/generate' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"model_rpm_limit": {"{{openai_large}}": 2}, "model_tpm_limit": {"{{openai_large}}": 1000}}'
```

**預期回應**

```json
{
    "key": "sk-ulGNRXWtv7M0lFnnsQk0wQ",
    "expires": "2024-01-18T20:48:44.297973"
}
```

**驗證此金鑰上的模型速率限制**

發出 `/chat/completions` 請求，並檢查 `x-litellm-key-remaining-requests-<model>` 標頭是否回傳。

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-ulGNRXWtv7M0lFnnsQk0wQ" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

**預期標頭**

```shell
x-litellm-key-remaining-requests-{{openai_large}}: 1
x-litellm-key-remaining-tokens-{{openai_large}}: 179
```

這些標頭顯示金鑰 `sk-ulGNRXWtv7M0lFnnsQk0wQ` 在 `{{openai_large}}` 上還剩 1 次請求與 179 個 token。

</TabItem>
<TabItem value="per-agent" label="依代理程式">

在向 [Agent Gateway](../a2a.md) 註冊的代理程式上設定速率限制。

**代理程式層級上限**會限制所有工作階段的總輸送量：

```shell
curl -X POST 'http://0.0.0.0:4000/v1/agents' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"agent_name": "my-agent", "agent_card_params": {"name": "my-agent", "description": "My agent", "url": "http://my-agent:8080", "version": "1.0.0"}, "tpm_limit": 100000, "rpm_limit": 100}'
```

**工作階段層級上限**會限制每個個別工作階段的輸送量：

```shell
curl -X POST 'http://0.0.0.0:4000/v1/agents' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{"agent_name": "my-agent", "agent_card_params": {"name": "my-agent", "description": "My agent", "url": "http://my-agent:8080", "version": "1.0.0"}, "session_tpm_limit": 50000, "session_rpm_limit": 50}'
```

使用 `PATCH /v1/agents/{agent_id}` 更新現有代理程式的上限：

```shell
curl -X PATCH 'http://localhost:4000/v1/agents/<agent_id>' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "tpm_limit": 200000,
    "rpm_limit": 200,
    "session_tpm_limit": 50000,
    "session_rpm_limit": 50
  }'
```

若要限制單一工作階段內的呼叫次數或美元支出，請見[代理程式工作階段預算](../a2a_iteration_budgets.md)。

</TabItem>
<TabItem value="per-end-user" label="適用於客戶">

:::info

您也可以在管理介面的 **Budgets** 頁面上以 **Create Budget** 建立預算。

:::

使用此方式，為傳遞給 `/chat/completions` 的 `user` 設定速率限制，無需為每位客戶建立金鑰。請見[客戶](./customers.md)，了解客戶身分的運作方式。

#### 步驟 1. 建立預算 {#step-1-create-budget}

在預算上設定 `tpm_limit`（如有需要，也可以傳遞 `rpm_limit`）。兩者皆為選填；兩者皆未設定的預算不會對其客戶套用 LiteLLM 的 TPM 或 RPM 上限，只會套用提供者的速率限制。

```shell
curl --location 'http://0.0.0.0:4000/budget/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
    "budget_id" : "free-tier",
    "tpm_limit": 5
}'
```

#### 步驟 2. 以預算建立 `Customer` {#step-2-create-customer-with-budget}

建立這位新客戶時，我們使用步驟 1 的 `budget_id="free-tier"`。

```shell
curl --location 'http://0.0.0.0:4000/customer/new' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--header 'Content-Type: application/json' \
--data '{
    "user_id" : "customer-1",
    "budget_id": "free-tier"
}'
```

#### 步驟 3. 在 `/chat/completions` 請求中傳遞 `user_id` {#step-3-pass-user_id-id-in-chatcompletions-requests}

將步驟 2 的 `user_id` 以 `user="customer-1"` 的形式傳遞。

```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "llama3",
    "user": "customer-1",
    "messages": [
        {
        "role": "user",
        "content": "gm"
        }
    ]
}'
```

</TabItem>
</Tabs>

### 影片產生的速率限制 {#rate-limits-for-video-generation}

Veo 依產生的影片秒數計價，而非依 token 計價，因此適用的是 RPM 上限。在 `/v1/videos` 路由上，建立影片、編輯影片、每次狀態檢查與下載內容，各自會計為金鑰與團隊 `rpm_limit` 的一次請求。每隔幾秒輪詢狀態的用戶端，使用的請求數會遠多於其建立的影片數，因此請同時依輪詢頻率與新影片設定 `rpm_limit`。

`tpm_limit` 不會阻擋影片呼叫，因為它們回報的 token 數為 0。支出會計在產生請求上，依模型的每秒價格計算。例如，一支 4 秒的 `vertex_ai/veo-3.1-lite-generate-001` 影片會為金鑰增加 $0.20，狀態檢查則增加 $0。編輯會依其回傳影片的長度，在編輯請求上收費。

當影片呼叫超出 RPM 上限時，Proxy 會回傳 `429`，並附上 `retry-after` 標頭與指明所觸及上限的訊息：

```json
{
  "error": {
    "message": "Rate limit exceeded for api_key: <hashed key>. Limit type: requests. Current limit: 3, Remaining: 0. Limit resets at: 2026-11-30 17:03:52 UTC",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

當觸及的是團隊上限時，訊息會以 `Rate limit exceeded for team: <team_id>` 開頭。

### 多執行個體速率限制 {#multi-instance-rate-limiting}

在多個 Proxy 執行個體之間，tpm、rpm 與 `max_parallel_requests` 計數器會透過 Redis 共用，因此每個執行個體都會強制執行相同的上限。請將每個執行個體指向相同的 Redis，使用 `general_settings.coordination_redis` 或 `REDIS_*` 環境變數。請見[硬性速率限制強制執行](#hard-rate-limit-enforcement-fail-closed)，了解 Redis 無法連線時會發生的情況。

### 硬性速率限制強制執行（fail closed） {#hard-rate-limit-enforcement-fail-closed}

在多個執行個體之間，tpm、rpm 與 max_parallel_requests 計數器存放在 Redis（`general_settings.coordination_redis` 或 `REDIS_*` 環境變數）中，因此每個執行個體都會強制執行相同的上限。在 Redis 無法連線期間，每個執行個體會改用自身記憶體中的計數器並繼續提供服務，因此 `rpm_limit: 2` 的金鑰在每個執行個體上最多可獲准 2 次請求，N 個執行個體合計為上限的 N 倍，直到 Redis 恢復。

對於即使 Redis 停機也必須將已設定的速率限制作為硬性上限的部署，請設定 `fail_closed_rate_limit_enforcement`：

```yaml
general_settings:
  fail_closed_rate_limit_enforcement: true
```

啟用後，無法對照 Redis 驗證計數器的請求會被拒絕，並回傳 `503`，而非依每個執行個體的計數器獲准。之所以回傳 `503` 而非 `429`，是為了讓用戶端與負載平衡器能夠區分 Redis 停機與速率限制。此設定在 Redis 正常回應時不會改變任何行為，未帶速率限制的請求不受影響，且請求後的記帳仍為盡力而為，因此已獲准的請求絕不會在事後失敗。

若要讓服務在 Redis 停機期間繼續以每個執行個體的上限提供服務，請保持此設定關閉（預設值）。沒有 Redis 時，此設定沒有效果：以開啟此設定且未設定 Redis 的方式啟動的 Proxy 會記錄警告，並繼續依每個執行個體強制執行上限。由 `LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` 選取的舊版限制器同樣會忽略此設定。
