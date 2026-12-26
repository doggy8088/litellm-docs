---
title: "透過 LiteLLM 使用 Azure AI Foundry (AI Studio) API"
sidebar_label: "Azure AI"
description: "從 Python SDK 或 AI 閘道呼叫 Azure AI Foundry（原 AI Studio）上的 Command R、Mistral Large、Jamba 與 Claude，支援工具呼叫與 rerank。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Azure AI Studio {#azure-ai-studio}

LiteLLM 支援 Azure AI Studio 上的所有模型

## 使用方式 {#usage}

<Tabs>
<TabItem value="sdk" label="SDK">

### 環境變數 {#env-var}
```python
import os 
os.environ["AZURE_AI_API_KEY"] = ""
os.environ["AZURE_AI_API_BASE"] = ""
```

### 範例呼叫 {#example-call}

```python
from litellm import completion
import os
## set ENV variables
os.environ["AZURE_AI_API_KEY"] = "azure ai key"
os.environ["AZURE_AI_API_BASE"] = "azure ai base url" # e.g.: https://Mistral-large-dfgfj-serverless.eastus2.inference.ai.azure.com/

# predibase llama-3 call
response = completion(
    model="azure_ai/command-r-plus", 
    messages = [{ "content": "Hello, how are you?","role": "user"}]
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 將模型加入您的 config.yaml

  ```yaml
  model_list:
    - model_name: command-r-plus
      litellm_params:
        model: azure_ai/command-r-plus
        api_key: os.environ/AZURE_AI_API_KEY
        api_base: os.environ/AZURE_AI_API_BASE
  ```


2. 啟動 proxy 

  ```bash
  $ litellm --config /path/to/config.yaml --debug
  ```

3. 將請求送至 LiteLLM Proxy Server

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import openai
  client = openai.OpenAI(
      api_key="sk-<your-litellm-api-key>",             # pass litellm proxy key, if you're using virtual keys
      base_url="http://0.0.0.0:4000" # litellm-proxy-base url
  )

  response = client.chat.completions.create(
      model="command-r-plus",
      messages = [
        {
            "role": "system",
            "content": "Be a good human!"
        },
        {
            "role": "user",
            "content": "What do you know about earth?"
        }
    ]
  )

  print(response)
  ```

  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://0.0.0.0:4000/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "command-r-plus",
      "messages": [
        {
            "role": "system",
            "content": "Be a good human!"
        },
        {
            "role": "user",
            "content": "What do you know about earth?"
        }
        ],
  }'
  ```
  </TabItem>

  </Tabs>

</TabItem>

</Tabs>

## Foundry 專案與 `/openai/v1` 端點 {#foundry-project-and-openaiv1-endpoints}

<SinceVersion v="1.112.0" />

`api_base` 可以指向 Foundry 資源、其 `/openai/v1` 端點，或 Foundry 專案。LiteLLM 會依 `api_base` 的形式選擇聊天路由。1.108 LTS 線從 v1.108.16 起具有此路由功能。

| `api_base` | 聊天路由 |
|---|---|
| `https://<resource>.services.ai.azure.com` | `/models/chat/completions` |
| `https://<resource>.services.ai.azure.com/openai/v1` | `/openai/v1/chat/completions` |
| `https://<resource>.services.ai.azure.com/api/projects/<project>` | `/api/projects/<project>/openai/v1/chat/completions` |

在資源根目錄上回傳 `400 Unknown model`（`code: unknown_model`）的 OpenAI 模型，可以改用 `/openai/v1` 基底。

