---
title: 在 AWS 上部署 Moyai
sidebar_label: AWS 部署
description: 選擇 EKS 託管的代理程式電腦，或 EC2 搭配 Lambda MicroVM。為僅限 AWS 的目標設定各項服務，並檢查已驗證的內容。
---

Moyai 支援兩種 AWS 部署路徑。當代理程式電腦必須在您的叢集內執行時，請選擇 **EKS 搭配隔離的 Kubernetes Job**。Terraform 快速入門請選擇 **EC2 搭配 Lambda MicroVM**。Modal 是選用的；兩種全新的 AWS 路徑都不需要 Modal 憑證。

| 部署 | 應用程式主機 | 代理程式電腦 | 安裝 |
| --- | --- | --- | --- |
| [EKS](#eks-with-kubernetes-computers) | EKS 應用程式 Pod 中的 Moyai 角色 | 每台作用中的電腦一個隔離的 Kubernetes Job | 已簽署的 Helm chart 與 EKS 預設值 |
| [EC2 與 Lambda](#ec2-with-lambda-microvm-computers) | 單一 EC2 主機上的 Docker 服務 | AWS Lambda MicroVM | Terraform 快速入門與原始碼建置的映像 |

:::note[EKS 版本證明了什麼]

[Moyai v0.2.1 版本](https://github.com/BerriAI/moyai/releases/tag/v0.2.1)使用完全相同的已簽署 Helm chart，通過了即時 EKS 執行與復原檢查。其發佈的 chart 與映像使用 GHCR，測試使用真實的開發模型閘道。僅限 ECR 的發佈、僅限 AWS 的模型路由與完整的安裝拓撲仍需驗證。版本說明也揭露了更廣泛的應用程式 CI 尚未完整。{/* keep-version-note */}

:::

## EKS 搭配 Kubernetes 電腦 {#eks-with-kubernetes-computers}

### 僅限 AWS 的目標架構 {#eks-architecture}

![僅限 AWS 的目標：Moyai 與隔離的代理程式 Job 位於不同的 EKS 命名空間，AWS 託管的 Temporal 與 LiteLLM、Bedrock 推論、PostgreSQL、S3 與持續保存的安裝狀態。](./aws-eks-infrastructure.svg)

[開啟完整尺寸的 EKS 架構圖表](./aws-eks-infrastructure.svg)

此圖表描述的目標是應用程式、代理程式電腦、資料與模型推論都留在 AWS。chart 會將 Moyai 應用程式與沙箱資源安裝到現有的叢集中。它不會佈建叢集、VPC、RDS、S3 儲存貯體、Bedrock 存取、DNS 或入口控制器。

全新安裝的 chart 會將 API、協調器、仲介與工作程式容器放在**一個應用程式 Pod** 中，另有路由與啟用容器。這是單一執行個體部署。內附的 PostgreSQL 與 Temporal 是持續保存的開發相依項目；它們不會讓安裝具備高可用性。

### 選擇支援服務 {#choose-the-supporting-services}

這些選擇是在安裝時設定的。它們不是每個對話各自的基礎架構選擇器。

| 元件 | 僅限 AWS 的目標 | 設定與替代方案 |
| --- | --- | --- |
| 代理程式電腦 | 專用沙箱命名空間中的 EKS Job | `kubernetesSandbox.enabled: true` 會產生 `SANDBOX_PROVIDER=kubernetes`，並安裝 RBAC、配額與網路政策。Modal 與 Lambda 仍是各自獨立的[後端選項](./architecture.md#computer-backends)。 |
| 應用程式資料庫 | AWS 上的 PostgreSQL，例如 RDS，並經驗證的 TLS | 在現有的 `databaseSecret` 中設定 `MOYAI_DATABASE_URL`。`postgresql.enabled` 會選用 chart 內附的開發資料庫。 |
| 工作流程服務 | 託管於 AWS、具備耐久保存的 Temporal | 設定 `temporal.address`、`temporal.namespace` 與 `temporal.tls`。「外部」是指在 chart 之外，不一定在 AWS 之外。`temporal.bundled` 會選用開發伺服器；Temporal Cloud 是另一個選項。 |
| 檔案與檢查點 | 具備限定範圍工作負載權限的私有 S3 | 透過 `runtimeSecret` 提供 `OBJECT_STORAGE_*` 設定。Kubernetes 檢查點使用該儲存貯體與專用的 `kubernetesSandbox.checkpointPrefix`。它們需要條件式寫入、SSE-S3 與 SHA-256 檢查碼。 |
| 安裝狀態 | 保留的加密儲存，例如 EBS | 選擇 `persistence.storageClass` 或 `persistence.existingClaim`。除了資料庫與物件之外，也要保留其簽署／加密金鑰。 |
| 模型推論 | AWS 託管的 LiteLLM 路由，連至已啟用的 Bedrock 模型／設定檔 | 設定 `LITELLM_API_BASE`、`LITELLM_API_KEY` 與 `AGENT_MODEL`。閘道必須公開相容的 Responses API。此路由搭配已簽署的 EKS 部署仍需驗證。 |
| 入口與身分 | 託管於 AWS、經驗證的 HTTPS 端點 | 設定 `publicUrl`、選用的 `brokerUrl`、入口與應用程式驗證。chart 不會建立入口控制器或 DNS。Cloudflare 是選用的整合。 |
| 成品發佈 | 另外經驗證的 ECR 鏡像與驗證路徑 | 發佈的 chart 與應用程式／工作區兩種映像都使用 GHCR。已簽署的預設值會釘選這些參照。在該版本工作流程中，ECR 不是已經驗證過的切換選項；也要將 Proxy 與已啟用的相依映像納入考量。 |

Slack 與其他已啟用的整合仍是外部服務。如果需求排除所有非 AWS 的網路流量，公開套件下載、登錄存取與模型路由也需要檢視。僅在 EKS 上託管並不構成隔離部署。

### EKS 先決條件 {#eks-prerequisites}

請在支援的 AWS 區域使用 EKS 1.36 或更新版本，搭配 Auto Mode 與可正常運作的 `isolated-sandbox` RuntimeClass。在執行不受信任的任務之前，請先啟用網路政策強制執行。提供足夠的執行個體容量與子網路 IP、一個專用的沙箱命名空間，以及從應用程式工作程式到沙箱 Pod IP 的 TCP 8443 路由。[完整的 EKS 先決條件](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md#prerequisites)

應用程式與沙箱命名空間必須不同。來賓既不會收到 Kubernetes 服務帳戶權杖，也不會收到資料庫、模型或儲存憑證。檢查點存取使用限定於個別物件的短期 URL。私有 S3 端點或套件鏡像可能需要明確的 `kubernetesSandbox.extraEgress` 規則。

請在安裝之前建立應用程式命名空間，以及現有的 `runtimeSecret` 與 `databaseSecret`。設定 PostgreSQL、Temporal、私有儲存、可連到的模型閘道、經驗證的瀏覽器／仲介路由，以及合適的持續性磁碟區 StorageClass。請將憑證放在 Secret 中，而不是 Helm 值裡。

### 安裝已簽署的 chart {#install-the-signed-chart}

請遵循[版本簽署說明](https://github.com/BerriAI/moyai/releases/tag/v0.2.1)與 [Helm 安裝指南](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#install)。請依據受信任的發佈者身分、OIDC 簽發者、原始碼 SHA 與版本註解，驗證確切的 chart 與兩個映像摘要。這些是無金鑰的 Cosign OCI 簽署，不是供 `helm --verify` 使用的 PGP `.prov` 簽署。

請安裝同一個已驗證的本機封存檔。從中解出 `moyai/files/eks-values.yaml`，並在安裝專屬的值之後套用該預設值：

```bash
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml \
  -f ./verified/eks-values.yaml \
  --wait --timeout 15m
```

該預設值會啟用 Kubernetes 電腦，並釘選相符的應用程式／工作區映像。它不會設定目標圖表中的其他服務。較舊的值檔案無法覆寫其 GHCR 參照，以產生僅限 ECR 的安裝。鏡像需要保留的摘要與簽署／參照成品、受信任的驗證，以及可正常運作的節點拉取。只執行 `helm pull` 再執行 `helm push`，不會帶上 Cosign 簽署。

現有已填入資料的安裝，需要其支援的維護或艦隊推行程序。會變更映像的 `helm upgrade` 不會遷移應用程式資料，也不會將舊的 Modal／Lambda 電腦轉換為 Kubernetes。

### 執行與復原證據 {#execution-and-recovery-evidence}

已簽署的版本執行了一項真實模型任務，建立了一個檔案並安裝了一個套件。一個替換的 EKS Job 還原了兩者，包括檔案權限、一個擴充屬性、一個硬連結與一個符號連結。同一段對話在應用程式重新啟動後繼續進行。三個回合都儲存了已接受、檢查碼與大小相符的 S3 檢查點。TLS 與權杖拒絕檢查都通過了。

驗證使用 Helm 3.20.0。初次安裝等待逾時，因為 AWS 對新的仲介主機名稱保留了一筆否定 DNS 快取項目。在 DNS 恢復後，重試完全相同的 chart 與值就成功了。該版本並不是首次嘗試安裝成功，或完整僅限 AWS 驗證的主張。

檢查點復原會保留已儲存的檔案與已安裝的軟體，而不是即時程序或 RAM。請在預期的環境中驗證實際的模型路由、登錄拉取、網路邊界、資料庫／Temporal 服務與復原。請保留現有電腦所需的舊映像與憑證。

## EC2 搭配 Lambda MicroVM 電腦 {#ec2-with-lambda-microvm-computers}

此 Terraform 部署會在單一私有 EC2 主機上執行 Moyai、Temporal 與 LiteLLM 閘道。工作程式會使用主機的 IAM 角色，透過 LiteLLM 呼叫 Bedrock。它會將 shell 與檔案操作傳送至 Lambda MicroVM。這是單一主機安裝，沒有自動的應用程式容錯移轉。

### 基礎架構 {#infrastructure}

![EC2 與 Lambda 部署圖，顯示通往 EC2 的 HTTPS 入口、透過 LiteLLM 的 Bedrock 推論、用於工具的 Lambda MicroVM、用於應用程式資料的 RDS、用於檔案與檢查點的 S3，以及用於安裝金鑰與 Temporal 的 EBS。](./aws-infrastructure.svg)

[開啟完整尺寸的 EC2 與 Lambda 基礎架構圖表](./aws-infrastructure.svg)

瀏覽器透過 HTTPS 負載平衡器連到 EC2。操作者透過 Systems Manager 連到主機。RDS PostgreSQL 儲存應用程式記錄。S3 儲存已儲存的檔案與工作區檢查點。加密的 EBS 存放安裝金鑰與 Temporal 的資料庫。MicroVM 來賓沒有 IAM 執行角色或模型憑證。

### 開始之前 {#before-you-start}

請使用您的帳戶可以建置映像並啟動 **Lambda MicroVM** 的 AWS 區域。您還需要一個已啟用的 Bedrock 模型或推論設定檔、一個現有的公開 Route 53 託管區域、一個未使用的主機名稱，以及佈建堆疊與執行 SSM 命令的權限。即使沒有任務在執行，堆疊仍會產生主機、網路與儲存的費用。

安裝 Git、AWS CLI、Terraform 1.9 或更新版本（但低於 2.0）、具備 AMD64 Buildx 建置器的 Docker，以及 [uv](https://docs.astral.sh/uv/)。原始碼建置需要 Python 3.13、Node.js 22 或更新版本，以及 Rust 1.88 或更新版本。{/* keep-python-version */}

### 1. 佈建基礎架構 {#1-provision-the-infrastructure}

```bash
git clone https://github.com/BerriAI/moyai.git
cd moyai
uv sync --frozen
aws sts get-caller-identity
cp deploy/aws/terraform.tfvars.example deploy/aws/terraform.tfvars
```

請確認目標 AWS 帳戶。在 `deploy/aws/terraform.tfvars` 中設定資源名稱、區域、主機名稱、Route 53 區域、Bedrock 模型 ID，以及允許的推論 ARN。跨區域推論設定檔需要其本身的 ARN 與目的地模型 ARN。第一次套用時，讓 `moyai_image` 保持未設定。對於打算保留的安裝，請先設定加密的遠端 Terraform 狀態與鎖定。

```bash
terraform -chdir=deploy/aws init
terraform -chdir=deploy/aws plan -out=installation.tfplan
terraform -chdir=deploy/aws apply installation.tfplan
```

### 2. 建置並釘選應用程式映像 {#2-build-and-pin-the-application-image}

映像與部署指令碼請使用相同的簽出。從 repository 根目錄，將映像發佈到 Terraform 建立的 ECR 儲存庫。

```bash
MOYAI_REPOSITORY=$(terraform -chdir=deploy/aws output -raw application_repository)
MOYAI_REVISION=$(git rev-parse HEAD)
MOYAI_REGION=$(terraform -chdir=deploy/aws output -json quickstart | python3 -c 'import json,sys; print(json.load(sys.stdin)["region"])')

aws ecr get-login-password --region "$MOYAI_REGION" |
  docker login --username AWS --password-stdin "${MOYAI_REPOSITORY%%/*}"
docker buildx build --platform linux/amd64 \
  --build-arg MOYAI_BUILD_SHA="$MOYAI_REVISION" \
  --tag "$MOYAI_REPOSITORY:$MOYAI_REVISION" --push .
docker logout "${MOYAI_REPOSITORY%%/*}"

aws ecr describe-images --region "$MOYAI_REGION" \
  --repository-name "${MOYAI_REPOSITORY#*/}" \
  --image-ids "imageTag=$MOYAI_REVISION" \
  --query 'imageDetails[0].imageDigest' --output text
```

將 `terraform.tfvars` 中的 `moyai_image` 設定為儲存庫 URL，後面加上 `@` 與回傳的 `sha256:` 摘要。套用更新後的設定。

```bash
terraform -chdir=deploy/aws plan -out=application.tfplan
terraform -chdir=deploy/aws apply application.tfplan
```

### 3. 安裝並登入 {#3-install-and-sign-in}

在 Secrets Manager 中產生安裝憑證、建置 ARM64 來賓映像，並在 EC2 上安裝服務。以下第一個命令會設定僅限瀏覽器的安裝。若要在安裝時啟用 Slack，請在此步驟提供 [Slack 設定](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#2-initialize-credentials-outside-terraform)。

```bash
uv run python deploy/aws/quickstart.py secrets
uv run python deploy/aws/quickstart.py image
uv run python deploy/aws/quickstart.py install
uv run python deploy/aws/quickstart.py status
terraform -chdir=deploy/aws output -raw app_url
```

`status` 回報安裝成功後，請開啟 `app_url`。使用 Secrets Manager 中該安裝執行階段秘密的 `WORKSPACE_PASSWORD`，以 `admin` 身分登入。若要找到該秘密，請執行 `terraform -chdir=deploy/aws output -raw runtime_secret_arn`。

### 4. 驗證執行與復原 {#4-verify-execution-and-recovery}

[執行檔案任務](./setup.md#check-the-model-connection)並下載結果。在該工作階段的 VM 閒置並暫停之後，請在同一個對話中要求 Moyai 讀取該檔案。在生命週期到期之前，同一個 VM 可以帶著完整的記憶體與程序繼續執行。

到期之後，更換的 VM 會還原最後接受的 S3 檔案系統檢查點。請保留參照的來賓映像版本，並對檢查點使用 S3 託管加密（SSE-S3）。若要驗證部署，請同時測試暫停/還原與到期後的復原。[MicroVM 復原檢查](https://github.com/BerriAI/moyai/blob/main/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance)

若要變更現有安裝，請遵循[維護程序](https://github.com/BerriAI/moyai/blob/main/deploy/docker/README.md#maintenance-upgrades)。若要移除試用，請遵循 [AWS 清理指南](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#operations-upgrades-and-teardown)，處理保留的儲存貯體、來賓映像、ECR 映像與備份。
