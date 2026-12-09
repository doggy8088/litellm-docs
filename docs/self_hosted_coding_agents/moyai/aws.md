---
title: 在 EC2 上使用 Lambda MicroVM 部署 Moyai
sidebar_label: EC2 快速入門
description: 使用 Terraform 在私有 EC2 主機上部署 Moyai，在 Lambda MicroVM 中執行代理程式命令，並驗證工作階段可以復原其檔案。
---

<span id="ec2-with-lambda-microvm-computers" />

若是您的首次 AWS 部署，請使用此快速入門。您在一台私有 EC2 主機上執行 Moyai、Temporal 與 LiteLLM 閘道。工作程式會使用主機的 IAM 角色，透過 LiteLLM 呼叫 Bedrock，並將 shell 與檔案命令傳送至 Lambda MicroVM。單一主機沒有自動的應用程式容錯移轉。

若已有 EKS 叢集，請[使用 Helm 安裝 Moyai](./helm.md)。

## 基礎架構 {#infrastructure}

![EC2 與 Lambda 部署圖，顯示通往 EC2 的 HTTPS 入口、透過 LiteLLM 的 Bedrock 推論、用於工具的 Lambda MicroVM、用於應用程式資料的 RDS、用於檔案與檢查點的 S3，以及用於安裝金鑰與 Temporal 的 EBS。](./aws-infrastructure.svg)

[開啟完整尺寸的 EC2 與 Lambda 基礎架構圖表](./aws-infrastructure.svg)

瀏覽器透過 HTTPS 負載平衡器連到 EC2。操作者透過 Systems Manager 連到主機。RDS PostgreSQL 儲存應用程式記錄。S3 儲存已儲存的檔案與工作區檢查點。加密的 EBS 存放安裝金鑰與 Temporal 的資料庫。MicroVM 來賓沒有 IAM 執行角色或模型憑證。

## 開始之前 {#before-you-start}

請使用您的帳戶可以建置映像並啟動 **Lambda MicroVM** 的 AWS 區域。您還需要一個已啟用的 Bedrock 模型或推論設定檔、一個現有的公開 Route 53 託管區域、一個未使用的主機名稱，以及佈建堆疊與執行 SSM 命令的權限。即使沒有任務在執行，堆疊仍會產生主機、網路與儲存的費用。

安裝 Git、AWS CLI、Terraform 1.9 或更新版本（但低於 2.0）、具備 AMD64 Buildx 建置器的 Docker，以及 [uv](https://docs.astral.sh/uv/)。原始碼建置需要 Python 3.13、Node.js 22 或更新版本，以及 Rust 1.88 或更新版本。{/* keep-python-version */}

## 1. 佈建基礎架構 {#1-provision-the-infrastructure}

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

## 2. 建置並釘選應用程式映像 {#2-build-and-pin-the-application-image}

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

## 3. 安裝並登入 {#3-install-and-sign-in}

在 Secrets Manager 中產生安裝憑證、建置 ARM64 來賓映像，並在 EC2 上安裝服務。以下第一個命令會設定僅限瀏覽器的安裝。若要在安裝時啟用 Slack，請在此步驟提供 [Slack 設定](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#2-initialize-credentials-outside-terraform)。

```bash
uv run python deploy/aws/quickstart.py secrets
uv run python deploy/aws/quickstart.py image
uv run python deploy/aws/quickstart.py install
uv run python deploy/aws/quickstart.py status
terraform -chdir=deploy/aws output -raw app_url
```

`status` 回報安裝成功後，請開啟 `app_url`。使用 Secrets Manager 中該安裝執行階段秘密的 `WORKSPACE_PASSWORD`，以 `admin` 身分登入。若要找到該秘密，請執行 `terraform -chdir=deploy/aws output -raw runtime_secret_arn`。

## 4. 驗證執行與復原 {#4-verify-execution-and-recovery}

[執行檔案任務](./setup.md#check-the-model-connection)並下載結果。在該工作階段的 VM 閒置並暫停之後，請在同一個對話中要求 Moyai 讀取該檔案。在生命週期到期之前，同一個 VM 可以帶著完整的記憶體與程序繼續執行。

到期之後，更換的 VM 會還原最後接受的 S3 檔案系統檢查點。請保留參照的來賓映像版本，並對檢查點使用 S3 託管加密（SSE-S3）。若要驗證部署，請同時測試暫停/還原與到期後的復原。[MicroVM 復原檢查](https://github.com/BerriAI/moyai/blob/main/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance)

若要變更現有安裝，請遵循[維護程序](https://github.com/BerriAI/moyai/blob/main/deploy/docker/README.md#maintenance-upgrades)。若要移除試用，請遵循 [AWS 清理指南](https://github.com/BerriAI/moyai/blob/main/deploy/aws/README.md#operations-upgrades-and-teardown)，處理保留的儲存貯體、來賓映像、ECR 映像與備份。
