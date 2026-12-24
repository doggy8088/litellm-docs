---
title: "使用 wandb 前綴的 CoreWeave Serverless Inference"
sidebar_label: "CoreWeave (wandb)"
description: "使用現有的 WANDB_API_KEY 搭配 CoreWeave Serverless Inference。列出可用模型，並以 wandb 前綴傳送聊天請求。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 使用 `wandb/` 前綴的 CoreWeave Serverless Inference {#coreweave-serverless-inference-with-the-wandb-prefix}

保留您現有的 `wandb/` 模型 ID 與 `WANDB_API_KEY`。若要使用新的 [CoreWeave Serverless Inference 整合](./coreweave.md)，請使用 `coreweave/` 與 `FORGE_API_KEY`。

## API 金鑰 {#api-key}

在 LiteLLM 執行環境中設定 `WANDB_API_KEY`。預設 API base 為 `https://api.inference.wandb.ai/v1`。

## 列出可用模型 {#list-available-models}

<SinceVersion v="1.116.0" />

使用以下呼叫向 CoreWeave 查詢[可用模型](https://docs.coreweave.com/products/inference/serverless/models)。LiteLLM 會快取結果，並在每個 ID 中包含 `wandb/` 前綴。

```python
from litellm import get_valid_models

models = get_valid_models(custom_llm_provider="wandb", check_provider_endpoint=True)
print(*models, sep="\n")
```

## 文字生成 {#text-generation}

```python
from litellm import completion

response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    messages=[
        {
            "role": "user",
            "content": "Name a planet in our solar system.",
        }
    ],
)
print(response)
```

## 串流 {#streaming}

```python
from litellm import completion

response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    messages=[
        {
            "role": "user",
            "content": "Name a planet in our solar system.",
        }
    ],
    stream=True,
)

for chunk in response:
    print(chunk)
```

## LiteLLM Proxy {#litellm-proxy}

若要使用[即時模型探索](./coreweave.md#discover-models-through-the-proxy)，請在兩個模型欄位都使用 `wandb/*`，並以 `os.environ/WANDB_API_KEY` 作為金鑰。若要提供單一模型，請設定別名。

1. 儲存 proxy 設定。

  ```yaml
  model_list:
    - model_name: my-model
      litellm_params:
        model: wandb/Qwen/Qwen4-35B-A3B
        api_key: os.environ/WANDB_API_KEY
  ```
2. 啟動 proxy。
  ```bash
  litellm --config config.yaml --host 127.0.0.1
  ```

3. 將 `LITELLM_API_KEY` 設定為您的 proxy 金鑰並傳送請求。

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import os
  import openai
  client = openai.OpenAI(
      api_key=os.environ["LITELLM_API_KEY"],
      base_url="http://127.0.0.1:4000/v1"
  )

  response = client.chat.completions.create(
      model="my-model",
      messages = [
          {
              "role": "user",
              "content": "Name a planet in our solar system."
          }
      ],
  )

  print(response)
  ```
  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://127.0.0.1:4000/v1/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "my-model",
      "messages": [
          {
          "role": "user",
          "content": "Name a planet in our solar system."
          }
      ]
  }'
  ```
  </TabItem>

  </Tabs>

## 支援的參數 {#supported-parameters}

參數支援取決於您選擇的 CoreWeave 模型。

### 聊天完成參數 {#chat-completion-parameters}

| 參數 | 類型 | 說明 |
| --------- | ---- | ----------- |
| frequency_penalty | number | 根據文字中出現的頻率來懲罰新 token |
| function_call | string/object | 控制模型如何呼叫函式 |
| functions | array | 模型可能會產生 JSON 輸入的函式清單 |
| logit_bias | map | 修改指定 token 的可能性 |
| max_tokens | integer | 要生成的最大 token 數 |
| n | integer | 要生成的完成數量 |
| presence_penalty | number | 根據 token 到目前為止是否出現在文字中來懲罰它們 |
| response_format | object | 回應格式，例如 `{"type": "json"}` |
| seed | integer | 用於決定性結果的取樣種子 |
| stop | string/array | API 將停止生成 token 的序列 |
| stream | boolean | 是否串流回應 |
| temperature | number | 控制隨機性（0-2） |
| top_p | number | 控制 nucleus sampling |

## 錯誤處理 {#error-handling}

CoreWeave 會透過 LiteLLM 回傳以下錯誤。

| Error Code | Message | Cause | Solution |
| ---------- | ------- | ----- | -------- |
| 401 | 驗證失敗 | 您的驗證憑證不正確，或您的 W&B 專案 entity 和/或名稱不正確。 | 請確保您使用的是正確的 API 金鑰，且您的 W&B 專案名稱與 entity 正確。 |
| 403 | 不支援的國家、地區或領土 | 從不支援的位置存取 API。 | 請參閱[地理限制](https://docs.wandb.ai/guides/inference/usage-limits/#geographic-restrictions) |
| 429 | 已達請求的並行限制 | 同時請求過多。 | 減少並行請求數量或提高限制。更多資訊請參閱[使用資訊與限制](https://docs.wandb.ai/guides/inference/usage-limits/)。 |
| 429 | 您已超出目前配額，請檢查您的方案與帳單詳細資料 | 點數不足或已達每月支出上限。 | 取得更多點數或提高限制。更多資訊請參閱[使用資訊與限制](https://docs.wandb.ai/guides/inference/usage-limits/)。 |
| 429 | 不支援個人帳戶 | 切換至非個人帳戶。  | 請依照[下方指示](#error-429-personal-entities-unsupported)進行變通處理。 |
| 500 | 伺服器在處理您的請求時發生錯誤 | 內部伺服器錯誤。 | 稍候後重試，若問題持續請聯絡支援。 |
| 503 | 引擎目前負載過高，請稍後再試 | 伺服器正面臨高流量。 | 稍後再重試您的請求。 |

### 錯誤 429：不支援個人 entity {#error-429-personal-entities-unsupported}

如果您的 W&B 金鑰屬於個人帳戶，請為推論選擇一個團隊專案。

將 `openai-project` 標頭設定為您的團隊與專案。

```python
response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    extra_headers={"openai-project": "team_name/project_name"},
    # ...
)
```

更多資訊請參閱[不支援個人 entity](https://docs.wandb.ai/guides/inference/usage-limits/#personal-entities-unsupported)。

您可在此找到更多使用 LiteLLM 自訂標頭的方法 - https://docs.litellm.ai/docs/proxy/request_headers.
