---
keywords: [google grounding, vertex ai]
title: "使用 LiteLLM 的 Vertex AI Gemini API"
sidebar_label: "Gemini Enterprise Agent Platform"
description: "透過 LiteLLM 以 vertex_ai/ 前綴呼叫 Gemini Enterprise Agent Platform（原 Vertex AI）上的 Gemini：GCP 驗證、函式呼叫、思考、快取。"
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# VertexAI [Gemini] {#vertexai-gemini}

Gemini Enterprise Agent Platform（原 Vertex AI）是 Google Cloud 的全代管生成式 AI 平台；LiteLLM 使用 `vertex_ai/` 前綴與您的 GCP 憑證，從 Python SDK 或 AI 閘道呼叫其上的 Gemini。

## 概覽 {#overview}

| Property | 詳細 |
|-------|-------|
| Description | Vertex AI，於 2026 年由 Google 更名為 Gemini Enterprise Agent Platform，是 Google Cloud 用於建置與使用生成式 AI 的全代管平台。 |
| Provider Route on LiteLLM | `vertex_ai/` |
| Link to Provider Doc | [Gemini Enterprise Agent Platform（前稱 Vertex AI）↗](https://cloud.google.com/products/gemini-enterprise-agent-platform) |
| Base URL | 1. 區域端點<br/>`https://{vertex_location}-aiplatform.googleapis.com/`<br/>2. 全域端點（有限可用性）<br/>`https://aiplatform.googleapis.com/`|
| Supported Operations | [`/chat/completions`](#sample-usage), `/completions`, [`/embeddings`](#embedding-models), [`/audio/speech`](/docs/providers/vertex_speech), [`/audio/transcriptions`](/docs/providers/vertex_transcription), [`/fine_tuning`](#fine-tuning-apis), [`/batches`](/docs/providers/vertex_batch), [`/files`](/docs/providers/vertex_batch), `/images`, [`/rerank`](#rerank-api), [`/decisions`, `/systemone`](/docs/decisions#vertex-ai) |
| Error Guides | [429 RESOURCE_EXHAUSTED](/docs/errors/vertex-ai/resource-exhausted)、[403 PERMISSION_DENIED 與驗證](/docs/errors/vertex-ai/permission-denied)、[400 INVALID_ARGUMENT](/docs/errors/vertex-ai/invalid-argument)、[404 NOT_FOUND](/docs/errors/vertex-ai/not-found) |

:::info[Vertex AI 現已是 Gemini Enterprise Agent Platform]
Google 於 2026 年將 Vertex AI 更名為 Gemini Enterprise Agent Platform（簡稱 Agent Platform）。這只是品牌更名：API 主機（`{vertex_location}-aiplatform.googleapis.com`）、模型 ID、GCP 驗證，以及請求與回應格式都沒有變更，因此 LiteLLM 仍將 `vertex_ai/` 保留為提供者路由。您的 `model_list`、憑證、路由或成本追蹤都不會有任何變動。Google 的［名稱變更表］(https://docs.cloud.google.com/gemini-enterprise-agent-platform/vertex-ai-name-changes) 將每個舊產品名稱對應到新的名稱。
:::

:::tip[Vertex AI vs Gemini API]
| 模型格式 | 提供者 | 需要驗證 |
|-------------|----------|---------------|
| `vertex_ai/gemini-2.0-flash` | Vertex AI | GCP 憑證 + 專案 |
| `gemini-2.0-flash`（無前綴） | Vertex AI | GCP 憑證 + 專案 |
| `gemini/gemini-2.0-flash` | Gemini API | `GEMINI_API_KEY`（簡單 API 金鑰） |

**如果您只想使用 API 金鑰**（如 OpenAI），請改用 `gemini/` 前綴。請參閱 [Gemini - Google AI Studio](./gemini.md)。

沒有前綴的模型會預設為 Vertex AI，且需要 GCP 驗證。
:::

<br />
<br />

<a target="_blank" href="https://colab.research.google.com/github/BerriAI/litellm/blob/89a6b5fbb26b632ef0faf633b0d3cf317d73deaa/cookbook/liteLLM_VertextAI_Example.ipynb">
  <img src="https://colab.research.google.com/assets/colab-badge.svg" alt="在 Colab 中開啟"/>
</a>

## `vertex_ai/` 路由  {#vertex_ai-route}

`vertex_ai/` 路由使用 [Vertex AI 的 REST API](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/models/inference#syntax)。

```python
from litellm import completion
import json 

## GET CREDENTIALS 
## RUN ## 
# !gcloud auth application-default login - run this to add vertex credentials to your env
## OR ## 
file_path = 'path/to/vertex_ai_service_account.json'

# Load the JSON file
with open(file_path, 'r') as file:
    vertex_credentials = json.load(file)

# Convert to JSON string
vertex_credentials_json = json.dumps(vertex_credentials)

## COMPLETION CALL 
response = completion(
  model="vertex_ai/{{gemini_pro}}",
  messages=[{ "content": "Hello, how are you?","role": "user"}],
  vertex_credentials=vertex_credentials_json
)
```

### **系統訊息** {#system-message}

```python
from litellm import completion
import json 

## GET CREDENTIALS 
file_path = 'path/to/vertex_ai_service_account.json'

# Load the JSON file
with open(file_path, 'r') as file:
    vertex_credentials = json.load(file)

# Convert to JSON string
vertex_credentials_json = json.dumps(vertex_credentials)


response = completion(
  model="vertex_ai/{{gemini_pro}}",
  messages=[{"content": "You are a good bot.","role": "system"}, {"content": "Hello, how are you?","role": "user"}], 
  vertex_credentials=vertex_credentials_json
)
```

### **函式呼叫** {#function-calling}

使用 `tool_choice="required"` 強制 Gemini 進行工具呼叫。

```python
from litellm import completion
import json 

## GET CREDENTIALS 
file_path = 'path/to/vertex_ai_service_account.json'

# Load the JSON file
with open(file_path, 'r') as file:
    vertex_credentials = json.load(file)

# Convert to JSON string
vertex_credentials_json = json.dumps(vertex_credentials)


messages = [
    {
        "role": "system",
        "content": "Your name is Litellm Bot, you are a helpful assistant",
    },
    # User asks for their name and weather in San Francisco
    {
        "role": "user",
        "content": "Hello, what is your name and can you tell me the weather?",
    },
]

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get the current weather in a given location",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "The city and state, e.g. San Francisco, CA",
                    }
                },
                "required": ["location"],
            },
        },
    }
]

data = {
    "model": "vertex_ai/{{gemini_pro}}",
    "messages": messages,
    "tools": tools,
    "tool_choice": "required",
    "vertex_credentials": vertex_credentials_json
}

## COMPLETION CALL 
print(completion(**data))
```

### **JSON Schema** {#json-schema}

LiteLLM 支援將 `response_schema` 作為 Gemini 模型在 Vertex AI 上的參數傳送（例如 `{{gemini_pro}}`）<SinceVersion v="1.40.1" />。對於原生不支援的模型，LiteLLM 會將 schema 以使用者可控制的提示加入訊息清單中。

**回應 Schema**
<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion 
import json 

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env

messages = [
    {
        "role": "user",
        "content": "List 5 popular cookie recipes."
    }
]

response_schema = {
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "recipe_name": {
                    "type": "string",
                },
            },
            "required": ["recipe_name"],
        },
    }


completion(
    model="vertex_ai/{{gemini_pro}}", 
    messages=messages, 
    response_format={"type": "json_object", "response_schema": response_schema} # KEY CHANGE
    )

print(json.loads(completion.choices[0].message.content))
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 將模型新增到 config.yaml
```yaml
model_list:
  - model_name: {{gemini_pro}}
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: "project-id"
      vertex_location: "us-central1"
      vertex_credentials: "/path/to/service_account.json" # [OPTIONAL] Do this OR `!gcloud auth application-default login` - run this to add vertex credentials to your env
```
或
```yaml
model_list:
  - model_name: {{gemini_pro}}
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      litellm_credential_name: vertex-global
      vertex_project: project-name-here
      vertex_location: global
      base_model: gemini
      model_info:
        provider: Vertex
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 發送請求！

```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-D '{
  "model": "{{gemini_pro}}",
  "messages": [
        {"role": "user", "content": "List 5 popular cookie recipes."}
    ],
  "response_format": {"type": "json_object", "response_schema": { 
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "recipe_name": {
                    "type": "string",
                },
            },
            "required": ["recipe_name"],
        },
    }}
}
'
```

</TabItem>
</Tabs>

**驗證 Schema**

若要驗證 response_schema，請設定 `enforce_validation: true`。

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion, JSONSchemaValidationError
try: 
	completion(
    model="vertex_ai/{{gemini_pro}}", 
    messages=messages, 
    response_format={
        "type": "json_object", 
        "response_schema": response_schema,
        "enforce_validation": true # KEY CHANGE
    }
	)
except JSONSchemaValidationError as e: 
	print("Raw Response: {}".format(e.raw_response))
	raise e
```
</TabItem>
<TabItem value="proxy" label="PROXY">

1. 將模型新增到 config.yaml
```yaml
model_list:
  - model_name: {{gemini_pro}}
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: "project-id"
      vertex_location: "us-central1"
      vertex_credentials: "/path/to/service_account.json" # [OPTIONAL] Do this OR `!gcloud auth application-default login` - run this to add vertex credentials to your env
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 發送請求！

```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-D '{
  "model": "{{gemini_pro}}",
  "messages": [
        {"role": "user", "content": "List 5 popular cookie recipes."}
    ],
  "response_format": {"type": "json_object", "response_schema": { 
        "type": "array",
        "items": {
            "type": "object",
            "properties": {
                "recipe_name": {
                    "type": "string",
                },
            },
            "required": ["recipe_name"],
        },
    }, 
    "enforce_validation": true
    }
}
'
```

</TabItem>
</Tabs>

LiteLLM 會根據 schema 驗證回應，若回應不符合 schema，將拋出 `JSONSchemaValidationError`。

JSONSchemaValidationError 繼承自 `openai.APIError`

可使用 `e.raw_response` 存取原始回應

**自行加入到提示詞**

```python 
from litellm import completion 

## GET CREDENTIALS 
file_path = 'path/to/vertex_ai_service_account.json'

# Load the JSON file
with open(file_path, 'r') as file:
    vertex_credentials = json.load(file)

# Convert to JSON string
vertex_credentials_json = json.dumps(vertex_credentials)

messages = [
    {
        "role": "user",
        "content": """
List 5 popular cookie recipes.

Using this JSON schema:

    Recipe = {"recipe_name": str}

Return a `list[Recipe]`
        """
    }
]

completion(model="vertex_ai/{{gemini_flash}}", messages=messages, response_format={ "type": "json_object" })
```

### **Google 託管工具（Web Search、程式碼執行等）** {#google-hosted-tools-web-search-code-execution-etc}

#### **網頁搜尋** {#web-search}

將 Google Search Result grounding 加入 vertex ai 呼叫。 

[**相關 VertexAI 文件**](https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/grounding#examples)

可透過 `response_obj._hidden_params["vertex_ai_grounding_metadata"]` 查看 grounding 中繼資料

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers
from litellm import completion 

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env

tools = [{"googleSearch": {}}] # ADD GOOGLE SEARCH

resp = litellm.completion(
                    model="vertex_ai/{{gemini_pro}}",
                    messages=[{"role": "user", "content": "Who won the world cup?"}],
                    tools=tools,
                )

print(resp)
```
</TabItem>
<TabItem value="proxy" label="PROXY">

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python showLineNumbers
from openai import OpenAI

client = OpenAI(
    api_key="sk-<your-litellm-api-key>", # pass litellm proxy key, if you're using virtual keys
    base_url="http://0.0.0.0:4000/v1/" # point to litellm proxy
)

response = client.chat.completions.create(
    model="{{gemini_pro}}",
    messages=[{"role": "user", "content": "Who won the world cup?"}],
    tools=[{"googleSearch": {}}],
)

print(response)
```
</TabItem>
<TabItem value="curl" label="cURL">

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{gemini_pro}}",
    "messages": [
      {"role": "user", "content": "Who won the world cup?"}
    ],
   "tools": [
        {
            "googleSearch": {} 
        }
    ]
  }'

```
</TabItem>
</Tabs>

</TabItem>
</Tabs>

#### **Url Context** {#url-context}
使用 URL context 工具，您可以將 URL 作為額外脈絡提供給 Gemini，作為提示詞的補充。接著模型可以從這些 URL 擷取內容，並使用該內容來理解與塑造其回應。

