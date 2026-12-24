---
title: "透過 LiteLLM 使用 Oathbreaker API：Python SDK 與 Gateway"
sidebar_label: "Oathbreaker"
description: "透過 LiteLLM Python SDK 或 AI Gateway，呼叫 Oathbreaker 的 abliterated GLM-5.3、DeepSeek V4.1 Flash、Kimi K3.1 Pro 和 Qwen4 35B-A3B 模型，支援串流和工具呼叫。"
---

# Oathbreaker {#oathbreaker}

<SinceVersion v="1.117.0" />

透過 LiteLLM 使用 [Oathbreaker AI](https://oathbreaker.ai)，並使用 `oathbreaker/` 模型前綴。LiteLLM 會讀取 `OATHBREAKER_API_KEY`，並將 Chat Completions、Responses 和 Anthropic Messages 請求傳送到 `https://oathbreaker.ai/v1`。

Oathbreaker 提供 Z.ai GLM-5.3、GLM-5.3 Flash、DeepSeek V4.1 Flash（1214 和 Fast 1017）、Moonshot AI Kimi K3.1 Pro 和 Qwen4-35B-A3B 的 abliterated 變體。它提供閘道和帳戶體驗。如需模型來源，請參閱 [GLM-5.3](https://oathbreaker.ai/models/glm-5-3-abliterated)、[Flash](https://oathbreaker.ai/models/glm-5-3-flash-abliterated)、[DeepSeek 1214](https://oathbreaker.ai/models/deepseek-v4-1-flash-1214-abliterated)、[DeepSeek](https://oathbreaker.ai/models/deepseek-v4-1-flash-abliterated)、[Kimi](https://oathbreaker.ai/models/kimi-k3-1-pro-abliterated) 和 [Qwen4](https://oathbreaker.ai/models/qwen4-35b-a3b-abliterated) 的詳細資訊。

## 開始使用 {#get-started}

在您的 [Oathbreaker 帳戶](https://oathbreaker.ai)中建立 API 金鑰並加入預付額度。將金鑰設定在您的環境或密鑰管理員中。

```bash
export OATHBREAKER_API_KEY="YOUR_OATHBREAKER_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="oathbreaker/oathbreaker-glm-5.3",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
    timeout=650,
    num_retries=0,
)
print(response.choices[0].message.content)
```

成功的請求會回傳助理回覆和 token 使用量。您不需要設定 `api_base`。

## 模型與定價 {#models-and-pricing}

[提供者文件](https://oathbreaker.ai/docs)和[定價](https://oathbreaker.ai/pricing)公布了這些限制和每百萬 token 的美元價格，查核日期為 2026 年 12 月 21 日。上下文視窗是 `GET https://oathbreaker.ai/v1/models` 回報的 `context_length`，也是 LiteLLM 記錄的 `max_input_tokens`。

| 模型 ID | 上下文視窗 | 最大輸出 | 輸入 | 已快取輸入 | 輸出 |
| --- | ---: | ---: | ---: | ---: | ---: |
| `oathbreaker-glm-5.3` | 1,048,576 | 32,768 | $3.00 | $0.30 | $4.00 |
| `oathbreaker-glm-5.3-flash` | 1,048,576 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash-1214` | 524,288 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash` | 524,288 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash-fast` | 524,288 | 32,768 | $0.50 | $0.05 | $1.50 |
| `oathbreaker-kimi-k3.1-pro` | 524,288 | 24,576 | $4.50 | $0.45 | $7.00 |
| `oathbreaker-qwen4-35b-a3b` | 524,288 | 24,576 | $0.16 | $0.02 | $0.48 |

在 SDK 或閘道設定中，將模型 ID 與 `oathbreaker/` 前綴一起使用，例如 `oathbreaker/oathbreaker-deepseek-v4.1-flash-1214`。全部七個模型都使用相同的 API 金鑰和 base URL。`oathbreaker-deepseek-v4.1-flash-1214` 固定在 2026 年 12 月的 1214 checkpoint（`oathbreaker-deepseek-v4.1-flash` 在其主要路由上也提供 1214，而 DeepSeek V4.1 Flash Fast 仍停留在 1017 checkpoint）。Qwen4 35B-A3B 是價格最低的模型，適合背景和大量代理程式工作。當請求未設定輸出預算時，Kimi K3.1 Pro 和 Qwen4 35B-A3B 使用 8,192 個輸出 token。

對於 DeepSeek、Kimi 和 Qwen4 模型，提供者會以較大的預算接受請求，該預算還涵蓋 framing 和要求的輸出（模型清單中的 `context_window`）：每個模型都是 1,048,576 個估計 token。每個模型的請求內文最多為 6 MiB。

輸入、安全餘裕和要求的輸出共用上下文預算。推理 token 會計入輸出。除了 `oathbreaker-glm-5.3` 之外，所有模型都接受內嵌的 base64 data-URL 圖片輸入（PNG、JPEG、WebP 或 GIF，每個請求最多 64 張圖片和 4 MiB 的 base64 資料；遠端圖片 URL 會被拒絕）。`oathbreaker-glm-5.3` 只接受文字。不支援音訊和嵌入。

## Gateway 設定 {#gateway-setup}

安裝 `litellm[proxy]`。在閘道程序上設定 `OATHBREAKER_API_KEY`，並將 `LITELLM_MASTER_KEY` 設為供閘道用戶端使用的強金鑰。將以下內容儲存為 `config.yaml`。

```yaml
model_list:
  - model_name: oathbreaker-chat
    litellm_params:
      model: oathbreaker/oathbreaker-glm-5.3
      api_key: os.environ/OATHBREAKER_API_KEY
      max_tokens: 512
      reasoning_effort: low
      timeout: 650
      max_retries: 0

router_settings:
  num_retries: 0

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
litellm --config config.yaml --port 4000
```

在第二個已設定 `LITELLM_MASTER_KEY` 的終端機中，傳送請求。

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "oathbreaker-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "max_tokens": 512,
    "reasoning_effort": "low"
  }'
```

預期會收到 HTTP 200，助理訊息位於 `choices[0].message.content`，token 計數位於 `usage`。

## 串流與快取計費 {#streaming-and-cache-accounting}

```python
from litellm import completion

stream = completion(
    model="oathbreaker/oathbreaker-glm-5.3",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
    stream=True,
    stream_options={"include_usage": True},
    timeout=650,
    num_retries=0,
)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
    if getattr(chunk, "usage", None):
        print(chunk.usage)
```

服務會在串流中包含最終使用量。LiteLLM 會根據 `usage.prompt_tokens_details.cached_tokens` 計算已快取輸入的成本。已快取 token 是提示 token 的子集，因此不會再以一般輸入費率收費。重複的提示不保證會命中快取。

## 工具與推理 {#tools-and-reasoning}

Chat Completions 支援 `tools`、`tool_choice` 和 `parallel_tool_calls`。您的應用程式負責驗證引數並執行工具。為每個要求的呼叫回傳工具結果，並在有 `reasoning_content` 時保留助理的該欄位。請參閱 [function calling](../completion/function_call.md)。

使用 `reasoning_effort="low"`、`"high"` 或 `"max"`。當請求省略它時，GLM-5.3 和 Kimi K3.1 Pro 在沒有工具時使用 `high`，在代理程式請求（tools、`tool_choice` 或工具結果）時使用 `low`，其他模型則使用各自的預設值。`max_tokens` 和 `max_completion_tokens` 都可接受，但每個請求只能使用其中一個。推理和最終文字共用該輸出預算。

端點接受用於 JSON 物件和結構描述的 `response_format`，但不保證嚴格執行結構描述。請在您的應用程式中驗證回傳的資料。LiteLLM 將這些模型標記為接受 `json_schema` 回應格式。

## 端點支援與重試 {#endpoint-support-and-retries}

LiteLLM 會將 `/v1/chat/completions`、`/v1/responses` 和 `/v1/messages` 請求傳送到 Oathbreaker 同名的自有端點，因此 Claude Code 和 Codex 無需格式轉換即可連到它。帶有 Oathbreaker 拒絕欄位的 Chat Completions 請求，例如 `stop` 或 `prompt_cache_key`，會回傳 400，除非已開啟 `drop_params`。

請求有十分鐘的上游期限。用戶端逾時並不證明生成已停止。在重複逾時的請求之前，請先檢查帳戶使用量和保留的額度。範例會停用自動重試。

若出現 `401`，請檢查 API 金鑰。若出現額度不足的錯誤，請檢查您的預付餘額。若出現 `429`，請遵循提供者的重試指引。透過 `GET https://oathbreaker.ai/v1/models` 確認模型別名（不需要金鑰）。
