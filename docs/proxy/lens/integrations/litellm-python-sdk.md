---
title: "LiteLLM Python SDK"
description: "將 LiteLLM Python SDK 呼叫傳送至 Lens，並把多步驟管線歸入同一個具名代理程式執行。"
slug: "/proxy/lens/integrations/litellm-python-sdk"
---

# LiteLLM Python SDK {#litellm-python-sdk}

<SinceVersion v="1.113.0" />

`lens` 回呼與 `trace_agent` 隨已發佈的 LiteLLM 套件提供。若要追蹤使用較舊 LiteLLM 的應用程式，請依照 [OpenTelemetry 指南](../imported/integrations/opentelemetry.md)。

請檢查代理程式追蹤 API 並安裝匯出器：

```sh
python -c "from litellm import trace_agent"
python -m pip install opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
```

請設定目的地與其金鑰。回呼在兩種設定中都會以 Bearer authentication，透過 HTTP 將 OTLP 傳送至 `/v1/traces`。

| 目的地 | `LENS_URL` | `LENS_TRACING_KEY` |
| --- | --- | --- |
| 獨立 Lens | Lens 基礎 URL，例如 `http://localhost:4318` | [專用的 Lens 追蹤金鑰](../first-trace.md#connect-your-agent) |
| 連接至 Lens 的 LiteLLM 閘道 | 閘道基礎 URL，例如 `http://localhost:4000` | 該閘道的 LiteLLM 虛擬金鑰 |

請保留任何路徑前綴，但去掉 `/v1/traces` 後綴。例如獨立 Lens：

```sh
export LENS_URL="http://localhost:4318"
export LENS_TRACING_KEY="YOUR_LENS_TRACING_KEY"
```

追蹤設定不會改變模型呼叫的去向。此範例直接呼叫 OpenAI，並使用 `OPENAI_API_KEY`。

```python
import litellm

litellm.callbacks = ["lens"]

with litellm.trace_agent("support_triage"):
    category = litellm.completion(
        model="gpt-4.1-mini",
        messages=[{"role": "user", "content": "Classify this ticket: I can't reset my password."}],
    ).choices[0].message.content
    litellm.completion(
        model="gpt-4.1-mini",
        messages=[{"role": "user", "content": f"Suggest a next step for this ticket category: {category}"}],
    )
```

在 Lens 中開啟 **Agents** 並選取 **support_triage**。該區塊的每次執行會顯示為一次執行，包含兩次模型呼叫。區塊外的呼叫仍會出現在 **Traces** 中，但沒有具名代理程式執行。在非同步程式碼中，請使用 `async with litellm.trace_agent(...)` 搭配 `await litellm.acompletion(...)`。
