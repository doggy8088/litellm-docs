---
title: 為高可用性部署 Moyai
sidebar_label: 高可用性
description: 在單一區域的兩個可用區中於 Kubernetes 上執行 Moyai。將現有的 Helm release 切換到 HA，並測試節點故障後的復原。
---

{/* keep-version-note */}

在兩個可用區的不同節點上執行至少兩個 Moyai 應用程式 pod。如果您失去一個節點，您可以透過存活的 pod 重新連線到同一個工作階段，並開始另一個回合。在故障節點上執行的回合可能會逾時。您可以保留目前的沙箱提供者。

:::note Chart 可用性
已簽署的 Moyai v0.2.1 chart 早於 HA。若要從原始碼試用，請使用 [Moyai PR #867 中經過測試的修訂版](https://github.com/BerriAI/moyai/tree/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8)。以 `--build-arg MOYAI_BUILD_SHA="$(git rev-parse HEAD)"` 從該 checkout 建置並推送應用程式映像。在您的安裝 values 中將 `image.repository` 與 `image.digest` 設定為該映像。使用同一個 checkout 中的 chart。
:::

## 準備叢集 {#prepare-the-cluster}

```mermaid
flowchart LR
    client[用戶端] --> ingress[區域負載平衡器]
    subgraph region[單一區域]
        ingress --> a[區域 A 中的 Moyai pod]
        ingress --> b[區域 B 中的 Moyai pod]
    end
    a --> state[共用 PostgreSQL、Temporal 與物件儲存]
    b --> state
```

- **放置。** 提供具有 `kubernetes.io/hostname` 與 `topology.kubernetes.io/zone` 標籤的 worker 節點。讓每個區域的大小足以獨自服務工作負載。為推出期間多出的一個 pod 預留空間。
- **共用狀態。** 將兩個複本連線到同一個外部 PostgreSQL writer 端點、Temporal namespace 與私有物件 bucket。使用具有跨區容錯移轉的 PostgreSQL 服務，以及您可以從任一區域連線的 Temporal 服務。設定 `postgresql.enabled: false`、`temporal.bundled: false`，並提供 `temporal.address` 與 `temporal.namespace`。將 `MOYAI_DATABASE_URL` 放入 `databaseSecret` 命名的 Secret 中。
- **流量。** 透過能連線到兩個區域中就緒後端的 ingress 路由公開與 broker URL。如果您管理 NetworkPolicy，請在切換前以 `app.kubernetes.io/component=moyai-ha` 允許新的 pod。

每個 pod 執行 API、broker、coordinator 與 worker。兩個 pod 都服務請求。一個 coordinator 持有 PostgreSQL advisory lock 以處理背景工作。worker 輪詢同一個 Temporal 佇列。對於計畫性的節點排空，chart 包含 `maxUnavailable: 1` 的 PodDisruptionBudget。請參閱 [LiteLLM Gateway 單一區域 HA 模式](../../proxy/deploy/ha/overview.md#make-one-region-resilient)。

## 先啟用一個 pod {#activate-one-pod-first}

從 Moyai checkout 的根目錄使用 Bash 搭配 Helm、`kubectl` 與 `jq`。設定您的 Helm release 名稱與現有 namespace。在 `values.yaml` 中使用您完整的安裝 values，包括任何沙箱與儲存設定。如果您使用了額外的 values 檔案，請以原始順序將它們傳給兩個 Helm 指令。

```bash
RELEASE=moyai
NAMESPACE=moyai
CHART=./charts/moyai
```

對於**新安裝**，請準備[執行階段與資料庫 Secret](https://github.com/BerriAI/moyai/blob/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8/charts/moyai/README.md#prerequisites-and-secrets)，然後以單一 pod 模式安裝。

```bash
helm install "$RELEASE" "$CHART" -n "$NAMESPACE" -f values.yaml \
  --set application.mode=singlePod --wait --timeout 15m
```

對於**現有安裝**，請從其已啟用的單一 pod 在支援 HA 的映像上開始。如果您執行較舊的映像，請先完成[在單一 pod 上升級映像](https://github.com/BerriAI/moyai/blob/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8/charts/moyai/README.md#restart-recovery-and-upgrades)。

登入並[建立與下載檔案](./setup.md#check-the-model-connection)。保留該工作階段以進行復原測試。備份原始狀態磁碟區並保留它以供維護。

## 將 release 切換到 HA {#switch-the-release-to-ha}

每個複本需要自己的一份 `installation.json`，其中包含安裝金鑰。將檔案從 API 容器串流到 release namespace 中專用的不可變 Secret。為此修訂版挑選一個新名稱。讓內容遠離 Helm values、記錄與 Git。

```bash
set -o pipefail
RECEIPT_SECRET=moyai-activated-r1
kubectl -n "$NAMESPACE" exec "deployment/${RELEASE}-moyai" -c api -- \
  cat /data/installation.json |
  kubectl -n "$NAMESPACE" create secret generic "$RECEIPT_SECRET" \
    --from-file=installation.json=/dev/stdin --dry-run=client -o json |
  jq -e 'select(.data["installation.json"] | @base64d | fromjson? | type == "object") | .immutable = true' |
  kubectl -n "$NAMESPACE" create -f -
```

將以下內容儲存為 `ha.yaml`。讓 `installationSecret` 與您上方使用的名稱相符。

```yaml
application:
  mode: highAvailability
  highAvailability:
    installationSecret: moyai-activated-r1
    replicas: 2
```

為切換排定維護時段。以相同的映像、安裝 ID、URL、憑證與資料目的地升級**同一個 release**。切換期間，流量可能會暫停，直到新的 pod 通過就緒檢查。

```bash
helm upgrade "$RELEASE" "$CHART" -n "$NAMESPACE" \
  -f values.yaml -f ha.yaml --wait --timeout 15m
```

## 驗證容錯移轉 {#verify-failover}

檢查兩個就緒的 pod 位於不同的節點與區域。檢查公開 Service 的就緒端點，如果您設定了分開的 broker URL，也檢查 broker Service。

```bash
kubectl -n "$NAMESPACE" get pods -o wide \
  -l "app.kubernetes.io/instance=$RELEASE,app.kubernetes.io/component=moyai-ha"
kubectl get nodes -L topology.kubernetes.io/zone
kubectl -n "$NAMESPACE" get endpointslices \
  -l "kubernetes.io/service-name in (${RELEASE}-moyai,${RELEASE}-moyai-broker)" \
  -o 'custom-columns=SERVICE:.metadata.labels.kubernetes\.io/service-name,NODES:.endpoints[*].nodeName,READY:.endpoints[*].conditions.ready'
```

在測試叢集中，檢查每個 pod 在連接埠 `8788` 上的 coordinator。在 `GET /health` 的回應標頭中尋找 `X-Moyai-Coordinator-State: leader`。開始一個回合、讓該 leader 的節點離線，並透過您慣用的 URL 重新連線。開啟已儲存的檔案，並在同一個工作階段中提交新的回合。讓節點保持離線，直到新的回合完成。在重試操作之前，檢查被中斷回合的狀態與工具結果。

在具有模擬區域與 Modal 沙箱的本機叢集中，我們在節點遺失後 6 秒看到第一次成功的已驗證讀取。我們在 23 次嘗試中收到 14 次成功讀取。Moyai 在 25 秒後接受新的回合，並在節點遺失後約 45 秒完成它。已儲存的檔案保留其檢查碼。故障當時執行的回合逾時。[節點遺失測試結果](https://github.com/BerriAI/moyai/pull/867)

若要量測區域中斷的復原，請跨真實區域重複演練。依您自己的復原目標測試資料庫 writer 容錯移轉，以及 Temporal、儲存或 ingress 端點的遺失。

## 升級 HA 安裝 {#upgrade-an-ha-installation}

為映像或 schema 變更預留維護時段。將 release 以目前映像上的 `application.suspended: true` 返回 `singlePod` 模式。等待 HA pod 結束，然後清除 `application.suspended` 並在其原始狀態磁碟區上啟用單一 pod。遵循 [chart 維護程序](https://github.com/BerriAI/moyai/blob/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8/charts/moyai/docs/high-availability.md#recovery-and-maintenance)進行升級。在新映像上啟用後，建立新的 receipt Secret 並切換回 HA。
