---
title: "從 Portkey 遷移至 LiteLLM"
sidebar_label: "從 Portkey 遷移"
description: "從 Portkey AI 閘道遷移至自行託管的 LiteLLM。將 x-portkey-config 標頭對應至 config.yaml、更換 SDK 基礎 URL，並加入虛擬金鑰、預算與支出追蹤。"
---

# 從 Portkey 遷移至 LiteLLM {#migrate-from-portkey-to-litellm}

{/* keep-version-note */}

使用 Portkey 開源閘道（`portkeyai/gateway`）的團隊，當需要自行託管的虛擬金鑰、各團隊預算、速率限制、支出記錄或 Prometheus 指標，又不想採用專有控制平面時，經常會改用 [LiteLLM](https://github.com/BerriAI/litellm)。LiteLLM 提供相容於 OpenAI 的閘道（`/v1/chat/completions`、`/v1/messages`、`/v1/responses`、`/v1/embeddings`），後端由 PostgreSQL 與 Redis 支援，因此大多數應用程式碼只需變更基礎 URL 與 API 金鑰。

## 功能比較 {#feature-comparison}

Portkey 的開源閘道著重於透過每個請求的 `x-portkey-config` 標頭進行無狀態請求路由。API 金鑰管理、預算、速率限制、支出記錄與指標等功能，位於 Portkey 的受管理平台，而非開源容器中。LiteLLM 在自行託管的 proxy 中提供這些功能。

| 功能 | Portkey OSS（已測試 v1.15.2） | LiteLLM 閘道 |
|---|---|---|
| 相容於 OpenAI 的 API | 是 | 是（`/v1/chat/completions`、`/v1/messages`、`/v1/responses`） |
| 重試、備援、負載平衡 | 是（透過 `x-portkey-config` 標頭） | 是（集中於 `config.yaml` 或資料庫） |
| 虛擬金鑰與驗證 | 否 | 是（金鑰、使用者、團隊、組織） |
| 預算與 RPM/TPM 限制 | 否 | 是（依金鑰、使用者、團隊、成員與部署） |
| 支出記錄與成本追蹤 | 否 | 是（PostgreSQL 支出記錄、S3/GCS 匯出、成本表） |
| Prometheus 指標 | 否 | 是（`/metrics` 端點） |
| 防護欄與 PII 遮罩 | 外掛程式 / 託管服務 | 內建呼叫前、呼叫期間與呼叫後防護欄 |
| MCP 與 A2A 閘道 | 否 | 是（[MCP](/docs/mcp)、[A2A](/docs/a2a)） |

## 50 RPS 下的效能 {#performance-at-50-rps}

在 2026 年 11 月的 [Better Benchmarks](/blog/better-benchmarks) 測試套件中（在 AWS `m7i.4xlarge` 上以 50 RPS 執行，每個閘道 pod 配置 4 個專用核心與 16 GiB，20 個模型群組中的 80 個部署使用 10k 至 50k token 的提示詞），LiteLLM Rust 啟用了完整的生產功能（1,000 把虛擬金鑰、預算、速率限制、動態速率限制器、支出記錄、Prometheus 指標、S3 請求記錄、標頭掛鉤與重試），而 Portkey OSS 1.15.2 則以 4 個 Node.js 叢集程序僅執行路由，因為開源閘道並未實作驗證、金鑰、限制、預算、記錄或指標。

| 閘道 | 啟用的功能 | 中位數額外負擔（p50） | 尾端額外負擔（p99） | 平均 CPU | 尖峰記憶體 |
|---|---|---:|---:|---:|---:|
| LiteLLM Rust | 完整 proxy 功能 | 0.9 ms | 1.8 ms | 0.15 個核心 | 357 MiB |
| Portkey OSS 1.15.2 | 僅路由（無功能） | 2.1 ms | 5.3 ms | 0.49 個核心 | 609 MiB |

所有負載測試設定、Kubernetes 資訊清單與原始 CSV 皆發佈於 [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench)。請在 [Rust 遷移頁面](/rust-migration) 追蹤 Rust 閘道的涵蓋範圍與發佈狀態。

## 步驟 1：將 `x-portkey-config` 轉換為 `config.yaml` {#step-1-translate-x-portkey-config-to-configyaml}

Portkey 會在 JSON `x-portkey-config` 標頭或託管設定 ID 中傳遞路由策略、目標與重試規則。在 LiteLLM 中，您在 `config.yaml` 中一次定義部署（或透過 [管理 UI 與管理 API](/docs/proxy/configs) 動態管理），用戶端應用程式只需傳送邏輯模型名稱。

### Portkey 設定（遷移前） {#portkey-config-before}

```json
{
  "strategy": {
    "mode": "fallback"
  },
  "targets": [
    {
      "provider": "openai",
      "api_key": "<OPENAI_API_KEY>",
      "override_params": {
        "model": "{{openai_small}}"
      },
      "retry": {
        "attempts": 2
      }
    },
    {
      "provider": "anthropic",
      "api_key": "<ANTHROPIC_API_KEY>",
      "override_params": {
        "model": "{{anthropic}}"
      }
    }
  ]
}
```

### LiteLLM `config.yaml`（遷移後） {#litellm-configyaml-after}

```yaml
model_list:
  - model_name: primary-chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: fallback-chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - primary-chat:
        - fallback-chat
```

若要使用加權負載平衡（Portkey 的 `mode: "loadbalance"`），請將多個部署指派給同一個 `model_name`，並在 `router_settings` 下設定 `routing_strategy: simple-shuffle` 或 `least-busy`。完整的路由政策請參閱[負載平衡](/docs/proxy/load_balancing)與[可靠性、重試與備援](/docs/proxy/reliability)。

| Portkey 概念 | LiteLLM 對應項目 |
|---|---|
| `strategy.mode: "loadbalance"` | 共用一個 `model_name` 並搭配 `routing_strategy` 的多個 `model_list` 項目 |
| `strategy.mode: "fallback"` | `router_settings.fallbacks` |
| `target.weight` | `litellm_params.weight` |
| `retry.attempts` | `router_settings.num_retries` |
| `request_timeout` | `litellm_params.timeout` 或 `router_settings.timeout` |
| `x-portkey-trace-id` / `metadata` | 請求本文中的 `metadata` 欄位、`x-litellm-trace-id` 或 `x-litellm-spend-logs-metadata` |
| 虛擬金鑰（Portkey Cloud） | 由 PostgreSQL 支援的 [LiteLLM 虛擬金鑰](/docs/proxy/virtual_keys) |

## 步驟 2：啟動 LiteLLM 閘道 {#step-2-start-the-litellm-gateway}

使用上方的 `config.yaml`，以 Docker 在本機執行 proxy：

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

若要使用 PostgreSQL、Redis 與 Helm 進行生產部署，請遵循 [Docker 快速開始](/docs/proxy/docker_quick_start)或 [Helm 部署指南](/docs/proxy/deploy/helm)。

## 步驟 3：更新您的應用程式用戶端 {#step-3-update-your-application-client}

移除 Portkey SDK 或自訂的 `x-portkey-*` 標頭，並將標準 OpenAI SDK 指向您的 LiteLLM proxy URL。

### 遷移前（Portkey SDK） {#before-portkey-sdk}

```python
import os
from portkey_ai import Portkey

client = Portkey(
    api_key=os.environ["PORTKEY_API_KEY"],
    virtual_key=os.environ["PORTKEY_VIRTUAL_KEY"],
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Hello"}],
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
    model="primary-chat",
    messages=[{"role": "user", "content": "Hello"}],
)
```

Anthropic SDK 用戶端可以將 `base_url` 指向 `http://localhost:4000`，並直接呼叫 `/v1/messages`，無需轉換為 OpenAI chat completions。

## 步驟 4：啟用治理與可觀測性 {#step-4-turn-on-governance-and-observability}

流量開始透過 LiteLLM 後，請連接 PostgreSQL 與 Redis，以啟用 Portkey OSS 未提供的功能：核發具範圍的[虛擬金鑰](/docs/proxy/virtual_keys)、依金鑰、使用者或團隊強制執行[預算與速率限制](/docs/proxy/budgets)、匯出 [OpenTelemetry 追蹤](/docs/observability/opentelemetry_v2)或 [Prometheus 指標](/docs/proxy/prometheus)，並附加[防護欄](/docs/proxy/guardrails/quick_start)。
