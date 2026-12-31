---
title: YAML 設定
sidebar_label: YAML
description: 在 config.yaml 中設定 LiteLLM 模型、路由、記錄與伺服器設定。
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SinceVersion from '@site/src/components/SinceVersion';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# YAML 設定 {#configyaml}

使用 `config.yaml` 定義模型、提供者憑證、路由、記錄與伺服器設定。請將檔案與您的部署設定放在一起。祕密請使用環境變數。

本指南涵蓋主要區段與範例。[設定參考](./config_settings.md) 列出所有選項。使用 [檔案管理](./config_management.md) 可將設定拆分到多個檔案。啟動旗標請參閱 [CLI 參考](./cli.md)。[設定概覽](./configuration/overview.md) 可協助您選擇 YAML、Admin UI、Management API 或 Terraform。

<GitHubSourceCard
  items={[
    {
      title: 'config.yaml 範例檔案',
      path: 'litellm/proxy/example_config_yaml',
      description: '瀏覽可用於提供者、路由、快取與驗證的 YAML 範本。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/proxy/example_config_yaml',
    },
    {
      title: 'Proxy 設定型別',
      path: 'litellm/types/proxy',
      description: '查看驗證 proxy 設定欄位的 Pydantic 結構描述。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/types/proxy',
    },
  ]}
/>

