---
title: "設定 Lens"
description: "將 Lens 連接至您現有的 LiteLLM 閘道，或以 Docker 在本機試用 Lens。"
slug: "/proxy/lens/deployment"
---

# 設定 Lens {#set-up-lens}

請先[將 Lens 連接至您的閘道](./deployment/litellm.md)。之後您的團隊就能以既有權限，從 LiteLLM 儀表板[探索 AI 用量與效率](./company-usage.md)或[改善代理程式](./agent-development.md)

Lens 以自己的服務執行，並將資料儲存在 ClickHouse 中。您的代理程式可以保留其既有的模型提供者。

## 元件如何連接 {#architecture}

```mermaid
flowchart LR
  agent["您的代理程式"] -- "以追蹤金鑰傳送的 OTLP traces" --> lens
  agent -- "以 LiteLLM 金鑰傳送的 OTLP traces" --> litellm
  subgraph infra["您的基礎設施"]
    lens["Lens<br/>UI、API 與背景 worker"] <--> clickhouse[("ClickHouse")]
    litellm["LiteLLM proxy 與儀表板"] -- "轉送的 traces、讀取與支出記錄" --> lens
  end
  user["儀表板使用者"] --> litellm
  lens -- "選取的 trace 內容" --> provider["分析模型提供者"]
```

代理程式可以直接以追蹤金鑰將 traces 傳送至 Lens，也可以透過已連接的 LiteLLM 閘道以 LiteLLM 金鑰傳送。當您設定分析模型時，Lens 會將選取的 trace 內容傳送至這些模型。Compose 檔案、發行套件與 Helm chart 各自都包含 Lens 與 ClickHouse。

## 選擇您的起點 {#new-deployment}

| 您的起點 | 請遵循此指南 |
| --- | --- |
| 搭配您的 LiteLLM 閘道使用 Lens | [將 Lens 連接至您的閘道](./deployment/litellm.md) |
| 使用 Docker 在本機試用 Lens | [下載一個 Compose 檔案並執行它](./deployment/local.md) |
| 在伺服器上使用 Docker | [使用 Docker Compose 與 HTTPS 部署](./deployment/server.md) |
| Kubernetes | [安裝 Helm chart](./deployment/kubernetes.md) |

Docker 與 Helm 安裝皆包含 ClickHouse。若要使用 ClickHouse Cloud 作為儲存，請依照 [Managed ClickHouse](./deployment/managed-clickhouse.md)。

連接閘道後，Lens 會沿用閘道的使用者、團隊、SSO 與追蹤權限。請參閱[存取控制](./rbac.md#gateway-permissions)。

已經設定好了？[傳送您的第一個 trace](./first-trace.md)。

## 記錄程式碼代理程式工作階段 {#record-coding-agent-sessions}

請依照 [Claude Code、Codex 或 OpenCode](./coding-agents.md) 的設定，使用閘道位址與代理程式用於模型呼叫的金鑰。執行一項任務，然後開啟 **Traces** 以查看對話與工具呼叫。

## 在 LiteLLM 內使用 Lens {#configure-an-existing-proxy}

閘道管理員只需[連接 Lens](./deployment/litellm.md)一次。之後使用者以其既有的工作階段，在側邊欄開啟 **Lens**。如果 Lens 已在執行，請保留其位址、儲存與憑證。您不需要第二份副本。

## 單獨使用 Lens {#use-lens-on-its-own}

下載 [Lens Compose 檔案](https://github.com/BerriAI/lens/blob/main/deploy/lens/compose.yaml) 並執行 `docker compose up --wait`。它會從已發佈的映像啟動 Lens 與 ClickHouse。請以產生的管理員 token 登入。不需要 LiteLLM 閘道與 PostgreSQL。

請遵循[快速入門](./deployment/local.md)。您不需要分析模型也可以檢視 traces。當您想讓 Lens 以模型分析 traces 時，再加入[分析模型](https://github.com/BerriAI/lens/blob/main/docs/analysis.md)。

## 檢查您的第一個結果 {#check-the-installation}

請開啟 Lens，並遵循[傳送您的第一個 trace](./first-trace.md)。開啟產生的執行並檢視其內容。健康檢查確認服務已就緒；已儲存的 trace 確認您的匯出器可以傳送資料，且您可以讀取它。

如需程式碼代理程式的協助，請複製 [Lens 設定指南](https://github.com/BerriAI/lens/blob/main/docs/setup-with-agent.md) 中的 **Set it up for me** 提示。它涵蓋獨立設定、現有閘道，以及連接代理程式。