在專案端點上，LiteLLM 不會傳送 `api-version`，因為該路由會拒絕任何值。它會以 `Authorization: Bearer` 傳送金鑰，因此 `api_key` 可以存放 API 金鑰或 Microsoft Entra 權杖。沒有 `api_key` 時，表格中的每條路由都會使用[使用 Microsoft Entra ID 的無金鑰驗證](#keyless-auth-with-microsoft-entra-id)中憑證的權杖。服務主體會取得適用範圍為 `https://ai.azure.com/.default` 的權杖，除非 `azure_scope` 或 `AZURE_SCOPE` 指定了其他範圍。位於專案前方的閘道也可以運作，只要其路徑終止於 `/api/projects/<project>`，或繼續接上 `/openai`、`/models` 或 `/v1`。LiteLLM 會保留閘道的查詢參數（例如 `subscription-key`），僅移除 `api-version`。

在資源的 `/openai/v1` 端點上，LiteLLM 會以 `api-key` 標頭傳送金鑰，並透傳您設定的任何 `api_version`，例如 `preview`。

像 `azure_ai/gpt-4.1` 這類 OpenAI 模型，若使用 `<resource>.openai.azure.com/openai/v1` 或 `<resource>.cognitiveservices.azure.com/openai/v1` 基底，會經由 [Azure OpenAI](./azure/azure.md) 提供者處理，其花費會記錄在 `azure` 項目下。

在任何 Azure OpenAI `/openai/v1` 基底上，未設定 `api_version` 的項目會使用 Azure OpenAI v1 API 進行聊天、嵌入與圖片產生，即使 `AZURE_API_VERSION` 存放了帶日期的版本也一樣。

```yaml
model_list:
  - model_name: gpt-4.1
    litellm_params:
      model: azure_ai/gpt-4.1
      api_base: https://my-resource.services.ai.azure.com/api/projects/my-project
      api_key: os.environ/AZURE_AI_API_KEY
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model": "gpt-4.1", "messages": [{"role": "user", "content": "What is 2+2? Answer in one word."}]}'
```

LiteLLM 會將請求傳送至 `https://my-resource.services.ai.azure.com/api/projects/my-project/openai/v1/chat/completions`，且回應的訊息內容為 `Four`。同一個項目也提供 `/v1/responses` 與 `/v1/messages`。

## 使用 Microsoft Entra ID 的無金鑰驗證 {#keyless-auth-with-microsoft-entra-id}

如果項目上沒有 `api_key`，且 proxy 環境中沒有 Azure 金鑰（即沒有 `AZURE_AI_API_KEY`、`AZURE_API_KEY` 或 `AZURE_OPENAI_API_KEY`），LiteLLM 會以 Microsoft Entra ID 權杖簽署 `azure_ai/` 聊天完成、Responses 與 Claude 請求。它對 OpenAI 與其他模型的運作方式，與對 [Foundry 上的 Claude](./azure/azure_anthropic.md) 相同，因此 AKS 或 Azure VM 上的 proxy 可以使用其工作負載身分或受控身分識別呼叫 Foundry，而不需要 Foundry 金鑰。

最小設定會開啟 `enable_azure_ad_token_refresh`，它接著會從環境中取得憑證。`AZURE_TENANT_ID`、`AZURE_CLIENT_ID` 與 `AZURE_CLIENT_SECRET` 中的服務主體永遠優先（無論是否有該旗標），而 `AZURE_CREDENTIAL` 完全不會改變這一點，因此當 proxy 要使用其工作負載身分或受控身分識別時，請保持 `AZURE_CLIENT_SECRET` 未設定（它仍會讀取 `AZURE_CLIENT_ID` 與 `AZURE_TENANT_ID`）。當設定了 `AZURE_FEDERATED_TOKEN_FILE` 時會使用工作負載身分（AKS 會設定它），而當只設定了 `AZURE_CLIENT_ID` 時會使用使用者指派的受控身分識別。否則 LiteLLM 會使用 `DefaultAzureCredential`，它會找到系統指派的受控身分識別或 `az login` 工作階段。設定 `AZURE_CREDENTIAL` 可以強制使用其中一種（例如 `DefaultAzureCredential`）。該處的 `ManagedIdentityCredential` 需要 `AZURE_CLIENT_ID`，而 `ClientSecretCredential` 需要全部三個服務主體變數。

```yaml
model_list:
  - model_name: foundry-gpt
    litellm_params:
      model: azure_ai/<deployment>
      api_base: https://<resource>.services.ai.azure.com

litellm_settings:
  enable_azure_ad_token_refresh: true
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model": "foundry-gpt", "messages": [{"role": "user", "content": "What is 2+2? Answer in one word."}]}'
```

LiteLLM 會取得適用範圍為 `https://cognitiveservices.azure.com/.default` 的權杖，將它以 `Authorization: Bearer` 傳送至 `https://<resource>.services.ai.azure.com/models/chat/completions`，且回應的訊息內容為 `Four`。使用相同 `model` 的 `POST /v1/responses` 會前往 `/openai/v1/responses`，並以相同方式回應（無論是否串流）。請在項目上設定 `azure_scope` 或設定 `AZURE_SCOPE`，以要求不同範圍的權杖。在 Python SDK 中，請設定 `litellm.enable_azure_ad_token_refresh = True` 並省略 `api_key`。

從 v1.112.0 起（1.108 LTS 線上為 v1.108.16），OpenAI 模型也可以使用資源的 `/openai/v1` 端點，屆時 LiteLLM 會以相同權杖將聊天轉送至 `/openai/v1/chat/completions`。

```yaml
model_list:
  - model_name: foundry-gpt
    litellm_params:
      model: azure_ai/<deployment>
      api_base: https://<resource>.services.ai.azure.com/openai/v1

litellm_settings:
  enable_azure_ad_token_refresh: true
```

當資源根目錄上的聊天對某個部署回傳 `400 Unknown model`（`code: unknown_model`）時，請使用此 `api_base`；或是當該身分只有 Cognitive Services OpenAI User 角色時（如下方角色表所示）。

### LiteLLM 接受的憑證 {#credentials-litellm-accepts}

| 憑證 | 在項目上 | 在環境中 | 是否需要 `enable_azure_ad_token_refresh` |
|---|---|---|---|
| 工作負載身分、受控身分識別或 `az login` | 無 | 身分所設定的內容，例如 AKS 上的 `AZURE_CLIENT_ID` 與 `AZURE_FEDERATED_TOKEN_FILE` | 是 |
| 服務主體 | `tenant_id`、`client_id`、`client_secret` | `AZURE_TENANT_ID`、`AZURE_CLIENT_ID`、`AZURE_CLIENT_SECRET` | 否 |
| 您自行取得的權杖 | `azure_ad_token` | `AZURE_AD_TOKEN` | 否，但該旗標或環境中的服務主體會覆寫它 |

LiteLLM 無法重新整理您傳入的權杖，因此權杖過期後請求將會失敗。在 v1.110.0 之前（1.108 LTS 線上為 v1.108.16），項目上的 `azure_ad_token` 在聊天時也會回傳 400，因此在較舊版本上您需要在該處使用服務主體。[工作負載身分憑證](../proxy/model_management.md#workload-identity-credentials) 說明了 `azure_ad_token` 中的 OIDC 聯合權杖，而 [Azure OpenAI 頁面](./azure/azure.md#entra-id---use-client_id-username-password) 說明了使用者名稱搭配密碼的用法。

### 哪一種憑證優先 {#which-credential-wins}

項目上的 `api_key` 永遠優先。從 v1.115.0 起，項目本身上的 Entra 憑證（`azure_ad_token`，或 `tenant_id`、`client_id` 與 `client_secret` 全部三者）會優先於環境中的每一個金鑰。當開啟了 `enable_azure_ad_token_refresh`，或環境中有服務主體時，LiteLLM 會捨棄項目上的靜態 `azure_ad_token`，改用該身分。因此在這類 proxy 上，請為項目提供其自己的服務主體。帶有 `tenant_id` 與 `client_id` 的 `oidc/` 參照在開啟該旗標時仍可運作，但當環境中有 `AZURE_CLIENT_SECRET` 時則不行，因為屆時 LiteLLM 會將該密鑰與項目的 `client_id` 配對，並向 Entra 要求用戶端密鑰權杖。否則，proxy 環境中的金鑰會優先於 `DefaultAzureCredential`、`AZURE_AD_TOKEN`，以及僅在環境中設定的服務主體。`AZURE_AI_API_KEY` 會以這種方式在聊天完成與 Responses 上優先，而 `AZURE_API_KEY` 與 `AZURE_OPENAI_API_KEY`（[Azure OpenAI](./azure/azure.md) 提供者的金鑰）會在聊天完成與 Claude 上優先。在 Python SDK 中，`litellm.api_key` 與 `litellm.azure_key` 會以相同方式優先。因此請在無金鑰 proxy 上保持所有這些設定未設定，並以 `api_key: os.environ/<a variable of your own>` 為同一 proxy 上任何使用金鑰的 `azure/` 或 `azure_ai/` 項目提供其金鑰。

### 身分所需的角色 {#role-the-identity-needs}

每條 Foundry 路由都會檢查不同的資料動作，因此該身分需要在資源上擁有一個角色，授予它執行其動作所需的權限。

| 請求 | Foundry 路由 | 資料動作 | 授予它的內建角色 |
|---|---|---|---|
| 聊天，資源 `api_base` | `/models/chat/completions` | `Microsoft.CognitiveServices/accounts/MaaS/chat/completions/action` | Cognitive Services User、Foundry User |
| 聊天，`/openai/v1` `api_base` | `/openai/v1/chat/completions` | `Microsoft.CognitiveServices/accounts/OpenAI/deployments/chat/completions/action` | Cognitive Services OpenAI User、Cognitive Services User、Foundry User |
| Responses，資源或 `/openai/v1` `api_base` | `/openai/v1/responses` | `Microsoft.CognitiveServices/accounts/OpenAI/responses/write` | Cognitive Services OpenAI User、Cognitive Services User、Foundry User |
| 聊天，專案 `api_base` | `/api/projects/<project>/openai/v1/chat/completions` | `Microsoft.CognitiveServices/accounts/OpenAI/deployments/chat/completions/action` | Cognitive Services OpenAI User、Cognitive Services User、Foundry User |
| Responses，專案 `api_base` | `/api/projects/<project>/openai/v1/responses` | `Microsoft.CognitiveServices/accounts/AIServices/agents/write` | Cognitive Services User、Foundry User |
| Claude | `/anthropic/v1/messages` | `Microsoft.CognitiveServices/accounts/AIServices/providers/action` | Cognitive Services User、Foundry User |

只有 Cognitive Services OpenAI User 的身分，在對資源 `api_base` 進行聊天時會得到 401，在 Claude 上會得到 401，在對專案進行 Responses 時會得到 403。其他路由則可正常運作。請授予它 Cognitive Services User（或對於 OpenAI 模型，將 `api_base` 設定為 `https://<resource>.services.ai.azure.com/openai/v1`）。

## 傳遞額外參數 - max_tokens, temperature  {#passing-additional-params---max_tokens-temperature}
請參閱所有 litellm.completion 支援的參數 [這裡](../completion/input.md#translated-openai-params)

```python
# !uv add litellm
from litellm import completion
import os
## set ENV variables
os.environ["AZURE_AI_API_KEY"] = "azure ai api key"
os.environ["AZURE_AI_API_BASE"] = "azure ai api base"

# command r plus call
response = completion(
    model="azure_ai/command-r-plus", 
    messages = [{ "content": "Hello, how are you?","role": "user"}],
    max_tokens=20,
    temperature=0.5
)
```

**代理**

```yaml
  model_list:
    - model_name: command-r-plus
      litellm_params:
        model: azure_ai/command-r-plus
        api_key: os.environ/AZURE_AI_API_KEY
        api_base: os.environ/AZURE_AI_API_BASE
        max_tokens: 20
        temperature: 0.5
```


2. 啟動 proxy 

  ```bash
  $ litellm --config /path/to/config.yaml
  ```

3. 將請求送至 LiteLLM Proxy Server

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import openai
  client = openai.OpenAI(
      api_key="sk-<your-litellm-api-key>",             # pass litellm proxy key, if you're using virtual keys
      base_url="http://0.0.0.0:4000" # litellm-proxy-base url
  )

  response = client.chat.completions.create(
      model="mistral",
      messages = [
          {
              "role": "user",
              "content": "what llm are you"
          }
      ],
  )

  print(response)
  ```
  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://0.0.0.0:4000/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "mistral",
      "messages": [
          {
          "role": "user",
          "content": "what llm are you"
          }
      ],
  }'
  ```
  </TabItem>

  </Tabs>

## 函式呼叫 {#function-calling}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

# set env
os.environ["AZURE_AI_API_KEY"] = "your-api-key"
os.environ["AZURE_AI_API_BASE"] = "your-api-base"

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_current_weather",
            "description": "Get the current weather in a given location",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "The city and state, e.g. San Francisco, CA",
                    },
                    "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
                },
                "required": ["location"],
            },
        },
    }
]
messages = [{"role": "user", "content": "What's the weather like in Boston today?"}]