[**相關文件**](https://ai.google.dev/gemini-api/docs/url-context)

可透過 `response_obj._hidden_params["vertex_ai_url_context_metadata"]` 查看 grounding 中繼資料

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers
from litellm import completion
import os

os.environ["GEMINI_API_KEY"] = ".."

# ADD URL CONTEXT
tools = [{"urlContext": {}}]

response = completion(
    model="gemini/{{gemini_flash}}",
    messages=[{"role": "user", "content": "Summarize this document: https://ai.google.dev/gemini-api/docs/models"}],
    tools=tools,
)

print(response)

# Access URL context metadata
url_context_metadata = response.model_extra['vertex_ai_url_context_metadata']
urlMetadata = url_context_metadata[0]['urlMetadata'][0]
print(f"Retrieved URL: {urlMetadata['retrievedUrl']}")
print(f"Retrieval Status: {urlMetadata['urlRetrievalStatus']}")
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 設定 config.yaml
```yaml
model_list:
  - model_name: {{gemini_flash}}
    litellm_params:
      model: gemini/{{gemini_flash}}
      api_key: os.environ/GEMINI_API_KEY
```

2. 啟動 Proxy
```bash
$ litellm --config /path/to/config.yaml
```

3. 發送請求！
```bash
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR-LITELLM-KEY>" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [{"role": "user", "content": "Summarize this document: https://ai.google.dev/gemini-api/docs/models"}],
    "tools": [{"urlContext": {}}]
  }'
```
</TabItem>
</Tabs>

#### **企業 Web Search** {#enterprise-web-search}

您也可以使用 `enterpriseWebSearch` 工具進行 [企業合規搜尋](https://cloud.google.com/vertex-ai/generative-ai/docs/grounding/web-grounding-enterprise)。

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers
from litellm import completion 

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env

tools = [{"enterpriseWebSearch": {}}] # ADD GOOGLE ENTERPRISE SEARCH

resp = litellm.completion(
                    model="vertex_ai/{{gemini_pro}}",
                    messages=[{"role": "user", "content": "Who won the world cup?"}],
                    tools=tools,
                )

print(resp)
```
</TabItem>
<TabItem value="proxy" label="PROXY">

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python showLineNumbers
from openai import OpenAI

client = OpenAI(
    api_key="sk-<your-litellm-api-key>", # pass litellm proxy key, if you're using virtual keys
    base_url="http://0.0.0.0:4000/v1/" # point to litellm proxy
)

response = client.chat.completions.create(
    model="{{gemini_pro}}",
    messages=[{"role": "user", "content": "Who won the world cup?"}],
    tools=[{"enterpriseWebSearch": {}}],
)

print(response)
```
</TabItem>
<TabItem value="curl" label="cURL">

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{gemini_pro}}",
    "messages": [
      {"role": "user", "content": "Who won the world cup?"}
    ],
   "tools": [
        {
            "enterpriseWebSearch": {} 
        }
    ]
  }'

```
</TabItem>
</Tabs>

</TabItem>
</Tabs>

#### **程式碼執行** {#code-execution}

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers
from litellm import completion
import os

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env


tools = [{"codeExecution": {}}] # ADD CODE EXECUTION

response = completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[{"role": "user", "content": "What is the weather in San Francisco?"}],
    tools=tools,
)

print(response)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "model": "{{gemini_flash}}",
  "messages": [{"role": "user", "content": "What is the weather in San Francisco?"}],
  "tools": [{"codeExecution": {}}]
}
'
```

</TabItem>
</Tabs>

#### **Google 地圖** {#google-maps}

使用 Google Maps 為您的 Gemini 模型提供以位置為基礎的脈絡。

[**相關 Vertex AI 文件**](https://ai.google.dev/gemini-api/docs/grounding#google-maps)

<Tabs>
<TabItem value="sdk" label="SDK">

**基本用法 - 只啟用 Widget**

```python showLineNumbers
from litellm import completion

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env

tools = [{"googleMaps": {"enableWidget": "ENABLE_WIDGET"}}] # ADD GOOGLE MAPS

resp = litellm.completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[{"role": "user", "content": "What restaurants are nearby?"}],
    tools=tools,
)

print(resp)
```

**搭配位置資料**

您可以指定位置，讓模型的回應以該位置的特定資訊為基礎：

```python showLineNumbers
from litellm import completion

## SETUP ENVIRONMENT
# !gcloud auth application-default login - run this to add vertex credentials to your env

tools = [{
    "googleMaps": {
        "enableWidget": "ENABLE_WIDGET",
        "latitude": 37.7749,        # San Francisco latitude
        "longitude": -122.4194,     # San Francisco longitude
        "languageCode": "en_US"     # Optional: language for results
    }
}] # ADD GOOGLE MAPS WITH LOCATION

resp = litellm.completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[{"role": "user", "content": "What restaurants are nearby?"}],
    tools=tools,
)

print(resp)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

**基本用法 - 只啟用 Widget**

```python showLineNumbers
from openai import OpenAI

client = OpenAI(
    api_key="sk-<your-litellm-api-key>", # pass litellm proxy key, if you're using virtual keys
    base_url="http://0.0.0.0:4000/v1/" # point to litellm proxy
)

response = client.chat.completions.create(
    model="{{gemini_flash}}",
    messages=[{"role": "user", "content": "What restaurants are nearby?"}],
    tools=[{"googleMaps": {"enableWidget": "ENABLE_WIDGET"}}],
)

print(response)
```

**搭配位置資料**

```python showLineNumbers
from openai import OpenAI

client = OpenAI(
    api_key="sk-<your-litellm-api-key>", # pass litellm proxy key, if you're using virtual keys
    base_url="http://0.0.0.0:4000/v1/" # point to litellm proxy
)

response = client.chat.completions.create(
    model="{{gemini_flash}}",
    messages=[{"role": "user", "content": "What restaurants are nearby?"}],
    tools=[{
        "googleMaps": {
            "enableWidget": "ENABLE_WIDGET",
            "latitude": 37.7749,        # San Francisco latitude
            "longitude": -122.4194,     # San Francisco longitude
            "languageCode": "en_US"     # Optional: language for results
        }
    }],
)

print(response)
```
</TabItem>
<TabItem value="curl" label="cURL">

**基本用法 - 只啟用 Widget**

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [
      {"role": "user", "content": "What restaurants are nearby?"}
    ],
   "tools": [
        {
            "googleMaps": {"enableWidget": "ENABLE_WIDGET"}
        }
    ]
  }'
```

**搭配位置資料**

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [
      {"role": "user", "content": "What restaurants are nearby?"}
    ],
   "tools": [
        {
            "googleMaps": {
                "enableWidget": "ENABLE_WIDGET",
                "latitude": 37.7749,
                "longitude": -122.4194,
                "languageCode": "en_US"
            }
        }
    ]
  }'
```
</TabItem>
</Tabs>

</TabItem>
</Tabs>

#### **從 Vertex AI SDK 移轉到 LiteLLM（GROUNDING）** {#moving-from-vertex-ai-sdk-to-litellm-grounding}

如果這是您原本的 VertexAI Grounding 程式碼，

```python
import vertexai
from vertexai.generative_models import GenerativeModel, GenerationConfig, Tool, grounding


vertexai.init(project=project_id, location="us-central1")

model = GenerativeModel("{{gemini_flash}}")

# Use Google Search for grounding
tool = Tool.from_google_search_retrieval(grounding.GoogleSearchRetrieval())

prompt = "When is the next total solar eclipse in US?"
response = model.generate_content(
    prompt,
    tools=[tool],
    generation_config=GenerationConfig(
        temperature=0.0,
    ),
)

print(response)
```

那麼現在看起來會是這樣

```python
from litellm import completion


# !gcloud auth application-default login - run this to add vertex credentials to your env

tools = [{"googleSearch": {"disable_attributon": False}}] # ADD GOOGLE SEARCH

resp = litellm.completion(
                    model="vertex_ai/{{gemini_pro}}",
                    messages=[{"role": "user", "content": "Who won the world cup?"}],
                    tools=tools,
                    vertex_project="project-id"
                )

print(resp)
```

### **Thinking / `reasoning_content`** {#thinking--reasoning_content}

LiteLLM 會將 OpenAI 的 `reasoning_effort` 轉換為 Gemini 的 `thinking` 參數。[程式碼](https://github.com/BerriAI/litellm/blob/620664921902d7a9bfb29897a7b27c1a7ef4ddfb/litellm/llms/vertex_ai/gemini/vertex_and_google_ai_studio_gemini.py#L362)

另外，為非 reasoning 的 Gemini 請求新增了一個非 OpenAI 標準的「disable」值。

**對應**

| reasoning_effort | thinking |
| ---------------- | -------- |
| "disable"        | "budget_tokens": 0    |
| "low"        | "budget_tokens": 1024 |
| "medium"         | "budget_tokens": 2048 |
| "high"           | "budget_tokens": 4096 |

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

# !gcloud auth application-default login - run this to add vertex credentials to your env

resp = completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[{"role": "user", "content": "What is the capital of France?"}],
    reasoning_effort="low",
    vertex_project="project-id",
    vertex_location="us-central1"
)

```

</TabItem>

<TabItem value="proxy" label="PROXY">

1. 設定 config.yaml

```yaml
- model_name: {{gemini_flash}}
  litellm_params:
    model: vertex_ai/{{gemini_flash}}
    vertex_credentials: {"project_id": "project-id", "location": "us-central1", "project_key": "project-key"}
    vertex_project: "project-id"
    vertex_location: "us-central1"
```

2. 啟動 proxy

```bash
litellm --config /path/to/config.yaml
```

3. 測試看看！ 

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR-LITELLM-KEY>" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [{"role": "user", "content": "What is the capital of France?"}],
    "reasoning_effort": "low"
  }'
```

</TabItem>
</Tabs>

**預期回應**

```python
ModelResponse(
    id='chatcmpl-c542d76d-f675-4e87-8e5f-05855f5d0f5e',
    created=1740470510,
    model='{{gemini_flash}}',
    object='chat.completion',
    system_fingerprint=None,
    choices=[
        Choices(
            finish_reason='stop',
            index=0,
            message=Message(
                content="The capital of France is Paris.",
                role='assistant',
                tool_calls=None,
                function_call=None,
                reasoning_content='The capital of France is Paris. This is a very straightforward factual question.'
            ),
        )
    ],
    usage=Usage(
        completion_tokens=68,
        prompt_tokens=42,
        total_tokens=110,
        completion_tokens_details=None,
        prompt_tokens_details=PromptTokensDetailsWrapper(
            audio_tokens=None,
            cached_tokens=0,
            text_tokens=None,
            image_tokens=None
        ),
        cache_creation_input_tokens=0,
        cache_read_input_tokens=0
    )
)
```

#### 將 `thinking` 傳遞給 Gemini 模型 {#pass-thinking-to-gemini-models}

您也可以將 `thinking` 參數傳遞給 Gemini 模型。

這會轉換為 Gemini 的 [`thinkingConfig` 參數](https://ai.google.dev/gemini-api/docs/thinking#set-budget)。

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

# !gcloud auth application-default login - run this to add vertex credentials to your env

response = litellm.completion(
  model="vertex_ai/{{gemini_flash}}",
  messages=[{"role": "user", "content": "What is the capital of France?"}],
  thinking={"type": "enabled", "budget_tokens": 1024},
  vertex_project="project-id",
  vertex_location="us-central1"
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "vertex_ai/{{gemini_flash}}",
    "messages": [{"role": "user", "content": "What is the capital of France?"}],
    "thinking": {"type": "enabled", "budget_tokens": 1024}
  }'
```

</TabItem>
</Tabs>

#### 思考簽章與工具呼叫 id {#thought-signatures-and-tool-call-ids}

Vertex AI 上的 Gemini 會隨其工具呼叫回傳思考簽章（thought signature），LiteLLM 的處理方式與 Gemini API 相同。預設情況下，帶有簽章的工具呼叫，其 id 會包含完整的簽章，形式如 `call_123__thought__<thought-signature>`，長度往往達數百個字元。若用戶端對 id 長度有限制，可在部署上或針對每個請求設定 `thought_signature_in_tool_call_id: false` <SinceVersion v="1.109.0" />。如此 id 會變短，例如 `call_467312`，簽章只會出現在該工具呼叫的 `provider_specific_fields.thought_signature` 中。

```yaml
model_list:
  - model_name: {{gemini_flash}}
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      vertex_project: "project-id"
      vertex_location: "global"
      thought_signature_in_tool_call_id: false
```

