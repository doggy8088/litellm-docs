---
title: Moyai 架構
sidebar_label: 架構
description: 跟隨一個任務經過 Moyai 工作程式、LiteLLM 閘道與沙箱。了解程式碼在哪裡執行、憑證存放在哪裡，以及重新啟動後會留下什麼。
---

**工作程式執行代理程式迴圈**。**沙箱執行代理程式選擇的命令**。當模型要求執行 `pytest` 時，工作程式會在沙箱中執行它，並將輸出透過 LiteLLM 傳回模型。

<span id="system-design" />

![API 接受來自瀏覽器或 Slack 的任務。Temporal 排程一個工作程式。工作程式透過 LiteLLM 呼叫模型，並在獨立的沙箱中執行命令。](./architecture.svg)

## 任務如何執行 {#one-task-from-message-to-answer}

1. API 驗證使用者或驗證 Slack 事件，並儲存訊息。協調程式會啟動或通知該對話的 Temporal 工作流程。
2. Temporal 排程一個工作程式來執行 Pydantic AI 代理程式。模型呼叫使用 LiteLLM 的 Responses API。工作程式使用獨立的沙箱來執行 shell、檔案與瀏覽器工具。閘道與已連接應用程式的憑證保留在 Moyai 的受信任服務上。
3. Moyai 會儲存回覆與代理程式發佈的任何輸出檔案。您可以在沙箱關閉之後，重新開啟對話、下載檔案，或繼續追問。

## 電腦後端 {#computer-backends}

本機 Docker 快速入門預設使用 Modal。在 AWS 快速入門中，您在 EC2 上執行 Moyai，並將工作區命令傳送至 Lambda MicroVM。在 EKS 上，您可以使用 Lambda，或在您的叢集內執行每個工作區。