response = completion(
    model="azure_ai/mistral-large-latest",
    messages=messages,
    tools=tools,
    tool_choice="auto",
)
# Add any assertions, here to check response args
print(response)
assert isinstance(response.choices[0].message.tool_calls[0].function.name, str)
assert isinstance(
    response.choices[0].message.tool_calls[0].function.arguments, str
)

```

</TabItem>

<TabItem value="proxy" label="PROXY">

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
-H "Content-Type: application/json" \
-H "Authorization: Bearer $YOUR_API_KEY" \
-d '{
  "model": "mistral",
  "messages": [
    {
      "role": "user",
      "content": "What'\''s the weather like in Boston today?"
    }
  ],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "get_current_weather",
        "description": "Get the current weather in a given location",
        "parameters": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "The city and state, e.g. San Francisco, CA"
            },
            "unit": {
              "type": "string",
              "enum": ["celsius", "fahrenheit"]
            }
          },
          "required": ["location"]
        }
      }
    }
  ],
  "tool_choice": "auto"
}'

```

</TabItem>
</Tabs>

## 支援的模型 {#supported-models}

LiteLLM 支援 **所有** azure ai 模型。以下是幾個範例：

| 模型名稱               | 函式呼叫                                                                                                                                                      |
|--------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Cohere command-r-plus | `completion(model="azure_ai/command-r-plus", messages)` | 
| Cohere command-r | `completion(model="azure_ai/command-r", messages)` | 
| mistral-large-latest | `completion(model="azure_ai/mistral-large-latest", messages)` | 
| AI21-Jamba-Instruct | `completion(model="azure_ai/ai21-jamba-instruct", messages)` | 

