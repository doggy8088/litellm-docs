---
title: 透過 LiteLLM 使用 CoreWeave Serverless Inference
sidebar_label: CoreWeave
description: 使用 Forge API 金鑰，透過 LiteLLM Python SDK 或 proxy，將 chat completions 傳送到 CoreWeave Serverless Inference。
---

# CoreWeave Serverless Inference {#coreweave-serverless-inference}

<SinceVersion v="1.116.0" />

在 [CoreWeave Forge 設定](https://forge.coreweave.com/settings)中建立 API 金鑰，並設定 `FORGE_API_KEY` 環境變數。LiteLLM 預設使用 `https://api.inference.wandb.ai/v1`。

在 [CoreWeave 模型 ID](https://docs.coreweave.com/products/inference/serverless/models) 前加上 `coreweave/`。以 Qwen 4 為例，設定 `model="coreweave/Qwen/Qwen4-35B-A3B"`。LiteLLM 會將 `Qwen/Qwen4-35B-A3B` 傳送到 CoreWeave。

## 列出可用模型 {#list-available-models}

設定 `check_provider_endpoint=True` 以查詢 [CoreWeave 的 models 端點](https://docs.coreweave.com/products/inference/serverless/api-reference)。LiteLLM 會快取結果。若不使用這個選項，LiteLLM 會使用其內建目錄。

```python
from litellm import get_valid_models

models = get_valid_models(custom_llm_provider="coreweave", check_provider_endpoint=True)
print(*models, sep="\n")
```

每個 ID 都包含 `coreweave/` 前綴。直接將它傳入 `completion` 即可。

## Python SDK {#python-sdk}

```python
from litellm import completion

response = completion(
    model="coreweave/Qwen/Qwen4-35B-A3B",
    messages=[{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
)
print(response.choices[0].message.content)
```

SDK 會先使用明確傳入的 `api_key` 引數，其次是 `FORGE_API_KEY`，再來是 `COREWEAVE_API_KEY`。如果您使用 `WANDB_API_KEY`，請參閱[使用 `wandb/` 前綴的 CoreWeave](./wandb_inference.md)。

## LoRA 配接器 {#lora-adapters}

對於 [CoreWeave LoRA 配接器](https://docs.coreweave.com/products/inference/serverless/lora)，請在完整的 artifact URI 前加上 `coreweave/`。例如，設定 `model="coreweave/wandb-artifact:///team/project/adapter:v0"`，並將 `team/project/adapter:v0` 換成您的 artifact 路徑和版本。保留 `wandb-artifact:` 後面的三條斜線。

如果配接器支援工具呼叫，請比照基礎模型傳入 `tools` 和 `tool_choice`。即使配接器不在其模型清單中，LiteLLM 仍會轉送這兩者。

## LiteLLM Proxy {#litellm-proxy}

### 透過 proxy 探索模型 {#discover-models-through-the-proxy}

若要在 `GET /v1/models` 列出目前的目錄，請使用[萬用字元部署](../proxy/model_discovery.md)，並在該部署上設定 `check_provider_endpoint`。萬用字元也會將請求路由到新模型。如果您只想提供特定模型，請使用下方的個別別名。

```yaml
model_list:
  - model_name: coreweave/*
    litellm_params:
      model: coreweave/*
      api_key: os.environ/FORGE_API_KEY
      check_provider_endpoint: true
```

### 設定個別模型 {#configure-individual-models}

將以下內容儲存為 `config.yaml`。proxy 會從其環境讀取 Forge 金鑰。用戶端可以使用 `qwen4-35b-a3b` 或 `glm-5.3-flash` 作為模型名稱。

```yaml
model_list:
  - model_name: qwen4-35b-a3b
    litellm_params:
      model: coreweave/Qwen/Qwen4-35B-A3B
      api_key: os.environ/FORGE_API_KEY
  - model_name: glm-5.3-flash
    litellm_params:
      model: coreweave/zai-org/GLM-5.3-Flash
      api_key: os.environ/FORGE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

將 `LITELLM_MASTER_KEY` 設為另一個以 `sk-` 開頭的密鑰，然後啟動 proxy。

```bash
litellm --config config.yaml --host 127.0.0.1
```

在第二個終端機中，將 `LITELLM_API_KEY` 設為相同的 master key 以進行這個本機測試。使用模型別名從 proxy 串流回應。

```bash
curl -N http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen4-35b-a3b",
    "messages": [{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
    "stream": true
  }'
```

## 成本估算 {#cost-estimates}

對於已列出的模型，LiteLLM 會根據未快取的輸入、已快取的輸入和輸出 token 估算支出。若要查看費率，請在 [CoreWeave 目錄](https://trace.wandb.ai/inference/modelsdev/models)的 `coreweave.models` 底下，找到不含 `coreweave/` 前綴的模型 ID。`cost` 欄位 `input`、`cache_read` 和 `output` 的單位是每百萬 token 的美元金額。

對於未列出的配接器，請[在 proxy 上設定定價](../proxy/custom_pricing.md)以追蹤其成本。
