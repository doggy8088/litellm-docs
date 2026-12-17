import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /fine_tuning {#fine_tuning}

<EnterpriseFeature />

| 功能 | 支援 | 備註 | 
|-------|-------|-------|
| 支援的提供者 | Azure OpenAI, Vertex AI | - |

#### 請參閱在 [models.litellm.ai](https://models.litellm.ai/) 的支援模型與提供者完整清單 {#see-an-exhaustive-list-of-supported-models-and-providers-at-modelslitellmai}
| 成本追蹤 | 尚未支援 | [如果您需要這項功能，請告訴我們](https://github.com/BerriAI/litellm/issues) |
| 記錄 | ✅ | 可跨所有記錄整合運作 |

OpenAI 已於 2026 年 12 月 15 日關閉其自助式 fine-tuning API（[OpenAI 棄用說明](https://developers.openai.com/api/docs/deprecations)）。您無法再透過 OpenAI 建立工作，也無法查詢、列出或取消既有工作。Azure OpenAI 仍支援在 `gpt-4.1`、`gpt-4.1-mini` 與 `gpt-4o-mini` 上進行 fine-tuning，至少到 2027 年 4 月，但僅限已部署該模型版本的 Azure 訂閱，因為 Azure 已棄用這三個模型（[Azure 模型淘汰時程](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule)）。從未部署這些模型的訂閱可以改為 fine-tune `gpt-oss-20b`，Azure 尚未棄用它。Azure 沒有為 `gpt-oss-20b` 提供 `Standard` 訓練，因此您只能將 `trainingType` 設為 `GlobalStandard`（[Azure fine-tuning 模型](https://learn.microsoft.com/en-us/azure/foundry/fine-tuning/overview#supported-models)）。

將 `finetune_settings` 和 `files_settings` 加入您的 litellm config.yaml，即可使用 fine-tuning 端點。

## `finetune_settings` 與 `files_settings` 的 config.yaml 範例 {#example-configyaml-for-finetune_settings-and-files_settings}
```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

# For /fine_tuning/jobs endpoints
finetune_settings:
  - custom_llm_provider: azure
    api_base: os.environ/AZURE_API_BASE
    api_key: os.environ/AZURE_API_KEY
    api_version: "2025-04-01-preview"
  - custom_llm_provider: "vertex_ai"
    vertex_project: "adroit-crow-413218"
    vertex_location: "us"
    vertex_credentials: "/Users/ishaanjaffer/Downloads/adroit-crow-413218-a956eef1a2a8.json"

# for /files endpoints
files_settings:
  - custom_llm_provider: azure
    api_base: os.environ/AZURE_API_BASE
    api_key: os.environ/AZURE_API_KEY
    api_version: "2025-04-01-preview"
```

## 建立 fine-tuning 檔案 {#create-file-for-fine-tuning}

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
client = AsyncOpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000") # base_url is your litellm proxy url

file_name = "openai_batch_completions.jsonl"
response = await client.files.create(
    extra_headers={"custom-llm-provider": "azure"}, # tell litellm proxy which provider to use
    file=open(file_name, "rb"),
    purpose="fine-tune",
)
```
</TabItem>
<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/files \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -H "custom-llm-provider: azure" \
    -F purpose="fine-tune" \
    -F file="@mydata.jsonl"
```
</TabItem>
</Tabs>

## 建立 fine-tuning 工作 {#create-fine-tuning-job}

<Tabs>
<TabItem value="azure" label="Azure OpenAI">

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
ft_job = await client.fine_tuning.jobs.create(
    model="gpt-4.1-2025-04-14",                   # Azure OpenAI model you want to fine-tune
    training_file="file-abc123",                 # file_id from create file response
    extra_body={
        "custom_llm_provider": "azure",          # tell litellm proxy which provider to use
        "trainingType": "GlobalStandard",        # Azure training type, see below
    },
)
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/fine_tuning/jobs \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -d '{
    "model": "gpt-4.1-2025-04-14",
    "training_file": "file-abc123",
    "custom_llm_provider": "azure",
    "trainingType": "GlobalStandard"
    }'
```
</TabItem>
</Tabs>

</TabItem>

</Tabs>

`GlobalStandard` 會在 Azure 有容量的任何地方進行訓練，然後將訓練資料與權重複製到該區域。如果您需要資料留在您的資源所在區域，且 Azure 在該區域為該模型提供 Standard 訓練，請使用 `Standard`。

### 請求內文 {#request-body}

<Tabs>
<TabItem value="params" label="支援的參數">

* `model`

**型別：** string  
    **必要：** 是  
    要 fine-tune 的模型名稱

* `custom_llm_provider`

**型別：** `Literal["azure", "openai", "vertex_ai"]`

**必要：** 是
    執行工作的提供者。LiteLLM 仍會接受 `openai`，但 OpenAI 已於 2026 年 12 月 15 日關閉其 fine-tuning API，因此這些工作將會失敗。

* `training_file`

**型別：** string  
    **必要：** 是  
    包含訓練資料的已上傳檔案 ID。
    - 關於如何上傳檔案，請參閱 **upload file**。
    - 您的資料集必須是 JSONL 檔案。

* `hyperparameters`

    **型別：** object  
    **必要：** 否  
    fine-tuning 工作中使用的超參數。
    > #### 支援的 `hyperparameters` \{#supported-hyperparameters}
    > #### batch_size
    **型別：** string or integer  
    **必要：** 否  
    每個批次中的範例數。較大的批次大小代表模型參數更新頻率較低（但變異較小）。
    > #### learning_rate_multiplier
    **型別：** string or number  
    **必要：** 否  
    學習率的縮放係數。較小的學習率有助於避免過度擬合。

> #### n_epochs
    **型別：** string or integer  
    **必要：** 否  
    訓練模型的 epoch 數量。epoch 是完整遍歷一次訓練資料。

* `suffix`
    **類型：** string 或 null  
    **必填：** 否  
    **預設：** null  
    一個最多 18 個字元的字串，將會附加到您的 fine-tuned model 名稱後。
    範例：`suffix` 為 "custom-model-name" 時，會給您一個名為 `ft:gpt-4o-mini:openai:custom-model-name:7p4lURel` 的 model 名稱。

* `validation_file`
    **型別：** string or null  
    **必要：** 否  
    包含驗證資料的已上傳檔案 ID。
    - 如果有提供，這些資料會在 fine-tuning 期間定期用來產生驗證指標。

* `integrations`
    **型別：** array or null  
    **必要：** 否  
    要為您的 fine-tuning 工作啟用的整合清單。

* `seed`
    **型別：** integer or null  
    **必要：** 否  
    seed 控制工作的可重現性。使用相同的 seed 與相同的工作參數，您應該會得到相同結果（不過在極少數情況下可能不會）。如果您未指定 seed，系統會為您產生一個。

</TabItem>
<TabItem value="example" label="請求內文範例">

```json
{
  "model": "gpt-4.1-mini-2025-04-14",
  "custom_llm_provider": "azure",
  "training_file": "file-abcde12345",
  "hyperparameters": {
    "batch_size": 4,
    "learning_rate_multiplier": 0.1,
    "n_epochs": 3
  },
  "suffix": "custom-model-v1",
  "validation_file": "file-fghij67890",
  "seed": 42
}
```
</TabItem>
</Tabs>

## 取消 fine-tuning 工作 {#cancel-fine-tuning-job}

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
# cancel specific fine tuning job
cancel_ft_job = await client.fine_tuning.jobs.cancel(
    fine_tuning_job_id="123",                          # fine tuning job id
    extra_body={"custom_llm_provider": "azure"},       # tell litellm proxy which provider to use
)

print("response from cancel ft job={}".format(cancel_ft_job))
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl -X POST http://localhost:4000/v1/fine_tuning/jobs/ftjob-abc123/cancel \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"custom_llm_provider": "azure"}'
```
</TabItem>

</Tabs>

## 列出 fine-tuning 工作 {#list-fine-tuning-jobs}

<Tabs>

<TabItem value="openai" label="OpenAI Python SDK">

```python
list_ft_jobs = await client.fine_tuning.jobs.list(
    extra_query={"custom_llm_provider": "azure"}   # tell litellm proxy which provider to use
)

print("list of ft jobs={}".format(list_ft_jobs))
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl -X GET 'http://localhost:4000/v1/fine_tuning/jobs?custom_llm_provider=azure' \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $LITELLM_API_KEY"
```
</TabItem>

</Tabs>

## [Proxy API 參考文件](https://docs.litellm.ai/api-reference/#tag/fine-tuning) {#proxy-api-reference}
