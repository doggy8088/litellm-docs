---
title: "透過 LiteLLM 使用 Bedrock 圖像生成"
sidebar_label: "AWS Bedrock - 圖像生成"
description: "透過 LiteLLM SDK 或 AI 閘道，在 AWS Bedrock 上以 Stability AI 生成圖像。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AWS Bedrock - 圖像生成 {#aws-bedrock---image-generation}

使用 Bedrock 搭配 Stability AI 模型進行圖像生成。範例使用 `us-west-2` 中的 Stable Image Core 1.0。AWS 將此模型列為[舊版](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle-legacy.html)，因此使用前請先確認您的帳戶具有存取權。

<SinceVersion v="1.115.0" /> LiteLLM 不再轉譯已退役的 Amazon Nova Canvas 模型的圖像生成或編輯請求。請將生成請求改用下方支援的模型，編輯請求改用支援的 Stability AI 編輯模型。

## 支援的模型 {#supported-models}

| 模型名稱 | 函式呼叫 | 成本追蹤 |
|-------------------------|---------------------------------------------|---------------|
| Stable Image Core 1.0 | `image_generation(model="bedrock/stability.stable-image-core-v1:1", prompt=prompt, aws_region_name="us-west-2")` | ✅ |

## 用法 {#usage}

<Tabs>
<TabItem value="sdk" label="SDK">

### 基本用法 {#basic-usage}

```python
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = "us-west-2"

response = image_generation(
    prompt="A cute baby sea otter",
    model="bedrock/stability.stable-image-core-v1:1",
)
print(f"response: {response}")
```

### 設定選用參數 {#set-optional-parameters}

```python
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = "us-west-2"

response = image_generation(
    prompt="A cute baby sea otter",
    model="bedrock/stability.stable-image-core-v1:1",
    aspect_ratio="16:9",
    seed=30,
)
print(f"response: {response}")
```

</TabItem>
<TabItem value="proxy" label="PROXY">

### 1. 設定 config.yaml {#1-setup-configyaml}

```yaml
model_list:
  - model_name: bedrock-image-generator
    litellm_params:
      model: bedrock/stability.stable-image-core-v1:1
      aws_region_name: "us-west-2"
      aws_access_key_id: my-id # OPTIONAL - all boto3 auth params supported
      aws_secret_access_key: my-key # OPTIONAL - all boto3 auth params supported
```

### 2. 啟動 proxy  {#2-start-proxy}

```bash
litellm --config /path/to/config.yaml
```

### 3. 測試它！  {#3-test-it}

**文字轉圖像：**

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/images/generations' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer $LITELLM_VIRTUAL_KEY' \
-d '{
    "model": "bedrock-image-generator",
    "prompt": "A cute baby sea otter"
}'
```

</TabItem>
</Tabs>

## 使用圖像生成的 Inference Profiles {#using-inference-profiles-with-image-generation}

對於帶有圖像生成功能的 AWS Bedrock Application Inference Profiles，請將 `model_id` 設定為您的 inference profile ARN。以下範例請使用 `us-west-2` 中 Stable Image Core 1.0 的設定檔：

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import image_generation

response = image_generation(
    model="bedrock/stability.stable-image-core-v1:1",
    model_id="<application-inference-profile-arn>",
    aws_region_name="us-west-2",
    prompt="A cute baby sea otter"
)
print(f"response: {response}")
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: bedrock-image-inference-profile
    litellm_params:
      model: bedrock/stability.stable-image-core-v1:1
      model_id: <application-inference-profile-arn>
      aws_region_name: "us-west-2"
```

</TabItem>
</Tabs>

## 驗證 {#authentication}

圖像生成支援所有標準 Bedrock 驗證方法。詳情請參閱 [Bedrock Authentication](./bedrock#boto3---authentication)。
