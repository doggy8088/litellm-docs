---
title: "LiteLLM vs Bifrost"
sidebar_label: "LiteLLM vs Bifrost"
description: "LiteLLM 與 Bifrost AI 閘道的技術比較：2026 年 11 月 Better Benchmarks 在 50 RPS 下的表現、多副本狀態、速率限制、預算與提供者生態系。"
---

# LiteLLM vs Bifrost {#litellm-vs-bifrost}

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) 與 Bifrost（`maximhq/bifrost`）都是開源、自架的 AI 閘道，在多個模型提供者之前提供與 OpenAI 及 Anthropic 相容的端點。Bifrost 以 Go 撰寫，以單一二進位檔交付，適合低額外負擔的代理。LiteLLM 起初以 Python 開發，擁有廣泛的提供者與 Enterprise 治理生態系，現在執行一條 [Rust 快速路徑](/rust-migration)，在啟用完整正式環境功能的情況下，於 p50 延遲、p99 延遲、CPU 與尖峰記憶體上都勝過 Bifrost。

## 基準測試比較（50 RPS，完整功能） {#benchmark-comparison-50-rps-full-features}

在 2026 年 11 月的 [Better Benchmarks](/blog/better-benchmarks) 測試中，每個閘道都在 AWS `m7i.4xlarge`（4 個專用核心、16 GiB 記憶體）上以單一 pod 執行，提供 50 RPS、每請求 10k 到 50k 個權杖（50% `/v1/chat/completions`、50% `/v1/messages`、50% 串流），涵蓋 20 個模型群組中的 80 個部署、1,000 把虛擬金鑰、100 位使用者與 10 個團隊。

| 閘道 | 中位數額外負擔（p50） | 尾端額外負擔（p99） | 平均 CPU | 尖峰記憶體 |
|---|---:|---:|---:|---:|
| LiteLLM Rust | 0.9 ms | 1.8 ms | 0.15 cores | 357 MiB |
| Bifrost v2.3.0 | 1.2 ms | 4.2 ms | 0.41 cores | 2,809 MiB |
| LiteLLM Python（4 workers） | 79.3 ms | 1,587.8 ms | 2.92 cores | 9,553 MiB |

基準測試方法有兩點說明：Bifrost v2.3.0 透過 TLS 連到 Bedrock mock，而 LiteLLM 透過一般 HTTP 連到它；且 Bifrost 在副本之間沒有共用狀態。完整的 Kubernetes manifests、設定與原始資料都在 [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench)。

## 功能與架構比較 {#feature-and-architecture-comparison}

下表反映 [Better Benchmarks](/blog/better-benchmarks) 測試框架中測試的正式環境閘道功能，以及更廣泛的平台能力。

| 能力 | LiteLLM Gateway | Bifrost（測試 v2.3.0） |
|---|---|---|
| 多副本共用狀態 | 是（Redis） | OSS 中無（Enterprise 新增 P2P 叢集） |
| 虛擬金鑰（1,000+ 把金鑰） | 是 | 是 |
| 預算：金鑰、使用者、團隊、團隊成員 | OSS 中四者皆有 | 金鑰、團隊、客戶（使用者／成員僅限 Enterprise） |
| RPM/TPM 限制：金鑰、使用者、團隊、成員 | OSS 中四者皆有 | 金鑰、團隊、客戶（使用者／成員僅限 Enterprise） |
| 每把金鑰的 `max_parallel_requests` | 是 | 否 |
| 動態速率限制器 | 是 | 否 |
| 部署冷卻（例如失敗 3 次、30 秒） | 是 | OSS 中無（Enterprise 新增以標頭為基礎的斷路器） |
| 支出記錄與支出資料表 | PostgreSQL 支出記錄 + S3/GCS 匯出 | 內建記錄儲存與預算 |
| Prometheus 指標與 S3 請求記錄 | 是 | 是 |
| 標頭轉送、移除與團隊標頭 | 是 | 轉送／移除：是；團隊上游標頭：否 |
| 提供者涵蓋範圍 | 100+ 個 LLM 提供者 + Bedrock、Vertex、Azure | 核心提供者 |
| MCP 與 A2A 閘道 | 是（[MCP](/docs/mcp)、[A2A](/docs/a2a)） | MCP 與 A2A（Agent Gateway） |
| Python SDK（內嵌，無需 proxy） | 是（`litellm.completion`） | 以閘道為先（Go） |

## 何時選擇 LiteLLM vs Bifrost {#when-to-choose-litellm-vs-bifrost}

在以下情況選擇 **LiteLLM**：您在負載平衡器後執行多個閘道副本，需要以 Redis 為後盾的共用速率限制與預算；您需要每位使用者與每位團隊成員的支出控制而不受 Enterprise 功能限制；您的路由依賴自動部署冷卻與動態速率限制；或您希望在單一控制平面下擁有 100+ 個提供者、[防護欄](/docs/proxy/guardrails/quick_start)、[MCP](/docs/mcp) 與 [A2A](/docs/a2a)。如果延遲與記憶體佔用是您的主要限制，請部署 [LiteLLM Rust 快速路徑](/rust-migration)，它在 50 RPS 下尖峰記憶體為 357 MiB，相較於 Bifrost 的 2,809 MiB。

如果您的團隊偏好 Go 程式碼庫與單一副本部署，且不需要每位使用者的預算、`max_parallel_requests`、部署冷卻與跨副本共用狀態，請選擇 **Bifrost OSS**。

## 以 LiteLLM 快速入門 {#quickstart-with-litellm}

以 Docker 在本機啟動 LiteLLM Gateway，並將任何 OpenAI 或 Anthropic SDK 指向 `http://localhost:4000`：

```bash
docker run \
  -e OPENAI_API_KEY="$OPENAI_API_KEY" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -p 4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --model openai/{{openai_small}}
```

正式環境的規模規劃與設定請參閱 [Docker 快速入門](/docs/proxy/docker_quick_start)、[Helm 部署指南](/docs/proxy/deploy/helm) 與[基準測試](/docs/benchmarks)。