## 最新模型別名 {#latest-model-aliases}

<SinceVersion v="1.109.0" />

`azure_ai/<family>-latest` 這類名稱會隨著 LiteLLM 將某個模型系列移往較新的模型而跟著調整，因此您的應用程式只需保留同一個模型字串。您可以像使用任何其他 Azure AI Foundry 模型名稱一樣使用它們。LiteLLM 會將目前的目標模型傳送給 Azure AI Foundry，並以該模型的價格計費。別名的運作方式與各提供者的完整清單，請參閱[最新模型別名](../model_latest_aliases.md)。

| 別名 | 模型系列 |
| --- | --- |
| `azure_ai/gpt-luna-latest` | GPT Luna |
| `azure_ai/gpt-sol-latest` | GPT Sol |
| `azure_ai/gpt-terra-latest` | GPT Terra |
| `azure_ai/gpt-astra-latest` | GPT Astra |
| `azure_ai/gpt-mini-latest` | GPT Mini |
| `azure_ai/claude-opus-latest` | Claude Opus |
| `azure_ai/claude-sonnet-latest` | Claude Sonnet |
| `azure_ai/claude-haiku-latest` | Claude Haiku |
| `azure_ai/claude-fable-latest` | Claude Fable |
| `azure_ai/grok-latest` | Grok |
| `azure_ai/kimi-latest` | Kimi |
| `azure_ai/glm-latest` | GLM |
| `azure_ai/glm-flash-latest` | GLM Flash |
| `azure_ai/deepseek-pro-latest` | DeepSeek Pro |
| `azure_ai/deepseek-flash-latest` | DeepSeek Flash |
| `azure_ai/minimax-latest` | MiniMax |

