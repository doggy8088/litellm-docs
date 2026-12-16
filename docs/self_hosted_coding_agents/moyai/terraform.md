---
title: 使用 Terraform 在 EKS 上部署 Moyai
sidebar_label: EKS 與 Terraform
toc_max_heading_level: 3
description: 使用 Terraform 在 EKS 上安裝 Moyai。設定每個 workspace 的 CPU 與記憶體、在隔離 pod 中檢查 JVM heap，並查閱 chart 預設值。
---

import styles from '@site/src/css/moduleReference.module.css';

# 使用 Terraform 在 EKS 上部署 Moyai {#deploy-moyai-on-eks-with-terraform}

{/* keep-version-note */}

使用 Terraform Helm provider 在您的 EKS 叢集上安裝 Moyai。Moyai 會為每個使用中的 workspace 建立一個 Kubernetes Job。在此範例中，您的代理程式在具備 **4 vCPU 與 16 GiB 記憶體**的隔離 pod 中執行命令。

## 先決條件 {#prerequisites}

安裝 Terraform 1.x（1.9 或更新版本）與 `kubectl`。在 Kubernetes 1.36 或更新版本上使用 EKS Auto Mode。啟用網路政策強制執行，並允許 Moyai worker 以 TCP 8443 連到 sandbox pod IP。[EKS 叢集設定](https://github.com/aws-samples/sample-eks-docs/tree/main/agents/terraform) · [Sandbox 先決條件](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#prerequisites)

建立 `moyai` namespace 並設定 HTTPS ingress。選擇具備 `Retain` 回收原則的加密儲存類別。在此範例中使用外部 PostgreSQL 與 Temporal，並授予 worker 存取私人 S3 bucket 以存放檢查點。[高可用性與內建 Temporal](./high_availability.md)

在 `moyai` namespace 中建立兩個 Kubernetes Secrets。將您的 LiteLLM 閘道憑證、Responses API 模型名稱與 bucket 設定放在 `moyai-runtime` 中。將 PostgreSQL URL 儲存在 `moyai-database` 中。將 Secret 名稱傳給 Terraform，以避免憑證進入 state。[必要的 Secret keys](https://github.com/BerriAI/moyai/blob/v0.3.0/charts/moyai/README.md#prerequisites-and-secrets)

若要建立新的閘道，請參閱[使用 Terraform 部署 LiteLLM](../../proxy/deploy/terraform.md)。若要管理 teams 與 virtual keys，請使用 [LiteLLM Terraform provider](../../proxy/configuration/terraform.md)。

## 部署 Helm release {#deploy-the-helm-release}

### AWS EKS {#aws}

選擇您的 kubeconfig 檔案，並確認叢集 context 與 sandbox 執行階段。

```bash
export KUBECONFIG="$HOME/.kube/config"
export TF_VAR_kubeconfig_path="$KUBECONFIG"
export TF_VAR_kube_context="$(kubectl config current-context)"
kubectl config current-context
kubectl get runtimeclass isolated-sandbox
kubectl get secret moyai-runtime moyai-database -n moyai
```

將 chart 下載到一個新目錄。

```bash
curl -fLO https://github.com/BerriAI/moyai/releases/download/v0.3.0/moyai-0.3.0.tgz
shasum -a 256 moyai-0.3.0.tgz
```

驗證 chart 與映像簽章。將 checksum 與 release notes 中的 chart layer 比對，然後擷取包含兩個映像 digest 的 EKS preset。[Moyai v0.3.0 驗證說明](https://github.com/BerriAI/moyai/releases/tag/v0.3.0)

```bash
tar -xOf moyai-0.3.0.tgz moyai/files/eks-values.yaml > eks-values.yaml
```

將 `installation.yaml` 儲存在同一個目錄。設定您的 HTTPS URL、Temporal 位址與 namespace，以及儲存類別。

```yaml title="installation.yaml"
installationId: moyai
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

將 Terraform 設定儲存為 `main.tf`。在 `kubernetesSandbox` 下設定 `cpu` 與 `memoryGiB`，以決定每個 workspace 的大小。對於具備 16 GiB heap 的 Java 應用程式，可嘗試 `cpu = 4` 與 `memoryGiB = 32`，為 native memory 與建置工具留出空間。

將 `eks-values.yaml` 放在最後，以啟用 Kubernetes workspaces 並釘選兩個映像。

```hcl title="main.tf"
terraform {
  required_version = ">= 1.9, < 2.0"

  required_providers {
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.3.0"
    }
  }
}

variable "kubeconfig_path" {
  type = string
}

variable "kube_context" {
  type = string
}

provider "helm" {
  kubernetes = {
    config_path    = pathexpand(var.kubeconfig_path)
    config_context = var.kube_context
  }
}

resource "helm_release" "moyai" {
  name      = "moyai"
  namespace = "moyai"
  chart     = "${path.module}/moyai-0.3.0.tgz"
  wait      = true
  timeout   = 900

  values = [
    file("${path.module}/installation.yaml"),
    yamlencode({
      kubernetesSandbox = {
        cpu       = 4
        memoryGiB = 16
      }
    }),
    file("${path.module}/eks-values.yaml"),
  ]
}
```

### 套用 {#apply}

```bash
terraform init
terraform plan -out=tfplan
terraform apply tfplan
```

### 驗證 workspace {#verify-a-workspace}

在 `publicUrl` 登入。開始一段新對話，並請 Moyai 在 workspace 中執行 `uname -m`。現有的 Lambda workspaces 會保留其原來的提供者。

在您的叢集終端機中，於 workspace 使用中時檢查 Job 及其 pod。

```bash
kubectl get jobs -n moyai-moyai-sandboxes -l moyai.ai/sandbox=true
kubectl get pods -n moyai-moyai-sandboxes -l moyai.ai/sandbox=true \
  -o 'custom-columns=POD:.metadata.name,RUNTIME:.spec.runtimeClassName,CPU:.spec.containers[0].resources.requests.cpu,REQUEST:.spec.containers[0].resources.requests.memory,LIMIT:.spec.containers[0].resources.limits.memory'
```

對於 `main.tf` 中的範例，請確認 `RUNTIME` 下為 `isolated-sandbox`、`CPU` 下為 `4`，且 `REQUEST` 與 `LIMIT` 下皆為 `16Gi`。

### 執行 Java 應用程式 {#java}

在 16 GiB workspace 中，請 Moyai 安裝 OpenJDK 21，並以 12 GiB heap 檢查 JVM 設定。您還剩下 4 GiB 供 native memory 與其他處理程序使用。

```bash
apt-get update
apt-get install -y --no-install-recommends openjdk-21-jdk-headless
java -Xms12g -Xmx12g -XshowSettings -version 2>&1 | grep -E 'Heap Size|Effective CPU Count'
```

確認最小與最大 heap 大小為 `12.00G`，且有效 CPU 數量為 `4`。以相同的 heap 設定執行您的可執行 JAR。將 `/workspace/app.jar` 取代為您的建置輸出。[Java 21 launcher 選項](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html)

```bash
java -Xms12g -Xmx12g -jar /workspace/app.jar
```

## 輸入參考 {#inputs-reference}

這些預設值來自 chart 在您套用 EKS preset 或在 `main.tf` 中覆寫 `cpu` 與 `memoryGiB` 之前的狀態。[Moyai chart values](https://github.com/BerriAI/moyai/blob/v0.3.0/charts/moyai/values.yaml)

<div className={styles.reference}>

<details>
<summary>Terraform 與叢集存取</summary>

| 輸入 | 預設值 | 描述 |
| --- | --- | --- |
| `kubeconfig_path` | 必填 | kubeconfig 檔案的路徑。將 `TF_VAR_kubeconfig_path` 設定為您搭配 `kubectl` 使用的檔案。 |
| `kube_context` | 必填 | 該檔案中的叢集 context。將 `TF_VAR_kube_context` 設定為 `kubectl config current-context` 顯示的名稱。 |

</details>

<details>
<summary>Moyai 安裝</summary>

| 輸入 | 預設值 | 描述 |
| --- | --- | --- |
| `installationId` | `moyai` | 為每個共用資料庫、bucket 或佇列的安裝選擇唯一的 ID。 |
| `publicUrl` | `https://moyai.example.com` | 設定您的 HTTPS 來源與路徑。在啟動期間將 broker 流量路由到應用程式 pod。 |
| `runtimeSecret` | `moyai-runtime` | 存放閘道與儲存空間設定的 Secret 名稱。 |
| `databaseSecret` | `moyai-database` | 存放 `MOYAI_DATABASE_URL` 的 Secret 名稱。 |
| `temporal.address`、`temporal.namespace` | `""`、`moyai` | 提供外部 Temporal 端點與現有的 namespace。 |
| `temporal.tls` | `true` | 對 Temporal 連線使用 TLS。 |
| `persistence.storageClass` | `""` | 為安裝金鑰使用保留的加密磁碟區。 |

</details>

<details>
<summary>Kubernetes workspace 大小與存留時間</summary>

在 `kubernetesSandbox` 下使用這些 keys。每個 EKS workspace 請編列 20 GiB 暫時性儲存空間與 256 MiB 執行階段記憶體額外開銷。[Workspace 容量與復原](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#capacity-and-recovery)

對於 EKS pods，請在啟動時以 `memoryGiB` 設定記憶體 request 與 limit。對於 Lambda MicroVMs，請在建立映像時選擇基準值。4 GB 基準值在尖峰時可擴展至 16 GB，8 GB 基準值則可擴展至 32 GB。[AWS MicroVM 大小調整](https://docs.aws.amazon.com/lambda/latest/dg/microvms-images.html#microvms-images-sizing)

| 輸入 | 預設值 | 描述 |
| --- | --- | --- |
| `enabled`、`image` | `false`、`""` | 使用 EKS preset 啟用 Kubernetes Jobs，並以 digest 選擇 workspace 映像。 |
| `runtimeClass` | `isolated-sandbox` | EKS Auto Mode 上 workspace pods 的執行階段。 |
| `namespace` | `""` | 留空以使用 `<release>-moyai-sandboxes`。請為應用程式使用獨立的 namespace。 |
| `architecture` | `amd64` | 選擇 `amd64` 或 `arm64`，以符合您的節點容量。 |
| `cpu` | `2` | 為每個 workspace 選擇 2、4、8、16、32 或 64 vCPU。 |
| `memoryGiB` | `8` | 將總記憶體設定為每 vCPU 2、4 或 8 GiB。對於 4 vCPU，請選擇 8、16 或 32 GiB。 |
| `maxActive` | `10` | 限制執行中與待處理 workspace pods 的數量。 |
| `startupTimeoutSeconds` | `300` | 等待 workspace 啟動的時間。 |
| `idleTimeoutSeconds` | `600` | workspace 結束前的閒置時間。 |
| `lifetimeSeconds` | `3600` | workspace Job 的最長持續時間。 |

</details>

</div>
