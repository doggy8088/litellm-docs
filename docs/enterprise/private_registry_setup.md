---
title: 私人容器登錄檔設定
description: 使用 OAuth 憑證，從 Shell 或 Kubernetes 叢集拉取 LiteLLM Enterprise 映像與 Helm chart。
unlisted: true
---

# 私人容器登錄檔設定 {#private-container-registry-setup}

{/* keep-version-note */}

本指南說明如何使用 OAuth 憑證，從[私人容器登錄檔](./private_registry.md)拉取 LiteLLM Enterprise 映像與 Helm chart。

LiteLLM 強烈建議您將映像鏡像到自己的內部登錄檔。如此一來，映像拉取便不再受 LiteLLM 服務可用性的影響，您也可以在部署前先掃描映像。

## 憑證 {#credentials}

如需憑證方面的協助，請聯繫 [support@berri.ai](mailto:support@berri.ai)。
存取私人登錄檔須與 LiteLLM 簽有有效的保密協議。

## 直接操作／Shell {#direct--shell}

您需要 `curl`、`jq`、Docker 與 [`crane`](https://github.com/google/go-containerregistry/blob/main/cmd/crane/README.md)。

請從您的憑證設定 `CLIENT_ID`、`CLIENT_SECRET`、`TOKEN_URL` 與 `REGISTRY_URL`。

首先，取得 OAuth 存取權杖：

```bash
AT=$(curl -fsS --user "$CLIENT_ID:$CLIENT_SECRET" \
  --data "grant_type=client_credentials&scope=artifacts/token" \
  "$TOKEN_URL" | jq -r .access_token)
```

使用它取得您的登錄檔憑證：

```bash
curl -fsS --header "Authorization: Bearer $AT" \
  "$REGISTRY_URL" > creds.json
```

接著讓 Docker 登入登錄檔：

```bash
REGISTRY=$(jq -r .ecr.registry creds.json)
jq -r .ecr.password creds.json \
  | docker login --username AWS --password-stdin "$REGISTRY"
```

此時，您可以列出可用的版本：

```bash
crane ls "$REGISTRY/litellm/enterprise/litellm"
```

並拉取某個版本，請將 `TAG` 設為您要的版本：

```bash
docker pull "$REGISTRY/litellm/enterprise/litellm:$TAG"
```

OAuth 存取權杖的有效期為一小時，且僅在取得 `creds.json` 時需要。登錄檔登入有自己的到期時間，您可以用以下指令查看：

```bash
jq -r .ecr.expiresAt creds.json
```

任一項到期時，請重複上述步驟。`creds.json` 內含登錄檔密碼，完成後請將其刪除。

## Kubernetes／Helm {#kubernetes--helm}

以下步驟適用於直接從 LiteLLM 登錄檔拉取映像的叢集。由於登錄檔憑證的有效期很短，叢集需要一種方式持續更新憑證。LiteLLM 建議為此使用 [External Secrets Operator](https://external-secrets.io/)（ESO）。

### 步驟 1：建立可自行更新的映像拉取 Secret {#step-1-create-a-self-renewing-image-pull-secret}

這需要已安裝 ESO，包括 ExternalSecret v1 與 Webhook CRD。

請將[附錄](#appendix-external-secrets-yaml)中的 YAML 儲存為 `litellm-enterprise-external-secrets.yaml`，套用它並等待拉取 Secret 就緒：

```bash
kubectl apply -f litellm-enterprise-external-secrets.yaml

kubectl -n litellm wait --for=condition=Ready \
  externalsecret/litellm-enterprise-pull --timeout=180s
```

這會建立一個 `litellm` 命名空間，其中包含名為 `litellm-enterprise-pull` 的映像拉取 Secret。ESO 每 30 分鐘更新它一次。

### 步驟 2：將 chart 指向私人登錄檔 {#step-2-point-the-chart-at-the-private-registry}

請將以下內容儲存為 `registry-values.yaml`，並將 `<REGISTRY>` 換成登錄檔的主機名稱。這是執行 Docker 登入指令後 `$REGISTRY` 的值，而不是您憑證中的登錄檔 URL。

```yaml
imagePullSecrets:
  - name: litellm-enterprise-pull
gateway:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-gateway"
backend:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-backend"
ui:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-ui"
migrationJob:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-migrations"
```

您不需要設定映像標籤，預設會使用 chart 的 `appVersion`。

### 步驟 3：登入 Helm 並部署 {#step-3-log-helm-in-and-deploy}

使用[直接操作／Shell](#direct--shell)一節中的 `creds.json` 與 `$REGISTRY`，讓 Helm 登入登錄檔：

```bash
jq -r .ecr.password creds.json \
  | helm registry login "$REGISTRY" \
      --username AWS --password-stdin
```

接著部署 chart。請將 `CHART_VERSION` 設為您要的 chart 版本。`values.yaml` 是您自己的應用程式設定檔。

```bash
helm upgrade --install litellm \
  "oci://$REGISTRY/litellm/enterprise/chart/litellm" \
  --version "$CHART_VERSION" --namespace litellm \
  -f values.yaml -f registry-values.yaml
```

## 附錄：External Secrets YAML {#appendix-external-secrets-yaml}

請將以下內容儲存為 `litellm-enterprise-external-secrets.yaml`，並將四個預留位置（`<CLIENT_ID>`、`<CLIENT_SECRET>`、`<TOKEN_URL>` 與 `<REGISTRY_URL>`）換成您憑證中的值。

此檔案接著會包含您的用戶端密鑰，請妥善處理。

```yaml
apiVersion: v1
kind: Namespace
metadata: {name: litellm}
---
apiVersion: v1
kind: Secret
metadata:
  name: litellm-ops-client
  namespace: litellm
  labels:
    external-secrets.io/type: webhook
type: Opaque
stringData:
  client_id: "<CLIENT_ID>"
  client_secret: "<CLIENT_SECRET>"
---
apiVersion: generators.external-secrets.io/v1alpha1
kind: Webhook
metadata: {name: litellm-ops-token, namespace: litellm}
spec:
  url: "<TOKEN_URL>"
  method: POST
  timeout: 30s
  headers:
    Content-Type: application/x-www-form-urlencoded
    Authorization: >-
      Basic {{ printf "%s:%s" .client.client_id
      .client.client_secret | b64enc }}
  body: "grant_type=client_credentials&scope=artifacts%2Ftoken"
  result:
    jsonPath: "$"
  secrets:
    - name: client
      secretRef:
        name: litellm-ops-client
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: {name: litellm-ops-access-token, namespace: litellm}
spec:
  refreshPolicy: Periodic
  refreshInterval: 15m
  target:
    name: litellm-ops-access-token
    creationPolicy: Owner
    template:
      engineVersion: v2
      metadata:
        labels:
          external-secrets.io/type: webhook
      data:
        access_token: "{{ .access_token }}"
  dataFrom:
    - sourceRef:
        generatorRef:
          apiVersion: generators.external-secrets.io/v1alpha1
          kind: Webhook
          name: litellm-ops-token
---
apiVersion: generators.external-secrets.io/v1alpha1
kind: Webhook
metadata: {name: litellm-ops-registry-credentials, namespace: litellm}
spec:
  url: "<REGISTRY_URL>"
  method: GET
  timeout: 30s
  headers:
    Authorization: 'Bearer {{ .token.access_token }}'
  result:
    jsonPath: "$.ecr"
  secrets:
    - name: token
      secretRef:
        name: litellm-ops-access-token
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: {name: litellm-enterprise-pull, namespace: litellm}
spec:
  refreshPolicy: Periodic
  refreshInterval: 30m
  target:
    name: litellm-enterprise-pull
    creationPolicy: Owner
    template:
      engineVersion: v2
      type: kubernetes.io/dockerconfigjson
      metadata:
        annotations:
          litellm-registry-expires-at: "{{ .expiresAt }}"
      data:
        .dockerconfigjson: >-
          {"auths": {
            {{ .registry | toJson }}: {
              "username": "AWS",
              "password": {{ .password | toJson }},
              "auth": {{ printf "AWS:%s" .password | b64enc | toJson }}
            }
          }}
  dataFrom:
    - sourceRef:
        generatorRef:
          apiVersion: generators.external-secrets.io/v1alpha1
          kind: Webhook
          name: litellm-ops-registry-credentials
```