## 使用方式 - Azure Anthropic (Azure Foundry Claude) {#usage---azure-anthropic-azure-foundry-claude}

LiteLLM 透過 `azure_ai/` 提供者轉送 Azure Claude 部署，因此 Azure Foundry 上的 Claude Opus 模型可繼續支援 Tool Search、Effort、串流，以及其餘進階功能集。將 `AZURE_AI_API_BASE` 指向 `https://<resource>.services.ai.azure.com/anthropic`（LiteLLM 會自動附加 `/v1/messages`），並使用 `AZURE_AI_API_KEY` 或 Azure AD 權杖進行驗證。

<Tabs>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python
import os
from litellm import completion

# Configure Azure credentials
os.environ["AZURE_AI_API_KEY"] = "your-azure-ai-api-key"
os.environ["AZURE_AI_API_BASE"] = "https://my-resource.services.ai.azure.com/anthropic"

response = completion(
    model="azure_ai/{{anthropic_large}}",
    messages=[{"role": "user", "content": "Explain how Azure Anthropic hosts Claude Opus differently from the public Anthropic API."}],
    max_tokens=1200,
    temperature=0.7,
    stream=True,
)

for chunk in response:
    if chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
```

</TabItem>
<TabItem value="proxy" label="LiteLLM Proxy">

**1. 設定環境變數**

```bash
export AZURE_AI_API_KEY="your-azure-ai-api-key"
export AZURE_AI_API_BASE="https://my-resource.services.ai.azure.com/anthropic"
```

**2. 設定 proxy**

```yaml
model_list:
  - model_name: claude-4-azure
    litellm_params:
      model: azure_ai/{{anthropic_large}}
      api_key: os.environ/AZURE_AI_API_KEY
      api_base: os.environ/AZURE_AI_API_BASE