| 後端 | 電腦的執行位置 | 如何選取 |
| --- | --- | --- |
| Modal | Modal 沙箱 | `SANDBOX_PROVIDER=modal`，[Docker 快速入門](./setup.md)中的預設值 |
| Lambda MicroVM | AWS 管理的 MicroVM | 使用 `SANDBOX_PROVIDER=lambda` 以及映像與檢查點設定。請參閱 [EC2 快速入門](./aws.md) 或 [Lambda 的 EKS Helm values](./helm.md#eks-with-lambda-workspaces)。 |
| EKS Kubernetes Job | 您 EKS 叢集內專用命名空間中，每個作用中的工作區一個隔離的 pod | 套用[叢集內 Helm 預設值](./helm.md#eks-with-kubernetes-computers)，以啟用 `kubernetesSandbox.enabled` 並釘選兩個映像。 |
| GKE Kubernetes Job（預覽） | GKE Standard gVisor 節點集區上，每個作用中的工作區一個 pod | 將 `kubernetesSandbox.runtimeClass` 設定為 `gvisor`。請參閱 [GKE 架構圖與安裝步驟](./gke.md)。 |

EKS 電腦使用 `isolated-sandbox` RuntimeClass，需要 EKS 1.36 以上版本、Auto Mode 與強制執行的網路政策。它們不會呼叫 Lambda MicroVM 服務。全新的僅限 Kubernetes 安裝不需要 Modal 憑證。[EKS 先決條件與復原](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md)

提供者選取是安裝設定。變更它會影響新的電腦；現有的電腦與已接受的檢查點會保留原來的提供者與映像。請保留繼續使用它們所需的憑證與映像。變更預設值不會遷移現有的工作區。

在 EKS 上託管 Moyai，並不會自動選取 Kubernetes 電腦，也不會將其模型閘道、資料庫與 Temporal 服務移到 AWS。請在 [AWS 支援服務表](#choose-the-supporting-services)中分別選擇這些元件。

## 重新啟動後會留下什麼 {#state-and-checkpoints}

| 在團隊部署中 | 儲存的內容 |
| --- | --- |
| PostgreSQL | 使用者、權限、訊息與執行記錄 |
| 私有物件儲存 | 附件與已儲存的輸出檔案 |
| Temporal | 工作流程歷史與待處理工作 |
| 沙箱快照或檢查點 | 要在更換的電腦上還原的工作區檔案 |
| 安裝磁碟區 | 簽署與加密金鑰 |

Temporal 可以在工作程式重新啟動後繼續工作。更換的沙箱可以從最後接受的檢查點還原檔案。未儲存的變更、RAM 與執行中的程序可能會遺失。本地 Docker 試用使用 SQLite 與具名磁碟區，取代 PostgreSQL 與物件儲存。[團隊部署與備份](./deployment.md#backups-and-upgrades)

## 模型成本 {#cost-accounting}

在分割式部署中，仲介程式會授權並計算模型請求。Moyai 會記錄 LiteLLM 回報的最終費用。遺失的費用會保持未知。沙箱運算與儲存會出現在您的基礎架構帳單上。[檢查模型用量](./setup.md#track-spend)

## 僅限 AWS 的目標架構 {#eks-architecture}

![僅限 AWS 的目標，Moyai 與隔離的代理程式 Job 位於分開的 EKS 命名空間中，搭配 AWS 託管的 Temporal 與 LiteLLM、Bedrock 推論、PostgreSQL、S3 與持續性的安裝狀態。](./aws-eks-infrastructure.svg)

[開啟完整尺寸的 EKS 架構圖表](./aws-eks-infrastructure.svg)

此圖表描述一個目標：應用程式、代理程式電腦、資料與模型推論都保留在 AWS 上。chart 會將 Moyai 應用程式與沙箱資源安裝到現有叢集中。它不會佈建叢集、VPC、RDS、S3 儲存貯體、Bedrock 存取權、DNS 或 ingress controller。

### 選擇支援服務 {#choose-the-supporting-services}

| 元件 | 僅限 AWS 的目標 | 組態與替代方案 |
| --- | --- | --- |
| 代理程式電腦 | 專用沙箱命名空間中的 EKS Job | `kubernetesSandbox.enabled: true` 會產生 `SANDBOX_PROVIDER=kubernetes` 並安裝 RBAC、配額與網路政策。Modal 與 Lambda 仍是分開的[後端選項](#computer-backends)。 |
| 應用程式資料庫 | AWS 上的 PostgreSQL，例如 RDS，搭配已驗證的 TLS | 在現有的 `databaseSecret` 中設定 `MOYAI_DATABASE_URL`。`postgresql.enabled` 會選取 chart 內建的開發資料庫。 |
| 工作流程服務 | 在 AWS 上託管、具備持久性儲存的 Temporal | 設定 `temporal.address`、`temporal.namespace` 與 `temporal.tls`。「外部」是指在 chart 之外，不一定在 AWS 之外。`temporal.bundled` 會選取開發伺服器；Temporal Cloud 是另一個選項。 |
| 檔案與檢查點 | 具備範圍限定工作負載權限的私有 S3 | 透過 `runtimeSecret` 提供 `OBJECT_STORAGE_*` 設定。Kubernetes 檢查點使用該儲存貯體與專用的 `kubernetesSandbox.checkpointPrefix`。它們需要條件式寫入、SSE-S3 與 SHA-256 總和檢查碼。 |
| 安裝狀態 | 保留的加密儲存空間，例如 EBS | 選取 `persistence.storageClass` 或 `persistence.existingClaim`。請同時保留其簽署／加密金鑰以及資料庫與物件。 |
| 模型推論 | 在 AWS 上託管、路由至已啟用 Bedrock 模型／設定檔的 LiteLLM | 設定 `LITELLM_API_BASE`、`LITELLM_API_KEY` 與 `AGENT_MODEL`。閘道必須公開相容的 Responses API。此路徑仍需要與已簽署的 EKS 部署一起驗證。 |
| Ingress 與身分 | 在 AWS 上託管、經驗證的 HTTPS 端點 | 設定 `publicUrl`、選用的 `brokerUrl`、ingress 與應用程式驗證。chart 不會建立 ingress controller 或 DNS。Cloudflare 是選用的整合。 |
| 產物散布 | 分開驗證的 ECR 鏡像與驗證路徑 | 已發佈的 chart 與兩個應用程式／工作區映像都使用 GHCR。已簽署的預設值會釘選那些參照。ECR 不是該版本工作流程中已驗證的切換選項；也要考量 proxy 與已啟用的相依性映像。 |

Slack 與其他已啟用的整合仍是外部服務。如果需求排除所有非 AWS 網路流量，公開套件下載、登錄存取與模型路徑也需要審查。僅有 EKS 託管並不構成氣隙部署。

若要了解跨節點的應用程式複本，請參閱[高可用性指南](./high_availability.md)。
