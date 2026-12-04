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

Modal 仍是快速入門的預設值。目前的執行階段也支援 EKS 託管的 Kubernetes Job 與 AWS Lambda MicroVM。無論使用哪一種提供者，代理程式執行都由工作程式與 Temporal 負責；電腦則執行工作區命令。

| 後端 | 電腦的執行位置 | 如何選取 |
| --- | --- | --- |
| Modal | Modal 沙箱 | `SANDBOX_PROVIDER=modal`，[Docker 快速入門](./setup.md)中的預設值 |
| EKS Kubernetes Job | 您 EKS 叢集內專用命名空間中，每台作用中的電腦一個隔離的 Job | Helm 中設定 `kubernetesSandbox.enabled: true`；[已簽署的 EKS 預設值](./aws.md#eks-with-kubernetes-computers)會啟用它並釘選兩個映像 |
| Lambda MicroVM | AWS Lambda MicroVM 服務，與 EKS 分開 | `SANDBOX_PROVIDER=lambda` 與必要的 `LAMBDA_*` 設定；請參閱 [EC2／Lambda 快速入門](./aws.md#ec2-with-lambda-microvm-computers) |

EKS 電腦使用 `isolated-sandbox` RuntimeClass，需要 EKS 1.36 以上版本、Auto Mode 與強制執行的網路政策。它們不會呼叫 Lambda MicroVM 服務。全新的僅限 Kubernetes 安裝不需要 Modal 憑證。[EKS 先決條件與復原](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md)

提供者選取是安裝設定。變更它會影響新的電腦；現有的電腦與已接受的檢查點會保留原來的提供者與映像。請保留繼續使用它們所需的憑證與映像。變更預設值不會遷移現有的工作區。

在 EKS 上託管 Moyai，並不會自動選取 Kubernetes 電腦，也不會將其模型閘道、資料庫與 Temporal 服務移到 AWS。請在 [AWS 架構指南](./aws.md#choose-the-supporting-services)中分別選擇這些元件。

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