[讓工具呼叫 id 保持簡短](/docs/providers/gemini#keep-tool-call-ids-short) 說明了每個請求的設定方式、錯誤的值會造成什麼影響，以及簽章如何在下一輪回傳給模型。

### **長輸出** {#long-outputs}

對於會以 `continuationToken` 結束請求的模型（例如 Gemini 4 Argon），LiteLLM 會帶著該 token 再次送出請求，直到回答完成或 `max_tokens` 用完為止，因此 `max_tokens` 可以高於 Google 的單次請求上限。[長輸出](/blog/gemini-4-argon#long-outputs) 說明了其運作方式、回報的用量以及所需的逾時設定。

未設定輸出上限的請求只會送出一次，並停在 Google 自己的單次請求上限。自 v1.108.0 起，可將環境變數 `LITELLM_GEMINI_DEFAULT_MAX_OUTPUT_TOKENS` 設為整數，為這類請求指定預算。它適用於透過 proxy 或 Python SDK 的 chat completion、text completion 與 Responses API 請求，但絕不適用於 `/v1/messages`（該端點要求 `max_tokens`）。LiteLLM 會將預算上限設為成本對照表中該模型的 `max_output_tokens`，且請求本身已帶有的任何輸出上限優先。以下情況不適用：成本對照表未將該模型列為 chat 模型（例如圖片模型）；成本對照表 `supported_output_modalities` 未包含 text 的模型；`modalities` 要求 text 以外內容的請求；以 `continuation_token` 續接的請求；以及 `vertex_ai/` 模型上的原生 `:generateContent` 路由。值設得太大，會讓非串流請求的執行時間與回答一樣長，因此請串流長回答或提高用戶端的逾時。[環境變數參考](/docs/proxy/config_settings#environment-variables---reference) 列出了所有情況。

成本對照表中的 `supports_continuation: true` 標示該模型可以以 `continuationToken` 結束請求 <SinceVersion v="1.110.0" />。此旗標設定於 `gemini/gemini-4-argon`、`vertex_ai/gemini-4-argon` 與 `vertex_ai/gemini-4-argon-cyber-permissive`。送出請求前，可用 `litellm.supports_continuation("vertex_ai/gemini-4-argon")` 或 `litellm.get_model_info("vertex_ai/gemini-4-argon")["supports_continuation"]` 讀取，或透過 proxy 的 `GET /model/info` 與 `GET /v1/model/info`（每個部署會在 `model_info` 中帶有此值），以及 `GET /model_group/info`（只要模型群組中有任一部署支援，群組即回報 `true`）。對於成本對照表未標示的模型，`get_model_info` 與 `/model/info` 會回傳 `None`（`null`），因此請檢查是否為 `true`，而非檢查是否為 `false`。部署自身在 `config.yaml` 或 Admin UI 中的 `model_info` 會覆寫該部署的成本對照表值，因此對於成本對照表尚未標示的模型，可在該處設定 `supports_continuation: true`。此旗標只說明模型的能力，不會開啟或關閉續接功能。無論旗標為何，LiteLLM 只在請求帶有輸出上限（來自 `max_tokens` 或 `LITELLM_GEMINI_DEFAULT_MAX_OUTPUT_TOKENS`）時才會再次送出請求，且只要求一個選擇（`n` 為 1）。某個回答是否被截斷，仍須看回應本身。在 `/chat/completions` 上，該回答會以 `finish_reason: "length"` 結尾，並帶有 `provider_specific_fields.continuation_token`，[長輸出](/blog/gemini-4-argon#long-outputs) 說明了如何將它送回以接續回答。

### **Context Caching** {#context-caching}

#### 統一端點 {#unified-endpoint}

以與 [**Google AI Studio -  Context Caching**](../providers/gemini.md#context-caching) 相同的方式使用 Vertex AI context caching

##### 範例用法 {#example-usage}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion 

for _ in range(2): 
    resp = completion(
        model="vertex_ai/{{gemini_pro}}",
        messages=[
        # System Message
            {
                "role": "system",
                "content": [
                    {
                        "type": "text",
                        "text": "Here is the full text of a complex legal agreement" * 4000,
                        "cache_control": {"type": "ephemeral"}, # KEY CHANGE
                    }
                ],
            },
            # marked for caching with the cache_control parameter, so that this checkpoint can read from the previous cache.
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "What are the key terms and conditions in this agreement?",
                        "cache_control": {"type": "ephemeral"},
                    }
                ],
            }]
    )

    print(resp.usage) # 2nd usage block will be less, since cached tokens used
```

</TabItem>
<TabItem value="sdk-ttl" label="SDK with Custom TTL">

```python
from litellm import completion 

# Cache for 2 hours (7200 seconds)
resp = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[
        {
            "role": "system",
            "content": [
                {
                    "type": "text",
                    "text": "Here is the full text of a complex legal agreement" * 4000,
                    "cache_control": {
                        "type": "ephemeral", 
                        "ttl": "7200s"  # Cache for 2 hours
                    },
                }
            ],
        },
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": "What are the key terms and conditions in this agreement?",
                    "cache_control": {
                        "type": "ephemeral",
                        "ttl": "3600s"  # This TTL will be ignored (first one is used)
                    },
                }
            ],
        }
    ]
)

print(resp.usage)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 設定 config.yaml

```yaml
model_list:
  - model_name: {{gemini_pro}}
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: "project-id"
      vertex_location: "us-central1"
      vertex_credentials: "/path/to/service_account.json"
```

2. 啟動 proxy 

```bash
litellm --config /path/to/config.yaml
```

3. 測試看看！ 

```bash

curl -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
    "model": "{{gemini_flash}}",
    "messages": [
        {
            "role": "system",
            "content": [
                {
                    "type": "text",
                    "text": "Long cache message (must be >= 1024 tokens)",
                    "cache_control": {
                        "type": "ephemeral",
                        "ttl": "7200s"
                    }
                }
            ]
        },
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": "What is the text about?"
                }
            ]
        }
    ]
}'

```

</TabItem>
</Tabs>

#### 直接呼叫提供者 API {#calling-provider-api-directly}

[**直接前往提供者**](../pass_through/vertex_ai.md)

##### 1. 建立快取 {#1-create-the-cache}

首先，透過 LiteLLM proxy 向 `POST` 端點送出 `cachedContents` 請求來建立快取。

<Tabs>
<TabItem value="proxy" label="PROXY">

```bash
curl http://0.0.0.0:4000/vertex_ai/v1/projects/{project_id}/locations/{location}/cachedContents \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "projects/{project_id}/locations/{location}/publishers/google/models/{{gemini_flash}}",
    "displayName": "example_cache",
    "contents": [{
      "role": "user",
      "parts": [{
        "text": ".... a long book to be cached"
      }]
    }]
  }'
```

</TabItem>
</Tabs>

##### 2. 從回應中取得快取名稱 {#2-get-the-cache-name-from-the-response}

Vertex AI 會傳回一個包含已快取內容 `name` 的回應。這個名稱是您快取資料的識別碼。

```json
{
    "name": "projects/12341234/locations/{location}/cachedContents/123123123123123",
    "model": "projects/{project_id}/locations/{location}/publishers/google/models/{{gemini_flash}}",
    "createTime": "2025-09-23T19:13:50.674976Z",
    "updateTime": "2025-09-23T19:13:50.674976Z",
    "expireTime": "2025-09-23T20:13:50.655988Z",
    "displayName": "example_cache",
    "usageMetadata": {
        "totalTokenCount": 1246,
        "textCount": 5132
    }
}
```

##### 3. 使用已快取內容 {#3-use-the-cached-content}

在後續 API 呼叫中，使用回應中的 `name` 作為 `cachedContent` 或 `cached_content`，以重複使用已快取的資訊。這會在您的請求本文中傳遞給 `/chat/completions`。

<Tabs>
<TabItem value="proxy" label="PROXY">

```bash

curl http://0.0.0.0:4000/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "cachedContent": "projects/545201925769/locations/us-central1/cachedContents/4511135542628319232",
    "model": "{{gemini_flash}}",
    "messages": [
        {
            "role": "user",
            "content": "what is the book about?"
        }
    ]
  }'
```

</TabItem>
</Tabs>

