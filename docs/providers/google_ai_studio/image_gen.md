---
title: "Google AI Studio 圖片生成搭配 LiteLLM"
sidebar_label: "Google AI Studio 圖片生成"
description: "透過 Python SDK 或 AI 閘道，使用 Google AI Studio 的 Gemini 圖片模型生成圖片，支援 Search grounding 與 imageConfig。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Google AI Studio 圖像生成 {#google-ai-studio-image-generation}

Google AI Studio 會使用 Gemini 圖片模型，根據文字描述生成圖片。Gemini API 上的 Imagen 模型已於 2026 年 8 月 17 日關閉，因此 LiteLLM 不再透過該途徑支援它們。

## 概覽 {#overview}

| 屬性 | 詳細資訊 |
|----------|---------|
| 說明 | Google AI Studio 圖像生成使用 Gemini 圖片模型，根據文字描述生成圖片。 |
| LiteLLM 上的提供者路由 | `gemini/` |
| 提供者文件 | [Google AI Studio 圖像生成 ↗](https://ai.google.dev/gemini-api/docs/image-generation) |
| 支援的操作 | [`/images/generations`](#image-generation) |

## 設定 {#setup}

### API 金鑰 {#api-key}

```python showLineNumbers
# Set your Google AI Studio API key
import os
os.environ["GEMINI_API_KEY"] = "your-api-key-here"
```

請從 [Google AI Studio](https://aistudio.google.com/app/apikey) 取得您的 API 金鑰。

## 圖像生成 {#image-generation}

### 用法 - LiteLLM Python SDK {#usage---litellm-python-sdk}

<Tabs>
<TabItem value="basic" label="基本用法">

```python showLineNumbers title="Basic Image Generation"
import litellm
import os

# Set your API key
os.environ["GEMINI_API_KEY"] = "your-api-key-here"

# Generate a single image
response = litellm.image_generation(
    model="gemini/gemini-3.1-flash-image",
    prompt="A cute baby sea otter swimming in crystal clear water"
)

print(response.data[0].url)
```

</TabItem>

<TabItem value="async" label="非同步用法">

```python showLineNumbers title="Async Image Generation"
import litellm
import asyncio
import os

async def generate_image():
    # Set your API key
    os.environ["GEMINI_API_KEY"] = "your-api-key-here"
    
    # Generate image asynchronously
    response = await litellm.aimage_generation(
        model="gemini/gemini-3.1-flash-image",
        prompt="A beautiful sunset over mountains with vibrant colors",
        n=1,
    )
    
    print(response.data[0].url)
    return response

# Run the async function
asyncio.run(generate_image())
```

</TabItem>

<TabItem value="advanced" label="進階參數">

```python showLineNumbers title="Advanced Image Generation with Parameters"
import litellm
import os

# Set your API key
os.environ["GEMINI_API_KEY"] = "your-api-key-here"

# Generate image with additional parameters
response = litellm.image_generation(
    model="gemini/gemini-3.1-flash-image",
    prompt="A futuristic cityscape at night with neon lights",
    n=1,
    size="1024x1024"
)

for image in response.data:
    print(f"Generated image URL: {image.url}")
```

</TabItem>
</Tabs>

### 用法 - LiteLLM Proxy Server {#usage---litellm-proxy-server}

#### 1. 設定您的 config.yaml {#1-configure-your-configyaml}

```yaml showLineNumbers title="Google AI Studio Image Generation Configuration"
model_list:
  - model_name: gemini-image
    litellm_params:
      model: gemini/gemini-3.1-flash-image
      api_key: os.environ/GEMINI_API_KEY
    model_info:
      mode: image_generation

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

#### 2. 啟動 LiteLLM Proxy Server {#2-start-litellm-proxy-server}

```bash showLineNumbers title="Start LiteLLM Proxy Server"
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

#### 3. 使用 OpenAI Python SDK 發出請求 {#3-make-requests-with-openai-python-sdk}

<Tabs>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="Google AI Studio Image Generation via Proxy - OpenAI SDK"
from openai import OpenAI

# Initialize client with your proxy URL
client = OpenAI(
    base_url="http://localhost:4000",  # Your proxy URL
    api_key="sk-<your-litellm-api-key>"                  # Your proxy API key
)

# Generate image
response = client.images.generate(
    model="gemini-image",
    prompt="A majestic eagle soaring over snow-capped mountains",
    n=1,
    size="1024x1024"
)

print(response.data[0].url)
```

</TabItem>

<TabItem value="litellm-sdk" label="LiteLLM SDK">

```python showLineNumbers title="Google AI Studio Image Generation via Proxy - LiteLLM SDK"
import litellm

# Configure LiteLLM to use your proxy
response = litellm.image_generation(
    model="litellm_proxy/gemini-image",
    prompt="A serene Japanese garden with cherry blossoms",
    api_base="http://localhost:4000",
    api_key="sk-<your-litellm-api-key>"
)

print(response.data[0].url)
```

</TabItem>

<TabItem value="curl" label="cURL">

```bash showLineNumbers title="Google AI Studio Image Generation via Proxy - cURL"
curl --location 'http://localhost:4000/v1/images/generations' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--data '{
    "model": "gemini-image",
    "prompt": "A cozy coffee shop interior with warm lighting",
    "n": 1,
    "size": "1024x1024"
}'
```

</TabItem>
</Tabs>

## Gemini 圖像模型 {#gemini-image-models}

Gemini 圖像模型（例如 `gemini-3.1-flash-image-preview`、`gemini-3-pro-image-preview`）使用 `generateContent` API，並回傳 base64 圖像。它們也支援 `/v1/images/generations` 上的**Google Search grounding**。

```python showLineNumbers title="Gemini image generation with Google Search"
import litellm
import os

os.environ["GEMINI_API_KEY"] = "your-api-key-here"

response = litellm.image_generation(
    model="gemini/gemini-3.1-flash-image-preview",
    prompt="Generate an image of the latest iPhone design",
    web_search_options={},
)

print(response.data[0].b64_json)
```

```bash showLineNumbers title="Proxy request with web_search_options"
curl --location 'http://localhost:4000/v1/images/generations' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--data '{
    "model": "gemini-3.1-flash-image-preview",
    "prompt": "Generate an image of the latest iPhone design",
    "web_search_options": {}
}'
```

您也可以傳遞 `tools=[{"type": "web_search"}]` 或原生的 `tools=[{"googleSearch": {}}]`。

### 傳遞 imageConfig {#passing-imageconfig}

Gemini 圖像模型接受完整的 `imageConfig` 物件。所有欄位都會直接對應到底層 `generateContent` 請求中 `generationConfig.imageConfig` 的對應欄位。

```python showLineNumbers title="imageConfig with all fields"
import litellm
import os

os.environ["GEMINI_API_KEY"] = "your-api-key-here"

response = litellm.image_generation(
    model="gemini/gemini-3.1-flash-image-preview",
    prompt="A nano banana on a desk",
    imageConfig={
        "aspectRatio": "16:9",
        "imageSize": "2K",
        "personGeneration": "DONT_ALLOW",
        "imageOutputOptions": {
            "mimeType": "image/jpeg",
            "compressionQuality": 85,
        },
    },
)

print(response.data[0].b64_json)
```

```bash showLineNumbers title="imageConfig via Proxy"
curl --location 'http://localhost:4000/v1/images/generations' \
--header 'Content-Type: application/json' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--data '{
    "model": "gemini-3.1-flash-image-preview",
    "prompt": "A nano banana on a desk",
    "imageConfig": {
        "aspectRatio": "16:9",
        "imageSize": "2K",
        "personGeneration": "DONT_ALLOW",
        "imageOutputOptions": {
            "mimeType": "image/jpeg",
            "compressionQuality": 85
        }
    }
}'
```

## 支援的參數 {#supported-parameters}

Google AI Studio 圖像生成支援以下與 OpenAI 相容的參數：

| 參數 | 類型 | 說明 | 預設值 | 範例 |
|-----------|------|-------------|---------|---------|
| `prompt` | string | 要生成之圖像的文字描述 | 必填 | `"A sunset over the ocean"` |
| `model` | string | 用於生成的模型 | 必填 | `"gemini/gemini-3.1-flash-image"` |
| `n` | integer | 要生成的圖像數量（1-4） | `1` | `2` |
| `size` | string | 圖像尺寸 | `"1024x1024"` | `"512x512"`、`"1024x1024"` |
| `web_search_options` | object | 啟用 Google Search grounding | - | `{}` |
| `tools` | array | 傳遞 `{"type": "web_search"}` 或 `{"googleSearch": {}}` | - | `[{"type": "web_search"}]` |
| `imageConfig` | object | 完整的 [ImageConfig](https://cloud.google.com/vertex-ai/docs/reference/rpc/google.cloud.aiplatform.v1#imageconfig) 物件。欄位：`aspectRatio`、`imageSize`、`personGeneration`、`imageOutputOptions` | - | `{"aspectRatio": "16:9", "imageSize": "2K"}` |

對於接受 `imageSize` 的模型，LiteLLM 會將 `size` 轉換為最接近的 `aspectRatio` 與一個 `imageSize` 層級（`1K`、`2K`、`4K` 或 `8K`），因此 `2048x2048` 會以 `2K` 送出。超過模型最大層級的 `size` 會照原樣送出：最高只到 `4K` 的模型上的 `8192x8192` 會以 `8K` 送出，而 Google 會回應 400，列出該模型接受的尺寸。設定 `drop_params: true` 可讓 LiteLLM 改將尺寸上限設為模型的最大層級。相同規則適用於 `/v1/images/edits`。

1. 在 [Google AI Studio](https://aistudio.google.com/) 建立帳戶
2. 從 [API Keys 區段](https://aistudio.google.com/app/apikey) 產生 API 金鑰
3. 設定您的 `GEMINI_API_KEY` 環境變數
4. 開始使用 LiteLLM 生成圖像

## 其他資源 {#additional-resources}

- [Google AI Studio 文件](https://ai.google.dev/gemini-api/docs)
- [Gemini 圖片生成概覽](https://ai.google.dev/gemini-api/docs/image-generation)
- [LiteLLM 圖像生成指南](/docs/image_generation)
