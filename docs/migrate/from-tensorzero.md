---
title: "從 TensorZero 遷移至 LiteLLM"
sidebar_label: "從 TensorZero 遷移"
description: "從 TensorZero 遷移至 LiteLLM 閘道。將 tensorzero.toml 的函式、變體與備援對應至 config.yaml、將用戶端切換至相容於 OpenAI 的端點，並接上可觀測性。"
---

# 從 TensorZero 遷移至 LiteLLM {#migrate-from-tensorzero-to-litellm}

{/* keep-version-note */}

TensorZero 已於 2026 年 6 月封存其開源儲存庫。原本依賴 TensorZero 進行多提供者路由、備援、可觀測性與實驗的團隊，可以改用 [LiteLLM](https://github.com/BerriAI/litellm)，這是一個持續維護的開源 AI 閘道，支援 100 多個提供者、相容於 OpenAI 與 Anthropic 的 API、集中式預算，以及 [Rust 快速路徑遷移](/rust-migration)。

## 概念對應 {#concept-mapping}

TensorZero 在 `tensorzero.toml` 中圍繞具名函式、變體與模型組織設定，並可選擇使用 ClickHouse 或 Postgres 儲存推論與回饋記錄。LiteLLM 在 `config.yaml` 中（或透過管理 UI 與管理 API 使用 PostgreSQL）圍繞邏輯模型群組（`model_name`）、路由政策、虛擬金鑰與可插拔的記錄回呼組織部署。

| TensorZero 概念 | LiteLLM 對應項目 |
|---|---|
| `tensorzero.toml` | `config.yaml` 或資料庫支援的模型（[設定](/docs/proxy/configs)） |
| `[models.<name>]` + `[models.<name>.providers.<p>]` | 共用 `model_name` 下的 `model_list` 部署項目 |
| `[functions.<name>]` | 邏輯 `model_name`（或[自動路由器](/docs/proxy/auto_routing)） |
| `[functions.<name>.variants.<v>]` | `router_settings` 中的加權部署或 `fallbacks` |
| `routing = ["provider_a", "provider_b"]` | `router_settings.fallbacks` 或 `routing_strategy` |
| ClickHouse / Postgres 推論記錄 | PostgreSQL 支出記錄 + [記錄回呼](/docs/proxy/logging)（S3、OpenTelemetry、Langfuse、ClickHouse） |
| 評估與資料集 | [LiteLLM Evals API](/docs/evals_api) |
| 閘道 HTTP 端點（`/inference` 或 `/openai/v1`） | 標準 `/v1/chat/completions`、`/v1/messages`、`/v1/responses` |

## 步驟 1：將 `tensorzero.toml` 轉換為 `config.yaml` {#step-1-translate-tensorzerotoml-to-configyaml}

TensorZero 在 TOML 中定義模型、提供者與變體權重。以下範例將一個具有備援順序的多提供者模型，以及跨兩個變體的加權實驗，對應至 LiteLLM YAML。

### TensorZero `tensorzero.toml`（遷移前） {#tensorzero-tensorzerotoml-before}

```toml
[models.primary_gpt]
routing = ["openai"]

[models.primary_gpt.providers.openai]
type = "openai"
model_name = "{{openai_small}}"

[models.backup_claude]
routing = ["anthropic"]

[models.backup_claude.providers.anthropic]
type = "anthropic"
model_name = "{{anthropic}}"

[functions.support_reply]
type = "chat"

[functions.support_reply.variants.gpt_variant]
type = "chat_completion"
model = "primary_gpt"
weight = 0.8

[functions.support_reply.variants.claude_variant]
type = "chat_completion"
model = "backup_claude"
weight = 0.2
```

### LiteLLM `config.yaml`（遷移後） {#litellm-configyaml-after}

```yaml
model_list:
  - model_name: support-reply
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      weight: 0.8

  - model_name: support-reply
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      weight: 0.2

  - model_name: support-reply-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - support-reply:
        - support-reply-fallback
```

如果您的 `tensorzero.toml` 在變體內定義了系統提示詞範本，請將這些提示詞範本保留在您的應用程式碼或 LiteLLM 的提示詞管理層中，並將呈現後的 `messages` 陣列傳遞至 `/v1/chat/completions`。

## 步驟 2：啟動 LiteLLM 閘道 {#step-2-start-the-litellm-gateway}

使用您的新 `config.yaml` 在本機啟動閘道：

```bash
docker run \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -e OPENAI_API_KEY="$OPENAI_API_KEY" \
  -e ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -p 4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --config /app/config.yaml
```

若要使用 PostgreSQL 與 Redis 進行生產 Kubernetes 或多副本設定，請參閱 [Docker 快速開始](/docs/proxy/docker_quick_start)與 [Helm 部署指南](/docs/proxy/deploy/helm)。

## 步驟 3：更新您的應用程式用戶端 {#step-3-update-your-application-client}

如果您的服務已使用 TensorZero 相容於 OpenAI 的端點（`/openai/v1`），請將 `base_url` 切換至您的 LiteLLM 閘道，並將 `tensorzero::function_name::support_reply` 取代為 `config.yaml` 中的 `model_name`。如果您的服務使用原生 `tensorzero` Python SDK，請將 `TensorZeroGateway` 取代為標準 OpenAI SDK。

### 遷移前（TensorZero Python SDK） {#before-tensorzero-python-sdk}

```python
from tensorzero import TensorZeroGateway

with TensorZeroGateway.build_http(gateway_url="http://localhost:3000") as client:
    response = client.inference(
        function_name="support_reply",
        input={"messages": [{"role": "user", "content": "Where is my order?"}]},
    )
```

### 遷移後（透過 LiteLLM 使用標準 OpenAI SDK） {#after-standard-openai-sdk-via-litellm}

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000/v1",
    api_key=os.environ["LITELLM_MASTER_KEY"],  # use a virtual key in production
)

response = client.chat.completions.create(
    model="support-reply",
    messages=[{"role": "user", "content": "Where is my order?"}],
)
```

## 步驟 4：取代可觀測性儲存並加入治理 {#step-4-replace-observability-storage-and-add-governance}

啟用可觀測性時，TensorZero 會將閘道推論與回饋記錄儲存在 ClickHouse（或 Postgres）中。LiteLLM 將推論與儲存分離：啟用 PostgreSQL 以使用內建[虛擬金鑰](/docs/proxy/virtual_keys)、[預算與速率限制](/docs/proxy/budgets)與支出表，再透過[記錄回呼](/docs/proxy/logging)附加任何外部遙測接收端（包括 [OpenTelemetry](/docs/observability/opentelemetry_v2)、[Prometheus](/docs/proxy/prometheus)、S3 或 Langfuse）。結構化資料集評估工作流程請參閱 [LiteLLM Evals API](/docs/evals_api)。
