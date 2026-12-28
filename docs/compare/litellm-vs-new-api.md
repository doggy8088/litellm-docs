---
title: "LiteLLM vs New API"
sidebar_label: "LiteLLM vs New API"
description: "LiteLLM 與 QuantumNous/new-api 的技術比較：Rust 快速路徑、Enterprise 防護欄、MCP 與 A2A 閘道、Python SDK、亞太地區在地提供者，以及部署模式。"
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs New API {#litellm-vs-new-api}

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) 與 [New API](https://github.com/QuantumNous/new-api) 都是開源、自架的 AI 閘道，在多個模型提供者之前提供與 OpenAI 及 Anthropic 相容的端點。New API（以 Go 撰寫，源自 `one-api`）在中文開發者社群中廣泛採用，以單一容器部署、配額與訂閱管理，以及多語系網頁主控台見長。LiteLLM 結合內嵌的 Python SDK 與正式環境 AI 閘道，執行 [Rust 快速路徑](/rust-migration)，提供 100 多個提供者整合、[MCP](/docs/mcp) 與 [A2A](/docs/a2a) 閘道，以及 Enterprise 防護欄與可觀測性。

## 架構與能力比較 {#architecture-and-capability-comparison}

下表反映 LiteLLM 的文件所載能力，以及目前 `QuantumNous/new-api` 原始碼樹的狀態。

| 能力 | LiteLLM | New API（`QuantumNous/new-api`） |
|---|---|---|
| 核心執行環境 | Python + [Rust 快速路徑](/rust-migration)（50 RPS 下 p50 為 0.9 ms、p99 為 1.8 ms、357 MiB） | Go 單一二進位檔 |
| 內嵌 SDK（不需 proxy） | 是（Python 中的 `litellm.completion`；OpenHands、CrewAI、Aider、OpenAI Agents SDK、Google ADK 都在使用） | 僅閘道 |
| 文字通訊協定 | OpenAI Chat Completions 與 Responses、Anthropic `/v1/messages`、Gemini、Bedrock、Vertex、Azure | OpenAI Chat Completions 與 Responses、Anthropic `/v1/messages`、Gemini、Realtime WebSocket |
| 提供者涵蓋範圍 | 100 多個提供者，包括 AWS Bedrock、Vertex AI、Azure、Anthropic、OpenAI、DeepSeek、DashScope（Qwen）、Moonshot（Kimi）、Z.AI（GLM）、Volcengine 與 MiniMax | OpenAI、Anthropic、Gemini、Azure、Bedrock、Vertex AI、DeepSeek、Qwen 與相容通道 |
| MCP 與 A2A 閘道 | 原生 [MCP Gateway](/docs/mcp) 與 [A2A Gateway](/docs/a2a)，具備工具驗證與每把金鑰的權限 | 用於非同步圖片與影片工作流程的 JavaScript 任務外掛 |
| 防護欄與內容安全 | 內建 [Guardrails](/docs/proxy/guardrails/quick_start) 框架（PII 遮罩、提示詞注入、Lakera、Bedrock、Presidio、自訂 hooks） | 上游與通道層級的控制措施 |
| 多租戶預算與速率限制 | 金鑰、使用者、團隊與團隊成員預算，RPM/TPM 限制、`max_parallel_requests`、動態速率限制器與部署冷卻 | 使用者、群組、配額、訂閱、以運算式為基礎的定價，以及每把金鑰的限制 |
| 多副本共用狀態 | PostgreSQL + Redis 共用狀態，用於路由、預算與速率限制 | SQLite（單一節點）、MySQL，或 PostgreSQL + 選配的 Redis 共用速率限制 |
| 可觀測性與記錄 | OpenTelemetry、Prometheus、Langfuse、Datadog、S3/GCS 冷儲存，以及 PostgreSQL 支出記錄 | 內建用量與稽核記錄；選配的獨立記錄資料庫（`LOG_SQL_DSN` / ClickHouse） |
| 網頁主控台與在地化 | 用於虛擬金鑰、團隊、模型、防護欄、MCP 伺服器與支出分析的 Admin UI | 具備 playground、模型廣場與 7 種 UI 語言（EN、zh-CN、zh-TW、FR、JA、RU、VI）的網頁主控台 |

## Rust 快速路徑的效能 {#performance-on-the-rust-fast-path}

過去 Go 閘道與 LiteLLM 的比較，常以 LiteLLM 舊有的 Python proxy 路徑進行基準測試。在 2026 年 11 月的 [Better Benchmarks](/blog/better-benchmarks) 測試中，於 AWS `m7i.4xlarge`（4 個專用核心、16 GiB 記憶體、50 RPS、每請求 10k 到 50k 個權杖，涵蓋 80 個部署、1,000 把虛擬金鑰、100 位使用者與 10 個團隊）上，LiteLLM 的 Rust 快速路徑額外負擔維持在 **0.9 ms p50** 與 **1.8 ms p99**，使用 **0.15 個 CPU 核心**與 **357 MiB** 尖峰記憶體；相較之下，4 個 worker 的 Python 路徑為 **79.3 ms p50** 與 **9,553 MiB**。完整的 Kubernetes manifests 與原始資料都發佈在 [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench)。

## 何時選擇 LiteLLM，何時選擇 New API {#when-to-choose-litellm-vs-new-api}

當您需要橫跨 100 多個提供者的 Enterprise AI 閘道或統一的 Python SDK、原生的 [MCP](/docs/mcp) 與 [A2A](/docs/a2a) 工具治理、可插拔的 [Guardrails](/docs/proxy/guardrails/quick_start)、OpenTelemetry 與 Langfuse 可觀測性，或搭配 Redis 支援的多副本路由之多層級團隊與組織預算時，請選擇 **LiteLLM**。LiteLLM 也適合以 Python agent 框架（OpenHands、CrewAI、Aider、Google ADK、OpenAI Agents SDK）為標準的團隊，或需要把 Claude Code 路由到全球雲端提供者（Bedrock、Vertex、Azure、Anthropic）與亞太地區在地模型（DeepSeek、Qwen、Kimi、GLM、Volcengine、MiniMax）兩者的團隊。

當您想要輕量的單一容器 Go 中繼服務、開箱即用的 SQLite、內建多語系網頁主控台（包括簡體與繁體中文）來管理使用者配額與訂閱，或以運算式為基礎的通道定價與 JavaScript 非同步任務外掛時，請選擇 **New API**。

## 在 LiteLLM 上使用亞太地區提供者的快速入門 {#quickstart-with-apac-providers-on-litellm}

建立一份 `config.yaml`，指向 DeepSeek、Qwen（DashScope）、Kimi（Moonshot）與 GLM（Z.AI）等在地或全球提供者：

```yaml
model_list:
  - model_name: deepseek-v4-pro
    litellm_params:
      model: deepseek/deepseek-v4-pro
      api_key: os.environ/DEEPSEEK_API_KEY

  - model_name: qwen-plus
    litellm_params:
      model: dashscope/qwen-plus
      api_key: os.environ/DASHSCOPE_API_KEY
      # Set api_base for your key region (or use DASHSCOPE_API_BASE):
      # China/Beijing: https://dashscope.aliyuncs.com/compatible-mode/v1
      # International: https://dashscope-intl.aliyuncs.com/compatible-mode/v1
      api_base: os.environ/DASHSCOPE_API_BASE

  - model_name: kimi-k3
    litellm_params:
      model: moonshot/kimi-k3
      api_key: os.environ/MOONSHOT_API_KEY
      # China: https://api.moonshot.cn/v1 | International: https://api.moonshot.ai/v1
      api_base: os.environ/MOONSHOT_API_BASE

  - model_name: glm-4.7
    litellm_params:
      model: zai/glm-4.7
      api_key: os.environ/ZAI_API_KEY
```

匯出您的提供者金鑰，並把 `DASHSCOPE_API_BASE` 與 `MOONSHOT_API_BASE` 設為與金鑰地區相符的值（中國大陸金鑰用 `https://dashscope.aliyuncs.com/compatible-mode/v1` 與 `https://api.moonshot.cn/v1`，國際金鑰用 `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` 與 `https://api.moonshot.ai/v1`），然後用 Docker 在本機啟動 LiteLLM Gateway：

```bash
docker run \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -e DEEPSEEK_API_KEY="$DEEPSEEK_API_KEY" \
  -e DASHSCOPE_API_KEY="$DASHSCOPE_API_KEY" \
  -e DASHSCOPE_API_BASE="$DASHSCOPE_API_BASE" \
  -e MOONSHOT_API_KEY="$MOONSHOT_API_KEY" \
  -e MOONSHOT_API_BASE="$MOONSHOT_API_BASE" \
  -e ZAI_API_KEY="$ZAI_API_KEY" \
  -p 127.0.0.1:4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --config /app/config.yaml
```

連接 Claude Code 時，把 `ANTHROPIC_MODEL` 與 `ANTHROPIC_SMALL_FAST_MODEL`（或傳入 `--model`）設為 `config.yaml` 中的其中一個 `model_name` 項目，讓聊天與背景請求都透過閘道解析：

```bash
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
export ANTHROPIC_MODEL="deepseek-v4-pro"
export ANTHROPIC_SMALL_FAST_MODEL="deepseek-v4-pro"
claude --model deepseek-v4-pro
```

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub Repository',
      path: 'BerriAI/litellm',
      description: '探索 AI Gateway 原始碼、Rust 快速路徑與 100 多個提供者整合。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'AI Gateway Benchmarks',
      path: 'BerriAI/ai-gateway-bench',
      description: '以 Kubernetes manifests 與原始資料重現 50 RPS Rust 快速路徑基準測試。',
      href: 'https://github.com/BerriAI/ai-gateway-bench',
    },
  ]}
/>

正式環境部署與規模規劃，請參閱 [Docker 快速入門](/docs/proxy/docker_quick_start)、[DeepSeek 提供者指南](/docs/providers/deepseek)、[DashScope（Qwen）指南](/docs/providers/dashscope) 與[基準測試](/docs/benchmarks)。
