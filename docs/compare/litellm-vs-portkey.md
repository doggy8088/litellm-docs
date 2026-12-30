---
title: "LiteLLM vs Portkey"
sidebar_label: "LiteLLM vs Portkey"
description: "比較 LiteLLM（自架開源 AI 閘道）與 Portkey OSS 在虛擬金鑰、預算、支出記錄、50 RPS 效能評測，以及從 Portkey 遷移方面的差異。"
---

import QuickStartBox from '@site/src/components/QuickStartBox';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs Portkey {#litellm-vs-portkey}

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) 與 Portkey（`portkeyai/gateway`）都提供跨多個 LLM 提供者、與 OpenAI 相容的閘道，具備重試、備援與負載平衡。Portkey 的開源閘道是無狀態的 Node.js 路由器，透過每個請求的 `x-portkey-config` 標頭設定，而金鑰管理、預算、速率限制、支出記錄與指標則位於 Portkey 的託管平台。LiteLLM 在自架開源閘道中內建虛擬金鑰、每個團隊與每個使用者的預算、以 Redis 為後端的速率限制、PostgreSQL 支出記錄、Prometheus 指標，以及 [Rust 快速路徑](/rust-migration)。

<QuickStartBox variant="gateway" showTitle={false} heading="在本機執行 LiteLLM" source="compare-portkey">

約一分鐘即可在 `http://localhost:4000/ui` 啟動閘道與 Admin UI，或依循逐步的[從 Portkey 遷移指南](/docs/migrate/from-portkey)。

</QuickStartBox>

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub 儲存庫',
      path: 'BerriAI/litellm',
      description: '查看開源 AI 閘道、虛擬金鑰、預算，以及 100 多個提供者整合。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'AI 閘道效能評測',
      path: 'BerriAI/ai-gateway-bench',
      description: '以 Kubernetes manifest、設定與原始 CSV 資料重現 50 RPS 閘道效能評測。',
      href: 'https://github.com/BerriAI/ai-gateway-bench',
    },
  ]}
/>

## 功能與架構比較 {#feature-and-architecture-comparison}

下表並列比較自架開源閘道。

| 能力 | LiteLLM Gateway | Portkey OSS（測試 v1.15.2） |
|---|---|---|
| 部署模型 | 自架於 Docker、Kubernetes 或 VPC | 自架無狀態 Node.js 容器（控制平面為託管 SaaS） |
| 路由設定 | 集中於 `config.yaml` 或資料庫 + Admin UI | 每個請求的 `x-portkey-config` JSON 標頭或託管設定 ID |
| 與 OpenAI 相容的端點 | `/v1/chat/completions`、`/v1/messages`、`/v1/responses`、`/v1/embeddings` | 與 OpenAI 相容的聊天與嵌入路由 |
| 虛擬金鑰與驗證 | 內建（金鑰、使用者、團隊、組織） | OSS 無此功能（託管平台） |
| 預算與 RPM/TPM 限制 | 內建（每個金鑰、使用者、團隊、成員、部署），具 Redis 共享狀態 | OSS 無此功能（託管平台） |
| 支出記錄與成本追蹤 | 內建 PostgreSQL 支出記錄、S3/GCS 匯出、成本表 | OSS 無此功能（託管平台） |
| Prometheus 指標 | 內建 `/metrics` 端點 + OpenTelemetry 匯出 | OSS 無此功能（託管平台） |
| 防護欄與 PII 遮罩 | 內建呼叫前、呼叫中與呼叫後防護欄 | 外掛程式／託管平台 |
| MCP 與 A2A 閘道 | 內建（[MCP](/docs/mcp)、[A2A](/docs/a2a)） | OSS 無此功能 |
| Python SDK（內嵌，無 proxy） | 有（`litellm.completion`） | 包裝 Portkey 標頭的閘道 SDK |

## 效能評測比較（50 RPS） {#benchmark-comparison-50-rps}

在 2026 年 11 月的 [Better Benchmarks](/blog/better-benchmarks) 測試組中（AWS `m7i.4xlarge` 上 50 RPS，每個閘道 pod 配置 4 個專用核心與 16 GiB，20 個模型群組、80 個部署，提示詞 10k 至 50k 權杖），LiteLLM Rust 啟用了完整的正式環境功能（1,000 把虛擬金鑰、預算、速率限制、動態速率限制器、支出記錄、Prometheus 指標、S3 請求記錄、標頭 hook 與重試）。Portkey OSS 1.15.2 則以 4 個 Node.js 叢集程序執行，僅做路由，因為開源閘道並未實作驗證、金鑰、限制、預算、記錄或指標。

| 閘道 | 啟用的功能 | 中位數額外負擔（p50） | 尾端額外負擔（p99） | 平均 CPU | 峰值記憶體 |
|---|---|---:|---:|---:|---:|
| LiteLLM Rust | 完整 proxy 功能 | 0.9 ms | 1.8 ms | 0.15 核心 | 357 MiB |
| Portkey OSS 1.15.2 | 僅路由（無功能） | 2.1 ms | 5.3 ms | 0.49 核心 | 609 MiB |

完整的 Kubernetes manifest、設定與原始資料發佈於 [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench)。

## 何時選擇 LiteLLM vs Portkey {#when-to-choose-litellm-vs-portkey}

當您希望在自己的 VPC 內自架[虛擬金鑰](/docs/proxy/virtual_keys)、[預算](/docs/proxy/budgets)、以 Redis 為後端的多複本速率限制、PostgreSQL 支出記錄、[Prometheus 指標](/docs/proxy/prometheus)、[防護欄](/docs/proxy/guardrails/quick_start)與 [MCP](/docs/mcp)，而不把控制平面狀態移到第三方 SaaS 時，請選擇 **LiteLLM**。

當您只需要透過每個請求的 `x-portkey-config` 標頭設定的無狀態 Node.js 路由 proxy，或已經依賴 Portkey 的受管理 SaaS 控制平面時，請選擇 **Portkey OSS**。

## 從 Portkey 遷移 {#migrating-from-portkey}

如果您已在執行 `portkeyai/gateway`，[從 Portkey 遷移指南](/docs/migrate/from-portkey)會把 `x-portkey-config` 備援與負載平衡標頭直接對應到 LiteLLM `config.yaml` 與標準 OpenAI SDK 呼叫。您也可以從 [Docker 快速入門](/docs/proxy/docker_quick_start)重新開始。
