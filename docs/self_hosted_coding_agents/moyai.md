---
title: Moyai
sidebar_label: 概覽
description: 給自行架設的程式設計代理程式指派任務，在隔離的工作區中執行命令，並審查其檔案或 pull request。
hide_table_of_contents: true
---

import styles from '@site/src/components/Moyai/styles.module.css';

Moyai 是自行架設的程式設計代理程式。您可以在瀏覽器中，或從已連接的 Slack 工作區，給它一個任務。例如，請它修正一個失敗的測試。它可以簽出已連接的 repository、編輯程式碼、在沙箱中執行測試，並開啟 pull request 供您審查。

{/* Keep gateway setup bookmarks from earlier versions of this page. */}
<span id="how-moyai-uses-litellm" />
<span id="step-1-add-the-models" />
<span id="step-2-create-a-virtual-key-for-moyai" />
<span id="step-3-set-the-gateway-in-moyai" />
<span id="step-4-do-a-test-of-the-connection" />
<span id="troubleshooting" />
<span id="prerequisites" />

[使用 Docker 執行您的第一個任務](./moyai/setup.md) · [查看 Moyai 如何執行任務](./moyai/architecture.md)

## 選擇您的基礎架構 {#choose-your-infrastructure}

若要進行本機試用，請搭配 Modal 使用 [Docker 快速入門](./moyai/setup.md)。若是您的首次 AWS 部署，請遵循 [EC2 快速入門](./moyai/aws.md)。您在一台 EC2 主機上執行 Moyai，並在 Lambda MicroVM 中執行代理程式命令。

如果您有 EKS 叢集，請[使用 Helm 安裝 Moyai](./moyai/helm.md)。使用 Lambda MicroVM 取得 AWS 管理的運算，或使用隔離的 Kubernetes pod，讓代理程式命令保留在您的叢集內。

<figure className={styles.figure}>
  <img src="/img/moyai/composer.png" alt="Moyai 聊天編寫器，包含建立、執行並儲存 Python 檔案的請求。" width="1100" height="675" />
  <figcaption>全新 Moyai 工作區中的第一個任務。您可以在連接 repository 之前先試試看。</figcaption>
</figure>

## 託管與成本 {#see-agent-spend}

您自行託管 Moyai 應用程式與工作程式。工作程式會透過您的 LiteLLM 閘道呼叫模型，並將 shell 命令傳送到一台隔離的電腦。關閉瀏覽器後，只要工作程式仍在線上，任務就會繼續執行。

<span id="track-spend" />

您需要支付模型呼叫、沙箱運算與儲存的費用。管理員可以在 **Settings → Spend & usage** 中查看已記錄的模型費用。[Moyai 如何計算模型成本](./moyai/architecture.md#cost-accounting)

<span id="more-information" />

若要共用安裝，請選擇 [Docker Compose、Kubernetes 或 AWS](./moyai/deployment.md)。Moyai 目前處於 [Beta](../development_stages.md#beta) 階段。
