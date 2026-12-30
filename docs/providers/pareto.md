---
title: Pareto Inference
description: 透過 LiteLLM 以 Python SDK 或閘道在 Pareto Inference 上呼叫 GLM 5.3 Flash 與 DeepSeek V4.1 Flash。設定您的 API 金鑰、模型名稱與選用的 API 基礎位址。
---

# Pareto Inference {#pareto-inference}

[Pareto Inference](https://paretoinference.com) 在與 OpenAI 相容的 API 上提供開放模型。使用 `pareto/` 前綴加上 Pareto API 的模型 id。

`pareto` 提供者自 <SinceVersion v="1.117.0" /> 起可運作。

## 總覽 {#overview}

| 屬性 | 詳情 |
|----------|---------|
| 提供者前綴 | `pareto/` |
| API 金鑰環境變數 | `PARETO_API_KEY` |
| 預設 API 基礎位址 | `https://api.paretoinference.com/v1` |
| 選用的 API 基礎位址覆寫 | `PARETO_API_BASE` 或 `api_base` 參數 |
| 上游端點 | `/chat/completions`、`/responses`、`/messages` |
| 提供者文件 | [Pareto Inference 文件](https://docs.paretoinference.com) |

:::info 預設串流

Pareto 預設提供串流請求。非串流請求會回傳 400 錯誤，錯誤碼為 `streaming_only`，直到 Pareto 為您的帳號開啟非串流請求為止，該開啟作業依申請辦理。LiteLLM 健康檢查與 Admin UI 測試呼叫傳送的都是非串流請求，因此若您使用其中任一項，請申請 Pareto 開啟。

:::

## 設定 {#setup}

在 [Pareto 儀表板](https://paretoinference.com/dashboard)建立 API 金鑰，並在啟動 SDK 或 proxy 前匯出：

```bash
export PARETO_API_KEY="your-pareto-api-key"
```

LiteLLM 在把模型值傳送給 Pareto 前會移除 `pareto/` 前綴，因此 `pareto/z-ai/glm-5.3-flash` 抵達 Pareto 時為 `z-ai/glm-5.3-flash`。

## 模型 {#models}

| 模型 | 備註 |
|-------|-------|
| `pareto/z-ai/glm-5.3-flash` | GLM 5.3 Flash |
| `pareto/deepseek/deepseek-v4.1-flash` | DeepSeek V4.1 Flash，10 月檢查點 |
| `pareto/deepseek/deepseek-v4.1-flash-1214` | DeepSeek V4.1 Flash，12 月檢查點，接受圖片 |

目前價格請見 [Pareto 定價頁面](https://docs.paretoinference.com/pricing)。DeepSeek V4.1 Flash 在離峰時段以尖峰費率的一半計費。尖峰時段為週一至週五 01:00 至 04:00 與 06:00 至 10:00 UTC，其餘時段皆為離峰。LiteLLM 在記錄支出時套用對應費率。

## LiteLLM Python SDK {#litellm-python-sdk}

```python
from litellm import completion

response = completion(
    model="pareto/z-ai/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=512,
    stream=True,
    stream_options={"include_usage": True},
)

for chunk in response:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
```

每個模型都會先推理再回答，而推理權杖計入 `max_tokens`。請為兩者留足空間，否則回應可能在出現任何可見文字前就結束。

## LiteLLM 閘道 {#litellm-gateway}

將此設定儲存為 `config.yaml`：

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: pareto/z-ai/glm-5.3-flash
      api_key: os.environ/PARETO_API_KEY
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: pareto/deepseek/deepseek-v4.1-flash
      api_key: os.environ/PARETO_API_KEY
```

在環境中匯出 API 金鑰後啟動 proxy：

```bash
litellm --config config.yaml
```

使用設定的模型別名傳送串流請求：

```bash
curl -N http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3-flash",
    "stream": true,
    "max_tokens": 512,
    "messages": [{"role": "user", "content": "Say hello in five words"}]
  }'
```

proxy 串流傳送 OpenAI 格式的區塊，並以 `data: [DONE]` 結束。

若您的 proxy 需要驗證，也請傳送 `Authorization: Bearer <your-litellm-key>`。這是您的 LiteLLM 金鑰，不是 Pareto API 金鑰。

LiteLLM 會把 Pareto 模型的串流 [Anthropic Messages](/docs/anthropic_unified) 與 [Responses API](/docs/response_api) 請求傳送到 Pareto 自己的 `/messages` 與 `/responses` 端點，因此 Claude Code 與 Codex 能取回思考區塊，以及 Pareto 預期在下一輪收到的簽章。

Pareto Inference 也列在 Admin UI 中，位於 Models 之下，再選 Add Model。

## Pareto 拒絕的值 {#values-pareto-rejects}

LiteLLM 在呼叫 Pareto 前，會以 400 錯誤回應這些值。Pareto 拒絕其中全部，唯獨 Responses 上的 `store` 例外：它會忽略該值且不保留任何內容，因此 LiteLLM 在該處也拒絕 `store: true`，以免用戶端誤以為回應已儲存：

| 參數 | API | 接受的值 |
|-----------|-----|----------------|
| `n` | Chat completions | `1` |
| `store` | Chat completions 與 Responses | `false` |
| `background` | Responses | `false` |
| `previous_response_id` | Responses | 無 |
| `prompt` | Responses | 無 |

若要改為丟棄這些值，請在 `config.yaml` 中設定 `drop_params`：

```yaml
litellm_settings:
  drop_params: true
```

有了該設定，帶 `"n": 2` 的聊天請求會回傳一個選項，而非 400 錯誤。

Pareto 不儲存回應，因此每個 Responses API 請求都請在 `input` 中傳送完整對話，而非使用 `previous_response_id`。Codex 已經這樣做。
