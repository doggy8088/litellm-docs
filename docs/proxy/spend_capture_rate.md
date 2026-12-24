---
title: 提供者成本對帳
description: 比較 LiteLLM 為 OpenAI、Anthropic、Amazon Bedrock、Azure 與 Vertex AI 追蹤的支出與各提供者開立帳單的金額，並可透過警示、Prometheus gauge、管理端點與 Usage 分頁查看。
---

# 提供者成本對帳 {#provider-cost-reconciliation}

:::info[實驗性]
<SinceVersion v="1.114.2" /> 提供者成本對帳是實驗性功能，預設停用。在 proxy 上設定 `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` 以開啟它。沒有此旗標時，`GET /spend/capture_rate` 會回傳 `404`，排程的 `spend_capture_rate_check` 工作會略過其執行並將 `litellm_spend_capture_rate` 清除為 `NaN`，Admin UI 也會隱藏 Provider Cost Reconciliation 分頁。旗標關閉時，已儲存的組態與已儲存的帳單會保留。
:::

提供者成本對帳會比較 LiteLLM 為某個提供者追蹤的支出，與該提供者針對相同 UTC 日期所開立帳單的金額。它回報的數字是擷取率，也就是帳單中透過 LiteLLM 的占比：

```
capture_rate = captured_spend / provider_spend
```

1.0 的比率表示提供者開立帳單的每一美元都經由 LiteLLM，且已完成定價。低於 1.0 表示請求是透過 LiteLLM 之外的路徑到達提供者（直接 API 金鑰、其他閘道），或是 LiteLLM 的成本追蹤遺漏了支出。高於 1.0 表示 LiteLLM 的定價高於帳單金額