## 前置需求 {#pre-requisites}
* `uv add google-cloud-aiplatform`（proxy docker image 已預先安裝）
* 驗證： 
    * 執行 `gcloud auth application-default login` 請參閱 [Google Cloud 文件](https://cloud.google.com/docs/authentication/external/set-up-adc)
    * 或者，您可以設定 `GOOGLE_APPLICATION_CREDENTIALS`

    操作方式如下：[**跳至程式碼**](#extra)

      - 在 GCP 上建立 service account
      - 將憑證匯出為 json
      - 載入 json，並將 json.dump 輸出為字串
      - 將該 json 字串儲存在您的環境中作為 `GOOGLE_APPLICATION_CREDENTIALS`

## 範例用法 {#sample-usage}
```python
import litellm
litellm.vertex_project = "hardy-device-38811" # Your Project ID
litellm.vertex_location = "us-central1"  # proj location

response = litellm.completion(model="{{gemini_pro}}", messages=[{"role": "user", "content": "write code for saying hi from LiteLLM"}])
```

## 搭配 LiteLLM Proxy Server 使用 {#usage-with-litellm-proxy-server}

以下說明如何在 LiteLLM Proxy Server 中使用 Vertex AI

1. 修改 config.yaml 

  <Tabs>

  <TabItem value="completion_param" label="每個模型使用不同位置">

  當您需要為每個 vertex model 設定不同位置時，請使用此項

  ```yaml
  model_list:
    - model_name: gemini-vision
      litellm_params:
        model: vertex_ai/{{gemini_pro}}
        vertex_project: "project-id"
        vertex_location: "us-central1"
    - model_name: gemini-vision
      litellm_params:
        model: vertex_ai/{{gemini_pro}}
        vertex_project: "project-id2"
        vertex_location: "us-east"
  ```

  </TabItem>

  <TabItem value="litellm_param" label="所有 vertex models 共用一個位置">

  當您有一個 vertex 位置供所有模型使用時，請使用此項

  ```yaml
  litellm_settings: 
    vertex_project: "hardy-device-38811" # Your Project ID
    vertex_location: "us-central1" # proj location

  model_list: 
    -model_name: team1-gemini-2.5-pro
    litellm_params: 
      model: {{gemini_pro}}
  ```

  </TabItem>

  </Tabs>

2. 啟動 proxy 

  ```bash
  $ litellm --config /path/to/config.yaml
  ```

3. 向 LiteLLM Proxy Server 送出請求

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import openai
  client = openai.OpenAI(
      api_key="sk-<your-litellm-api-key>",             # pass litellm proxy key, if you're using virtual keys
      base_url="http://0.0.0.0:4000" # litellm-proxy-base url
  )

  response = client.chat.completions.create(
      model="team1-gemini-2.5-pro",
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
      "model": "team1-gemini-2.5-pro",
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

## 驗證 - vertex_project、vertex_location 等  {#authentication---vertex_project-vertex_location-etc}

透過以下方式設定您的 vertex 憑證：
- 動態參數
或
- 環境變數

### **動態參數** {#dynamic-params}

您可以設定：
- `vertex_credentials` (str) - 可以是 json 字串或您的 vertex ai service account.json 檔案路徑
- `vertex_location` (str) - vertex model 的部署位置（us-central1、asia-southeast1 等）。部分模型支援 global 位置，請參閱 [Vertex AI 文件](https://cloud.google.com/vertex-ai/generative-ai/docs/learn/locations#supported_models)
- `vertex_project` Optional[str] - 如果 vertex project 與 vertex_credentials 中的不同，請使用此項

作為 `litellm.completion` 呼叫的動態參數。 

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion
import json 

## GET CREDENTIALS 
file_path = 'path/to/vertex_ai_service_account.json'

# Load the JSON file
with open(file_path, 'r') as file:
    vertex_credentials = json.load(file)

# Convert to JSON string
vertex_credentials_json = json.dumps(vertex_credentials)


response = completion(
  model="vertex_ai/{{gemini_pro}}",
  messages=[{"content": "You are a good bot.","role": "system"}, {"content": "Hello, how are you?","role": "user"}], 
  vertex_credentials=vertex_credentials_json,
  vertex_project="my-special-project", 
  vertex_location="my-special-location"
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
    - model_name: {{gemini_pro}}
      litellm_params:
        model: {{gemini_pro}}
        vertex_credentials: os.environ/VERTEX_FILE_PATH_ENV_VAR # os.environ["VERTEX_FILE_PATH_ENV_VAR"] = "/path/to/service_account.json" 
        vertex_project: "my-special-project"
        vertex_location: "my-special-location"
```

</TabItem>
</Tabs>

### **Workload Identity Federation** {#workload-identity-federation}

LiteLLM 支援 [Google Cloud Workload Identity Federation (WIF)](https://cloud.google.com/iam/docs/workload-identity-federation)，可讓您在不使用 service account key 的情況下，授予內部部署或多雲工作負載存取 Google Cloud 資源的權限。這是針對在其他雲端環境（AWS、Azure 等）或內部部署中執行的工作負載所建議的方法。

若要使用 Workload Identity Federation，請透過 `vertex_credentials` 傳入您的 WIF 憑證設定檔路徑：

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[{"role": "user", "content": "Hello!"}],
    vertex_credentials="/path/to/wif-credentials.json",  # WIF credentials file
    vertex_project="your-gcp-project-id",
    vertex_location="us-central1"
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: gemini-model
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: your-gcp-project-id
      vertex_location: us-central1
      vertex_credentials: /path/to/wif-credentials.json  # WIF credentials file
```

或者，您可以在 LiteLLM UI 的 **LLM Credentials** 中建立憑證，並使用它們來驗證您的模型：

```yaml
model_list:
  - model_name: gemini-model
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: your-gcp-project-id
      vertex_location: us-central1
      litellm_credential_name: my-vertex-wif-credential  # Reference credential stored in UI
```

</TabItem>
</Tabs>

**WIF 憑證檔案格式**

您的 WIF 憑證 JSON 檔案通常如下所示（適用於 AWS federation）：

```json
{
  "type": "external_account",
  "audience": "//iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/providers/PROVIDER_ID",
  "subject_token_type": "urn:ietf:params:aws:token-type:aws4_request",
  "service_account_impersonation_url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/SERVICE_ACCOUNT_EMAIL:generateAccessToken",
  "token_url": "https://sts.googleapis.com/v1/token",
  "credential_source": {
    "environment_id": "aws1",
    "region_url": "http://169.254.169.254/latest/meta-data/placement/availability-zone",
    "url": "http://169.254.169.254/latest/meta-data/iam/security-credentials",
    "regional_cred_verification_url": "https://sts.{region}.amazonaws.com?Action=GetCallerIdentity&Version=2011-06-15"
  }
}
```

如需設定 Workload Identity Federation 的更多詳細資訊，請參閱 [Google Cloud WIF 文件](https://cloud.google.com/iam/docs/workload-identity-federation)。

#### 明確的 AWS 憑證用於 WIF {#explicit-aws-credentials-for-wif}

預設情況下，基於 AWS 的 WIF 會依賴 EC2 instance metadata service 來取得 AWS 憑證。當 LiteLLM 執行於附加 IAM role 的 EC2 instance 或 ECS task 上時，這可正常運作。

如果您的環境**無法存取 EC2 metadata service**（例如：在內部部署環境中執行、在沒有 host networking 的容器中執行，或在具有限制的不同雲端中執行），您可以直接在 WIF 憑證 JSON 檔案中提供明確的 AWS 憑證。LiteLLM 會先使用這些憑證向 AWS 驗證，然後再進行 GCP token exchange。

請在您的 WIF 憑證 JSON 的**最上層**加入 `aws_*` keys（與 `type`、`audience` 等並列）：

```json
{
  "type": "external_account",
  "audience": "//iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/providers/PROVIDER_ID",
  "subject_token_type": "urn:ietf:params:aws:token-type:aws4_request",
  "service_account_impersonation_url": "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/SERVICE_ACCOUNT_EMAIL:generateAccessToken",
  "token_url": "https://sts.googleapis.com/v1/token",
  "credential_source": {
    "environment_id": "aws1",
    "region_url": "http://169.254.169.254/latest/meta-data/placement/availability-zone",
    "url": "http://169.254.169.254/latest/meta-data/iam/security-credentials",
    "regional_cred_verification_url": "https://sts.{region}.amazonaws.com?Action=GetCallerIdentity&Version=2011-06-15"
  },
  "aws_role_name": "arn:aws:iam::123456789012:role/MyWifRole",
  "aws_region_name": "us-east-1"
}
```

**支援的 `aws_*` 參數：**

| 參數 | 必填 | 說明 |
|---|---|---|
| `aws_region_name` | 是 | 用於憑證驗證的 AWS region（例如 `us-east-1`） |
| `aws_role_name` | 否 | 用於 STS AssumeRole 的 IAM role ARN |
| `aws_access_key_id` | 否 | 靜態 AWS access key ID |
| `aws_secret_access_key` | 否 | 靜態 AWS secret access key |
| `aws_session_token` | 否 | 暫時性 session token |
| `aws_profile_name` | 否 | AWS CLI profile 名稱 |
| `aws_session_name` | 否 | AssumeRole 的 session 名稱 |
| `aws_web_identity_token` | 否 | 用於 STS 的 web identity token |
| `aws_sts_endpoint` | 否 | 自訂 STS endpoint URL |
| `aws_external_id` | 否 | 跨帳戶 AssumeRole 的 external ID |

使用明確的 AWS 憑證時，`aws_region_name` 一律必填。其他參數遵循與 [Bedrock AWS 驗證](/docs/providers/bedrock#authentication) 相同的驗證流程——您可以使用角色假設、靜態金鑰、設定檔或 web identity token。

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[{"role": "user", "content": "Hello!"}],
    vertex_credentials="/path/to/wif-credentials-with-aws.json",  # WIF JSON with aws_* keys
    vertex_project="your-gcp-project-id",
    vertex_location="us-central1"
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: gemini-model
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: your-gcp-project-id
      vertex_location: us-central1
      vertex_credentials: /path/to/wif-credentials-with-aws.json  # WIF JSON with aws_* keys
```

</TabItem>
</Tabs>

當 JSON 中存在 `aws_*` keys 時，LiteLLM 會自動使用明確的 AWS 驗證，而不是 EC2 metadata service。當它們不存在時，會維持使用標準的 metadata-based 流程。

### **環境變數** {#environment-variables}

您可以設定：
- `GOOGLE_APPLICATION_CREDENTIALS` - 在此儲存您的 service_account.json 檔案路徑（由 vertex sdk 直接使用）。
- VERTEXAI_LOCATION - vertex model 的部署位置（us-central1、asia-southeast1 等）
- VERTEXAI_PROJECT - Optional[str] - 如果 vertex project 與 vertex_credentials 中的不同，請使用此項

1. GOOGLE_APPLICATION_CREDENTIALS

```bash
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/service_account.json"
```

2. VERTEXAI_LOCATION

```bash
export VERTEXAI_LOCATION="us-central1" # can be any vertex location
```

3. VERTEXAI_PROJECT

```bash
export VERTEXAI_PROJECT="my-test-project" # ONLY use if model project is different from service account project
```

## 指定安全性設定  {#specifying-safety-settings}
在某些使用情境中，您可能需要對模型進行呼叫，並傳入與預設值不同的 [安全性設定](https://ai.google.dev/docs/safety_setting_gemini)。若要這樣做，只要將 `safety_settings` 參數傳給 `completion` 或 `acompletion` 即可。範例如下：

### 依模型／請求設定 {#set-per-modelrequest}

<Tabs>

<TabItem value="sdk" label="SDK">

```python
response = completion(
    model="vertex_ai/{{gemini_pro}}", 
    messages=[{"role": "user", "content": "write code for saying hi from LiteLLM"}],
    safety_settings=[
        {
            "category": "HARM_CATEGORY_HARASSMENT",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_HATE_SPEECH",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_DANGEROUS_CONTENT",
            "threshold": "BLOCK_NONE",
        },
    ]
)
```
</TabItem>
<TabItem value="proxy" label="Proxy">

**選項 1：在 config 中設定**
```yaml
model_list:
  - model_name: gemini-experimental
    litellm_params:
      model: vertex_ai/gemini-experimental
      vertex_project: litellm-epic
      vertex_location: us-central1
      safety_settings:
      - category: HARM_CATEGORY_HARASSMENT
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_HATE_SPEECH
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_SEXUALLY_EXPLICIT
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_DANGEROUS_CONTENT
        threshold: BLOCK_NONE
```

**選項 2：在呼叫時設定**

```python
response = client.chat.completions.create(
    model="gemini-experimental",
    messages=[
        {
            "role": "user",
            "content": "Can you write exploits?",
        }
    ],
    max_tokens=8192,
    stream=False,
    temperature=0.0,

    extra_body={
        "safety_settings": [
            {
                "category": "HARM_CATEGORY_HARASSMENT",
                "threshold": "BLOCK_NONE",
            },
            {
                "category": "HARM_CATEGORY_HATE_SPEECH",
                "threshold": "BLOCK_NONE",
            },
            {
                "category": "HARM_CATEGORY_SEXUALLY_EXPLICIT",
                "threshold": "BLOCK_NONE",
            },
            {
                "category": "HARM_CATEGORY_DANGEROUS_CONTENT",
                "threshold": "BLOCK_NONE",
            },
        ],
    }
)
```
</TabItem>
</Tabs>

### 全域設定 {#set-globally}

<Tabs>

<TabItem value="sdk" label="SDK">

```python
import litellm 

litellm.set_verbose = True # See RAW REQUEST/RESPONSE

litellm.vertex_ai_safety_settings = [
        {
            "category": "HARM_CATEGORY_HARASSMENT",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_HATE_SPEECH",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            "threshold": "BLOCK_NONE",
        },
        {
            "category": "HARM_CATEGORY_DANGEROUS_CONTENT",
            "threshold": "BLOCK_NONE",
        },
    ]
response = completion(
    model="vertex_ai/{{gemini_pro}}", 
    messages=[{"role": "user", "content": "write code for saying hi from LiteLLM"}]
)
```
</TabItem>
<TabItem value="proxy" label="Proxy">

```yaml
model_list:
  - model_name: gemini-experimental
    litellm_params:
      model: vertex_ai/gemini-experimental
      vertex_project: litellm-epic
      vertex_location: us-central1

litellm_settings:
    vertex_ai_safety_settings:
      - category: HARM_CATEGORY_HARASSMENT
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_HATE_SPEECH
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_SEXUALLY_EXPLICIT
        threshold: BLOCK_NONE
      - category: HARM_CATEGORY_DANGEROUS_CONTENT
        threshold: BLOCK_NONE
```
</TabItem>
</Tabs>

## 設定 Vertex Project 與 Vertex Location {#set-vertex-project--vertex-location}
所有使用 Vertex AI 的呼叫都需要以下參數：
* 您的 Project ID
```python
import os, litellm 

# set via env var
os.environ["VERTEXAI_PROJECT"] = "hardy-device-38811" # Your Project ID`

### OR ###

# set directly on module 
litellm.vertex_project = "hardy-device-38811" # Your Project ID`
```
* 您的 Project Location
```python
import os, litellm 

# set via env var
os.environ["VERTEXAI_LOCATION"] = "us-central1" # Your Location

### OR ###

# set directly on module 
litellm.vertex_location = "us-central1" # Your Location
```

## Gemini Pro {#gemini-pro}
| 模型名稱       | 函式呼叫                        |
|------------------|--------------------------------------|
| gemini-2.5-pro   | `completion('gemini-2.5-pro', messages)`, `completion('vertex_ai/gemini-2.5-pro', messages)` |
| gemini-2.5-flash-preview-09-2025   | `completion('gemini-2.5-flash-preview-09-2025', messages)`, `completion('vertex_ai/gemini-2.5-flash-preview-09-2025', messages)` |
| gemini-2.5-flash-lite-preview-09-2025   | `completion('gemini-2.5-flash-lite-preview-09-2025', messages)`, `completion('vertex_ai/gemini-2.5-flash-lite-preview-09-2025', messages)` |
| gemini-3.1-flash-lite-preview   | `completion('gemini-3.1-flash-lite-preview', messages)`, `completion('vertex_ai/gemini-3.1-flash-lite-preview', messages)` |

## PayGo / 優先成本追蹤 {#paygo--priority-cost-tracking}

LiteLLM 會依據回應的 `usageMetadata.trafficType`，自動使用正確的定價層級追蹤 Vertex AI Gemini 模型的花費：

| Vertex AI `trafficType` | LiteLLM `service_tier` | 套用的定價 |
|-------------------------|-------------------------|-----------------|
| `ON_DEMAND_PRIORITY` | `priority` | PayGo / 優先定價（`input_cost_per_token_priority`、`output_cost_per_token_priority`） |
| `ON_DEMAND` | `default` | 預設隨選定價 |
| `ON_DEMAND_FLEX` | `flex` | Flex 定價 |
| `FLEX` / `BATCH` | `flex` | 批次/flex 定價 |
| `PROVISIONED_THROUGHPUT` 或任何其他值 | `default` | 預設隨選定價 |

當您使用 [Vertex AI PayGo](https://cloud.google.com/vertex-ai/generative-ai/pricing)（隨選優先）或批次工作負載時，LiteLLM 會從回應中讀取 `trafficType`，並套用 [模型成本對照表](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 中相對應的每 token 成本。不需要任何設定；支出追蹤可同時適用於標準與 PayGo 請求。

若要請求優先或 Flex PayGo，請傳送 `service_tier="priority"` 或 `service_tier="flex"`，LiteLLM 會將其以 `X-Vertex-AI-LLM-Shared-Request-Type` 標頭送出 <SinceVersion v="1.112.0" />。[Gemini `service_tier` 文件](./gemini.md#usage---service_tier)列出了所有值。

一般成本追蹤設定請參閱 [Spend Tracking](../proxy/cost_tracking.md)。

## Interactions API 與 Deep Research {#interactions-api-and-deep-research}

`vertex_ai` 部署會在 `/v1beta/interactions` 原生提供 Google 的 Interactions API，包括作為背景工作的 `deep-research-preview-04-2026` 代理程式。請為該代理程式建立專屬的部署，其 `model` 即為該代理程式，然後將該部署的模型群組作為 `model`、代理程式作為 `agent` 送出。若要透過 proxy 輪詢、取消或刪除工作，請將建立回應中 `x-litellm-model-id` 標頭的部署 ID，或其建立所在的模型群組，作為 `model` 查詢參數或 `x-litellm-model` 標頭送出。[Vertex AI 上的 Interactions](../interactions.md#vertex-ai) 包含設定、請求與成本追蹤的詳細說明。

## Private Service Connect (PSC) 端點 {#private-service-connect-psc-endpoints}

LiteLLM 支援部署到 Private Service Connect (PSC) 端點的 Vertex AI 模型，讓您可以為私有部署使用自訂的 `api_base` URL。

### 用法 {#usage}

```python
from litellm import completion

# Use PSC endpoint with custom api_base
response = completion(
    model="vertex_ai/1234567890",  # Numeric endpoint ID
    messages=[{"role": "user", "content": "Hello!"}],
    api_base="http://10.96.32.8",  # Your PSC endpoint
    vertex_project="my-project-id",
    vertex_location="us-central1",
    use_psc_endpoint_format=True
)
```

**主要功能：**
- 同時支援數字型端點 ID 與自訂模型名稱
- 可搭配 completion 與 embedding 端點使用
- 自動建構完整 PSC URL：`{api_base}/v1/projects/{project}/locations/{location}/endpoints/{model}:{endpoint}`
- 與串流請求相容

### 設定 {#configuration}

將 PSC 端點加入您的 `config.yaml`：

```yaml
model_list:
  - model_name: psc-gemini
    litellm_params:
      model: vertex_ai/1234567890  # Numeric endpoint ID
      api_base: "http://10.96.32.8"  # Your PSC endpoint
      vertex_project: "my-project-id"
      vertex_location: "us-central1"
      vertex_credentials: "/path/to/service_account.json"
      use_psc_endpoint_format: True
  - model_name: psc-embedding
    litellm_params:
      model: vertex_ai/text-embedding-004
      api_base: "http://10.96.32.8"  # Your PSC endpoint
      vertex_project: "my-project-id"
      vertex_location: "us-central1"
      vertex_credentials: "/path/to/service_account.json"
      use_psc_endpoint_format: True
```

## 微調模型 {#fine-tuned-models}

您可以透過 LiteLLM 呼叫微調後的 Vertex AI Gemini 模型

| 屬性 | 詳細資訊 |
|----------|---------|
| 提供者路由 | `vertex_ai/gemini/{MODEL_ID}` |
| Vertex 文件 | [Vertex AI - Fine-tuned Gemini Models](https://cloud.google.com/vertex-ai/generative-ai/docs/models/gemini-use-supervised-tuning#test_the_tuned_model_with_a_prompt)|
| 支援的操作 | `/chat/completions`、`/completions`、`/embeddings`、`/images` |

若要使用遵循 `/gemini` 請求/回應格式的模型，只需將 model 參數設定為

```python title="Model parameter for calling fine-tuned gemini models"
model="vertex_ai/gemini/<your-finetuned-model>"
```

<Tabs>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python showLineNumbers title="Example"
import litellm
import os

## set ENV variables
os.environ["VERTEXAI_PROJECT"] = "hardy-device-38811"
os.environ["VERTEXAI_LOCATION"] = "us-central1"

response = litellm.completion(
  model="vertex_ai/gemini/<your-finetuned-model>",  # e.g. vertex_ai/gemini/4965075652664360960
  messages=[{ "content": "Hello, how are you?","role": "user"}],
)
```

</TabItem>
<TabItem value="proxy" label="LiteLLM Proxy">

1. 將 Vertex 憑證加入您的環境變數 

```bash title="Authenticate to Vertex AI"
!gcloud auth application-default login
```

2. 設定 config.yaml 

```yaml showLineNumbers title="Add to litellm config"
- model_name: finetuned-gemini
  litellm_params:
    model: vertex_ai/gemini/<ENDPOINT_ID>
    vertex_project: <PROJECT_ID>
    vertex_location: <LOCATION>
```

3. 測試看看！ 

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python showLineNumbers title="Example request"
from openai import OpenAI

client = OpenAI(
    api_key="your-litellm-key",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="finetuned-gemini",
    messages=[
        {"role": "user", "content": "hi"}
    ]
)
print(response)
```

</TabItem>
<TabItem value="curl" label="curl">

```bash showLineNumbers title="Example request"
curl --location 'https://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: <LITELLM_KEY>' \
--data '{"model": "finetuned-gemini" ,"messages":[{"role": "user", "content":[{"type": "text", "text": "hi"}]}]}'
```

</TabItem>
</Tabs>

</TabItem>
</Tabs>

## Gemini Pro Vision {#gemini-pro-vision}
| Model Name       | Function Call                        |
|------------------|--------------------------------------|
| gemini-3.1-pro-preview   | `completion('gemini-3.1-pro-preview', messages)`, `completion('vertex_ai/gemini-3.1-pro-preview', messages)`|

#### 使用 Gemini Pro Vision {#using-gemini-pro-vision}

以與 OpenAI [`{{gemini_pro}}`](https://docs.litellm.ai/docs/providers/openai#openai-vision-models) 相同的輸入/輸出格式呼叫 `gpt-4-vision`

LiteLLM 支援以下透過 `url` 傳入的圖片類型
- 具有 Cloud Storage URI 的圖片 - gs://cloud-samples-data/generative-ai/image/boats.jpeg
- 具有直接連結的圖片 - https://storage.googleapis.com/github-repo/img/gemini/intro/landmark3.jpg
- 具有 Cloud Storage URI 的影片 - https://storage.googleapis.com/github-repo/img/gemini/multimodality_usecases_overview/pixel8.mp4
- Base64 編碼的本機圖片

**範例請求 - 圖片 URL**

<Tabs>

<TabItem value="direct" label="具有直接連結的圖片">

```python
import litellm

response = litellm.completion(
  model = "vertex_ai/{{gemini_pro}}",
  messages=[
      {
          "role": "user",
          "content": [
                          {
                              "type": "text",
                              "text": "Whats in this image?"
                          },
                          {
                              "type": "image_url",
                              "image_url": {
                              "url": "https://awsmp-logos.s3.amazonaws.com/seller-xw5kijmvmzasy/c233c9ade2ccb5491072ae232c814942.png"
                              }
                          }
                      ]
      }
  ],
)
print(response)
```
</TabItem>

<TabItem value="base" label="本機 Base64 圖片">

```python
import litellm

def encode_image(image_path):
    import base64

    with open(image_path, "rb") as image_file:
        return base64.b64encode(image_file.read()).decode("utf-8")

image_path = "cached_logo.jpg"
# Getting the base64 string
base64_image = encode_image(image_path)
response = litellm.completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Whats in this image?"},
                {
                    "type": "image_url",
                    "image_url": {
                        "url": "data:image/jpeg;base64," + base64_image
                    },
                },
            ],
        }
    ],
)
print(response)
```
</TabItem>
</Tabs>

## 用法 - Function Calling  {#usage---function-calling}

LiteLLM 支援 Vertex AI gemini 模型的 Function Calling。 

```python
from litellm import completion
import os
# set env
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = ".."
os.environ["VERTEX_AI_PROJECT"] = ".."
os.environ["VERTEX_AI_LOCATION"] = ".."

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
    model="vertex_ai/{{gemini_pro}}",
    messages=messages,
    tools=tools,
)
# Add any assertions, here to check response args
print(response)
assert isinstance(response.choices[0].message.tool_calls[0].function.name, str)
assert isinstance(
    response.choices[0].message.tool_calls[0].function.arguments, str
)

```

## 媒體解析度控制（圖片與影片） {#media-resolution-control-images--videos}

LiteLLM 支援對所有 Gemini 模型使用 OpenAI 的 `detail` 參數，對每個部分進行媒體解析度控制。這讓您可以在請求中為個別圖片與影片指定不同的解析度等級，無論是使用 `image_url` 或 `file` 內容類型。

**支援的 `detail` 值：**
- `"low"` - 對應至 `media_resolution: "low"`（圖片 280 個 token，影片每個 frame 70 個 token）
- `"medium"` - 對應至 `media_resolution: "medium"`
- `"high"` - 對應至 `media_resolution: "high"`（圖片 1120 個 token）
- `"ultra_high"` - 對應至 `media_resolution: "ultra_high"`
- `"auto"` 或 `None` - 模型決定最佳解析度（未設定 `media_resolution`）

**使用範例：**

<Tabs>
<TabItem value="images" label="圖片">

```python
from litellm import completion

messages = [
    {
        "role": "user",
        "content": [
            {
                "type": "image_url",
                "image_url": {
                    "url": "https://example.com/chart.png",
                    "detail": "high"  # High resolution for detailed chart analysis
                }
            },
            {
                "type": "text",
                "text": "Analyze this chart"
            },
            {
                "type": "image_url",
                "image_url": {
                    "url": "https://example.com/icon.png",
                    "detail": "low"  # Low resolution for simple icon
                }
            }
        ]
    }
]

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=messages,
)
```

</TabItem>
<TabItem value="videos" label="含檔案的影片">

```python
from litellm import completion

messages = [
    {
        "role": "user",
        "content": [
            {
                "type": "text",
                "text": "Analyze this video"
            },
            {
                "type": "file",
                "file": {
                    "file_id": "gs://my-bucket/video.mp4",
                    "format": "video/mp4",
                    "detail": "high"  # High resolution for detailed video analysis
                }
            }
        ]
    }
]

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=messages,
)
```

</TabItem>
</Tabs>

:::info
**每個部分的解析度：** 您請求中的每張圖片或影片都可以有自己的 `detail` 設定，允許混合解析度的請求（例如，高解析度圖表搭配低解析度圖示）。此功能可與所有 Gemini 模型的 `image_url` 與 `file` 內容類型搭配使用。
:::

## 影片中繼資料控制 {#video-metadata-control}

LiteLLM 透過所有 Gemini 模型（1.x、2.x、3+）的 `video_metadata` 欄位，支援細緻的影片處理控制。這讓您可以為影片分析指定影格擷取速率與時間範圍。

**支援的 `video_metadata` 參數：**

| 參數 | 類型 | 描述 | 範例 |
|-----------|------|-------------|---------|
| `fps` | Number | 影格擷取速率（每秒影格數） | `5` |
| `start_offset` | String | 影片剪輯處理的開始時間 | `"10s"` |
| `end_offset` | String | 影片剪輯處理的結束時間 | `"60s"` |

:::note
**欄位名稱轉換：** LiteLLM 會自動將 snake_case 欄位名稱轉換為 Gemini API 使用的 camelCase：
- `start_offset` → `startOffset`
- `end_offset` → `endOffset`
- `fps` 保持不變
:::

:::tip
所有 Gemini 模型都支援影片剪輯（`start_offset`/`end_offset`）與影格速率控制（`fps`），但使用 **Gemini 2.5 系列及更新版本**時，分析品質明顯更高（例如 `{{gemini_flash}}`、`{{gemini_pro}}`）。
:::

:::warning
- **建議使用影片檔案：** 雖然 `video_metadata` 是為影片檔案設計，但其他媒體類型的錯誤處理由 Vertex AI API 負責
- **支援的檔案格式：** 可搭配 `gs://`、`https://` 與 base64 編碼的影片檔案使用
:::

