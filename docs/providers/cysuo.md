---
title: "透過 LiteLLM AI Gateway 使用 Cysuo"
sidebar_label: "Cysuo"
description: "透過 Python SDK 或 AI Gateway，在 Cysuo（廣州）呼叫 DeepSeek V4、GLM-5.3 和 ERNIE 5.5，涵蓋 chat、Responses 和 Messages，並支援成本追蹤。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Cysuo {#cysuo}

<SinceVersion v="1.117.0" />

## 概觀 {#overview}

| 屬性 | 詳細資訊 |
|-------|-------|
| 說明 | Cysuo 是位於廣州的模型市集，透過相容於 OpenAI 和 Anthropic 的 API 提供 DeepSeek、GLM 和 ERNIE 文字模型。 |
| LiteLLM 上的提供者路由 | `cysuo/` |
| 提供者文件連結 | [Cysuo 模型市集 ↗](https://cysuo.com/model-market) |
| Base URL | `https://api.cysuo.com/v1` |
| 支援的操作 | [`/chat/completions`](#usage---litellm-python-sdk)、[`/responses`](#responses-api)、[`/messages`](#usage---litellm-proxy-server) |

<br />
<br />

**我們支援所有 Cysuo 文字模型，傳送請求時只要將 `cysuo/` 設為前綴即可**

## 可用模型 {#available-models}

價格為 Cysuo 的人民幣牌價，以 2026-12-03 CFETS 中間價每美元 6.7052 人民幣換算為美元。

| 模型 | 上下文 | 輸入 $/1M | 已快取輸入 $/1M | 輸出 $/1M |
|-------|---------|------------|-------------------|-------------|
| `cysuo/deepseek-v4-flash-0731` | 1M | 0.45 | 0.01 | 1.34 |
| `cysuo/deepseek-v4-pro-0813` | 1M | 1.34 | 0.04 | 4.03 |
| `cysuo/deepseek-v4.1-flash` | 1M | 0.30 | 0.01 | 1.19 |
| `cysuo/deepseek-v4.1-flash-1017` | 1M | 0.30 | 0.01 | 1.19 |
| `cysuo/ernie-5.5-flash-preview` | 1M | 0.15 | 0.01 | 0.60 |
| `cysuo/glm-5.1` | 200k | 0.89 | 0.09 | 3.58 |
| `cysuo/glm-5.2` | 1M | 1.19 | 0.30 | 4.18 |
| `cysuo/glm-5.3` | 1M | 1.19 | 0.30 | 4.18 |
| `cysuo/glm-5.3-flash` | 1M | 0.12 | 0.03 | 0.42 |

`cysuo/deepseek-v4.1-flash`、`cysuo/deepseek-v4.1-flash-1017` 和 `cysuo/glm-5.3-flash` 也接受圖片。

## 必要變數 {#required-variables}

```python showLineNumbers title="Environment Variables"
os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key
os.environ["CYSUO_API_BASE"] = ""  # optional, defaults to https://api.cysuo.com/v1
```

每把 Cysuo 金鑰都會路由到 Cysuo 上為它啟用的供應商資源，而資源只提供其模型頁面列出的協定。請為 `/chat/completions` 和 `/responses` 啟用提供 OpenAI 協定的資源，並為 `/messages` 啟用提供 Anthropic 協定的資源。

## 使用方式 - LiteLLM Python SDK {#usage---litellm-python-sdk}

### 非串流 {#non-streaming}

```python showLineNumbers title="Cysuo Non-streaming Completion"
import os
from litellm import completion

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = completion(
    model="cysuo/deepseek-v4.1-flash-1017",
    messages=[{"role": "user", "content": "Hello, how are you?"}],
)

print(response.choices[0].message.content)
```

### 串流 {#streaming}

```python showLineNumbers title="Cysuo Streaming Completion"
import os
from litellm import completion

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Write a short story about AI"}],
    stream=True,
)

for chunk in response:
    print(chunk)
```

### Responses API {#responses-api}

Cysuo 原生提供 `/v1/responses`，因此 LiteLLM 會將 `litellm.responses` 呼叫直接傳送到它。Cysuo 無法可靠地保留過去的回應。視模型而定，帶有 `previous_response_id` 的請求可能會回傳 400，或在不含先前對話輪次的情況下作答，即使它直接傳送到 Cysuo 也一樣。請改為在 `input` 中傳送整個對話。

```python showLineNumbers title="Cysuo Responses API"
import os
import litellm

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = litellm.responses(
    model="cysuo/glm-5.3",
    input="Say hello",
)

print(response.output_text)
```

## 使用方式 - LiteLLM Proxy Server {#usage---litellm-proxy-server}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: deepseek-flash
    litellm_params:
      model: cysuo/deepseek-v4.1-flash-1017
      api_key: os.environ/CYSUO_API_KEY
  - model_name: glm
    litellm_params:
      model: cysuo/glm-5.3
      api_key: os.environ/CYSUO_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

啟動 proxy：

```bash showLineNumbers title="Start LiteLLM Proxy"
export CYSUO_API_KEY="your-api-key"
export LITELLM_MASTER_KEY="sk-local-cysuo"
litellm --config config.yaml --port 4000

# RUNNING on http://0.0.0.0:4000
```

以這種方式設定的部署會在 proxy 上提供 `/v1/chat/completions`、`/v1/responses` 和 `/v1/messages`。每個請求都會原樣傳送到對應的 Cysuo 端點，不會在 API 形狀之間轉換，因此 Claude Code 可以透過 `/v1/messages` 使用 Cysuo 模型。

<Tabs>
<TabItem value="chat" label="Chat Completions">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Hello, how are you?"}]
  }'
```

</TabItem>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="Cysuo via Proxy - OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="sk-local-cysuo",
)

response = client.chat.completions.create(
    model="deepseek-flash",
    messages=[{"role": "user", "content": "hello from litellm"}],
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="responses" label="Responses">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/responses \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm",
    "input": "Hello, how are you?"
  }'
```

</TabItem>
<TabItem value="messages" label="Messages">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/messages \
  -H "x-api-key: $LITELLM_MASTER_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm",
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "Hello, how are you?"}]
  }'
