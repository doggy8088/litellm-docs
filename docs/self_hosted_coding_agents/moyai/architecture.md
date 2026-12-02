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

[Docker 快速入門](./setup.md)使用 Modal 沙箱。[AWS 部署](./aws.md)使用 Lambda MicroVM。原始碼安裝在 EKS 上，可以將沙箱以[隔離的 Kubernetes Jobs](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md)形式執行。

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
