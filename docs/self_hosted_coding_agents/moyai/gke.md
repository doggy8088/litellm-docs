---
title: 在 GKE 上以 gVisor 安裝 Moyai
sidebar_label: 搭配 gVisor 的 GKE
description: 使用 Helm 在 GKE Standard 上安裝 Moyai。建立 gVisor 節點集區、執行瀏覽器任務，並驗證替代工作區能還原檔案。
---

本指南適用於在現有 GKE Standard 叢集上的全新安裝。Moyai 在您的一般節點集區上執行應用程式。每個作用中的代理程式工作區，都會在 gVisor 節點上取得其專屬的 Kubernetes Job。若要將工作區留在 Modal 上，請使用[標準 Helm 安裝](./deployment.md#kubernetes)。

![瀏覽器透過 HTTPS 連線至 GKE 上的 Moyai 應用程式。worker 透過 TLS 在獨立的 gVisor Job 中執行 shell 與瀏覽器任務。工作區透過已簽署 URL，將檔案儲存至檢查點儲存貯體並從中還原。](./gke-infrastructure.svg)

[開啟完整尺寸的 GKE 架構圖](./gke-infrastructure.svg)

{/* keep-version-note */}
:::note 預覽
請從 [Moyai commit `309e280`](https://github.com/BerriAI/moyai/tree/309e2802446a2e06a9383108d909b4b1a97b53f1) 建置兩個映像並安裝 chart。已簽署的 v0.2.1 chart 早於 `gvisor` 設定。我們已在 GKE Standard 1.36.4 上測試 Chromium 與檢查點復原。[GKE 測試結果](https://github.com/BerriAI/moyai/pull/898)
:::

## 1. 連線至您的叢集 {#1-connect-to-your-cluster}

您需要 Kubernetes 1.29 或更新版本、Helm 3.19 或更新版本、`kubectl`，以及附有 `gke-gcloud-auth-plugin` 的 Google Cloud CLI。將 `LOCATION` 設定為叢集的區域（zone）或地區（region）。在整個安裝過程中，請在同一個 shell 中使用這些設定。

```bash
PROJECT_ID=your-project-id
CLUSTER=your-cluster
LOCATION=us-west1-b

gcloud container clusters get-credentials "$CLUSTER" --project "$PROJECT_ID" --location "$LOCATION"
kubectl config current-context
helm version --short
gcloud container clusters describe "$CLUSTER" --project "$PROJECT_ID" --location "$LOCATION" \
  --format='yaml(networkConfig.datapathProvider,networkPolicy.enabled)'
```

檢查是否有 `ADVANCED_DATAPATH`（GKE Dataplane V2）或 `networkPolicy.enabled: true`。在執行代理程式程式碼之前，請啟用 network policy 強制執行。[GKE network policy 強制執行](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/network-policy)

## 2. 準備 gVisor 節點集區 {#prepare-the-cluster}

請為應用程式保留一個一般節點集區。如果您的叢集已有 gVisor 集區，請略過建立指令。否則，此指令會在每個集區區域新增一個需付費的節點。範例對應用程式與工作區都使用 AMD64 節點。[GKE Sandbox 節點集區](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/sandbox-pods)

```bash
gcloud container node-pools create moyai-gvisor --cluster "$CLUSTER" \
  --project "$PROJECT_ID" --location "$LOCATION" \
  --sandbox=type=gvisor --image-type=COS_CONTAINERD \
  --machine-type=n2-standard-4 --disk-type=pd-balanced --disk-size=80 --num-nodes=1
```

```bash
kubectl get nodes -l sandbox.gke.io/runtime=gvisor
kubectl get runtimeclass gvisor -o yaml
```

尋找一個 `Ready` 節點。記錄 RuntimeClass 中的任何 `overhead.podFixed` 值，供步驟 5 使用。每個預設工作區要求 2 個 vCPU、8 GiB 記憶體與 20 GiB 暫時性儲存空間。允許從 worker 到工作區 pod IP、在 TCP 8443 上的流量。

## 3. 設定 ingress、儲存空間與憑證 {#3-configure-ingress-storage-and-credentials}

如果應用程式命名空間尚不存在，請建立它。

```bash
kubectl create namespace moyai
```

將您的 HTTPS 主機名稱路由至該命名空間中、連接埠 `8080` 上的 Service `moyai-moyai`。chart 會在步驟 6 建立該 Service。您的 ingress 必須支援串流與 WebSockets，且 `/broker/health` 必須在啟動期間能抵達 pod。請為安裝金鑰選擇一個保留且已加密的 StorageClass。[Ingress 要求](https://github.com/BerriAI/moyai/blob/309e2802446a2e06a9383108d909b4b1a97b53f1/charts/moyai/README.md#ingress-and-cloudflare)

準備一個具有空安裝結構描述（schema）的 PostgreSQL 資料庫、一個 Temporal 命名空間、一個具備 Responses 能力模型的 LiteLLM 閘道，以及一個私有的 S3 相容儲存貯體。對於檢查點，該儲存貯體必須支援條件式寫入、SSE-S3 加密與 SHA-256 檢查碼。授予應用程式列出該儲存貯體，以及讀寫檢查點物件的權限。工作區 pod 使用短效 URL。

使用您的密鑰管理員，在 `moyai` 中建立以下 Kubernetes Secrets。[Chart Secret 設定](https://github.com/BerriAI/moyai/blob/309e2802446a2e06a9383108d909b4b1a97b53f1/charts/moyai/README.md#prerequisites-and-secrets)

| Secret | 金鑰 |
| --- | --- |
| `moyai-runtime` | `LITELLM_API_BASE`、`LITELLM_API_KEY`、`AGENT_MODEL`、`OBJECT_STORAGE_BUCKET`、`OBJECT_STORAGE_REGION`，以及一個至少 16 個字元、用於管理員登入的 `WORKSPACE_PASSWORD`。 |
| `moyai-database` | PostgreSQL 資料庫的 `MOYAI_DATABASE_URL`。 |

對於自訂 S3 端點，請將 `OBJECT_STORAGE_ENDPOINT` 設定為其 HTTPS URL。如果您的儲存服務使用存取金鑰，請將 `OBJECT_STORAGE_ACCESS_KEY_ID` 與 `OBJECT_STORAGE_SECRET_ACCESS_KEY` 放入 `moyai-runtime`。如果您的 Temporal 服務需要 `TEMPORAL_API_KEY`，也將它加到該處。安裝前請檢查 Secret 名稱。

```bash
kubectl get secret moyai-runtime moyai-database -n moyai
```

## 4. 建置並發佈兩個映像 {#4-build-and-publish-the-two-images}

您需要 Git、[uv](https://docs.astral.sh/uv/)、Docker Buildx，以及 Artifact Registry 中的一個 Docker 儲存庫。授予建置帳戶寫入權限，並授予兩個節點集區的服務帳戶拉取映像的權限。[GKE 的 Artifact Registry 存取](https://docs.cloud.google.com/artifact-registry/docs/integrate-gke)

```bash
REVISION=309e2802446a2e06a9383108d909b4b1a97b53f1
git clone https://github.com/BerriAI/moyai.git
cd moyai
git fetch origin "$REVISION"
git checkout --detach "$REVISION"
```

設定 registry 位置與儲存庫名稱。從 Moyai checkout 執行建置。

```bash
REGION=us-west1
REPOSITORY=your-docker-repository
REGISTRY="$REGION-docker.pkg.dev/$PROJECT_ID/$REPOSITORY"
gcloud auth configure-docker "$REGION-docker.pkg.dev"

docker buildx build --platform linux/amd64 --build-arg MOYAI_BUILD_SHA="$REVISION" \
  --tag "$REGISTRY/moyai:$REVISION" --push .
uv sync --frozen
uv run python -m scripts.kubernetes_image --output .data/kubernetes-image
docker buildx build --platform linux/amd64 --tag "$REGISTRY/moyai-workspace:$REVISION" \
  --push .data/kubernetes-image

docker buildx imagetools inspect "$REGISTRY/moyai:$REVISION"
docker buildx imagetools inspect "$REGISTRY/moyai-workspace:$REVISION"
```

將每次檢查中的最上層 `Digest`，複製到步驟 5 中對應的欄位。請讓工作區映像能依 digest 取得，以便較舊的檢查點能還原。

## 5. 儲存您的 Helm values {#5-save-your-helm-values}

將以下內容儲存為 `installation.yaml`。將 registry 路徑、應用程式 digest、主機名稱、StorageClass 與 Temporal 設定換成您自己的。選擇一個獨一無二的 `installationId`，最多八個小寫字母與數字，且以字母開頭。

```yaml
installationId: moyaigke
publicUrl: https://moyai.example.com
image:
  repository: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai
  digest: sha256:APPLICATION_DIGEST
runtimeSecret: moyai-runtime
databaseSecret: moyai-database
persistence:
  storageClass: my-retained-storage
temporal:
  address: temporal.example.com:7233
  namespace: moyai
  tls: true
```

將以下內容儲存為 `gke-workspaces.yaml`。使用工作區映像的完整 registry 路徑與 digest。Helm 會為 Job 建立 `moyai-workspaces`。

```yaml
kubernetesSandbox:
  enabled: true
  runtimeClass: gvisor
  namespace: moyai-workspaces
  image: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai-workspace@sha256:WORKSPACE_DIGEST
```

如果步驟 2 的 RuntimeClass 宣告了額外負荷（overhead），請將 `kubernetesSandbox.gvisorPodOverhead` 下的 `cpuMillis` 與 `memoryMiB`，設定為其每 pod CPU（以 millicore 計）與記憶體（以 MiB 計）。向上取整為整數單位。兩者預設皆為零。

chart 允許在 TCP 與 UDP 連接埠 53 上，前往 `kube-system` 中 `kube-dns` 與 `node-local-dns` pod 的 DNS。如果您的檢查點儲存服務使用私有位址，請在 `kubernetesSandbox.extraEgress` 中允許其 HTTPS 目的地。例如，對於叢集外的私有端點，請在 `kubernetesSandbox` 下加入此區塊。將範例 IP 換成該端點的位址。如果該端點使用私有憑證授權單位，請設定 worker 與工作區映像以信任它。

```yaml
  extraEgress:
    - to:
        - ipBlock:
            cidr: 10.20.30.40/32
      ports:
        - protocol: TCP
          port: 443
```

## 6. 安裝 Moyai {#install-the-chart}

從已釘選的 checkout，使用兩個 values 檔案執行 Helm。等待應用程式 pod 顯示 `Ready`。

```bash
helm install moyai ./charts/moyai --namespace moyai \
  -f installation.yaml -f gke-workspaces.yaml \
  --wait --timeout 15m
kubectl get pods -n moyai
```

## 7. 測試工作區並復原其檔案 {#verify-a-workspace-and-its-checkpoint}

開啟步驟 5 的 `publicUrl`，並以 `admin` 與 `WORKSPACE_PASSWORD` 登入。開始一段新對話，並送出以下提示詞。

> 在瀏覽器中開啟 https://example.com/。將頁面標題與一個您自選的標記寫入 `/workspace/gke-check.txt`。告訴我該標記與檔案的 SHA-256 檢查碼。

在工作區作用中時，找出測試 Job。檢查 `RUNTIME` 是否為 `gvisor`，以及 `NODE` 是否與步驟 2 的節點相符。記錄 `JOB` 與 `JOB_UID`。

```bash
kubectl get pods -n moyai-workspaces -l moyai.ai/sandbox=true \
  -o custom-columns='POD:.metadata.name,RUNTIME:.spec.runtimeClassName,NODE:.spec.nodeName,JOB:.metadata.ownerReferences[0].name,JOB_UID:.metadata.ownerReferences[0].uid'
```

等待該回合完成儲存。如果對話顯示工作區儲存警告，請解決它並重複測試。一旦 Moyai 接受該檢查點，就依名稱刪除該測試 Job。

```bash
kubectl delete job YOUR_TEST_JOB -n moyai-workspaces
```

在同一段對話中，請代理程式**讀取現有檔案，並在不重寫的情況下回報其標記與 SHA-256**。再次執行 pod 清單。成功還原會顯示新的 Job UID，以及原始的標記與檢查碼。