```

</TabItem>
</Tabs>

您也可以從 Admin UI 加入 Cysuo。前往 Models，再前往 Add Model，選擇 Cysuo 作為提供者，選擇其中一個 `cysuo/` 模型或萬用字元，然後貼上您的金鑰。

## 成本追蹤 {#cost-tracking}

LiteLLM 的模型成本對照表有上述 9 個模型的價格，因此無需額外設定即可追蹤支出。已快取的提示 token 會以每個模型的已快取輸入費率計費。成本會在 `x-litellm-response-cost` 回應標頭中回傳，並記錄在支出記錄中。

Cysuo 上的每個供應商資源都以牌價或低於牌價的價格計費，而且大多數遠低於牌價。例如，提供 `cysuo/deepseek-v4.1-flash-1017` 的資源每百萬輸入 token 收取 0.56 到 0.8 人民幣，而其牌價為 2 人民幣。因此 LiteLLM 的支出可能顯示為您 Cysuo 帳單的 2.5 到 3.6 倍，金鑰預算也會提早那麼多封鎖金鑰。若要符合您的金鑰使用的資源，請在部署上設定其價格，並換算為每 token 的美元金額：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: glm
    litellm_params:
      model: cysuo/glm-5.1
      api_key: os.environ/CYSUO_API_KEY
      input_cost_per_token: 0.000000385
      output_cost_per_token: 0.00000154
```

## 自訂 API Base {#custom-api-base}

**選項 1：環境變數**

```python showLineNumbers title="Custom API Base via env var"
import os
from litellm import completion

os.environ["CYSUO_API_BASE"] = "https://custom.cysuo.example/v1"
os.environ["CYSUO_API_KEY"] = ""  # your API key

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Hello!"}],
)
```

**選項 2：直接傳入**

```python showLineNumbers title="Custom API Base via parameter"
from litellm import completion

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Hello!"}],
    api_base="https://custom.cysuo.example/v1",
    api_key="your-api-key",
)
```
