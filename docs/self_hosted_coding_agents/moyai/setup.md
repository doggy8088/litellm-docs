---
title: 執行您的第一個 Moyai 任務
sidebar_label: Docker 快速入門
description: 在您的筆電上使用 Docker 啟動 Moyai，連接 LiteLLM 模型與 Modal 沙箱，並下載代理程式建立的檔案。
---

import styles from '@site/src/components/Moyai/styles.module.css';

此快速入門會在您的筆電上執行 Moyai，使用您的 LiteLLM 閘道進行模型呼叫，並在您的 Modal 工作區中執行命令。您會請代理程式撰寫一個 Python 檔案、執行它，並將它回傳供下載。您需要 Docker、一個 LiteLLM 虛擬金鑰，以及一組 Modal token。您的模型提供者與 Modal 會依使用量收費。

## 1. 連接您的模型與沙箱 {#configure-litellm}

在您的 LiteLLM 閘道中，選擇一個支援 **Responses API** 與工具呼叫的模型。在 **Virtual Keys** 中，建立一個可以存取該模型的金鑰。請使用閘道提供的確切模型名稱。在 Modal 中，為您希望執行命令的工作區建立一個 token。[LiteLLM 虛擬金鑰](/docs/proxy/virtual_keys) · [Modal token 設定](https://modal.com/settings/tokens)

在 **Bash** shell 中，替換以下三個範例值。請使用閘道的 HTTPS API 基底，包含 `/v1`。Moyai 容器必須能夠連到它。

```bash
export LITELLM_API_BASE=https://gateway.example.com/v1
export AGENT_MODEL=your-gateway-model
export MODAL_TOKEN_ID=your-modal-token-id
```

請輸入兩個秘密，並為本地 `admin` 帳戶選擇一個密碼。這些提示會隱藏您輸入的內容。

```bash
read -rsp 'LiteLLM virtual key: ' LITELLM_API_KEY && echo
read -rsp 'Modal token secret: ' MODAL_TOKEN_SECRET && echo
read -rsp 'Choose a Moyai sign-in password: ' WORKSPACE_PASSWORD && echo
export LITELLM_API_KEY MODAL_TOKEN_SECRET WORKSPACE_PASSWORD
```

## 2. 啟動 Moyai {#2-start-moyai}

請在同一個 shell 中執行此命令。Docker 會將應用程式綁定到您的筆電，並為您的資料建立一個具名磁碟區。第一次啟動可能需要幾分鐘，因為本地 Temporal 伺服器正在啟動。

```bash
docker run -d --name moyai --init --restart unless-stopped \
  --stop-timeout 90 -p 127.0.0.1:8787:8787 -v moyai-data:/data \
  -e WORKSPACE_PASSWORD -e LITELLM_API_BASE -e LITELLM_API_KEY \
  -e AGENT_MODEL -e MODAL_TOKEN_ID -e MODAL_TOKEN_SECRET \
  ghcr.io/berriai/moyai:quickstart \
  moyai dev --host 0.0.0.0 --port 8787
```

請開啟 [您筆電上的 Moyai](http://localhost:8787)，並以 `admin` 身分使用您選擇的密碼登入。

## 3. 建立並下載檔案 {#check-the-model-connection}

請在新的工作階段中傳送以下內容。它會同時測試模型連接與沙箱。

> 建立 /workspace/hello.py，印出 Hello from Moyai。執行它，並將 hello.py 儲存以供下載。

請在結果中尋找 `Hello from Moyai`。在對話中開啟 **hello.py**。您也可以選擇 **Open side panel → Add panel tab (+) → Files** 並選取它。選擇 **Download original** 以保留一份副本。在同一個聊天中，請代理程式變更問候語並再次執行。

<figure className={styles.figure} style={{maxWidth: 409}}>
  <img src="/img/moyai/file-task.png" alt="在 Moyai 中開啟的 hello.py 檔案，包含其 Python 原始碼與 Download original 控制項。" width="409" height="200" />
  <figcaption>快速入門任務中儲存的檔案。</figcaption>
</figure>

若要停止試用，請執行 `docker stop moyai`。執行 `docker start moyai` 即可重新開啟。請保留 `moyai-data` 磁碟區，以保留您的帳戶、對話與已儲存的檔案。

## 檢查模型用量 {#track-spend}

身為管理員，請開啟 **Settings → Spend & usage** 以檢查已記錄的用量。一個任務可能會發出數個模型請求。尚未到達的閘道成本會顯示為未知。[模型成本計算](./architecture.md#cost-accounting)

## 疑難排解 {#troubleshooting}

| 症狀 | 檢查項目 |
| --- | --- |
| 登入頁面打不開 | 執行 `docker ps -a --filter name=moyai` 與 `docker logs --tail 50 moyai` 以檢查啟動狀態。 |
| 第一次模型呼叫失敗 | 請從容器內檢查閘道 URL、金鑰的模型存取權，以及對 Responses 與工具呼叫的支援。在容器內，`localhost` 指的是容器本身。 |
| Moyai 有回應，但無法執行命令 | 請檢查 Modal token ID 與秘密是否屬於同一個工作區，以及它是否可以建立沙箱。第一個任務可能需要建置工作區映像。 |

若要使用 PostgreSQL 與私有物件儲存進行常駐安裝，請參閱 [為團隊部署 Moyai](./deployment.md)。
