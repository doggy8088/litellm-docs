---
sidebar_label: "微調模型"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';


# 呼叫微調模型 {#calling-finetuned-models}

## OpenAI {#openai}

OpenAI 將於 2027 年 1 月 14 日關閉這些基礎模型，每個 fine-tuned model 都會隨其基礎模型一同停止運作（[OpenAI 棄用說明](https://developers.openai.com/api/docs/deprecations)）。

| 模型名稱                | 函式呼叫                                                          |
|---------------------------|-----------------------------------------------------------------|
| fine tuned `gpt-4.1-2025-04-14` | `response = completion(model="ft:gpt-4.1-2025-04-14", messages=messages)` |
| fine tuned `gpt-4.1-mini-2025-04-14` | `response = completion(model="ft:gpt-4.1-mini-2025-04-14", messages=messages)` |
| fine tuned `gpt-4o-2024-08-06` | `response = completion(model="ft:gpt-4o-2024-08-06", messages=messages)` |
| fine tuned `gpt-4o-mini-2024-07-18` | `response = completion(model="ft:gpt-4o-mini-2024-07-18", messages=messages)` |

## Vertex AI {#vertex-ai}

Vertex 上的微調模型具有數字型的 model/endpoint id。 

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion
import os

## set ENV variables
os.environ["VERTEXAI_PROJECT"] = "hardy-device-38811"
os.environ["VERTEXAI_LOCATION"] = "us-central1"

response = completion(
  model="vertex_ai/<your-finetuned-model>",  # e.g. vertex_ai/4965075652664360960
  messages=[{ "content": "Hello, how are you?","role": "user"}],
  base_model="vertex_ai/{{gemini_pro}}" # the base model - used for routing
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. 將 Vertex 憑證加入您的環境變數 

```bash
!gcloud auth application-default login
```

2. 設定 config.yaml 

```yaml
- model_name: finetuned-gemini
  litellm_params:
    model: vertex_ai/<ENDPOINT_ID>
    vertex_project: <PROJECT_ID>
    vertex_location: <LOCATION>
  model_info:
    base_model: vertex_ai/{{gemini_pro}} # IMPORTANT
```

3. 測試它！ 

```bash
curl --location 'https://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: <LITELLM_KEY>' \
--data '{"model": "finetuned-gemini" ,"messages":[{"role": "user", "content":[{"type": "text", "text": "hi"}]}]}'
```

</TabItem>
</Tabs>
