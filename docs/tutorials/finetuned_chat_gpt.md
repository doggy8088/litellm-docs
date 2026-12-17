# 使用微調的 gpt-3.5-turbo {#using-fine-tuned-gpt-35-turbo}
LiteLLM 讓您能夠搭配您的微調 gpt-3.5-turbo 模型來呼叫 `completion`
OpenAI 已於 2026 年 10 月 23 日前關閉所有 `gpt-3.5-turbo` 模型（包括微調模型），因此下方範例已無法執行。以 OpenAI 仍在提供服務的基礎模型微調而成的模型，在該基礎模型本身被關閉之前，仍會以其 `ft:` 名稱繼續運作。OpenAI 已於 2026 年 12 月 15 日停止接受新的微調工作（[OpenAI 淘汰公告](https://developers.openai.com/api/docs/deprecations)）。

當您建立好微調模型後，就可以使用 `litellm.completion()` 來呼叫它

## 用法 {#usage}
```python
import os
from litellm import completion

# LiteLLM reads from your .env
os.environ["OPENAI_API_KEY"] = "your-api-key"

response = completion(
  model="ft:gpt-3.5-turbo:my-org:custom_suffix:id",
  messages=[
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "Hello!"}
  ]
)

print(response.choices[0].message)
```

## 用法 - 設定 OpenAI Organization ID {#usage---setting-openai-organization-id}
LiteLLM 讓您在呼叫 OpenAI LLM 時，可以指定您的 OpenAI Organization。更多詳細資訊請參閱： 
[設定 Organization ID](https://docs.litellm.ai/docs/providers/openai#setting-organization-id-for-completion-calls)
這可以透過以下其中一種方式設定：
- 環境變數 `OPENAI_ORGANIZATION`
- 傳遞給 `litellm.completion(model=model, organization="your-organization-id")` 的參數
- 設為 `litellm.organization="your-organization-id"`
```python
import os
from litellm import completion

# LiteLLM reads from your .env
os.environ["OPENAI_API_KEY"] = "your-api-key"
os.environ["OPENAI_ORGANIZATION"] = "your-org-id" # Optional

response = completion(
  model="ft:gpt-3.5-turbo:my-org:custom_suffix:id",
  messages=[
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "Hello!"}
  ]
)

print(response.choices[0].message)
```