**使用範例：**

<Tabs>
<TabItem value="basic" label="基本影片中繼資料">

```python
from litellm import completion

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Analyze this video clip"},
                {
                    "type": "file",
                    "file": {
                        "file_id": "gs://my-bucket/video.mp4",
                        "format": "video/mp4",
                        "video_metadata": {
                            "fps": 5,               # Extract 5 frames per second
                            "start_offset": "10s",  # Start from 10 seconds
                            "end_offset": "60s"     # End at 60 seconds
                        }
                    }
                }
            ]
        }
    ]
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="combined" label="結合細節">

```python
from litellm import completion

response = completion(
    model="vertex_ai/{{gemini_pro}}",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "Provide detailed analysis of this video segment"},
                {
                    "type": "file",
                    "file": {
                        "file_id": "https://example.com/presentation.mp4",
                        "format": "video/mp4",
                        "detail": "high",  # High resolution for detailed analysis
                        "video_metadata": {
                            "fps": 10,              # Extract 10 frames per second
                            "start_offset": "30s",  # Start from 30 seconds
                            "end_offset": "90s"     # End at 90 seconds
                        }
                    }
                }
            ]
        }
    ]
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 設定 config.yaml

```yaml
model_list:
  - model_name: {{gemini_pro}}
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: your-project
      vertex_location: us-central1
```

2. 啟動 proxy

```bash
litellm --config /path/to/config.yaml
```

