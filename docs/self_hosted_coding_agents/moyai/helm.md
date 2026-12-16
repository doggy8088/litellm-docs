---
title: 使用 Helm 在 EKS 上安裝 Moyai
sidebar_label: 使用 Helm 安裝
description: 使用已簽署的 Helm chart，將 Moyai 安裝在現有的 EKS 叢集上。在 AWS Lambda MicroVM 中或隔離的 Kubernetes pod 中執行代理程式命令。
---

{/* keep-version-note */}

以下步驟適用於在 EKS 上全新安裝 Moyai。兩種 workspace 選項都使用同一份已簽署的 Helm chart。在步驟 5 中，選擇代理程式命令要在 Lambda MicroVM 中執行，還是在您的叢集內的 pod 中執行。

![Moyai 在 EKS 上執行，並連線至 PostgreSQL、Temporal、LiteLLM 與 S3。worker 將命令傳送至隔離的 Kubernetes Job 或 Lambda MicroVM。兩者都使用 S3 存放 workspace 檢查點。](./helm-infrastructure.svg)

[開啟完整尺寸的 EKS 部署圖](./helm-infrastructure.svg)

## 1. 準備您的 EKS 叢集 {#deploy-moyai-on-eks}

請使用 Helm 3.19 或更新版本，以及 EKS 1.29 或更新版本。若要使用叢集內的 workspace，請使用啟用 Auto Mode 的 EKS 1.36 或更新版本。確認 `kubectl` 指向您想要的叢集。

```bash
kubectl config current-context
helm version --short
```

如果 `moyai` namespace 不存在，請建立它。

```bash
kubectl create namespace moyai
```