```

**3. 啟動 LiteLLM**

```bash
litellm --config /path/to/config.yaml
```

**4. 測試 Azure Claude 路由**

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer $LITELLM_KEY' \
  --data '{
    "model": "claude-4-azure",
    "messages": [
      {
        "role": "user",
        "content": "How do I use Claude Opus 4 via Azure Anthropic in LiteLLM?"
      }
    ],
    "max_tokens": 1024
  }'
```

</TabItem>
</Tabs>

## Rerank 端點 {#rerank-endpoint}

### 使用方式 {#usage-1}

<Tabs>
<TabItem value="sdk" label="LiteLLM SDK Usage">

```python
from litellm import rerank
import os

os.environ["AZURE_AI_API_KEY"] = "sk-.."
os.environ["AZURE_AI_API_BASE"] = "https://.."

query = "What is the capital of the United States?"
documents = [
    "Carson City is the capital city of the American state of Nevada.",
    "The Commonwealth of the Northern Mariana Islands is a group of islands in the Pacific Ocean. Its capital is Saipan.",
    "Washington, D.C. is the capital of the United States.",
    "Capital punishment has existed in the United States since before it was a country.",
]

response = rerank(
    model="azure_ai/cohere-rerank-v3.5",
    query=query,
    documents=documents,
    top_n=3,
)
print(response)
```
</TabItem>

<TabItem value="proxy" label="LiteLLM Proxy Usage">

LiteLLM 提供與 cohere api 相容的 `/rerank` 端點，供 Rerank 呼叫使用。

**設定**

將以下內容加入您的 litellm proxy config.yaml

```yaml
model_list:
  - model_name: Salesforce/Llama-Rank-V1
    litellm_params:
      model: together_ai/Salesforce/Llama-Rank-V1
      api_key: os.environ/TOGETHERAI_API_KEY
  - model_name: cohere-rerank-v3.5
    litellm_params:
      model: azure_ai/cohere-rerank-v3.5
      api_key: os.environ/AZURE_AI_API_KEY
      api_base: os.environ/AZURE_AI_API_BASE
```

啟動 litellm

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

測試請求

```bash
curl http://0.0.0.0:4000/rerank \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "cohere-rerank-v3.5",
    "query": "What is the capital of the United States?",
    "documents": [
        "Carson City is the capital city of the American state of Nevada.",
        "The Commonwealth of the Northern Mariana Islands is a group of islands in the Pacific Ocean. Its capital is Saipan.",
        "Washington, D.C. is the capital of the United States.",
        "Capital punishment has existed in the United States since before it was a country."
    ],
    "top_n": 3
  }'
```

</TabItem>
</Tabs>
