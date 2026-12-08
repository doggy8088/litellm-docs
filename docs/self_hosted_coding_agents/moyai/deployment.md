---
title: 為團隊部署 Moyai
sidebar_label: 團隊部署
description: 為持續運作的 Moyai 安裝選擇 Docker Compose、Helm 或 AWS Terraform 部署方式，並規劃要備份哪些狀態。
---

{/* keep-version-note */}

| 如果您有… | 請使用… | 指令執行位置 |
| --- | --- | --- |
| 具備 Docker Compose 的伺服器 | [Docker 發布套件](#docker-compose) | 預設為 Modal，或 AWS Lambda MicroVM |
| Kubernetes 叢集 | [Moyai Helm chart](#kubernetes) | 預設為 Modal；[簽署的 EKS 預設配置](./aws.md#eks-with-kubernetes-computers) 會在符合資格的 EKS 叢集上選取隔離的 Kubernetes Jobs |
| 具備 Lambda MicroVM 與 Bedrock 存取權的 AWS 帳號 | [AWS Terraform 部署](./aws.md#ec2-with-lambda-microvm-computers) | 您 AWS 帳號中的 Lambda MicroVM |

下方的 Docker 與 Helm 範例使用較舊的 [Moyai v0.1.6 版本](https://github.com/BerriAI/moyai/releases/tag/v0.1.6)。兩個套件都釘選同一修訂版的應用程式映像。若要使用簽署的 EKS 版本，請參閱 [AWS 安裝指南](./aws.md#install-the-signed-chart)。

## Docker Compose {#docker-compose}

主機請使用 Docker Compose 2.30 或更新版本。準備 HTTPS 來源、具備空白安裝結構描述的 PostgreSQL 資料庫、私有 S3 相容儲存貯體，以及具備 Responses 支援模型的 LiteLLM 閘道。預設沙箱提供者需要 Modal 權杖。您可以使用現有的 Temporal 命名空間，或啟動內建的 Temporal 服務。

在 Docker 主機上下載並解壓縮此版本。

```bash
curl -fLO https://github.com/BerriAI/moyai/releases/download/v0.1.6/moyai-docker.tar.gz
tar -xzf moyai-docker.tar.gz
cd moyai-docker
```

從您的密鑰管理員匯出主機、資料庫、儲存空間、模型與沙箱設定。此套件的 `README.md` 提供完整的環境範例。使用內建 Temporal 伺服器啟動一個應用程式容器。

```bash
export MOYAI_TEMPORAL_MODE=bundled
sh moyai.sh up
sh moyai.sh status
```

若要使用各自獨立的 API、coordinator、broker 與 worker 容器，請在**首次啟動前**匯出 `MOYAI_INSTALL_TOPOLOGY=split`。若要使用現有的 Temporal 服務，請以其位址、命名空間與憑證取代內建設定。[版本設定與拓撲選項](https://github.com/BerriAI/moyai/blob/v0.1.6/deploy/docker/README.md#first-installation)

開啟您的 HTTPS 來源並以 `admin` 身分登入。若由安裝程式產生密碼，請使用 `sh moyai.sh password` 私下取回密碼。接著[執行檔案任務](./setup.md#check-the-model-connection)以驗證模型與沙箱。

## Kubernetes {#kubernetes}

此版本 chart 會將四個 Moyai 角色執行在**同一個 pod** 中。它需要 Kubernetes 1.29+、Helm 3.19+、現有命名空間、私有儲存貯體、持續性儲存空間，以及支援串流與 WebSockets 的 ingress。broker 路由必須在啟動期間可連線。持續運作的團隊部署請使用外部 PostgreSQL 與 Temporal。此 chart 也為開發用途提供內建服務。

為您的來源、儲存空間與 Temporal 命名空間建立執行階段與資料庫 Secret 以及 `values.yaml`。請參考[版本 chart 的先決條件與 values 範例](https://github.com/BerriAI/moyai/blob/v0.1.6/charts/moyai/README.md#prerequisites-and-secrets)。從含有 values 檔案的目錄，將其安裝到已準備好的命名空間。

```bash
helm install moyai oci://ghcr.io/berriai/charts/moyai \
  --version 0.1.6 --namespace moyai --values values.yaml
kubectl get pods --namespace moyai
```

pod 就緒後，開啟已設定的來源並[執行檔案任務](./setup.md#check-the-model-connection)。若要在 EKS 上執行**沙箱本身**，請使用較新的[簽署 Helm chart 與 EKS 預設配置](./aws.md#eks-with-kubernetes-computers)，它們會釘選應用程式與工作區映像。該路徑需要 EKS 1.36+、Auto Mode 與強制執行的 network policy。上述較舊的安裝指令不會選取它。

若要跨兩個可用區執行 Moyai 應用程式複本，請參閱[為高可用性部署 Moyai](./high_availability.md)，了解所需的 chart 以及切換您 release 的步驟。

## 備份與升級 {#backups-and-upgrades}

請備份此安裝的簽章與加密金鑰，並搭配 PostgreSQL、所參照的物件與檢查點，以及 Temporal 持續性資料。登入、開啟已儲存的檔案並繼續其對話，以測試還原。

若要更換映像，請使用該版本的 [Docker 維護程序](https://github.com/BerriAI/moyai/blob/v0.1.6/deploy/docker/README.md#maintenance-upgrades)或 [Helm 升級指南](https://github.com/BerriAI/moyai/blob/v0.1.6/charts/moyai/README.md#restart-recovery-and-upgrades)。變更執行中安裝的拓撲、資料庫或物件儲存空間需要執行遷移。