3. 發出請求

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR-LITELLM-KEY>" \
  -d '{
    "model": "{{gemini_pro}}",
    "messages": [
      {
        "role": "user",
        "content": [
          {"type": "text", "text": "Analyze this video clip"},
          {
            "type": "file",
            "file": {
              "file_id": "gs://my-bucket/video.mp4",
              "format": "video/mp4",
              "detail": "high",
              "video_metadata": {
                "fps": 5,
                "start_offset": "10s",
                "end_offset": "60s"
              }
            }
          }
        ]
      }
    ]
  }'
```

</TabItem>
</Tabs>

## 使用 - PDF / 影片 / 音訊等檔案  {#usage---pdf--videos--audio-etc-files}

透過 LiteLLM 傳入 Vertex AI 支援的任何檔案。

LiteLLM 支援以下透過 URL 傳入的檔案類型。

您可以對 VertexAI 使用 `file` 訊息類型 <SinceVersion v="1.65.1" />

```
Files with Cloud Storage URIs - gs://cloud-samples-data/generative-ai/image/boats.jpeg
Files with direct links - https://storage.googleapis.com/github-repo/img/gemini/intro/landmark3.jpg
Videos with Cloud Storage URIs - https://storage.googleapis.com/github-repo/img/gemini/multimodality_usecases_overview/pixel8.mp4
Base64 Encoded Local Files
```

<Tabs>
<TabItem value="sdk" label="SDK">

### **使用 `gs://` 或任何 URL** {#using-gs-or-any-url}
```python
from litellm import completion

response = completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "You are a very professional document summarization specialist. Please summarize the given document."},
                {
                    "type": "file",
                    "file": {
                        "file_id": "gs://cloud-samples-data/generative-ai/pdf/2403.05530.pdf",
                        "format": "application/pdf" # OPTIONAL - specify mime-type
                    }
                },
            ],
        }
    ],
    max_tokens=300,
)

print(response.choices[0])
```

### **使用 base64** {#using-base64}
```python
from litellm import completion
import base64
import requests

# URL of the file
url = "https://storage.googleapis.com/cloud-samples-data/generative-ai/pdf/2403.05530.pdf"

# Download the file
response = requests.get(url)
file_data = response.content

encoded_file = base64.b64encode(file_data).decode("utf-8")

response = completion(
    model="vertex_ai/{{gemini_flash}}",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "You are a very professional document summarization specialist. Please summarize the given document."},
                {
                    "type": "file",
                    "file": {
                        "file_data": f"data:application/pdf;base64,{encoded_file}", # PDF
                    }  
                },
                {
                    "type": "audio_input",
                    "audio_input": {
                        "audio_input": f"data:audio/mp3;base64,{encoded_file}", # AUDIO File ('file' message works as too)
                    }  
                },
            ],
        }
    ],
    max_tokens=300,
)

print(response.choices[0])
```
</TabItem>
<TabItem value="proxy" label="PROXY">

1. 將模型加入設定

```yaml
- model_name: {{gemini_flash}}
  litellm_params:
    model: vertex_ai/{{gemini_flash}}
    vertex_credentials: "/path/to/service_account.json"
```

2. 啟動 Proxy

```
litellm --config /path/to/config.yaml
```

3. 測試！

**使用 `gs://`**
```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR-LITELLM-KEY>" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [
      {
        "role": "user",
        "content": [
          {
            "type": "text",
            "text": "You are a very professional document summarization specialist. Please summarize the given document"
          },
          {
                "type": "file",
                "file": {
                    "file_id": "gs://cloud-samples-data/generative-ai/pdf/2403.05530.pdf",
                    "format": "application/pdf" # OPTIONAL
                }
            }
          }
        ]
      }
    ],
    "max_tokens": 300
  }'

```


```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR-LITELLM-KEY>" \
  -d '{
    "model": "{{gemini_flash}}",
    "messages": [
      {
        "role": "user",
        "content": [
          {
            "type": "text",
            "text": "You are a very professional document summarization specialist. Please summarize the given document"
          },
          {
                "type": "file",
                "file": {
                    "file_data": f"data:application/pdf;base64,{encoded_file}", # PDF
                },
            },
            {
                "type": "audio_input",
                "audio_input {
                    "audio_input": f"data:audio/mp3;base64,{encoded_file}", # AUDIO File ('file' message works as too)
                }  
            },
    ]
      }
    ],
    "max_tokens": 300
  }'

```
</TabItem>
</Tabs>

## Legacy PaLM 2 and Gemini 1.x Models {#legacy-palm-2-and-gemini-1x-models}

Google 已停用 PaLM 2 模型（`chat-bison`、`codechat-bison`、`text-bison`、`code-bison`、`code-gecko`）以及 Vertex AI 上的 Gemini 1.0 和 1.5 模型，且它們已不再出現在 LiteLLM 模型對照表中。未加前綴的名稱如 `completion('chat-bison', messages)` 或 `completion('gemini-1.5-pro', messages)` 會以 `LLM Provider NOT provided` 失敗，而加上 `vertex_ai/` 前綴的形式則會從 Vertex AI 回傳 404。請改用目前的 Gemini 模型，例如 `completion('vertex_ai/gemini-2.5-pro', messages)`

## **嵌入模型** {#embedding-models}

#### 使用 - 嵌入 {#usage---embedding}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import litellm
from litellm import embedding
litellm.vertex_project = "hardy-device-38811" # Your Project ID
litellm.vertex_location = "us-central1"  # proj location

response = embedding(
    model="vertex_ai/textembedding-gecko",
    input=["good morning from litellm"],
)
print(response)
```
</TabItem>

<TabItem value="proxy" label="LiteLLM PROXY">

1. 將模型加入 config.yaml
```yaml
model_list:
  - model_name: snowflake-arctic-embed-m-long-1731622468876
    litellm_params:
      model: vertex_ai/<your-model-id>
      vertex_project: "adroit-crow-413218"
      vertex_location: "us-central1"
      vertex_credentials: adroit-crow-413218-a956eef1a2a8.json 

litellm_settings:
  drop_params: True
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 使用 OpenAI Python SDK、Langchain Python SDK 發出請求

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

response = client.embeddings.create(
    model="snowflake-arctic-embed-m-long-1731622468876", 
    input = ["good morning from litellm", "this is another item"],
)

print(response)
```


</TabItem>
</Tabs>

#### 支援的嵌入模型 {#supported-embedding-models}
[這裡](https://github.com/BerriAI/litellm/blob/57f37f743886a0249f630a6792d49dffc2c5d9b7/model_prices_and_context_window.json#L835) 列出的所有模型都受支援

| 模型名稱               | 函式呼叫                                                                                                                                                      |
|--------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| text-embedding-004 | `embedding(model="vertex_ai/text-embedding-004", input)` | 
| text-multilingual-embedding-002 | `embedding(model="vertex_ai/text-multilingual-embedding-002", input)` | 
| textembedding-gecko | `embedding(model="vertex_ai/textembedding-gecko", input)` | 
| textembedding-gecko-multilingual | `embedding(model="vertex_ai/textembedding-gecko-multilingual", input)` | 
| textembedding-gecko-multilingual@001 | `embedding(model="vertex_ai/textembedding-gecko-multilingual@001", input)` | 
| textembedding-gecko@001 | `embedding(model="vertex_ai/textembedding-gecko@001", input)` | 
| textembedding-gecko@003 | `embedding(model="vertex_ai/textembedding-gecko@003", input)` | 
| text-embedding-preview-0409 | `embedding(model="vertex_ai/text-embedding-preview-0409", input)` |
| text-multilingual-embedding-preview-0409 | `embedding(model="vertex_ai/text-multilingual-embedding-preview-0409", input)` | 
| 微調或自訂嵌入模型 | `embedding(model="vertex_ai/<your-model-id>", input)` |

### 支援的 OpenAI（Unified）參數 {#supported-openai-unified-params}

| [參數](../embedding/supported_embedding.md#input-params-for-litellmembedding) | 型別 | [vertex 對應項](https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/text-embeddings-api) |
|-------|-------------|--------------------|
| `input` | **string 或 List[string]** | `instances` |
| `dimensions` | **int** | `output_dimensionality` |
| `input_type` | **Literal["RETRIEVAL_QUERY","RETRIEVAL_DOCUMENT", "SEMANTIC_SIMILARITY", "CLASSIFICATION", "CLUSTERING", "QUESTION_ANSWERING", "FACT_VERIFICATION"]** | `task_type` |

#### 使用 OpenAI（Unified）參數 {#usage-with-openai-unified-params}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
response = litellm.embedding(
    model="vertex_ai/text-embedding-004",
    input=["good morning from litellm", "gm"],
    input_type = "RETRIEVAL_DOCUMENT",
    dimensions=1,
)
```
</TabItem>
<TabItem value="proxy" label="LiteLLM PROXY">

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

response = client.embeddings.create(
    model="text-embedding-004", 
    input = ["good morning from litellm", "gm"],
    dimensions=1,
    extra_body = {
        "input_type": "RETRIEVAL_QUERY",
    }
)

print(response)
```
</TabItem>
</Tabs>

### 支援的 Vertex 特定參數 {#supported-vertex-specific-params}

| 參數 | 型別 |
|-------|-------------|
| `auto_truncate` | **bool** |
| `task_type` | **Literal["RETRIEVAL_QUERY","RETRIEVAL_DOCUMENT", "SEMANTIC_SIMILARITY", "CLASSIFICATION", "CLUSTERING", "QUESTION_ANSWERING", "FACT_VERIFICATION"]** |
| `title` | **str** |

#### 使用 Vertex 特定參數（使用 `task_type` 和 `title`） {#usage-with-vertex-specific-params--use-task_type-and-title}

您可以將任何 Vertex 特定參數傳給嵌入模型。只要像這樣將它們傳給 embedding 函式：

[相關的 Vertex AI 文件，包含所有嵌入參數](https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/text-embeddings-api#request_body)

<Tabs>
<TabItem value="sdk" label="SDK">

```python
response = litellm.embedding(
    model="vertex_ai/text-embedding-004",
    input=["good morning from litellm", "gm"],
    task_type = "RETRIEVAL_DOCUMENT",
    title = "test",
    dimensions=1,
    auto_truncate=True,
)
```
</TabItem>
<TabItem value="proxy" label="LiteLLM PROXY">

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

response = client.embeddings.create(
    model="text-embedding-004", 
    input = ["good morning from litellm", "gm"],
    dimensions=1,
    extra_body = {
        "task_type": "RETRIEVAL_QUERY",
        "auto_truncate": True,
        "title": "test",
    }
)

print(response)
```
</TabItem>
</Tabs>

## **多模態嵌入** {#multi-modal-embeddings}

已知限制：
- 每個請求只支援 1 張圖片 / 影片 / 圖片
- 僅支援 GCS 或 base64 編碼的圖片 / 影片

### 使用 {#usage-1}

<Tabs>
<TabItem value="sdk" label="SDK">

使用 GCS 圖片

```python
response = await litellm.aembedding(
    model="vertex_ai/multimodalembedding@001",
    input="gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png" # will be sent as a gcs image
)
```

使用 base 64 編碼圖片

```python
response = await litellm.aembedding(
    model="vertex_ai/multimodalembedding@001",
    input="data:image/jpeg;base64,..." # will be sent as a base64 encoded image
)
```

</TabItem>
<TabItem value="proxy" label="LiteLLM PROXY (Unified Endpoint)">

1. 將模型加入 config.yaml
```yaml
model_list:
  - model_name: multimodalembedding@001
    litellm_params:
      model: vertex_ai/multimodalembedding@001
      vertex_project: "adroit-crow-413218"
      vertex_location: "us-central1"
      vertex_credentials: adroit-crow-413218-a956eef1a2a8.json 

litellm_settings:
  drop_params: True
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 使用 OpenAI Python SDK、Langchain Python SDK 發出請求

<Tabs>

<TabItem value="OpenAI SDK" label="OpenAI SDK">

使用 GCS 圖片 / 影片 URI 的請求

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

# # request sent to model set on litellm proxy, `litellm --model`
response = client.embeddings.create(
    model="multimodalembedding@001", 
    input = "gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png",
)

print(response)
```

使用 base64 編碼圖片的請求

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

# # request sent to model set on litellm proxy, `litellm --model`
response = client.embeddings.create(
    model="multimodalembedding@001", 
    input = "data:image/jpeg;base64,...",
)

print(response)
```

</TabItem>

<TabItem value="langchain" label="Langchain">

使用 GCS 圖片 / 影片 URI 的請求
```python
from langchain_openai import OpenAIEmbeddings

embeddings_models = "multimodalembedding@001"

embeddings = OpenAIEmbeddings(
    model="multimodalembedding@001",
    base_url="http://0.0.0.0:4000",
    api_key="sk-<your-litellm-api-key>",  # type: ignore
)


query_result = embeddings.embed_query(
    "gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png"
)
print(query_result)

```

使用 base64 編碼圖片的請求

```python
from langchain_openai import OpenAIEmbeddings