| Param Name           | 說明                                                   |
|----------------------|---------------------------------------------------------------|
| `model_list`         | 伺服器上支援的模型清單，包含各模型專屬設定 |
| `router_settings`   | litellm Router 設定，範例 `routing_strategy="least-busy"` [**查看全部**](./config_settings#router_settings---reference)|
| `litellm_settings`   | litellm Module 設定，範例 `litellm.drop_params=True`、`litellm.set_verbose=True`、`litellm.api_base`、`litellm.cache` [**查看全部**](./config_settings#litellm_settings---reference)|
| `general_settings`   | 伺服器設定，範例設定 `master_key: sk-my_special_key` [**查看全部**](./config_settings#general_settings---reference)|
| `environment_variables`   | 環境變數範例，`REDIS_HOST`、`REDIS_PORT` [**查看全部**](./config_settings#environment-variables---reference)|

**完整清單：** 請在您的 proxy URL 開啟 API 參考，並搜尋 `config.yaml`。

## 快速入門 {#quick-start}

為您的部署設定模型別名。 

在 `config.yaml` 中，model_name 參數是供您的部署使用的面向使用者名稱。 

在下方的 config 中：
- `model_name`：從外部用戶端傳給 litellm 的名稱  
- `litellm_params.model`：傳遞給 litellm.completion() 函式的模型字串

例如： 
- `model=vllm-models` 會路由到 `openai/facebook/opt-125m`。 
- `model={{openai_large}}` 會在 `azure/{{openai_large}}-eu` 和 `azure/{{openai_large}}-ca` 之間進行負載平衡

```yaml
model_list:
  - model_name: {{openai_large}} ### RECEIVED MODEL NAME ###
    litellm_params: # all params accepted by litellm.completion() - https://docs.litellm.ai/docs/completion/input
      model: azure/{{openai_large}}-eu ### MODEL NAME sent to `litellm.completion()` ###
      api_base: https://my-endpoint-europe-berri-992.openai.azure.com/
      api_key: "os.environ/AZURE_API_KEY_EU" # does os.getenv("AZURE_API_KEY_EU")
      rpm: 6      # [OPTIONAL] Rate limit for this deployment: in requests per minute (rpm)
  - model_name: bedrock-claude-v1 
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: "os.environ/AZURE_API_KEY_CA"
      rpm: 6
  - model_name: anthropic-claude
    litellm_params: 
      model: bedrock/us.anthropic.{{anthropic}}
      ### [OPTIONAL] SET AWS REGION ###
      aws_region_name: us-east-1
  - model_name: vllm-models
    litellm_params:
      model: openai/facebook/opt-125m # the `openai/` prefix tells litellm it's openai compatible
      api_base: http://0.0.0.0:4000/v1
      api_key: none
      rpm: 1440
    model_info: 
      version: 2
  
  # Use this if you want to make requests to `{{anthropic}}`,`{{anthropic_large}}` without defining them on the config.yaml
  # Default models
  # Works for ALL Providers and needs the default provider credentials in .env
  - model_name: "*" 
    litellm_params:
      model: "*"

litellm_settings: # module level litellm settings - https://github.com/BerriAI/litellm/blob/main/litellm/__init__.py
  drop_params: True
  success_callback: ["langfuse"] # OPTIONAL - if you want to start sending LLM Logs to Langfuse. Make sure to set `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` in your env

general_settings: 
  master_key: os.environ/LITELLM_MASTER_KEY # [OPTIONAL] Only use this if you to require all calls to contain this key (Authorization: Bearer $LITELLM_API_KEY)
  alerting: ["slack"] # [OPTIONAL] If you want Slack Alerts for Hanging LLM requests, Slow llm responses, Budget Alerts. Make sure to set `SLACK_WEBHOOK_URL` in your env
```
:::info

如需更多與提供者相關的資訊，請[前往此處](../providers/)

:::

#### 步驟 2：使用 config 啟動 Proxy {#step-2-start-proxy-with-config}

```shell
$ litellm --config /path/to/config.yaml
```

:::tip

如果您需要詳細的除錯記錄，請以 `--detailed_debug` 執行

```shell
$ litellm --config /path/to/config.yaml --detailed_debug
```

:::

#### 步驟 3：測試它 {#step-3-test-it}

將請求送至模型，其中 `model_name={{openai_large}}` 在 config.yaml 中。 

如果有多個具有 `model_name={{openai_large}}`，則會進行[負載平衡](https://docs.litellm.ai/docs/proxy/load_balancing)

**[Langchain、OpenAI SDK 使用範例](../proxy/user_keys#request-format)**

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ]
    }
'
```

## 部署前檢查您的設定 {#check-your-config-before-you-deploy}

<SinceVersion v="1.118.0" />

設定 linter 會在不啟動 proxy 的情況下讀取 `config.yaml`，並回報問題，例如拼錯的鍵、未知的路由策略、指向 `model_list` 中不存在之模型群組的備援，以及未設定的環境變數。它包含在 `litellm` pip 套件與 proxy Docker 映像中。

```shell
python -m litellm.proxy.lint_config config.yaml
```

每項發現都會給出行號、嚴重程度與設定項目。

```text
config.yaml:7: warning: litellm_settings.drop_parms: unknown key, did you mean "drop_params"?
0 error(s), 1 warning(s)
```

當命令發現錯誤時會以代碼 1 結束，否則以代碼 0 結束，因此您可以在 CI 中執行它。

| 旗標 | 說明 |
|------|------|
| `--strict` | 警告與錯誤都以代碼 1 結束。 |
| `--require-explicit-prices` | 當模型省略 LiteLLM 模型成本對照表中有記載的價格時，回報錯誤。 |

## config.yaml 與資料庫設定 {#configyaml-vs-database-settings}

<SinceVersion v="1.103.0" />

`general_settings`、`router_settings`、`litellm_settings` 與 `environment_variables` 中的設定是逐鍵擁有的。您在 `config.yaml` 中宣告的鍵由檔案擁有，proxy 一律以檔案的值執行。檔案未宣告的鍵則由資料庫擁有。一旦啟用 `store_model_in_db`（透過 `general_settings.store_model_in_db: true` 或 `STORE_MODEL_IN_DB="True"`），Admin UI 和 `/config/update` API 就會把這些鍵寫入 `LiteLLM_Config` 資料表，proxy 會在啟動時以及每次設定重新整理時套用它們。

對由設定擁有的鍵進行寫入會被拒絕。從 Admin UI、`/config/update` 或 `/config/field/update` 變更這類鍵會傳回 400，其中會指出該鍵、其所屬區段、資料庫中已儲存的該鍵值是否正被忽略，以及如何解決。以下是 `/config/field/update` 的回應：

```json
{
  "detail": {
    "error": "general_settings key 'store_model_in_db' is set in the config file and cannot be changed here.",
    "keys": ["store_model_in_db"],
    "section": "general_settings",
    "stored_database_values_ignored": [],
    "resolution": "edit /app/config.yaml to change it, or remove it from the file to let the database own it"
  }
}
```

`/config/update` 會在 `error.message` 內傳回相同欄位。當資料庫已持有該鍵的值時，錯誤會補充說明所儲存的值會被忽略且永遠不會被套用，並將該鍵列入 `stored_database_values_ignored`。

重新送出檔案已持有的值的請求會被接受，因為它沒有改變任何東西。如果資料庫仍持有某個檔案現在宣告的鍵的值（例如在您將該鍵加入 YAML 之前從 UI 儲存的值），該儲存值會被忽略且永遠不會被套用。若要變更由設定擁有的鍵，請編輯 `config.yaml` 並重新啟動或重新載入。若要將鍵交給 UI，請將它從 `config.yaml` 移除，之後資料庫值（若有）便會生效。

所有權規則只套用於那四個設定區段。`model_list` 不會以這種方式合併，因為透過 UI 或 API 新增的模型會儲存在 `LiteLLM_ProxyModelTable` 中，並與您的 YAML 模型一同提供，也就是說，資料庫模型永遠不會取代同名的 YAML 項目，而是會成為另一個與其一起進行負載平衡的部署（請參閱 [模型管理](./model_management.md)）。當 `store_model_in_db` 關閉時，設定永遠不會從資料庫讀取，因此您的 `config.yaml` 具有完全的權威性。

在 v1.103.0 之前，優先順序正好相反。Proxy 會將資料庫列深度合併到 `config.yaml` 之上，因此凡是兩邊都存在的任何鍵，都以資料庫值為準，在 YAML 中編輯該鍵並重新啟動也不會改變執行中的值。如果您執行的是較舊版本，請在 UI 中變更由 UI 寫入的鍵（或從 `LiteLLM_Config` 刪除該列），而不是在檔案中變更。

## LLM 設定 `model_list` {#llm-configs-model_list}

### 模型專屬參數（API Base、Keys、Temperature、Max Tokens、Organization、Headers 等） {#model-specific-params-api-base-keys-temperature-max-tokens-organization-headers-etc}
您可以使用 config 來儲存模型專屬資訊，例如 api_base、api_key、temperature、max_tokens 等。 

[**所有輸入參數**](https://docs.litellm.ai/docs/completion/input#input-params-1)

**步驟 1**：建立一個 `config.yaml` 檔案。設定 `temperature` 的部署使用 gpt-5.4-mini，因為較新的預設 OpenAI 模型除非關閉推理，否則只接受 temperature 為 1。
```yaml keep-model-ids
model_list:
  - model_name: gpt-4-team1
    litellm_params: # params for litellm.completion() - https://docs.litellm.ai/docs/completion/input#input---request-body
      model: azure/chatgpt-v-2
      api_base: https://openai-gpt-4-test-v-1.openai.azure.com/
      api_version: "2023-05-15"
      azure_ad_token: eyJ0eXAiOiJ
      seed: 12
      max_tokens: 20
  - model_name: gpt-4-team2
    litellm_params:
      model: azure/gpt-5.4-mini
      api_key: sk-123
      api_base: https://openai-gpt-4-test-v-2.openai.azure.com/
      temperature: 0.2
  - model_name: openai-gpt-5.4-mini
    litellm_params:
      model: openai/gpt-5.4-mini
      extra_headers: {"AI-Resource Group": "ishaan-resource"}
      api_key: sk-123
      organization: org-ikDc4ex8NB
      temperature: 0.2
  - model_name: mistral-7b
    litellm_params:
      model: ollama/mistral
      api_base: your_ollama_api_base
```

**步驟 2**：使用 config 啟動伺服器

```shell
$ litellm --config /path/to/config.yaml
```

**預期記錄：**

請在您的主控台記錄中尋找這一行，以確認 config.yaml 已正確載入。
```
LiteLLM: Proxy initialized with Config, Set models:
```

### Embedding 模型 - 使用 Sagemaker、Bedrock、Azure、OpenAI、XInference {#embedding-models---use-sagemaker-bedrock-azure-openai-xinference}

查看支援的 Embedding 提供者與模型 [這裡](https://docs.litellm.ai/docs/embedding/supported_embedding)

<Tabs>
<TabItem value="bedrock" label="Bedrock Completion/Chat">

```yaml
model_list:
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-west-2"
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-east-2"
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-east-1"

```

</TabItem>

<TabItem value="sagemaker" label="Sagemaker, Bedrock Embeddings">

以下示範如何在 proxy server 上於 GPT-J embedding（sagemaker endpoint）、Amazon Titan embedding（Bedrock）與 Azure OpenAI embedding 之間路由： 

```yaml
model_list:
  - model_name: sagemaker-embeddings
    litellm_params: 
      model: "sagemaker/berri-benchmarking-gpt-j-6b-fp16"
  - model_name: amazon-embeddings
    litellm_params:
      model: "bedrock/amazon.titan-embed-text-v1"
  - model_name: azure-embeddings
    litellm_params: 
      model: "azure/azure-embedding-model"
      api_base: "os.environ/AZURE_API_BASE" # os.getenv("AZURE_API_BASE")
      api_key: "os.environ/AZURE_API_KEY" # os.getenv("AZURE_API_KEY")
      api_version: "2023-07-01-preview"

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY # [OPTIONAL] if set all calls to proxy will require either this key or a valid generated token
```

</TabItem>

<TabItem value="Hugging Face emb" label="Hugging Face Embeddings">
LiteLLM Proxy 支援所有 <a href="https://huggingface.co/models?pipeline_tag=feature-extraction">特徵擷取 Embedding 模型</a>。

```yaml
model_list:
  - model_name: deployed-codebert-base
    litellm_params: 
      # send request to deployed hugging face inference endpoint
      model: huggingface/microsoft/codebert-base # add huggingface prefix so it routes to hugging face
      api_key: hf_LdS                            # api key for hugging face inference endpoint
      api_base: https://uysneno1wv2wd4lw.us-east-1.aws.endpoints.huggingface.cloud # your hf inference endpoint 
  - model_name: codebert-base
    litellm_params: 
      # no api_base set, sends request to hugging face free inference api https://api-inference.huggingface.co/models/
      model: huggingface/microsoft/codebert-base # add huggingface prefix so it routes to hugging face
      api_key: hf_LdS                            # api key for hugging face                     

```

</TabItem>

<TabItem value="azure" label="Azure OpenAI Embeddings">

```yaml
model_list:
  - model_name: azure-embedding-model # model group
    litellm_params:
      model: azure/azure-embedding-model # model name for litellm.embedding(model=azure/azure-embedding-model) call
      api_base: your-azure-api-base
      api_key: your-api-key
      api_version: 2023-07-01-preview
```

</TabItem>

<TabItem value="openai" label="OpenAI Embeddings">

```yaml
model_list:
- model_name: text-embedding-ada-002 # model group
  litellm_params:
    model: text-embedding-ada-002 # model name for litellm.embedding(model=text-embedding-ada-002) 
    api_key: your-api-key-1
- model_name: text-embedding-ada-002 
  litellm_params:
    model: text-embedding-ada-002
    api_key: your-api-key-2
```

</TabItem>

<TabItem value="xinf" label="XInference">

https://docs.litellm.ai/docs/providers/xinference

**注意：請在 `xinference/` 前加上 `litellm_params` 前綴：`model`，如此 litellm 才知道要路由到 OpenAI**

```yaml
model_list:
- model_name: embedding-model  # model group
  litellm_params:
    model: xinference/bge-base-en   # model name for litellm.embedding(model=xinference/bge-base-en) 
    api_base: http://0.0.0.0:9997/v1
```

</TabItem>

<TabItem value="openai emb" label="OpenAI Compatible Embeddings">

<p>當要呼叫 <a href="https://github.com/xorbitsai/inference">OpenAI Compatible Servers 上的 /embedding 端點</a>時請使用這個。</p>

**注意：請在 `openai/` 前加上 `litellm_params` 前綴：`model`，如此 litellm 才知道要路由到 OpenAI**

```yaml
model_list:
- model_name: text-embedding-ada-002  # model group
  litellm_params:
    model: openai/<your-model-name>   # model name for litellm.embedding(model=text-embedding-ada-002) 
    api_base: <model-api-base>
```

</TabItem>
</Tabs>

#### 啟動 Proxy {#start-proxy}

```shell
litellm --config config.yaml
```

#### 發出請求 {#make-request}
將請求傳送至 `bedrock-cohere`

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --data ' {
  "model": "bedrock-cohere",
  "messages": [
      {
      "role": "user",
      "content": "gm"
      }
  ]
}'
```

### 多個 OpenAI Organization {#multiple-openai-organizations}

只需 1 個 model 定義即可新增跨所有 OpenAI organizations 的所有 openai models

```yaml
  - model_name: "*"
    litellm_params:
      model: openai/*
      api_key: os.environ/OPENAI_API_KEY
      organization:
       - org-1 
       - org-2 
       - org-3
```

LiteLLM 會自動為每個 org 建立獨立的 deployment。

請透過以下方式確認

```bash
curl --location 'http://0.0.0.0:4000/v1/model/info' \
--header 'Authorization: Bearer ${LITELLM_KEY}' \
--data ''
```

### 負載平衡 {#load-balancing}

:::info
如需更多相關資訊，請前往[此頁面](https://docs.litellm.ai/docs/proxy/load_balancing)
:::

可用來呼叫同一個 model 的多個 instance，並設定如 [routing strategy](https://docs.litellm.ai/docs/routing#advanced) 等內容。

為了達到最佳效能：
- 針對每個 model deployment 設定 `tpm/rpm`。之後的加權選擇會根據既定的 tpm/rpm。
- 在 `router_settings:routing_strategy` 中選擇您的最佳 routing strategy。

LiteLLM 支援
```text
["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle"`
```

當設定了 `tpm/rpm` + `routing_strategy==simple-shuffle` 時，litellm 會根據設定的 tpm/rpm 使用加權選擇。**在我們的負載測試中，為所有 deployments 設定 tpm/rpm + `routing_strategy==simple-shuffle` 可將吞吐量最大化**
- 當使用多個 LiteLLM Servers / Kubernetes 時，請設定 redis 設定 `router_settings:redis_host` 等

```yaml
model_list:
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8001
        rpm: 60      # Optional[int]: When rpm/tpm set - litellm uses weighted pick for load balancing. rpm = Rate limit for this deployment: in requests per minute (rpm).
        tpm: 1000   # Optional[int]: tpm = Tokens Per Minute 
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8002
        rpm: 600      
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8003
        rpm: 60000      
  - model_name: {{openai_small}}
    litellm_params:
        model: {{openai_small}}
        api_key: <my-openai-key>
        rpm: 200      
  - model_name: {{openai_large}}
    litellm_params:
        model: {{openai_large}}
        api_key: <my-openai-key>
        rpm: 100      

litellm_settings:
  num_retries: 3 # retry call 3 times on each model_name (e.g. zephyr-beta)
  request_timeout: 10 # raise Timeout error if call takes longer than 10s. Sets litellm.request_timeout 
  fallbacks: [{"zephyr-beta": ["{{openai_small}}"]}] # fallback to {{openai_small}} if call fails num_retries 
  context_window_fallbacks: [{"zephyr-beta": ["{{openai_large}}"]}, {"{{openai_small}}": ["{{openai_large}}"]}] # fallback to {{openai_large}} if context window error

router_settings: # router_settings are optional
  allowed_fails: 3 # cooldown a deployment once it fails more than 3 calls within cooldown_time
  routing_strategy: simple-shuffle # Literal["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle"
  model_group_alias: {"gpt-5.6": "{{openai_small}}"} # all requests with `gpt-5.6` will be routed to models with `{{openai_small}}`
  num_retries: 2
  timeout: 30                                  # 30 seconds
  redis_host: <your redis host>                # set this when using multiple litellm proxy deployments, load balancing state stored in redis
  redis_password: <your redis password>
  redis_port: 1992
```

在您設定好 [虛擬金鑰](https://docs.litellm.ai/docs/proxy/virtual_keys) 或 [custom_callbacks](https://docs.litellm.ai/docs/proxy/logging) 之後，您就可以檢視成本。

### 從環境載入 API 金鑰／設定值 {#load-api-keys--config-values-from-environment}

如果您的環境中已儲存機密，且不想在 config.yaml 中暴露它們，以下說明如何從環境中載入特定模型的金鑰。**這適用於 config.yaml 上的任何值**

```yaml
os.environ/<YOUR-ENV-VAR> # runs os.getenv("YOUR-ENV-VAR")
```

```yaml 
model_list:
  - model_name: gpt-4-team1
    litellm_params: # params for litellm.completion() - https://docs.litellm.ai/docs/completion/input#input---request-body
      model: azure/chatgpt-v-2
      api_base: https://openai-gpt-4-test-v-1.openai.azure.com/
      api_version: "2023-05-15"
      api_key: os.environ/AZURE_NORTH_AMERICA_API_KEY # KEY CHANGE
```

[**查看程式碼**](https://github.com/BerriAI/litellm/blob/c12d6c3fe80e1b5e704d9846b246c059defadce7/litellm/utils.py#L2366)

感謝 [@David Manouchehri](https://www.linkedin.com/in/davidmanouchehri/) 協助完成這個功能。

### 集中式憑證管理 {#centralized-credential-management}

一次定義認證並在多個模型之間重複使用。這有助於：
- 機密輪替
- 減少設定重複

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}
      litellm_credential_name: default_azure_credential  # Reference credential below

credential_list:
  - credential_name: default_azure_credential
    credential_values:
      api_key: os.environ/AZURE_API_KEY  # Load from environment
      api_base: os.environ/AZURE_API_BASE
      api_version: "2023-05-15"
    credential_info:
      description: "Production credentials for EU region"
      custom_llm_provider: "azure"
```

#### 主要參數 {#key-parameters}
- `credential_name`：認證集合的唯一識別碼
- `credential_values`：認證／機密的鍵值對（支援 `os.environ/` 語法）
- `credential_info`：使用者提供之認證資訊的鍵值對。雖然不需要任何鍵值對，但該字典必須存在。

#### 憑證名稱是永久性的 {#credential-names-are-permanent}

模型與向量儲存會以 `credential_name` 參照憑證，因此它在建立後無法變更。使用不同的 `credential_name` 進行 `PATCH` 會傳回 400

若要在 Admin UI 中重新標記憑證，請改設 `display_name`。它為選填，不需要唯一，且上限為 255 個字元。在 `PATCH` 時，省略它可保留目前標籤，傳送 `null` 可清除它：

```bash
curl -X PATCH http://localhost:4000/credentials/default_azure_credential \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"display_name": "Azure EU (prod)", "credential_info": {}}'
```

`credential_list` 中的憑證只能在 `config.yaml` 中變更。對它們進行 `PATCH` 和 `DELETE` 會傳回 405，UI 會停用 Edit 和 Delete，在該處設定的 `display_name` 會被忽略。`GET /credentials` 會傳回每個憑證的 `display_name` 及其 `source`，為 `db` 或 `config`

### 從密鑰管理服務載入 API 金鑰（Azure Vault 等） {#load-api-keys-from-secret-managers-azure-vault-etc}

[**在 LiteLLM Proxy 中使用 Secret Managers**](../secret)

### 為模型設定支援的環境 - `production`, `staging`, `development` {#set-supported-environments-for-a-model---production-staging-development}

如果您想控制在特定 litellm 環境中曝光哪個模型，請使用這個設定

支援的環境：
- `production`
- `staging`
- `development`

1. 在您的環境中設定 `LITELLM_ENVIRONMENT="<environment>"`。可以是 `production`、`staging` 或 `development`

2. 針對每個模型，在 `model_info.supported_environments` 中設定支援環境的清單
```yaml
model_list:
 - model_name: {{openai_small}}
   litellm_params:
     model: openai/{{openai_small}}
     api_key: os.environ/OPENAI_API_KEY
   model_info:
     supported_environments: ["development", "production", "staging"]
 - model_name: {{openai_large}}
   litellm_params:
     model: openai/{{openai_large}}
     api_key: os.environ/OPENAI_API_KEY
   model_info:
     supported_environments: ["production", "staging"]
 - model_name: {{anthropic}}
   litellm_params:
     model: anthropic/{{anthropic}}
     api_key: os.environ/ANTHROPIC_API_KEY
   model_info:
     supported_environments: ["production"]
```

### 設定自訂 Prompt 範本 {#set-custom-prompt-templates}

LiteLLM 預設會檢查模型是否具有 [prompt template 並套用它](../completion/prompt_formatting.md)（例如，如果 huggingface 模型在其 tokenizer_config.json 中有已儲存的聊天範本）。不過，您也可以在 `config.yaml` 中為您的 proxy 設定自訂 prompt template： 

**步驟 1**：將您的 prompt template 儲存在 `config.yaml`
```yaml
# Model-specific parameters
model_list:
  - model_name: mistral-7b # model alias
    litellm_params: # actual params for litellm.completion()
      model: "huggingface/mistralai/Mistral-7B-Instruct-v0.1" 
      api_base: "<your-api-base>"
      api_key: "<your-api-key>" # [OPTIONAL] for hf inference endpoints
      initial_prompt_value: "\n"
      roles: {"system":{"pre_message":"<|im_start|>system\n", "post_message":"<|im_end|>"}, "assistant":{"pre_message":"<|im_start|>assistant\n","post_message":"<|im_end|>"}, "user":{"pre_message":"<|im_start|>user\n","post_message":"<|im_end|>"}}
      final_prompt_value: "\n"
      bos_token: " "
      eos_token: " "
      max_tokens: 4096
```

**步驟 2**：使用設定啟動伺服器

```shell
$ litellm --config /path/to/config.yaml
```

### 設定自訂 tokenizer {#set-custom-tokenizer}

若要使用 Hugging Face tokenizer 計算某個模型的 token，請在部署的 `model_info` 中設定 `custom_tokenizer`。`/v1/messages/count_tokens`、`/v1/responses/input_tokens` 與 [`/utils/token_counter`](https://docs.litellm.ai/api-reference/#tag/llm~20utils/token_counter_utils_token_counter_post) 在本機計數時都會使用它。

```yaml
model_list:
  - model_name: openai-deepseek
    litellm_params:
      model: deepseek/deepseek-chat
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      access_groups: ["restricted-models"]
      custom_tokenizer: 
        identifier: deepseek-ai/DeepSeek-V3-Base
        revision: main
        auth_token: os.environ/HUGGINGFACE_API_KEY
```

**規格**
```
custom_tokenizer: 
  identifier: str # huggingface repo id，例如 deepseek-ai/DeepSeek-V3-Base
  revision: Optional[str] # huggingface model revision（預設 'main'）
  auth_token: Optional[str] # huggingface auth token 
```

`revision` 與 `auth_token` 可以省略或設為 null。對於使用 `main` 修訂版的公開 repo，只需 repo id 即可。 <SinceVersion v="1.118.0" />

```yaml
    model_info:
      custom_tokenizer: deepseek-ai/DeepSeek-V3-Base
```

每個 worker 會在第一次計數時下載 tokenizer（同時最多 64 個自訂 tokenizer）。若下載在開始 30 秒後仍在進行，該 worker 上的計數會回傳 503，並附上 tokenizer 仍在載入的訊息，直到下載完成，從那時起便會使用它。若下載失敗，計數會回傳 503，並附上訊息，請您確認 Proxy 能連到 Hugging Face，且 repo id、修訂版與 `auth_token` 都正確。5 秒後的第一次計數會再次嘗試。兩個 503 回應都會帶有 `Retry-After: 5` 標頭。既不是 repo id、也不是帶有 `identifier` 的對應表的值，會回傳 500，並在回應中包含 `model_info.custom_tokenizer`。

## 一般設定 `general_settings`（DB 連線等） {#general-settings-general_settings-db-connection-etc}

### 設定 DB 集區限制 + 連線逾時 {#configure-db-pool-limits--connection-timeouts}

```yaml
general_settings: 
  database_connection_pool_limit: 10 # sets connection pool per worker for prisma client to postgres db (default: 10, recommended: 10-20)
  database_connection_timeout: 60 # sets a 60s timeout for any connection call to the db 
```

**如何計算正確的值：**

連線限制是套用在**每個 worker process**，而不是每個 instance。這表示如果您有多個 workers，每個 worker 都會建立自己的連線池。

**公式：**
```
database_connection_pool_limit = MAX_DB_CONNECTIONS ÷ (number_of_instances × number_of_workers_per_instance)
```

**範例：**
- 您的資料庫允許的最大連線數為 **100**
- 您正在執行 **1 個** LiteLLM 實例
- 每個實例有 **8 個工作執行緒**（透過 `--num_workers 8` 設定）

計算：`100 ÷ (1 × 8) = 12.5`

由於不應使用 12.5，請向下取整為 **10** 以保留安全緩衝。這表示：
- 8 個工作執行緒中的每一個都會有 10 的連線池上限
- 連線總上限：8 個工作執行緒 × 10 個連線 = 80 個連線
- 這會安全地低於資料庫的 100 連線限制

### 限制閒置 DB 連線 + 傳遞額外 Prisma URL 參數 {#cap-idle-db-connections--pass-extra-prisma-url-params}

如果您看到大量從未關閉的 Prisma 閒置連線，請設定 `database_socket_timeout`，讓 Prisma 在連線靜默超過門檻後關閉任何連線。您也可以使用 `database_connect_timeout` 來限制 Prisma 等待開啟新連線的時間，並透過 `database_extra_connection_params` 將任意額外的查詢字串參數傳遞給 Prisma。

這些對應到 Prisma [PostgreSQL connection URL params](https://www.prisma.io/docs/orm/overview/databases/postgresql) 中同名的參數（去掉 `database_` 前綴），而 LiteLLM 會將它們附加到 `DATABASE_URL` 和 `DIRECT_URL`。

```yaml
general_settings:
  database_connection_pool_limit: 20
  database_socket_timeout: 300   # close any connection idle/slow for >5 min
  database_connect_timeout: 15   # fail fast if a new connection can't be established within 15s
  database_extra_connection_params:
    pgbouncer: "true"            # set if running behind PgBouncer
    statement_cache_size: 0
    sslmode: "require"
```

**附註：**
- `database_socket_timeout` 是用來限制 LiteLLM 閒置 DB 連線數量的主要調整項。
- `database_connect_timeout` 和 `database_socket_timeout` 在未設定時會從 URL 中省略，因此會套用 Prisma 的預設值。
- <SinceVersion v="1.112.7" /> `database_connect_timeout` 也會限制原生（Rust）資料庫連線池上新連線的建立時間。未設定時，該連線池會使用 URL 上固定的 `connect_timeout`，或 5 秒。
- `database_extra_connection_params` 是無型別的傳遞：您在這裡設定的任何鍵都會**覆寫** LiteLLM 為該鍵設定的預設值（例如，您可以從這個 dict 覆寫 `pool_timeout`）。可將其用於 `sslmode`、`pgbouncer`、`statement_cache_size`，或任何其他 Prisma URL 參數。
- 若要使用自訂 CA（例如 AWS RDS）驗證資料庫伺服器憑證，請在這裡或在 URL 上設定 `sslmode: "verify-full"` 和 `sslrootcert: "/certs/global-bundle.pem"`；LiteLLM 會將它們轉換為 Prisma 的 `sslcert` + `sslaccept=strict`。請參閱 [驗證資料庫伺服器憑證](./prod.md#verify-the-database-server-certificate-custom-ca-eg-aws-rds)。

### 限制 Statement 與 Lock 時間 {#bounding-statement-and-lock-time}

`database_connect_timeout` 和 `database_socket_timeout` 會限制*連線*。兩者都無法限制已經執行中的 statement，因此緩慢的寫入在 Prisma client 停止等待之後，仍可能在伺服器上繼續執行很久，同時持有其 row lock。稍後對相同資料列的寫入會排在那些 lock 後面，而在持續流量下，耗盡 database session 的正是那個佇列。

請設定兩個 Postgres 端限制來加以約束：

```yaml
general_settings:
  database_statement_timeout: 60 # seconds; cancels any statement running longer than this
  database_lock_timeout: 15      # seconds; fails a statement that waits this long for someone else's lock
```

LiteLLM 會透過 `DATABASE_URL` 上標準的 libpq `options` 參數（`options=-c statement_timeout=60000 -c lock_timeout=15000`）傳遞兩者；Postgres 本身沒有對應的 Prisma URL 參數。被取消的 statement 會以 SQLSTATE `57014` 回傳給 LiteLLM，`canceling statement due to statement timeout`。

**附註：**
- 兩者都屬於**選用啟用**。保持未設定就不會有任何變更。
- 請將 `database_lock_timeout` 保持遠低於 `database_statement_timeout`，如此一來，被另一個 transaction 的 lock 擋住的寫入就會快速失敗，而不是消耗整個 statement 預算。
- 這兩者都不會套用到 `DIRECT_URL`，Prisma 會用它來執行 migrations。migrations 合理地可能執行很久，且永遠不會被這些設定取消。
- 您自己在 `DATABASE_URL` 上固定的任何 `options` 值都會被保留，而您在那裡固定的設定會優先於已設定的值。`database_extra_connection_params` 會同時勝過兩者。
- 這些就是您會在伺服器端或 RDS parameter group 中設定的相同限制。將它們設定在這裡，會讓它們只套用於 LiteLLM 自己的連線，而不是該資料庫的每一個用戶端。

### 停用 Server-Side Prepared Statements {#disable-server-side-prepared-statements}

將 `database_disable_prepared_statements: true` 設為停止 Prisma 重用伺服器端預先準備的陳述式。它會將 `pgbouncer=true` 附加到 Prisma 連線 URL，因此每個查詢都會重新準備，而不是重用快取的執行計畫。

```yaml
general_settings:
  database_disable_prepared_statements: true
```

在以下情況使用：
- LiteLLM 透過 **PgBouncer 的交易池模式** 連線到 Postgres 時，因為連續的查詢可能會落到不同的伺服器連線上，重用的預先準備陳述式會失效。
- 您執行**滾動式部署與結構描述遷移**，並看到 `cached plan must not change result type` 錯誤。當遷移變更了某個欄位的結果型別，而該欄位所參照的執行計畫仍被池化連線持有時，就會觸發此錯誤；啟用此旗標後，不會有可被使失效的重用計畫，因此遷移不會有影響。

其代價是每個查詢都要支付準備成本，而不是將其攤提，因此會增加少量的每查詢額外負擔。`pgbouncer` 中明確的 `database_extra_connection_params` 鍵會優先於此旗標。

## LiteLLM 授權金鑰（企業版） {#litellm-license-key-enterprise}

若要啟用 [LiteLLM Enterprise 功能](https://docs.litellm.ai/docs/enterprise)，請將您的授權金鑰設為環境變數：

```bash
export LITELLM_LICENSE="eyJ..."
```

當您購買 LiteLLM Enterprise 授權時，LiteLLM 會提供授權金鑰（請參閱 [啟用您的授權](../enterprise/activate.md)）。設定後，LiteLLM 會自動偵測並啟用企業功能。

您也可以將其加入您的 `.env` 檔案：

```env
LITELLM_LICENSE="eyJ..."
```

## 其他 {#extras}

### 停用 API 參考 {#disable-the-api-reference}

若要停用 Scalar API 參考，請在您的環境中設定 

```env
NO_DOCS="True"
```

，並重新啟動 proxy。

在 LiteLLM v1.111.1 上，proxy 會在 `/` 提供 Swagger UI。若要停用它，請取消設定 `DOCS_URL`、設定 `NO_DOCS=true`，並重新啟動 proxy。自訂的 `DOCS_URL` 優先於 `NO_DOCS`。

若要在該版本也停用 ReDoc（`/redoc`）與原始 schema（`/openapi.json`），請在重新啟動前取消設定 `REDOC_URL` 與 `OPENAPI_URL`，並設定 `NO_REDOC=true` 與 `NO_OPENAPI=true`。

### 停用 OpenAPI schema {#disable-openapi-schema}

若要停用原始 OpenAPI schema（預設為 `<your-proxy-url>/openapi.json`），請設定 

```env
NO_OPENAPI="True"
```

，並重新啟動 proxy。

### 限制生產／離線部署的所有 API 文件 {#restrict-all-api-documentation-for-productionair-gapped-deployments}

若要在生產或離線部署上停用 API 參考與原始 OpenAPI schema，請將兩個變數都設定為： 

```env
NO_DOCS="True"
NO_OPENAPI="True"
```

設定完成後請重新啟動 proxy。`/openapi.json` 接著會回傳 404，`/` 只會回傳 `"LiteLLM: RUNNING"` 狀態字串，而推論與管理路由不受影響。

### 自訂 API 文件頁面 {#customize-the-api-docs-page}

<EnterpriseFeature feature="Customizing the API docs page">

在 proxy 上設定 [`LITELLM_LICENSE`](#litellm-license-key-enterprise)。沒有有效授權時，proxy 會忽略 `DOCS_TITLE`、`DOCS_DESCRIPTION` 與 `DOCS_FILTERED`，並提供預設頁面。

</EnterpriseFeature>

proxy 在 `/` 提供 Scalar API 參考，在 `/swagger` 提供 Swagger UI <SinceVersion v="1.114.0" />，兩者都由 `/openapi.json` 建置。較早的版本在 `/` 提供 Swagger UI。三個環境變數會改變這些頁面顯示的內容。它們只在啟動時讀取一次，因此變更後請重新啟動 proxy。

#### 設定標題與說明 {#set-the-title-and-description}

```env
LITELLM_LICENSE="eyJ..."
DOCS_TITLE="Acme Gateway"
DOCS_DESCRIPTION="Internal AI gateway"
```

`DOCS_TITLE` 會取代 `LiteLLM API`，成為兩個頁面的標題、瀏覽器分頁標題（Scalar 頁面為 `Acme Gateway`，Swagger UI 為 `Acme Gateway - Swagger UI`），以及 `/openapi.json` 中的 `info.title`。

`DOCS_DESCRIPTION` 會取代標題下方的整段介紹，以及 `/openapi.json` 中的 `info.description`。預設介紹包含「Enterprise Edition」一行，以及 Admin UI、模型成本對照與 model hub 的連結，因此將 `DOCS_DESCRIPTION` 設定為您自己的文字，就是移除它們的方法。該值會以 Markdown 呈現。

`DOCS_DESCRIPTION` 只會改變介紹。個別端點與結構描述的說明不會被改寫，其中少數仍會提及 Enterprise 功能或模型成本對照。

#### 只顯示 OpenAI 相容端點 {#show-only-the-openai-compatible-endpoints}

```env
LITELLM_LICENSE="eyJ..."
DOCS_FILTERED="True"
LITELLM_DISABLE_LAZY_ROUTES="true"
```

`DOCS_FILTERED="True"` 會從 `/openapi.json` 移除金鑰、團隊、使用者、支出、健康、`/public/*` 與其他管理端點，因此也會從兩個頁面移除。值必須恰好為 `True`。保留的端點清單是固定的。您無法選擇要顯示或隱藏個別端點。

請同時設定 `LITELLM_DISABLE_LAZY_ROUTES="true"` <SinceVersion v="1.105.0" />。防護欄、政策、代理程式、MCP 管理、SCIM 與提供者直通等可選功能會在首次使用時載入，預設情況下，篩選後的結構描述仍會列出它們的端點。在一項測試中，僅設定 `DOCS_FILTERED="True"` 的 proxy 列出了 416 個路徑，其中 283 個來自這些可選功能。同時設定 `LITELLM_DISABLE_LAZY_ROUTES="true"` 時列出了 139 個路徑：OpenAI 相容端點，加上永遠列出的六個 MCP 端點（`/mcp`、`/mcp/proxy` 與 `/mcp-rest/` 下的四個）。未篩選的 proxy 列出了 823 個。`LITELLM_DISABLE_LAZY_ROUTES` 會在啟動時載入每個可選功能，閒置時會使用更多記憶體。

`DOCS_FILTERED` 只會改變文件內容。隱藏的端點仍存在且仍會回應請求，驗證方式與之前相同。若要封鎖端點，請使用[路由存取控制](./public_routes.md)，而不是此設定。

### 為 proxy 使用 CONFIG_FILE_PATH（更容易在 Azure container 部署） {#use-config_file_path-for-proxy-easier-azure-container-deployment}

1. 設定 config.yaml

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

2. 將檔案路徑儲存為環境變數 

```bash
CONFIG_FILE_PATH="/path/to/config.yaml"
```

3. 啟動 Proxy

```bash
$ litellm 

# RUNNING on http://0.0.0.0:4000
```

### 將 LiteLLM config.yaml 檔案以 s3、GCS Bucket Object/url 提供 {#providing-litellm-configyaml-file-as-a-s3-gcs-bucket-objecturl}

若您的部署服務無法掛載設定檔，請使用此方式（範例 - AWS Fargate、Railway 等）

LiteLLM Proxy 會從 s3 Bucket 或 GCS Bucket 讀取您的 config.yaml 

<Tabs>
<TabItem value="gcs" label="GCS Bucket">

設定以下 .env 變數 
```shell
LITELLM_CONFIG_BUCKET_TYPE = "gcs"                              # set this to "gcs"         
LITELLM_CONFIG_BUCKET_NAME = "litellm-proxy"                    # your bucket name on GCS
LITELLM_CONFIG_BUCKET_OBJECT_KEY = "proxy_config.yaml"         # object key on GCS
```

使用這些 env vars 啟動 litellm proxy - litellm 會從 GCS 讀取您的設定 

```shell
docker run --name litellm-proxy \
   -e DATABASE_URL=<database_url> \
   -e LITELLM_CONFIG_BUCKET_NAME=<bucket_name> \
   -e LITELLM_CONFIG_BUCKET_OBJECT_KEY="<object_key>> \
   -e LITELLM_CONFIG_BUCKET_TYPE="gcs" \
   -p 4000:4000 \
   docker.litellm.ai/berriai/litellm:latest --detailed_debug
```

</TabItem>

<TabItem value="s3" label="s3">

設定以下 .env 變數 
```shell
LITELLM_CONFIG_BUCKET_NAME = "litellm-proxy"                    # your bucket name on s3 
LITELLM_CONFIG_BUCKET_OBJECT_KEY = "litellm_proxy_config.yaml"  # object key on s3
```

使用這些 env vars 啟動 litellm proxy - litellm 會從 s3 讀取您的設定 

```shell
docker run --name litellm-proxy \
   -e DATABASE_URL=<database_url> \
   -e LITELLM_CONFIG_BUCKET_NAME=<bucket_name> \
   -e LITELLM_CONFIG_BUCKET_OBJECT_KEY="<object_key>> \
   -p 4000:4000 \
   docker.litellm.ai/berriai/litellm:latest
```
</TabItem>
</Tabs>

#### 儲存桶設定變更無需重新啟動即可重新載入 {#bucket-config-changes-reload-without-a-restart}

<SinceVersion v="1.117.0" />

每個執行個體上的每個 worker 都會依計時器重新讀取儲存桶檔案，因此大多數編輯無需重新啟動 pod 即可生效。上傳變更後的檔案，在一個重新載入間隔內（預設 30 秒）每個 worker 都會套用以下區段。剛啟動的 pod 會在啟動後約一分鐘內進行第一次檢查，因為每個 worker 的檢查會分散在間隔期間：

- 在 `model_list` 中，您新增的模型會開始提供服務，您刪除的模型會被移除，變更的 `litellm_params` 會生效。
- 在 `credential_list` 中，您新增或變更的憑證會被指名它們的模型使用，您刪除的憑證會被移除。使用 `store_model_in_db: true` 時，儲存在資料庫中的憑證會優先於檔案中同名的憑證。未使用時，檔案中的憑證會取代透過 API 建立的同名憑證，如同重新啟動時一樣。
- 在 `router_settings` 中，Admin UI 也能在執行階段變更的路由、重試、備援與別名鍵（例如 `model_group_alias` 與 `num_retries`）會生效。
- 在 `litellm_settings` 中，Admin UI 也能在執行階段變更的鍵（例如 `cost_margin_config` 與 `public_model_groups`）會生效。
- 在 `general_settings` 中，proxy 在提供請求時讀取的鍵（例如 `enforce_user_param` 與 `user_header_name`）會生效。
- 在 `environment_variables` 中，變更的值會生效，您刪除的變數會回到 pod 啟動時的值。

您從這些區段刪除的鍵會回到全新啟動時會給它的值：若資料庫中有儲存則取自資料庫，否則取預設值。

少數變更仍需要重新啟動，proxy 會記錄一則警告並指名每個變更的鍵。這些包括其他 `litellm_settings` 鍵，含記錄整合設定 `datadog_params`、`datadog_llm_observability_params`、`newrelic_params`、`pointfive_params` 與 `aws_sqs_callback_params`（每個 logger 都在啟動時讀取一次）；proxy 僅在啟動時讀取的 `general_settings` 鍵，例如 `master_key`、`database_url`、`custom_auth`、`alerting` 與 `coordination_redis`；`router_settings` 中的 Redis 與快取連線設定（例如 `redis_host`）；`router_settings.content_policy_fallbacks`；以及帶有 `organization` 清單的 `model_list` 項目。在重新啟動之前，proxy 會繼續使用舊值。變更的環境變數會立即設定，但 proxy 僅在啟動時讀取的變數同樣要在重新啟動後才生效。

當 proxy 有 master key 時，關閉 `general_settings.enable_jwt_auth` 會在下一次重新載入時生效。當 `litellm_jwtauth` 與 proxy 啟動時的值相符時，開啟它也會在下一次重新載入時生效；JWT 驗證關閉的 proxy 若要以不同的 `litellm_jwtauth` 開啟，則須等到重新啟動。已開啟 JWT 驗證的 proxy 在上傳變更 `litellm_jwtauth` 時會保持開啟，並在下一次重新啟動時載入新的限制。

若要更頻繁或更不頻繁地檢查，請在檔案中設定 `proxy_config_reload_interval_seconds`，或設定 `PROXY_CONFIG_RELOAD_INTERVAL_SECONDS` 環境變數。間隔會在啟動時讀取。若要比照以往僅在啟動時載入儲存桶檔案，請設定 `LITELLM_CONFIG_BUCKET_RELOAD=false`。

```yaml
model_list:
  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  proxy_config_reload_interval_seconds: 30
```

- 如果新檔案無法讀取、是無效的 YAML，或含有無效的設定，proxy 會記錄警告並保留最後一份良好的設定，直到您上傳有效的檔案。
- 如果新檔案以 `os.environ/` 參照了檔案的 `environment_variables` 與 pod 自身環境都未設定的環境變數，proxy 會保留最後一份良好的設定並記錄該變數名稱。透過 `/config/update` 儲存在資料庫中的值不算，因為檔案中的模型從不讀取那些值。pod 在帶著該變數重新啟動後會套用該檔案，因此滾動式金鑰輪替絕不會讓模型失去其金鑰。
- 如果 proxy 無法提供新檔案中的某個模型（例如沒有提供者的模型），它會保留最後一份良好的設定、記錄該模型名稱，並在下一次重新載入時重試。
- 如果您新增或變更的模型在 `litellm_params.guardrails` 中指名了 pod 尚未載入的防護欄，proxy 會保留最後一份良好的設定並記錄該防護欄名稱，讓模型絕不會在沒有它的情況下提供服務。檔案中定義的防護欄僅在啟動時載入，因此 pod 會在重新啟動後套用該檔案。在 pod 啟動時就已指名此類防護欄的模型仍會重新載入。
- 如果新檔案給了 `general_settings` 鍵無效的值（包括透過僅變數本身變更的 `os.environ/` 參照），proxy 會保留最後一份良好的設定。
- 沒有 `model_list` 的檔案不會提供檔案中的任何模型，與啟動時相同，其其他區段仍會重新載入。
- 重新載入僅會移除先前儲存桶檔案定義的模型。透過 Admin UI 或以 `store_model_in_db: true` 經 `/model/new` 新增的模型會保留。