支援五個提供者：OpenAI、[Anthropic](#anthropic)、[Amazon Bedrock](#amazon-bedrock)、[Azure](#azure) 與 [Google Vertex AI](#google-vertex-ai)。LiteLLM 端一律是 `LiteLLM_DailyUserSpend` 資料表，依該提供者的 `custom_llm_provider` 值加總（OpenAI 是 `openai` 與 `text-completion-openai`）。OpenAI 端是
[Organization Costs API](https://platform.openai.com/docs/api-reference/usage/costs)
（`GET https://api.openai.com/v1/organization/costs` 搭配 `bucket_width=1d`），以 OpenAI Admin API 金鑰讀取。
對於其他所有提供者，手動比對方式仍請參考 [除錯成本差異](../troubleshoot/cost_discrepancy)

Admin UI 中沒有計費來源的表單。您可以在 proxy 設定中開啟一個提供者，並透過其環境或雲端身分，給予 proxy 讀取該提供者帳單的權限，如以下各節所述。LiteLLM 絕不會將計費憑證寫入其資料庫

## 設定 {#setup}

<SinceVersion v="1.114.2" /> 在 proxy 上開啟實驗性功能旗標：

```bash
export LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true
```

此旗標會從處理程序環境或已設定的託管密鑰管理員讀取（最多每分鐘輪詢一次），且無法從 Admin UI 切換，因此大多數部署在變更後需要重新啟動 proxy。

請在
[platform.openai.com/settings/organization/admin-keys](https://platform.openai.com/settings/organization/admin-keys)
建立一組 Admin API 金鑰。唯讀的 admin 金鑰即可。將其設定到 proxy 上作為 `OPENAI_ADMIN_KEY`：

```bash
export OPENAI_ADMIN_KEY="sk-admin-..."
```

這個金鑰與您的部署所使用的 `OPENAI_API_KEY` 是分開的。它只會讀取計費資料，絕不會提供請求。此檢查也需要 proxy 資料庫，因為擷取到的支出來自 `LiteLLM_DailyUserSpend`

位於獨立 OpenAI 環境（例如 FedRAMP 或政府端點）的組織，請將 `OPENAI_ADMIN_API_BASE` 設定為該環境的 API 基底。LiteLLM 接著會從 `$OPENAI_ADMIN_API_BASE/organization/costs` 讀取帳單。未設定時，則讀取 `https://api.openai.com/v1/organization/costs`

```bash
export OPENAI_ADMIN_API_BASE="https://<your-openai-environment>/v1"
```

## Anthropic {#anthropic}

將 `anthropic` 加入 `providers` 後，帳單就是 Anthropic Admin API 的成本端點（`GET https://api.anthropic.com/v1/organizations/analytics/cost` 搭配 `time_bucket_width=1d`），而擷取到的支出則是 LiteLLM 在 `custom_llm_provider` `anthropic` 與 `anthropic_text` 下追蹤到的所有內容。那是傳送到 Anthropic 自家 API 的流量。透過 Amazon Bedrock、Vertex AI、Azure 或任何其他提供者呼叫的 Claude，仍會留在該提供者的資料列上。

請在 Claude Console 的組織設定下建立一組 Admin API 金鑰，並將其設定到 proxy 上作為 `ANTHROPIC_ADMIN_KEY`。Anthropic 會拒絕在此端點使用一般 API 金鑰，因此您的部署所使用的 `ANTHROPIC_API_KEY` 在這裡無法使用。Admin 金鑰只會讀取計費資料，絕不會提供請求。

```bash
export ANTHROPIC_ADMIN_KEY="<your-anthropic-admin-key>"
```

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["anthropic"]
    anthropic_workspace_ids: []
```

| 設定 | 預設值 | 意義 |
| --- | --- | --- |
| `anthropic_workspace_ids` | `[]` | 用來限制帳單範圍的 Anthropic workspace ids。留空表示整個組織。擷取到的支出不會套用範圍，因此請列出 LiteLLM 的 Anthropic 金鑰所屬的每個 workspace |

| 環境變數 | 意義 |
| --- | --- |
| `ANTHROPIC_ADMIN_KEY` | 必要。用來讀取帳單的 Anthropic Admin API 金鑰 |
| `ANTHROPIC_ADMIN_API_BASE` | Admin API 基底。未設定時為 `https://api.anthropic.com/v1`，帳單會從 `$ANTHROPIC_ADMIN_API_BASE/organizations/analytics/cost` 讀取 |

Anthropic 以美分回報金額，LiteLLM 會將其換算為美元，且每一天都是 UTC 日期。Anthropic 每個請求最多接受 31 天，因此 LiteLLM 會將較長的範圍拆成多個請求。

有四項限制適用。此端點處於 beta 階段，LiteLLM 會傳送固定的 `anthropic-beta` 標頭（`analytics-usage-cost-2026-08-24`）；如果 Anthropic 淘汰該版本，在 LiteLLM 升級之前將無法讀取 Anthropic 帳單。Priority Tier 支出不在這份成本資料中，因此使用 Priority Tier 的組織，其帳單會偏低、比率會偏高。帳單涵蓋組織或所列 workspace 中的每一種成本類型與每一把金鑰，因此 LiteLLM 之外的 Anthropic 用量會拉低比率。Workspace 只能在設定中指定：`GET /spend/capture_rate` 沒有 workspace 參數，且對 Anthropic 會忽略 `project_ids`。

## Amazon Bedrock {#amazon-bedrock}

將 `bedrock` 加入 `providers` 後，帳單就是 AWS Cost Explorer 的 `GetCostAndUsage`（每日以美元計的 `UnblendedCost`），而擷取到的支出則是 LiteLLM 在 `custom_llm_provider` `bedrock` 與 `bedrock_mantle` 下追蹤到的所有內容。Proxy 會以其用於 Bedrock 呼叫的相同 AWS 憑證鏈簽署請求，因此唯一的新要求，是該身分必須具備 `ce:GetCostAndUsage` 權限。帳戶上必須啟用 Cost Explorer，且 AWS 會依每次 Cost Explorer API 請求收費。

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["bedrock"]
    settle_days: 3
    bedrock_cost_explorer_services: ["Amazon Bedrock"]
    bedrock_linked_account_ids: []
```

| 設定 | 預設值 | 作用 |
| --- | --- | --- |
| `bedrock_cost_explorer_services` | `["Amazon Bedrock"]` | 加總為 Bedrock 帳單的 Cost Explorer `SERVICE` 名稱。AWS 會將透過 AWS Marketplace 銷售的模型，以其各自的服務名稱開立帳單，因此請列出 LiteLLM 呼叫的每一個模型，否則比率會偏高 |
| `bedrock_linked_account_ids` | `[]` | 用來限制帳單範圍的 AWS 帳戶 ids。留空表示計費身分看得到的所有帳戶。擷取到的支出不會套用範圍，因此請列出 LiteLLM 的 Bedrock 流量使用的每個帳戶 |

| 環境變數 | 作用 |
| --- | --- |
| `AWS_COST_EXPLORER_ROLE_ARN` | 計費讀取時要擔任的角色，適用於帳單位於管理帳戶的情況 |
| `AWS_COST_EXPLORER_ENDPOINT` | Cost Explorer 端點。未設定時為 `https://ce.us-east-1.amazonaws.com` |

Bedrock 的費用會晚兩到三天才進入 Cost Explorer，因此請將 `settle_days` 保持在其預設值 `3` 或更高；較短的值會將完整的 LiteLLM 支出與部分帳單相比，導致比率偏高。`settle_days` 適用於 `providers` 中的每個提供者。帳單涵蓋範圍內帳戶的所有 Bedrock 用量，因此不經 LiteLLM 到達 Bedrock 的流量會拉低比率。

## Azure {#azure}

將 `azure` 加入 `providers` 後，帳單就是 Azure Cost Management 的
[Query - Usage](https://learn.microsoft.com/en-us/rest/api/cost-management/query/usage) API（每日以美元計的實際成本），
而擷取到的支出則是 LiteLLM 在 `custom_llm_provider` `azure`、`azure_text` 與 `azure_ai` 下追蹤到的所有內容。
Proxy 會以其用於 Azure OpenAI Entra ID 驗證的相同 Azure 身分設定進行驗證
（`AZURE_CLIENT_ID`、`AZURE_TENANT_ID` 與 `AZURE_CLIENT_SECRET`、受控身分，或 `AZURE_CREDENTIAL`）。該
身分在每個列出的範圍上都需要 Cost Management Reader 角色。

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["azure"]
    azure_cost_management_scopes: ["/subscriptions/<subscription-id>/resourceGroups/<resource-group>"]
    azure_cost_service_names: []
```

| 設定 | 預設值 | 作用 |
| --- | --- | --- |
| `azure_cost_management_scopes` | `[]` | 必填。加總為 Azure 帳單的 Cost Management 範圍，例如 `/subscriptions/<id>` 或 `/subscriptions/<id>/resourceGroups/<name>` |
| `azure_cost_service_names` | `[]` | 要保留的 Cost Management `ServiceName` 值。留空會計算範圍內的每筆費用，適用於僅包含模型部署的訂閱或資源群組。對於共用範圍，請從 Azure 入口網站的 Cost analysis 複製您模型費用的服務名稱 |

若為主權雲，請設定 `AZURE_COST_MANAGEMENT_ENDPOINT`，例如 Azure Government 使用 `https://management.usgovcloudapi.net`。未設定時為 `https://management.azure.com`。Token 會向相同的主機請求。

## Google Vertex AI {#google-vertex-ai}

Google Cloud 沒有成本查詢 API，因此將 `vertex_ai` 加入 `providers` 後，帳單會從 BigQuery 中的 Cloud Billing
[standard usage cost export](https://cloud.google.com/billing/docs/how-to/export-data-bigquery-tables/standard-usage)
讀取（`cost` 扣除 `credits` 後的每日總和，以美元計，也就是開立帳單的金額），而擷取到的支出則是
LiteLLM 在 `custom_llm_provider` `vertex_ai` 與 `vertex_ai_beta` 下追蹤到的所有內容。請先為計費帳戶開啟匯出功能；Google 不會回填啟用之前日期的資料。Proxy 會以其 Google 應用程式預設憑證進行驗證，與模型未設定自己的憑證時 Vertex AI 呼叫所用的憑證相同。查詢會在匯出資料表的專案中執行，因此該身分在專案上需要 `bigquery.jobs.create`，在資料表上需要 `bigquery.tables.getData`。

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["vertex_ai"]
    gcp_billing_export_table: "<project>.<dataset>.gcp_billing_export_v1_<billing-account-id>"
    gcp_billing_service_names: ["Vertex AI"]
    gcp_billing_project_ids: []
```

| 設定 | 預設值 | 作用 |
| --- | --- | --- |
| `gcp_billing_export_table` | unset | 必填。匯出資料表，格式為 `<project>.<dataset>.<table>` |
| `gcp_billing_service_names` | `["Vertex AI"]` | 加總為 Vertex AI 帳單的 `service.description` 值。請加入 LiteLLM 呼叫的每個合作夥伴模型、以其各自名稱開立帳單的服務名稱；請從 Cloud Billing 的 Reports 頁面複製這些名稱 |
| `gcp_billing_project_ids` | `[]` | 用來限制帳單範圍的專案 ids。留空表示匯出中的所有專案。擷取到的支出不會套用範圍，因此請列出 LiteLLM 的 Vertex AI 流量使用的每個專案 |

請設定 `GCP_BILLING_BIGQUERY_ENDPOINT` 以覆寫 BigQuery 端點。未設定時為 `https://bigquery.googleapis.com`。
每次讀取都是對匯出資料表的一次 BigQuery 查詢，費用計入該資料表的專案。匯出資料列可能會晚一天或更久才到達，預設的 `settle_days` 為 `3`，已涵蓋此情況。

## 排程檢查 {#scheduled-check}

在 `general_settings` 下啟用每日檢查：

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["openai"]        # default ["openai"]; "anthropic", "bedrock", "azure" and "vertex_ai" are also supported
    threshold: 0.9               # default 0.9, alert when the rate over the window is under it
    upper_threshold: 1.1         # default 1.1, also alert when the rate is over it; null never alerts on a rate above 1.0
    lookback_days: 7             # default 7, days in the window, 1 to 180
    settle_days: 3               # default 3, most recent UTC days left out of the window, today included, 1 to 30
    openai_project_ids: []       # optional, scope the OpenAI bill to these project ids; default is the whole organization
```

| Key | Default | 作用 |
| --- | --- | --- |
| `providers` | `["openai"]` | 要檢查的提供者：`openai`、`anthropic`、`bedrock`、`azure`、`vertex_ai` |
| `threshold` | `0.9` | 當窗口內的比率低於此值時發出警示。大於 0 且最多 1 |
| `upper_threshold` | `1.1` | 當窗口內的比率高於此值時也發出警示。需大於 1。設為 `null` 則永遠不會對高於 1.0 的比率發出警示 |
| `lookback_days` | `7` | 要比較的 UTC 日期，結束於最後一個已結算的日期。1 到 180 |
| `settle_days` | `3` | 排除在窗口之外的最近 UTC 日期，包含今天。`1` 會讓窗口結束於昨天，`3` 會讓窗口結束於三天前。當提供者的帳單落後時，請提高此值。1 到 30 |
| `openai_project_ids` | `[]` | 用來限制帳單範圍的 OpenAI 專案 ids。留空表示整個組織。擷取到的支出不會套用範圍，因此請列出 LiteLLM 的 OpenAI 金鑰所屬的每個專案 |

未知的 key 或超出範圍的值會以驗證錯誤使 proxy 啟動失敗，因此拼字錯誤不會悄悄地以預設值執行。此區段會在每次執行前再次讀取，因此透過資料庫設定重新載入而到達的變更，會在下一次執行時生效且不需重新啟動；而以這種方式到達的無效值，則會以相同的驗證錯誤在 proxy 記錄中使該次執行失敗

此工作每天在 UTC 01:15 執行，且在 proxy 啟動約兩分鐘後也會執行一次，讓您在啟用後立刻取得第一次讀數。它會在每個複本的每個 worker process 中執行，因此每個 process 都會設定自己的 Prometheus gauge。當 Redis 已設定時，若某個複本已完成的檢查有需要警示的內容，該複本會取得一個跨複本鎖，持有 15 分鐘，只有取得鎖的複本會送出警示，因此低於門檻的窗口只會產生一則警示，而不是每個 worker 各一則。若某個複本的檢查在中途失敗，它就不會取得鎖，因此無法讓另一個已完成檢查的複本靜音。若沒有 Redis，或無法讀取鎖，每個複本都會發出警示，因為漏掉一則警示的代價高於重複警示

此檢查會將比率發布到 Prometheus，並透過 proxy 設定的 [alerting](./alerting) 發出警示（alert 類型 `failed_tracking_spend`，等級 High），條件包括：窗口內的比率低於 `threshold` 或高於 `upper_threshold`、proxy 未設定某個提供者的計費憑證或必要設定，或無法讀取某個提供者的帳單。警示會標示比率、門檻、已擷取與已開立帳單的美元金額，以及日期範圍，並連回此頁面

當提供者沒有開立任何金額的窗口，不會有比率：gauge 會設為 `NaN`，且不會發出警示。高於 1.0 的比率會被發布，且僅在高於 `upper_threshold` 時才發出警示

## 已儲存的帳單 {#stored-bills}

每次排程執行都會將讀取到的帳單儲存到 `LiteLLM_ProviderDailyBilledSpend` 資料表，每個提供者每個 UTC 日期一列：已開立帳單的美元金額、擷取時間，以及讀取時所用計費篩選條件與端點的雜湊。端點與 Admin UI 會讀取這些資料列，並僅對未儲存的日期呼叫提供者，因此排程檢查已涵蓋的範圍不需要任何提供者呼叫。只有排程檢查會寫入；按需讀取永遠不會寫入

已儲存的日期僅在讀取要求帳單的相同切片時才會重用：相同的 OpenAI 專案 ids、Anthropic workspace ids、Bedrock 服務、連結帳戶與角色、Azure 範圍與服務名稱、匯出資料表、服務名稱與專案 ids，以及相同的端點覆寫。使用不同篩選條件的讀取會前往提供者。資料表每個提供者每天只保留一列，因此保留的是排程檢查的篩選條件，而再次讀取某一天時，會採用提供者的最新數字。雜湊不包含憑證本身，因此在您於相同端點後方更換金鑰或身分之後，已儲存的日期仍會繼續使用，直到排程檢查將其覆寫為止

當 proxy 在具備此資料表的版本上啟動時，會由 migration 建立該資料表。它僅存放金額

## Prometheus gauge {#prometheus-gauge}

啟用 `litellm_settings.callbacks: ["prometheus"]`（請參閱 [Prometheus metrics](./prometheus)）時，排程檢查會發布一個 gauge：

| Metric | Labels | Value |
| --- | --- | --- |
| `litellm_spend_capture_rate` | `api_provider` | 檢查窗口內的比率。當上一次檢查沒有產生比率時為 `NaN` |

只有排程檢查會設定這個 gauge。下面的按需端點不會碰它。產生過但沒有比率的檢查（提供者沒有開立帳單、其計費憑證未設定，或其帳單無法讀取）會將其設為 `NaN`，而不是保留最後一個正常值，因此過期的比率不會被視為目前值。`NaN` 在 PromQL 中會比對為 false，因此下面的規則不會對它觸發；缺少金鑰與無法讀取帳單的情況則會透過 proxy 自身的警示送達您

只要有資料庫與 Prometheus callback，gauge 就會存在於每個 proxy 上，即使未設定 `spend_capture_rate_check` 或未將 `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION` 設為 `true` 也是如此：此時工作會針對每個支援的提供者將其設為 `NaN`，因此以該 metric name 為鍵的儀表板或規則，會在檢查啟用前就找到該序列。設定 `prometheus_metrics_config` 時，必須在群組下列出 `litellm_spend_capture_rate`，否則不會發出。透過 `prometheus_exclude_labels` 排除 `api_provider` 後，gauge 就沒有標籤

當比率持續低於 0.9 滿一小時時觸發的 Prometheus 警示規則：

```yaml
groups:
  - name: litellm-spend-capture-rate
    rules:
      - alert: LiteLLMSpendCaptureRateLow
        expr: litellm_spend_capture_rate < 0.9
        for: 1h
        labels:
          severity: warning
        annotations:
          summary: "LiteLLM is capturing under 90% of the OpenAI bill"
          description: "Spend is reaching OpenAI outside LiteLLM, or cost tracking is dropping it. See https://docs.litellm.ai/docs/proxy/spend_capture_rate"
```

## 按需檢查 {#check-on-demand}

`GET /spend/capture_rate` 會對任何日期範圍執行相同的比較，並回傳逐日明細。它需要 proxy admin 金鑰（`PROXY_ADMIN` 或 `PROXY_ADMIN_VIEW_ONLY`，請參閱 [Role-based access](./access_control)）。排程檢查已[儲存](#stored-bills)的日期來自資料庫；其他每一天都會即時從提供者讀取，因此 proxy 上必須設定該提供者的計費憑證

```bash
curl "http://localhost:4000/spend/capture_rate?provider=openai&start_date=2026-09-17&end_date=2026-09-23&threshold=0.9&project_ids=proj_a&project_ids=proj_b" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

| Query parameter | Required | Default | Meaning |
| --- | --- | --- | --- |
| `start_date` | yes | | 第一個 UTC 日期，`YYYY-MM-DD`，包含當日 |
| `end_date` | yes | | 最後一個 UTC 日期，`YYYY-MM-DD`，包含當日 |
| `provider` | no | `openai` | 要比較的提供者：`openai`、`anthropic`、`bedrock`、`azure` 或 `vertex_ai` |
| `threshold` | no | `0.9` | 低於此比率時，`below_threshold` 為 true。大於 0 且最多 1 |
| `upper_threshold` | no | `1.1` | 高於此比率時，`above_threshold` 為 true。需大於 1 |
| `project_ids` | no | | 用來限制帳單範圍的 OpenAI 專案 ids。可重複傳入多個。省略時，會使用 `spend_capture_rate_check.openai_project_ids`，未設定時則為整個組織。擷取到的支出不會套用範圍 |

回應：

```json
{
  "provider": "openai",
  "start_date": "2026-09-17",
  "end_date": "2026-09-23",
  "captured_spend": 812.4,
  "provider_spend": 903.1,
  "capture_rate": 0.8996,
  "threshold": 0.9,
  "below_threshold": true,
  "upper_threshold": 1.1,
  "above_threshold": false,
  "days": [
    {"date": "2026-09-17", "captured_spend": 120.1, "provider_spend": 130.0, "capture_rate": 0.9238},
    {"date": "2026-09-18", "captured_spend": 0.0, "provider_spend": 0.0, "capture_rate": null}
  ]
}
```

對於沒有帳單的日期，`capture_rate` 為 `null`；而當整個範圍內提供者都沒有開立帳單時，整個範圍的 `below_threshold` 為 `false`。回傳的值為計算結果，未經四捨五入

| Status | When |
| --- | --- |
| `400` | `end_date` 早於 `start_date`，或範圍超過 180 天 |
| `401` | 該金鑰不是 proxy admin |
| `404` | `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION` 未設為 `true` <SinceVersion v="1.114.2" /> |
| `422` | 某個查詢參數驗證失敗，例如格式錯誤的日期或落在 (0, 1] 之外的 `threshold` |
| `500` | proxy 沒有資料庫 |
| `502` | 無法讀取提供者的帳單。detail 會帶有提供者的狀態與訊息 |
| `503` | proxy 上未設定提供者的計費憑證或必要設定，例如 `OPENAI_ADMIN_KEY`、`ANTHROPIC_ADMIN_KEY`、Azure 範圍或匯出資料表 |

## Admin UI {#admin-ui}

當 proxy 上設定了 `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` 時（<SinceVersion v="1.114.2" />；透過 `GET /get/ui_settings` 以 `enable_spend_reconciliation` 唯讀公開），proxy 管理員可以在儀表板的 Usage 下，於 Errors 旁邊的 Provider Cost Reconciliation 分頁中看到相同的比較，該分頁帶有 Beta 徽章。旗標關閉時，該分頁會隱藏，`?tab=reconciliation` 會退回預設分頁。它會一次讀取每個提供者，預設為結束於今天的 30 個 UTC 日期。比結算天數欄位（預設為 3）更新的日期會以淡色顯示，且不計入總計，因為其帳單尚未定案。三張卡片分別顯示已開立帳單的美元金額、LiteLLM 追蹤到的美元金額與差額，各自按提供者拆分；帳單無法讀取的提供者會標示為未連接，且其在表格中的資料列會顯示 proxy 的錯誤。圖表會將每日追蹤到的支出與帳單對照繪製，下方附上每日差額，而每個提供者的資料列可以展開為逐日資料列，標示低於或高於界限。下限與上限預設為 0.9 與 1.1。此檢視會對每個提供者呼叫一次 `GET /spend/capture_rate`，因此它會重用[已儲存的帳單](#stored-bills)，且每個提供者在 proxy 上都需要其計費憑證，以供未儲存的日期使用。沒有憑證或必要設定的提供者會列為未連接，並說明缺少什麼

## 讀取數值 {#reading-the-number}

此比較是針對已結束的 UTC 日期。排程檢查永遠不包含今天，而包含今天的端點範圍在兩端都屬於部分資料，因此請將今天的列視為進行中，而不是缺口

OpenAI 帳單預設是整個組織範圍，除非 `openai_project_ids`（或端點上的 `project_ids`）將其限定範圍，而
已擷取的支出則始終是 LiteLLM 為 OpenAI 追蹤到的所有內容。只要組織中有任何流量不經由 LiteLLM，就會
單憑這個原因而低於 1.0。請將此檢查限定到 LiteLLM 金鑰所屬的每個專案（漏掉其中一個會讓比率看起來偏高，
因為其已擷取的支出仍會計入），或將差額視為直接流量的衡量，並向送出該流量的團隊提出

每個設定了 `custom_llm_provider: openai` 的部署都會被計入已擷取的支出，包括其
`api_base` 指向 OpenAI 相容伺服器（例如 vLLM 主機或另一個閘道） 的部署。這些支出永遠不會出現在
OpenAI 帳單上，因此會使比率膨脹。如果您希望這個比率只代表 OpenAI，請為那些部署指定自己的提供者，
例如 `hosted_vllm`

LiteLLM 會依據其自己的
[成本對照表](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 來計價，因此任一方的價格變動都會改變比率，直到對照表趕上為止。若比率高於 1.0 且沒有直接流量，通常代表成本對照表中的某個項目高於 OpenAI 目前的收費

OpenAI 的成本 API 可能會比實際用量落後幾個小時，因此最近一天的數值在穩定前可能會偏低。這也是排程視窗預設停在三天前的另一個原因。當帳單需要更久才結算時，請將 `settle_days` 設得更高

其他提供者尚未串接。對於這些情況，請參閱
[除錯成本差異](../troubleshoot/cost_discrepancy)

## 另請參閱 {#see-also}

- [支出追蹤](./cost_tracking)
- [警示 / Webhooks](./alerting)
- [Prometheus 指標](./prometheus)
- [除錯成本差異](../troubleshoot/cost_discrepancy)