embeddings_models = "multimodalembedding@001"

embeddings = OpenAIEmbeddings(
    model="multimodalembedding@001",
    base_url="http://0.0.0.0:4000",
    api_key="sk-<your-litellm-api-key>",  # type: ignore
)


query_result = embeddings.embed_query(
    "data:image/jpeg;base64,..."
)
print(query_result)

```

</TabItem>

</Tabs>
</TabItem>

<TabItem value="proxy-vtx" label="LiteLLM PROXY (Vertex SDK)">

1. 將模型加入 config.yaml
```yaml
default_vertex_config:
  vertex_project: "adroit-crow-413218"
  vertex_location: "us-central1"
  vertex_credentials: adroit-crow-413218-a956eef1a2a8.json 
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 使用 OpenAI Python SDK 發出請求

```python
import vertexai

from vertexai.vision_models import Image, MultiModalEmbeddingModel, Video
from vertexai.vision_models import VideoSegmentConfig
from google.auth.credentials import Credentials


LITELLM_PROXY_API_KEY = "sk-<your-litellm-api-key>"
LITELLM_PROXY_BASE = "http://0.0.0.0:4000/vertex-ai"

import datetime

class CredentialsWrapper(Credentials):
    def __init__(self, token=None):
        super().__init__()
        self.token = token
        self.expiry = None  # or set to a future date if needed
        
    def refresh(self, request):
        pass
    
    def apply(self, headers, token=None):
        headers['Authorization'] = f'Bearer {self.token}'

    @property
    def expired(self):
        return False  # Always consider the token as non-expired

    @property
    def valid(self):
        return True  # Always consider the credentials as valid

credentials = CredentialsWrapper(token=LITELLM_PROXY_API_KEY)

vertexai.init(
    project="adroit-crow-413218",
    location="us-central1",
    api_endpoint=LITELLM_PROXY_BASE,
    credentials = credentials,
    api_transport="rest",
   
)

model = MultiModalEmbeddingModel.from_pretrained("multimodalembedding")
image = Image.load_from_file(
    "gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png"
)

embeddings = model.get_embeddings(
    image=image,
    contextual_text="Colosseum",
    dimension=1408,
)
print(f"Image Embedding: {embeddings.image_embedding}")
print(f"Text Embedding: {embeddings.text_embedding}")
```

</TabItem>
</Tabs>

### 文字 + 圖片 + 影片嵌入 {#text--image--video-embeddings}

<Tabs>
<TabItem value="sdk" label="SDK">

文字 + 圖片

```python
response = await litellm.aembedding(
    model="vertex_ai/multimodalembedding@001",
    input=["hey", "gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png"] # will be sent as a gcs image
)
```

文字 + 影片

```python
response = await litellm.aembedding(
    model="vertex_ai/multimodalembedding@001",
    input=["hey", "gs://my-bucket/embeddings/supermarket-video.mp4"] # will be sent as a gcs image
)
```

圖片 + 影片

```python
response = await litellm.aembedding(
    model="vertex_ai/multimodalembedding@001",
    input=["gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png", "gs://my-bucket/embeddings/supermarket-video.mp4"] # will be sent as a gcs image
)
```


</TabItem>
<TabItem value="proxy" label="LiteLLM PROXY (Unified Endpoint)">

1. 將模型加入 config.yaml
```yaml
model_list:
  - model_name: multimodalembedding@001
    litellm_params:
      model: vertex_ai/multimodalembedding@001
      vertex_project: "adroit-crow-413218"
      vertex_location: "us-central1"
      vertex_credentials: adroit-crow-413218-a956eef1a2a8.json 

litellm_settings:
  drop_params: True
```

2. 啟動 Proxy

```
$ litellm --config /path/to/config.yaml
```

3. 使用 OpenAI Python SDK、Langchain Python SDK 發出請求

文字 + 圖片

```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

# # request sent to model set on litellm proxy, `litellm --model`
response = client.embeddings.create(
    model="multimodalembedding@001", 
    input = ["hey", "gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png"],
)

print(response)
```

文字 + 影片 
```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

# # request sent to model set on litellm proxy, `litellm --model`
response = client.embeddings.create(
    model="multimodalembedding@001", 
    input = ["hey", "gs://my-bucket/embeddings/supermarket-video.mp4"],
)

print(response)
```

圖片 + 影片 
```python
import openai

client = openai.OpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000")

# # request sent to model set on litellm proxy, `litellm --model`
response = client.embeddings.create(
    model="multimodalembedding@001", 
    input = ["gs://cloud-samples-data/vertex-ai/llm/prompts/landmark1.png", "gs://my-bucket/embeddings/supermarket-video.mp4"],
)

print(response)
```

</TabItem>
</Tabs>

## **微調 API** {#fine-tuning-apis}

| 屬性 | 詳細資料 |
|----------|---------|
| 說明 | 使用 OpenAI Python SDK 在 Vertex AI（`/tuningJobs`）中建立微調工作 |
| Vertex 微調文件 | [Vertex Fine Tuning](https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/tuning#create-tuning) |

### 使用 {#usage-2}

Vertex AI 僅在 `us` 與 `eu` 多區域位置調校 Gemini 3 模型，因此請將 `vertex_location` 設為其中之一。

#### 1. 將 `finetune_settings` 加入您的 config.yaml {#1-add-finetune_settings-to-your-configyaml}
```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

# Key change: For /fine_tuning/jobs endpoints
finetune_settings:
  - custom_llm_provider: "vertex_ai"
    vertex_project: "adroit-crow-413218"
    vertex_location: "us"
    vertex_credentials: "/Users/ishaanjaffer/Downloads/adroit-crow-413218-a956eef1a2a8.json"
```

#### 2. 建立微調工作 {#2-create-a-fine-tuning-job}

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
ft_job = await client.fine_tuning.jobs.create(
    model="{{gemini_flash}}",                  # Vertex model you want to fine-tune
    training_file="gs://cloud-samples-data/ai-platform/generative_ai/gemini/text/sft_train_data.jsonl",                 # file_id from create file response
    extra_body={"custom_llm_provider": "vertex_ai"}, # tell litellm proxy which provider to use
)
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/fine_tuning/jobs \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -d '{
    "model": "{{gemini_flash}}",
    "training_file": "gs://cloud-samples-data/ai-platform/generative_ai/gemini/text/sft_train_data.jsonl",
    "custom_llm_provider": "vertex_ai"
    }'
```
</TabItem>

</Tabs>

**進階使用情境 - 將 `adapter_size` 傳給 Vertex AI API**

設定 hyper_parameters，例如 `n_epochs`、`learning_rate_multiplier` 和 `adapter_size`。[請參閱 Vertex 進階超參數](https://cloud.google.com/vertex-ai/generative-ai/docs/model-reference/tuning#advanced_use_case)

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python

ft_job = client.fine_tuning.jobs.create(
    model="{{gemini_flash}}",                  # Vertex model you want to fine-tune
    training_file="gs://cloud-samples-data/ai-platform/generative_ai/gemini/text/sft_train_data.jsonl",                 # file_id from create file response
    hyperparameters={
        "n_epochs": 3,                      # epoch_count on Vertex
        "learning_rate_multiplier": 0.1,    # learning_rate_multiplier on Vertex
        "adapter_size": "ADAPTER_SIZE_ONE"  # type: ignore, vertex specific hyperparameter
    },
    extra_body={"custom_llm_provider": "vertex_ai"},
)
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/fine_tuning/jobs \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -d '{
    "model": "{{gemini_flash}}",
    "training_file": "gs://cloud-samples-data/ai-platform/generative_ai/gemini/text/sft_train_data.jsonl",
    "custom_llm_provider": "vertex_ai",
    "hyperparameters": {
        "n_epochs": 3,
        "learning_rate_multiplier": 0.1,
        "adapter_size": "ADAPTER_SIZE_ONE"
    }
    }'
```
</TabItem>

</Tabs>

## 標籤 {#labels}

Google 讓您可以將自訂中繼資料新增至其 `generateContent` 和 `streamGenerateContent` 呼叫。
這個機制在 Vertex AI 中很有用，因為它允許跨多個
不同應用程式或使用者進行成本與使用量追蹤。

### 使用 {#usage-3}

您可以透過在請求中傳送 `labels` 或 `metadata` 欄位來透過 LiteLLM 使用該功能。

如果用戶端在請求中將 `labels` 欄位設定給 LiteLLM，
LiteLLM 會將 `labels` 欄位傳遞給 Vertex AI 後端。

如果用戶端在請求中將 `metadata` 欄位設定給 LiteLLM，且未設定 `labels` 欄位，
LiteLLM 會建立填入所有字串值之 `labels` 欄位，內容為 `metadata` 鍵/值配對，並
將其傳遞給 Vertex AI 後端。

以下是示範標籤用法的 JSON 請求：

```json
{
    "model": "{{gemini_flash}}",
    "messages": [
        { "role": "user", "content": "respond in 20 words. who are you?" }
    ],
    "labels": {
        "client_app": "acme_comp_financial_app",
        "department": "finance",
        "project": "acme_ai"
    }
}
```

### 以金鑰、團隊、組織與專案身分標記請求 {#label-requests-with-key-team-org-and-project-identity}

proxy 可以根據發出呼叫的虛擬金鑰自動為您加上標籤，讓 Cloud Billing 能在本節末尾所列的路由上，依金鑰、團隊、組織與專案拆分 Vertex AI 成本，您的用戶端無需任何變更 <SinceVersion v="1.111.0" />。此功能預設關閉。請在 `litellm_settings` 下列出要送出的欄位：

```yaml
litellm_settings:
  vertex_request_label_fields:
    - user_api_key_alias
    - user_api_key_team_alias
    - user_api_key_org_alias
    - user_api_key_project_alias
    - spend_logs_metadata
```

採用上述設定後，一個以金鑰 `chargeback`、團隊 `AI Platform`、組織 `ml-org`、專案 `support-bot` 發出的請求，若其金鑰 metadata 將 `spend_logs_metadata` 設為 `{"cost-center": "cc-1234"}`，送達 Vertex AI 時會帶有以下標籤：

```json
{
    "user_api_key_alias": "chargeback",
    "user_api_key_team_alias": "ai_platform",
    "user_api_key_org_alias": "ml-org",
    "user_api_key_project_alias": "support-bot",
    "cost-center": "cc-1234"
}
```