為 Moyai UI 與 broker 設定 HTTPS。broker 路由在啟動期間必須能連到應用程式 pod。[Ingress 需求](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#prerequisites-and-secrets)

## 2. 加入您的憑證 {#2-add-your-credentials}

使用您的 secret 管理工具，在 `moyai` namespace 中建立兩個 Kubernetes Secret。本指南使用現有的 PostgreSQL 資料庫、Temporal namespace、私有 S3 儲存貯體與 LiteLLM 閘道。

| Secret | 要設定的金鑰 |
| --- | --- |
| `moyai-runtime` | `OBJECT_STORAGE_BUCKET`、`OBJECT_STORAGE_REGION`、`LITELLM_API_BASE`、`LITELLM_API_KEY`、`AGENT_MODEL` |
| `moyai-database` | 您的 PostgreSQL 資料庫的 `MOYAI_DATABASE_URL` |

選擇支援 Responses API 的模型。透過 Moyai 的 IAM 角色或儲存憑證，讓它存取該儲存貯體。若要使用密碼登入，請將 `moyai-runtime` 中的 `WORKSPACE_PASSWORD` 設定為至少 16 個字元。確認兩個 Secret 都存在。[Secret 設定](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#prerequisites-and-secrets)

```bash
kubectl get secret moyai-runtime moyai-database -n moyai
```

## 3. 下載並驗證 chart {#3-download-and-verify-the-chart}

從您要保留 Helm values 的目錄執行這些命令。

```bash
mkdir -p verified
curl -fL https://github.com/BerriAI/moyai/releases/download/v0.2.1/moyai-0.2.1.tgz \
  -o ./verified/moyai-0.2.1.tgz
shasum -a 256 ./verified/moyai-0.2.1.tgz
```

依照 [v0.2.1 Cosign 說明](https://github.com/BerriAI/moyai/releases/tag/v0.2.1)驗證 chart 與映像簽章。確認上面的雜湊值與發行說明中已驗證的 chart 封存檔相符。

## 4. 儲存您的安裝設定 {#4-save-your-installation-settings}

將以下內容儲存為 `installation.yaml`。把範例 URL、Temporal namespace 與儲存類別換成您自己的。Moyai 的安裝金鑰請使用保留式（retained）、已加密的儲存類別。

```yaml
publicUrl: https://moyai.example.com
runtimeSecret: moyai-runtime
databaseSecret: moyai-database
temporal:
  address: temporal.example.com:7233
  namespace: moyai
  tls: true
persistence:
  storageClass: retained-encrypted-ebs
```

## 5. 選擇代理程式命令的執行位置 {#5-choose-where-agent-commands-run}

依照以下兩個選項中的**一個**操作。兩者都會產生步驟 6 要用的 `workspace-values.yaml`。您的選擇適用於新的 workspace。

### EKS + Lambda MicroVM {#eks-with-lambda-workspaces}

如果您希望由 AWS 管理 workspace 容量，我們建議使用 Lambda MicroVM。Moyai 在 EKS 上執行，並將代理程式命令傳送至 Lambda。

<span id="prepare-the-lambda-workspace" />

在您的帳戶可以使用 Lambda MicroVM 的區域中，[建置 Moyai guest 映像](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md)。當映像版本回報 `SUCCESSFUL` 時，複製它的 ARN 與版本。選擇一個使用 S3 管理加密（SSE-S3）的私有 S3 儲存貯體，以及這次安裝的檢查點前綴。

授予 worker [MicroVM、網路連接器與 S3 權限](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#provision-and-connect)。允許它連到 MicroVM 端點與 S3。以下範例中，請設定 [IAM 角色](https://docs.aws.amazon.com/eks/latest/userguide/associate-service-account-role.html)，信任 `moyai` namespace 中的 `moyai` service account。

<span id="install-with-lambda-values" />

將以下內容儲存為 `workspace-values.yaml`。換上角色 ARN、區域、映像 ARN 與版本，以及檢查點儲存貯體。版本請保留引號。

```yaml
serviceAccount:
  name: moyai
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/moyai-worker
kubernetesSandbox:
  enabled: false
config:
  SANDBOX_PROVIDER: lambda
  LAMBDA_REGION: us-east-1
  LAMBDA_IMAGE: arn:aws:lambda:us-east-1:123456789012:microvm-image:moyai-workspace
  LAMBDA_IMAGE_VERSION: "1.0"
  LAMBDA_CHECKPOINT_BUCKET: example-moyai-checkpoints
  LAMBDA_CHECKPOINT_PREFIX: moyai/lambda
```

### 使用叢集內 pod 的純 AWS 架構 {#eks-with-kubernetes-computers}

Moyai 將每個使用中的 workspace 以 Kubernetes Job 的形式，執行在獨立的 sandbox namespace 中。如果代理程式命令必須留在您的叢集內，請選擇這個選項。若要用 Terraform 管理 release，請參閱[使用 Terraform 在 EKS 上部署 Moyai](./terraform.md)，其中有 16 GiB workspace 範例。

<span id="eks-prerequisites" />

確認 Auto Mode 提供 sandbox 執行階段。啟用網路政策強制執行，並允許 Moyai worker 以 TCP 8443 連到 sandbox pod IP。給予 worker 用於檢查點的 S3 存取權。[叢集與儲存先決條件](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md#prerequisites)

```bash
kubectl get runtimeclass isolated-sandbox
```

從已驗證的 chart 中擷取叢集內設定。這會建立 `workspace-values.yaml`，並釘選應用程式與 workspace 映像。

```bash
tar -xOf ./verified/moyai-0.2.1.tgz moyai/files/eks-values.yaml > workspace-values.yaml
```

[純 AWS 架構圖與支援服務](./architecture.md#eks-architecture)

## 6. 安裝 Moyai {#install-the-signed-chart}

使用您儲存的兩個檔案執行 Helm。把 `workspace-values.yaml` 放在最後，讓 Helm 套用您的 workspace 選擇。Helm 完成後，確認應用程式 pod 顯示 `Ready`。

```bash
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml -f workspace-values.yaml \
  --wait --timeout 15m
kubectl get pods -n moyai
```

## 7. 測試 workspace {#7-test-a-workspace}

開啟步驟 4 的 `publicUrl`，登入並開始新的對話。請代理程式**將 `hello` 寫入 `/workspace/hello.txt` 並回報它的 SHA-256 檢查碼**。依您的選擇，確認 AWS 顯示新的 MicroVM，或 Kubernetes 在 sandbox namespace 中顯示 Job。

<span id="verify-lambda-workspace-recovery" />

若要測試復原，請等 Moyai 接受 S3 中的檢查點。終止測試用的 MicroVM，或刪除測試用的 Job。在同一個對話中，請代理程式讀取既有檔案並回報它的檢查碼。檢查碼應該與第一輪的相符。[Lambda 復原檢查](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance) · [Kubernetes 復原檢查](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md)

<span id="execution-and-recovery-evidence" />

我們已在 [v0.2.1](https://github.com/BerriAI/moyai/releases/tag/v0.2.1) 中驗證使用叢集內 Job 的復原。EKS + Lambda 復原在這個版本仍需要實際測試。

隨著 Temporal 佇列成長而需要新增工作者時，請[在您的 HA 版本上設定工作者池](./high_availability.md#scale-workers-independently)。
