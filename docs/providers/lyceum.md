---
title: "使用 LiteLLM 搭配 Lyceum API：Python SDK 與閘道"
sidebar_label: "Lyceum"
description: "透過 LiteLLM，使用 Python SDK 或閘道呼叫 Lyceum 的無伺服器開放模型。設定您的 API 金鑰、模型名稱與選用的 API 基礎位址。"
---

# Lyceum {#lyceum}

<SinceVersion v="1.114.0" />

[Lyceum](https://lyceum.technology) 是歐洲 GPU 雲端服務，透過與 OpenAI 相容的 API 提供開放模型的無伺服器推論。請使用 `lyceum/` 前綴，搭配 Lyceum 模型清單中的模型 ID。

提供者支援已在 [PR #55796](https://github.com/BerriAI/litellm/pull/55796) 中加入。請使用包含此支援的版本或建置。

## 概覽 {#overview}

| 屬性 | 詳細內容 |
|----------|---------|
| 提供者前綴 | `lyceum/` |
| API 金鑰環境變數 | `LYCEUM_API_KEY` |
| 預設 API 基礎位址 | `https://api.lyceum.technology/openai/v1` |
| 選用的 API 基礎位址覆寫 | `LYCEUM_API_BASE` 或 `api_base` 參數 |
| 上游端點 | `/chat/completions`、`/embeddings` |
| 提供者文件 | [Lyceum 無伺服器推論](https://docs.lyceum.technology/docs/inference/serverless) |

## 設定 {#setup}

請在 [Lyceum 儀表板](https://dashboard.lyceum.technology)建立 API 金鑰，並在啟動 SDK 或代理程式之前匯出它：

```bash
export LYCEUM_API_KEY="your-lyceum-api-key"
```

Lyceum 模型 ID 會保留其廠商前綴，因此 LiteLLM 模型名稱會有兩個斜線，例如 `lyceum/z-ai/glm-5.3`。LiteLLM 會移除 `lyceum/` 前綴，並將 `z-ai/glm-5.3` 傳送給 Lyceum。`GET https://api.lyceum.technology/openai/v1/models` 會列出您的金鑰可使用的 ID。

## LiteLLM 中附有價格的模型 {#models-with-prices-in-litellm}

| LiteLLM 模型名稱 | 上下文 | 備註 |
|---|---|---|
| `lyceum/z-ai/glm-5.3` | 1M | |
| `lyceum/z-ai/glm-5.3-flash` | 1M | 支援圖片與影片輸入 |
| `lyceum/moonshotai/kimi-k3.1-pro` | 1M | 支援圖片輸入 |
| `lyceum/moonshotai/kimi-k2.7-code` | 256K | 支援圖片輸入 |
| `lyceum/deepseek/deepseek-v4.1-flash-1017` | 1M | 支援圖片輸入，亦可呼叫為 `lyceum/deepseek/deepseek-v4.1-flash` |
| `lyceum/deepseek/deepseek-v4-flash-0731` | 1M | |
| `lyceum/minimax/minimax-m3.1-flash` | 1M | 支援圖片與影片輸入 |
| `lyceum/qwen/qwen3.8-27b` | 256K | 支援圖片與影片輸入 |
| `lyceum/qwen/qwen3.8-2.4t-a95b` | 256K | |
| `lyceum/qwen/qwen3-embedding-8b` | 32K | 嵌入 |

所有聊天模型皆支援工具呼叫與推理。`z-ai/glm-5.3-instant`、`z-ai/glm-5.3-flash-instant` 與 `qwen/qwen3.8-27b-instant` 是關閉推理的相同模型，價格相同。

Lyceum 也接受 `z-ai/glm-5.1` 等別名 ID。別名在 LiteLLM 中沒有自己的價格，因此 LiteLLM 會依 Lyceum 在回應中指明的模型價格計費。

## LiteLLM Python SDK {#litellm-python-sdk}

```python
from litellm import completion

response = completion(
    model="lyceum/z-ai/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

如需串流，請傳入 `stream=True` 並逐一處理回應區塊：

```python
from litellm import completion

response = completion(
    model="lyceum/z-ai/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

推理功能在大多數模型上預設為開啟，且推理權杖會計入 `max_tokens`，因此請為兩者預留空間。LiteLLM 會依您的設定將 `reasoning_effort` 傳送給 Lyceum。請傳入 `reasoning_effort="none"`，在模型允許的情況下關閉推理，或使用 `-instant` 模型名稱。

### 嵌入 {#embeddings}

```python
from litellm import embedding

response = embedding(
    model="lyceum/qwen/qwen3-embedding-8b",
    input=["Lyceum runs open models in Europe"],
)

print(len(response.data[0]["embedding"]))
```

## LiteLLM 閘道 {#litellm-gateway}

請將此設定儲存為 `config.yaml`：

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: lyceum/z-ai/glm-5.3-flash
      api_key: os.environ/LYCEUM_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

請在代理程式的環境中匯出 `LYCEUM_API_KEY` 與 `LITELLM_MASTER_KEY` 後啟動代理程式：

```bash
litellm --config config.yaml
```

請將 `LITELLM_API_KEY` 設定為主金鑰或代理程式核發的虛擬金鑰，然後使用已設定的模型別名傳送請求。這是您的 LiteLLM 金鑰，不是您的 Lyceum API 金鑰。

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

LiteLLM 也會透過其轉換層，接受針對 Lyceum 模型的 [Anthropic Messages](/docs/anthropic_unified) 與 [Responses API](/docs/response_api) 請求。這些請求會使用 Lyceum 的聊天完成端點，而非 Lyceum 原生的 Messages 或 Responses 端點。

帶有 `previous_response_id` 的 `/v1/responses` 請求，僅適用於具備資料庫、且在 `general_settings` 下設定 `store_prompts_in_spend_logs: true` 的代理程式，因為 LiteLLM 會從其花費記錄重建對話。請參閱[工作階段管理](/docs/response_api#session-management)。若無此設定，或使用 Python SDK，請改為在 `input` 中傳送先前的對話回合。