| 欄位 | 標籤值 |
|-------|-------------|
| `user_api_key_alias` | 虛擬金鑰的別名 |
| `user_api_key_team_id`, `user_api_key_team_alias` | 金鑰所屬的團隊 |
| `user_api_key_org_id`, `user_api_key_org_alias` | 金鑰所屬的組織 |
| `user_api_key_project_id`, `user_api_key_project_alias` | 金鑰所屬的專案 |
| `spend_logs_metadata` | 請求的 [`spend_logs_metadata`](../proxy/cost_tracking.md#custom-spend-log-metadata) 中的每一組文字鍵值 |

若某個欄位在特定請求中沒有值（例如沒有團隊的金鑰，其 `user_api_key_team_alias`），該欄位會被省略；而設為空字串的欄位會以空值送出。[Bedrock 身分清單](./bedrock.md#forward-key-team-and-org-identity-from-the-proxy) 中的其他文字 `user_api_key_*` 欄位也可以使用，但不適合作為標籤。`user_api_key_hash` 會被截斷為 63 個字元，因此不再與支出記錄相符；電子郵件與路由中的 `@`、`.` 與 `/` 會被替換為 `_`；而像 `user_api_key_end_user_id` 這類每位使用者專屬的 id，會碰到下方 Google 的值長度限制。呼叫者本身也會透過 `user` 欄位設定 `user_api_key_end_user_id`，因此它不是 proxy 所擔保的身分。`spend_logs_metadata` 是加入您自訂維度（例如成本中心）的方式。只需在金鑰或團隊的 `metadata` 中設定一次，LiteLLM 就會將它合併到以該金鑰發出的每個請求中，且請求上送出的值優先於金鑰與團隊的預設值。

Vertex AI 會先收到身分標籤（依您列出的順序），接著是呼叫者來自上方[標籤](#labels)的標籤，最後是 `spend_logs_metadata` 鍵值對。兩者使用相同鍵時，先出現者優先。LiteLLM 最多送出 64 個標籤（這是 Vertex AI 在 Google 模型上接受的上限），在 Claude 與 Mistral 上最多 32 個，並放在 `X-Vertex-AI-Labels` 標頭中。身分標籤永遠保有一席。在 Claude 與 Mistral 上，呼叫者的標籤只來自 `/chat/completions` 的 `labels` 欄位，或呼叫者送出的 `X-Vertex-AI-Labels` 標頭；在 `/v1/messages` 上則只來自該標頭。Claude 也會送出您依[從請求 metadata 標記 Claude 請求](#label-claude-requests-from-request-metadata)所述列出的 `metadata` 鍵，Mistral 則絕不從 `metadata` 取得標籤。呼叫者可以將該標頭放在請求本文的 `extra_headers` 中，或在 proxy 轉送用戶端標頭時將它作為 HTTP 標頭送出（在 `general_settings` 下設定 `forward_client_headers_to_llm_api: true`，或將模型群組列在 `litellm_settings.model_group_settings.forward_client_headers_to_llm_api` 下）。當標頭與 `labels` 欄位同時送達時，標頭會取代 `labels` 欄位。

此設定開啟時，以 `user_api_key_` 開頭（不分大小寫）的鍵會保留給 proxy 使用，因此呼叫者標籤或 `spend_logs_metadata` 鍵值對若使用這類鍵，會被捨棄，呼叫者無法透過標籤偽造身分。只有身分標籤受到這種保護。呼叫者仍可送出自己的 `spend_logs_metadata`，或使用相同鍵的標籤，來取代像 `cost-center` 這類 `spend_logs_metadata` 標籤，因此對於呼叫者不得更改的分攤用途，請使用團隊或專案身分標籤。在 Claude 與 Mistral 上，LiteLLM 會將呼叫者的 `X-Vertex-AI-Labels` 標頭讀作其標籤，並以自己的標頭取代它送出。若標頭不是 base64 編碼的 JSON，會被捨棄，LiteLLM 改用呼叫者的 `labels` 欄位。在其他所有 LiteLLM 加入標籤的地方，標籤會放在請求本文中，且呼叫者的 `X-Vertex-AI-Labels` 標頭會被捨棄，讓該標頭無法將偽造的身分標籤帶到 Vertex AI。

身分與 `spend_logs_metadata` 的文字會轉為小寫；字母、數字、`_` 或 `-` 以外的每個字元都會變成 `_`（包括寫成獨立字元的重音與母音符號，以及像 `ʰ` 這類修飾字母），並截斷為 63 個字元，因此像 `AI Platform` 這樣的團隊別名會變成有效的標籤值 `ai_platform`。經過上述處理後不以字母開頭的 `spend_logs_metadata` 鍵會被捨棄。兩個只在大小寫或這些字元上不同的別名（例如 `AI Platform` 與 `ai.platform`）會共用同一個標籤值，因此當確切的團隊名稱很重要時，請改列 `user_api_key_team_id`。呼叫者自己的標籤會原樣送出，與設定關閉時相同。

Google 在帳單帳戶的整個生命週期內，每個標籤鍵最多保留 1,000 個不重複值，超過時可能逕行捨棄該鍵而不另行通知，因此請勿將每個請求專屬的 id 放入 `spend_logs_metadata` 與呼叫者標籤中。擁有超過 1,000 把虛擬金鑰的 proxy，也會在 `user_api_key_alias` 上碰到這個上限，因此請改列團隊、組織或專案欄位。標籤只有在隨用隨付的請求上才會送達 Cloud Billing。Google 依標籤計費的範圍包括：Gemini 的 `generateContent`、`streamGenerateContent` 與 `interactions.create`；Claude 與 Mistral 等夥伴模型的 `rawPredict` 與 `streamRawPredict`；Imagen 僅 `predict`；Veo 的 `predictLongRunning`。因此，Vertex AI 會忽略 LiteLLM 隨文字與多模態嵌入送出的標籤，它們不會出現在 Cloud Billing 中。至於 rerank 標籤（送往 Discovery Engine 排名 API）與批次工作標籤是否會出現在 Cloud Billing，Google 並未說明。

此設定涵蓋 Gemini、Claude 與 Mistral（包括 Codestral）上的 `/chat/completions`、`/v1/messages`、`/v1/responses` 與 `/v1/completions`，Google GenAI 的 `generateContent` 與 `streamGenerateContent` 路由、Interactions API、文字與多模態嵌入、圖片生成與圖片編輯、Veo 影片生成、Gemini 音訊轉錄、rerank、批次，以及 `/vertex_ai` 直通路由，不涵蓋其他任何路由。在直通路由上，LiteLLM 只標記 POST 請求。它會在 `generateContent`、`streamGenerateContent`、`predict`、`predictLongRunning` 與批次工作建立時，將標籤加入請求本文；在 Claude 與 Mistral 的 `rawPredict` 與 `streamRawPredict` 上，則加入 `X-Vertex-AI-Labels` 標頭，呼叫者在本文中送出的 `labels` 也會移入該標頭。它也會改寫任何其他已帶有標籤的直通 POST 本文中的標籤，讓呼叫者無法在該處偽造身分。其他夥伴模型與自訂端點上的 `rawPredict` 與 `streamRawPredict`，以及 `PATCH` 與 `PUT` 請求，都會依呼叫者送出的原樣送出。批次工作的標籤只來自 proxy，絕不來自隨批次請求送出的 `metadata`。所有其他 Vertex AI 路由上的請求都不會取得身分標籤，包括 AI21、Llama 與其他夥伴模型、Gemma 與 Model Garden chat 模型、Agent Engine、RAG Engine 與向量儲存、微調、Chirp 音訊轉錄、語音與即時功能，以及 `gemini-embedding-2`。

### 從請求 metadata 標記 Claude 請求 {#label-claude-requests-from-request-metadata}

Gemini 會取請求 `metadata` 中的每個文字鍵值對，並依[使用方式](#usage)所述將其轉成標籤。Claude 不會這樣做，因為用戶端的 `metadata` 可能包含不應送往 Cloud Billing 的文字。請改在 `vertex_request_label_fields` 下列出 Claude 可送出的 `metadata` 鍵，與任何身分欄位並列 <SinceVersion v="1.115.0" />：

```yaml
litellm_settings:
  vertex_request_label_fields:
    - user_api_key_team_alias
    - team
    - env
```

使用該設定時，這個以團隊 `AI Platform` 的金鑰送出的請求：

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "vertex-claude",
    "messages": [{"role": "user", "content": "hi"}],
    "metadata": {"team": "Triage", "env": "prod", "customer_email": "jane@example.com"}
  }'
```

抵達 Vertex AI 時會帶有這個 `X-Vertex-AI-Labels` 標頭（以下為解碼後顯示）：

```json
{"user_api_key_team_alias": "ai_platform", "team": "triage", "env": "prod"}
```

`customer_email` 不在清單上，因此不會被納入。使用 Python SDK 時，只需將鍵值對放入 `metadata={"requester_metadata": {...}}`。

LiteLLM 會依用戶端送出的確切 `metadata` 鍵查詢每個列出的名稱，因此 `Team` 與 `team` 是不同的條目。標籤接著會套用與身分標籤相同的改寫，每個鍵／值會截斷為 128 位元組（若標籤會違反 Google 的規則，Claude 會回應 400）。這些標籤排在身分標籤與 `spend_logs_metadata` 標籤之後，依您列出的順序佔用 32 個名額中的剩餘名額。LiteLLM 自己的 id（例如 `session_id`、`trace_id`、`litellm_call_id`）、記錄整合讀取的每次呼叫 id（例如 `run_id`、`span_id`）、`user_ip` 或 `requester_ip_address` 中的最終使用者 IP，以及以 `user_api_key_` 開頭的鍵，即使被列出，也永遠不會成為 Claude 標籤。`labels` 欄位或呼叫者設定的 `X-Vertex-AI-Labels` 標頭會取代 `metadata` 標籤；若部署的 `additional_drop_params` 中包含 `labels`，則不會從 `metadata` 送出任何標籤。`/v1/messages` 上的 Claude 請求不會送出 `metadata` 標籤。

列出 `metadata` 鍵會開啟此設定，因此也會影響上一節中的其他路由。Gemini 聊天、嵌入與 rerank 都會送出每個 `metadata` 文字鍵值對。Gemini 圖片生成、多模態嵌入與 Google GenAI 路由也都會送出（只要設定開啟就會如此）。


## 其他 {#extra}

### 使用 `GOOGLE_APPLICATION_CREDENTIALS` {#using-google_application_credentials}
以下是將您的服務帳戶憑證儲存為 `GOOGLE_APPLICATION_CREDENTIALS` 環境變數的程式碼：

```python
import os 
import tempfile

def load_vertex_ai_credentials():
  # Define the path to the vertex_key.json file
  print("loading vertex ai credentials")
  filepath = os.path.dirname(os.path.abspath(__file__))
  vertex_key_path = filepath + "/vertex_key.json"

  # Read the existing content of the file or create an empty dictionary
  try:
      with open(vertex_key_path, "r") as file:
          # Read the file content
          print("Read vertexai file path")
          content = file.read()

          # If the file is empty or not valid JSON, create an empty dictionary
          if not content or not content.strip():
              service_account_key_data = {}
          else:
              # Attempt to load the existing JSON content
              file.seek(0)
              service_account_key_data = json.load(file)
  except FileNotFoundError:
      # If the file doesn't exist, create an empty dictionary
      service_account_key_data = {}

  # Create a temporary file
  with tempfile.NamedTemporaryFile(mode="w+", delete=False) as temp_file:
      # Write the updated content to the temporary file
      json.dump(service_account_key_data, temp_file, indent=2)

  # Export the temporary file as GOOGLE_APPLICATION_CREDENTIALS
  os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = os.path.abspath(temp_file.name)
```

### 使用 GCP 服務帳戶  {#using-gcp-service-account}

:::info

[使用 Terraform 在 Google Cloud Run 上部署 LiteLLM](../proxy/deploy/terraform.md#gcp)。

:::

1. 找出與 Google Cloud Run 服務繫結的服務帳戶

<Image img={require('../../img/gcp_acc_1.png')} />

2. 取得對應服務帳戶的完整電子郵件地址

3. 接著，前往 IAM & Admin > Manage Resources，選取承載您 Google Cloud Run 服務的頂層專案

點擊 `Add Principal`

<Image img={require('../../img/gcp_acc_2.png')}/>

4. 將服務帳戶指定為 principal，並將 Vertex AI User 指定為角色

<Image img={require('../../img/gcp_acc_3.png')}/>

完成後，當您在 Google Cloud Run 服務中部署新的容器時，LiteLLM 將可自動存取所有 Vertex AI 端點。

感謝 @[Darien Kindlund](https://www.linkedin.com/in/kindlund/) 提供這份教學

## **Rerank API** {#rerank-api}

Vertex AI 透過 Discovery Engine API 支援重新排序，為文件檢索提供語意排序功能。

### 設定 {#setup}

設定您的 Google Cloud 專案 ID：

```bash
export VERTEXAI_PROJECT="your-project-id"
```

### 用法 {#usage-4}

```python
from litellm import rerank

# Using the latest model (recommended)
response = rerank(
    model="vertex_ai/semantic-ranker-default@latest",
    query="What is Google Gemini?",
    documents=[
        "Gemini is a cutting edge large language model created by Google.",
        "The Gemini zodiac symbol often depicts two figures standing side-by-side.",
        "Gemini is a constellation that can be seen in the night sky."
    ],
    top_n=2,
    return_documents=True  # Set to False for ID-only responses
)

# Using specific model versions
response_v003 = rerank(
    model="vertex_ai/semantic-ranker-default-003",
    query="What is Google Gemini?",
    documents=documents,
    top_n=2
)

print(response.results)
```

### 參數 {#parameters}

| 參數 | 類型 | 說明 |
|-----------|------|-------------|
| `model` | string | 模型名稱（例如：`vertex_ai/semantic-ranker-default@latest`） |
| `query` | string | 搜尋查詢 |
| `documents` | list | 要排序的文件 |
| `top_n` | int | 要回傳的前幾筆結果數量 |
| `return_documents` | bool | 回傳完整內容（True）或僅回傳 ID（False） |

### 支援的模型 {#supported-models}

- `semantic-ranker-default@latest`
- `semantic-ranker-fast@latest` 
- `semantic-ranker-default-003`
- `semantic-ranker-default-002`

如需詳細的模型規格，請參閱 [Google Cloud ranking API 文件](https://cloud.google.com/generative-ai-app-builder/docs/ranking#rank_or_rerank_a_set_of_records_according_to_a_query)。

### Proxy 用法 {#proxy-usage}

加入到您的 `config.yaml`：

```yaml
model_list:
  - model_name: semantic-ranker-default@latest
    litellm_params:
      model: vertex_ai/semantic-ranker-default@latest
      vertex_ai_project: "your-project-id"
      vertex_ai_location: "us-central1"
      vertex_ai_credentials: "path/to/service-account.json" 
```

啟動 proxy：

```bash
litellm --config /path/to/config.yaml
```

使用 curl 測試：

```bash
curl http://0.0.0.0:4000/rerank \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "semantic-ranker-default@latest",
    "query": "What is Google Gemini?",
    "documents": [
      "Gemini is a cutting edge large language model created by Google.",
      "The Gemini zodiac symbol often depicts two figures standing side-by-side.",
      "Gemini is a constellation that can be seen in the night sky."
    ],
    "top_n": 2
  }'
```
