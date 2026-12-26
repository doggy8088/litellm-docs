---
title: "使用 LiteLLM AI 閘道的 OpenCode Console API"
sidebar_label: "OpenCode Console"
description: "透過 LiteLLM 使用 OpenCode Console 隨用隨付模型，具備單一 API 金鑰、自動 API 格式選擇與工作階段親和性。"
---

# OpenCode Console {#opencode-console}

<SinceVersion v="1.116.0" />

使用 `opencode/` 模型前綴，透過 LiteLLM 使用 OpenCode Console 的隨用隨付模型。Console 會依您的帳戶餘額為每個請求計費。對於預付的 Go 與 Go Plus 訂閱，請使用 [OpenCode Go](./opencode_go.md) 中所述的 `opencode_go/` 前綴。兩項服務接受相同的 API 金鑰。

## 連接您的帳戶 {#connect-your-account}

在 [OpenCode Console](https://opencode.ai/console) 中建立 API 金鑰，並在 Billing 下加入餘額。餘額為空時，Console 會回傳 402 錯誤。請在您執行 LiteLLM 的 shell 中設定金鑰，並讓它不進入原始碼控制。

```bash
export OPENCODE_API_KEY="your-opencode-api-key"
```

### Python SDK {#python-sdk}

```python
from litellm import completion

response = completion(
    model="opencode/qwen3.8-flash",
    messages=[{"role": "user", "content": "Say hello."}],
    litellm_session_id="my-conversation-1",
)

print(response.choices[0].message.content)
print(response.usage)
```

### LiteLLM 閘道 {#litellm-gateway}

```yaml keep-model-ids
model_list:
  - model_name: console-chat
    litellm_params:
      model: opencode/qwen3.8-flash
      api_key: os.environ/OPENCODE_API_KEY
  - model_name: console-embedding
    litellm_params:
      model: opencode/text-embedding-3-small
      api_key: os.environ/OPENCODE_API_KEY
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -H 'x-litellm-session-id: my-conversation-1' \
  -d '{"model":"console-chat","messages":[{"role":"user","content":"Say hello."}]}'
```

## API 格式與工作階段 {#api-formats-and-sessions}

LiteLLM 接受針對 Console 聊天模型的 Chat Completions、Responses 與 Anthropic Messages 請求。模型目錄決定上游格式，它可以與用戶端的格式不同。Console 也在 `/v1/embeddings` 上提供嵌入、在 `/v1/audio/speech` 上提供語音、在 `/v1/audio/transcriptions` 上提供轉錄，並在 `/v1/decisions` 上提供決策模型。

OpenCode 要求[每個對話使用一個穩定的工作階段 ID](https://opencode.ai/docs/console/gateways/)。LiteLLM 會將提供的 ID 以 `x-opencode-session` 轉發。對於 SDK 呼叫，請傳入 `litellm_session_id`。對於閘道呼叫，請傳送 `x-litellm-session-id`。用戶端明確提供的 `x-opencode-session` 標頭優先。未提供工作階段 ID 時，LiteLLM 不會自行編造一個。

## 模型與定價 {#models-and-pricing}

使用 [Console 模型清單](https://opencode.ai/v2/docs/console/models/)中的模型 ID，並加上 `opencode/` 前綴。LiteLLM 的目錄在可用時包含 Console 公布的費率，而 Console 仍是您帳戶實際收費的權威來源。模型費率與可用性可以獨立於 LiteLLM 版本而變更。

## 設定參照 {#configuration-reference}

| 設定 | 用途 |
| --- | --- |
| `api_key` | 請求或部署明確指定的 OpenCode API 金鑰。 |
| `OPENCODE_API_KEY` | 預設 OpenCode API 金鑰。 |
| `api_base` | 明確指定的上游基礎 URL 覆寫。通常省略此項。 |
| `OPENCODE_API_BASE` | `api_base` 不存在時 Console 的基礎 URL 覆寫。單一覆寫必須支援您所用模型的格式。 |

`OPENCODE_API_BASE` 只適用於 `opencode/` 模型。`opencode_go/` 模型讀取 `OPENCODE_GO_API_BASE`，因此設定 `OPENCODE_API_BASE` 不會移動 Go 呼叫。
