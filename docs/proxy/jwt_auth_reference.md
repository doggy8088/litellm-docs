# JWT 設定參考 {#jwt-configuration-reference}

{/* keep-version-note */}

在[連接您的身分提供者](./token_auth.md)之後使用本參考。將已驗證的 claims 對應到[使用者與團隊](./jwt_user_team_auth.md) 或[現有的虛擬金鑰](./jwt_key_mapping.md)。在[存取管理](./access_management/jwt_permissions.md)中設定資源與路由權限。

<EnterpriseFeature feature="JWT-based Auth" />

## 多個身分提供者 {#multiple-oidc-providers}

### 依 issuer 的設定 {#per-issuer-claim-mapping}

當您信任多個提供者，或需要為每個提供者設定不同的 claim 對應時，請設定 `litellm_jwtauth.issuers`。LiteLLM 會將 token 的 `iss` 與某個項目比對，然後使用該項目驗證其簽章、issuer 與 audience。

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_upsert: true
    issuers:
      - issuer: "https://keycloak.example.com/realms/my-realm"
        audience: "litellm-proxy"
        user_id_jwt_field: "sub"
        user_email_jwt_field: "email"
        team_ids_jwt_field: "groups"
      - issuer: "https://workloads.example.com"
        jwks_url: "https://workloads.example.com/.well-known/jwks.json"
        audience: "litellm-proxy"
        team_id_jwt_field: "sub"
```

第一個提供者的 `sub` 識別使用者；第二個提供者的 `sub` 識別團隊。請連同這些對應一起設定[解析出的身分的權限](./access_management/jwt_permissions.md)。

| 欄位 | 行為 |
| --- | --- |
| `issuer` | 必填。預期的確切 `iss` 值，包括其 scheme 與結尾斜線。 |
| `audience` | 預期的 audience。除非設定 `disable_audience_validation: true`，否則必填。 |
| `disable_audience_validation` | 明確略過 audience 檢查。不能與 `audience` 並用。 |
| `jwks_url` | 選用的 JWKS URL。否則 LiteLLM 會讀取 issuer 的 OIDC 探索文件，並遵循 `jwks_uri`。 |
| `spiffe_trust_domain` | <SinceVersion v="1.116.0" /> 此 issuer 為其簽發的 SPIFFE 信任網域，例如 `example.org`。設定後，LiteLLM 只接受該網域中 ID 的 JWT-SVID，且此 issuer 的 `virtual_key_claim_field` 與 `unregistered_jwt_client_behavior` 預設為 `sub` 與 `reject`，而非全域值。請參閱[驗證 SPIFFE 工作負載](./spiffe_auth.md)。 |
| Claim 對應 | `user_id_jwt_field`、`user_email_jwt_field`、`team_id_jwt_field`、`team_ids_jwt_field`、`org_id_jwt_field` 與 `end_user_id_jwt_field` 會覆寫此 issuer 的全域對應設定。 |

Issuer 項目中省略的對應會備援到全域 `litellm_jwtauth` 設定。當某個 claim 在不同提供者間有不同含義時，請將對應移入 issuer 項目中。

:::important

`issuers` 是路由設定，不是允許清單。未比對到的 `iss` 會備援到全域的 `JWT_PUBLIC_KEY_URL`、`JWT_ISSUER` 與 `JWT_AUDIENCE` 路徑，其中 `litellm_jwtauth.public_key_url` 與 `litellm_jwtauth.audience` 在設定時會取代其環境變數。如果只有設定的 issuers 應該進行驗證，請將兩個金鑰 URL 設定都保持未設定。

:::

### 共用 JWKS 清單 {#shared-jwks-list}

`JWT_PUBLIC_KEY_URL` 也接受以逗號分隔的 JWKS 或探索 URL：

```bash
export JWT_PUBLIC_KEY_URL="https://provider-a.example.com/.well-known/openid-configuration,https://provider-b.example.com/.well-known/jwks.json"
```

此路徑會依序搜尋 URL，並使用第一把與 token 標頭的 `kid` 相符的金鑰。`iss` claim 不會選取提供者。所有提供者共用相同的 claim 對應，以及單一的全域 `JWT_ISSUER` 與 `JWT_AUDIENCE` 值。如果兩個提供者發布相同的 `kid`，第一把相符的金鑰會被採用，即使它屬於錯誤的提供者。

當您需要驗證不同的 issuers 或 audiences 時，請優先使用依 issuer 的設定。

### 受支援的 token {#provider-compatibility}

LiteLLM 接受使用 RS256/384/512、PS256/384/512、ES256/384/512 與 EdDSA 的非對稱簽章。HMAC 演算法（`HS*`）會被拒絕。提供者必須以 JWKS 形式發布其金鑰，直接發布或透過 OIDC 探索。

Token 的 `kid` 會在 JWKS 中選取一把金鑰。沒有 `kid` 的 token 可以比對恰好包含一把金鑰的金鑰集。LiteLLM 驗證簽章與到期時間，若有 `nbf` 與 `iat` 也會一併驗證。全域 issuer 與 audience 檢查只有在其環境變數設定時才會啟用；依 issuer 的項目需要 audience 或明確的退出選項。

## 透過身分感知代理登入 {#sign-in-through-an-identity-aware-proxy}

將 `general_settings.litellm_key_header_name` 設定為您的身分感知代理送出的 assertion 標頭。啟用 JWT 驗證時，LiteLLM 接受該標頭中的原始 JWT 或 `Bearer <JWT>`。相同的 JWT 驗證、使用者與團隊對應，以及路由權限，適用於推論與管理 API。assertion 存在時優先採用，並會從上游請求中移除、在記錄的標頭中遮罩。若它不存在，通常的 LiteLLM 憑證標頭仍可使用。

請使用網路規則或您的身分感知代理的來源保護，讓 LiteLLM 只能透過身分感知代理存取。這可防止持有外洩且仍有效 assertion 的人直接對 LiteLLM 重放它。

請設定您的身分感知代理，取代用戶端提供的任何 assertion 標頭。請使用為您的應用程式設定的確切 issuer 與 audience。將穩定的身分宣告對應到已授權的 LiteLLM 使用者或團隊。

獨立的 Rust 閘道尚不支援 `litellm_key_header_name`。此設定請使用 Python 支援的代理。

IAP 登入尚不支援 MCP。現有的 MCP JWT 驗證維持不變。IAP 儀表板工作階段無法為原生用戶端核發獨立的 LiteLLM 憑證。

對於儀表板，請將 UI 及其 API 都放在身分感知代理之後。當登入頁收到 assertion 時，它會重新導向至 `/sso/key/generate` 以驗證 JWT 並啟動儀表板工作階段。代理必須在每個儀表板 API 請求上附加 assertion；儀表板工作階段不能取代它。請將 `/sso/key/generate` 納入適用於儀表板使用者的任何 JWT 路由允許清單，並授予他們通常的儀表板 API 權限。儀表板登入需要已對應的 LiteLLM 使用者、已設定的資料庫與代理主金鑰。`restricted_sso_group` 儀表板模式仍需要現有的 SSO 流程。

LiteLLM 預設使用部署憑證。若要在受支援的路由上允許個別由呼叫者提供的提供者憑證，請設定 `forward_llm_provider_auth_headers` 與適用的提供者轉送設定。IAP assertion 僅用於 LiteLLM 驗證。

對於經 IAP 驗證的 HTTP 請求與 WebSocket 升級，瀏覽器來源必須與代理的來源相符，或是 `LITELLM_CORS_ORIGINS` 中的明確條目。萬用字元不會允許帶憑證的請求。沒有 `Origin` 標頭的用戶端仍可連線，除非請求被標記為跨站。直通路由在使用 IAP assertion 的請求中不會轉送傳入的 `Cookie` 標頭，即使設定了 `forward_headers: true` 也一樣。

對於 Cloudflare Access，請使用您團隊的網域與應用程式的 Audience (AUD) 標籤：

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_key_header_name: Cf-Access-Jwt-Assertion
  litellm_jwtauth:
    issuers:
      - issuer: "https://<team>.cloudflareaccess.com"
        jwks_url: "https://<team>.cloudflareaccess.com/cdn-cgi/access/certs"
        audience: "<application-aud-tag>"
        user_id_jwt_field: sub
```

對於其他代理，請使用相同結構，並將標頭與 issuer 條目換成下表的值。

| 代理 | 標頭 | Issuer | JWKS URL | Audience |
| --- | --- | --- | --- | --- |
| Google Cloud IAP | `X-Goog-IAP-JWT-Assertion` | `https://cloud.google.com/iap` | `https://www.gstatic.com/iap/verify/public_key-jwk` | 您後端的已簽署標頭 audience，例如 `/projects/<project-number>/global/backendServices/<backend-service-id>`。 |
| Pomerium | `X-Pomerium-Jwt-Assertion` | 為路由設定的確切 `iss`。 | 您的 Pomerium 部署的 `/.well-known/pomerium/jwks.json` 端點。 | 指派給路由的確切 `aud`。 |
| OAuth2 Proxy | 搭配 `--pass-access-token` 的 `X-Forwarded-Access-Token` | 您的 OAuth 提供者的確切 `iss`。 | 提供者的 JWKS URL。 | JWT 存取 token 針對此服務的 audience。這需要已簽署的 JWT 存取 token，而非不透明存取 token。 |

AWS Application Load Balancer 的 `x-amzn-oidc-data` assertion 不受此設定支援。LiteLLM 支援搭配 JWKS 的 ES256，但 ALB 會在每個 `kid` 的獨立 URL 發布 PEM 金鑰，並將到期時間與簽署者等欄位放在 JWT 標頭中。請勿將 `jwks_url` 指向 ALB 金鑰端點。

## 金鑰快取與提供者中斷 {#caching-public-keys}

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    public_key_ttl: 600
    public_key_stale_ttl: 3600
```

JWKS 與探索回應會快取 `public_key_ttl` 秒；有設定時使用 Redis，否則使用程序內快取。缺少的 `kid` 不會在該 TTL 到期前重新整理金鑰。

對於 DNS、TLS 或逾時等傳輸失敗，LiteLLM 最多重試三次，然後將中斷快取 30 秒。它可以使用先前成功的回應，直到其年限超過 `public_key_ttl + public_key_stale_ttl`。否則驗證會以 `503` 失敗。設定 `public_key_stale_ttl: 0`，可在中斷期間一般快取一到期就拒絕請求。

非 200 回應與無效的回應主體不會使用重試或過期金鑰，並會導致 `401`。提供者失敗也會停止共用 JWKS 清單的搜尋；LiteLLM 不會在該錯誤後繼續搜尋後面的 URL。

## Claim 對應 {#tracking-end-users--internal-users--team--org}

以下所有設定都放在 `general_settings.litellm_jwtauth` 之下。身分 claim 欄位預設為未設定。路徑支援點符號的巢狀 claims，例如 `user.email`。Claim 名稱中的字面點請跳脫，例如 `'kubernetes\.io.namespace'`。

| 設定 | 將 claim 對應到 |
| --- | --- |
| `user_id_jwt_field` | LiteLLM 使用者 ID，例如 `sub`。 |
| `user_email_jwt_field` | 使用者的電子郵件，例如 `email`。 |
| `team_id_jwt_field` | 一個 LiteLLM 團隊 ID。沒有隱含的 `client_id` 對應。 |
| `team_ids_jwt_field` | LiteLLM 團隊 ID 清單，例如 `groups`。 |
| `team_alias_jwt_field` | 現有團隊的唯一 `team_alias`。 |
| `org_id_jwt_field` | LiteLLM 組織 ID。 |
| `org_alias_jwt_field` | 現有組織的唯一 `organization_alias`。 |
| `end_user_id_jwt_field` | 用於客戶支出歸屬的最終使用者 ID。已驗證的 claim 優先於請求標頭或主體中提供的客戶 ID。 |
| `customer_org_alias_jwt_field`, `customer_member_id_jwt_field`, `customer_team_id_jwt_field` | 客戶管理的組織別名、成員 ID，以及選用的客戶團隊選擇。全域與每個 issuer 皆可使用。當其中任一欄位已對應時，JWT 請求會忽略客戶標頭。請參閱[透過 JWT claims 的客戶身分](./customer_management/jwt-customer-identity.md)。 |
| `agent_id_jwt_field` | 已註冊代理程式的 ID 或名稱。請參閱[已註冊的代理程式](#bind-jwts-to-registered-agents)。 |

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_jwt_field: "user.id"
    user_email_jwt_field: "user.email"
    team_id_jwt_field: "tenant.team_id"
    org_id_jwt_field: "organization.id"
    end_user_id_jwt_field: "customer.id"
```

使用[使用者與團隊佈建設定](./jwt_user_team_auth.md#2-map-the-claims)控制是否建立缺少的使用者記錄。`team_id_upsert: true` 可以建立缺少的團隊；當管理員必須在授予存取權之前定義團隊政策時，請將它保持停用。JWT 最終使用者追蹤請參閱[舊版客戶 ID 優先順序](./legacy_end_users.md#1-make-llm-api-call-w-customer-id)，或參閱[客戶管理](./customers.md)以了解自 v1.111 起建議的支出追蹤設定。

若 JWT 識別的是應用程式而非客戶，請參閱[如何同時傳送 JWT 與客戶標頭](./customer_management/jwt-customer-identity.md#app-jwt-customer-headers)。

## 加入自訂驗證 {#custom-jwt-validate}

`custom_validate` 會接收已驗證的 claims。擲出例外以拒絕 token，回傳 `True` 以接受它。

```python title="custom_validate.py"
from typing import Any, Literal


def validate_tenant(token: dict[str, Any]) -> Literal[True]:
    if token.get("tenant_id") != "my-tenant":
        raise ValueError("Invalid JWT tenant")
    return True
```

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_jwt_field: "sub"
    custom_validate: custom_validate.validate_tenant
```

讓該模組與您的設定一起供 proxy 使用。自訂驗證是額外的檢查；簽章、issuer 與 audience 驗證仍屬於共用設定。

## 驗證 Kubernetes 工作負載 {#kubernetes-serviceaccount-authentication}

使用投射的 Kubernetes ServiceAccount token 作為 bearer token。您的 proxy 必須能夠擷取叢集 issuer 的 OIDC 探索文件與 JWKS。

### 1. 信任叢集 issuer {#1-trust-the-cluster-issuer}

從您的叢集設定取得 issuer URL，然後以該確切的 issuer 與專用的 audience 設定 LiteLLM：

```bash
export JWT_PUBLIC_KEY_URL="https://your-cluster-issuer/.well-known/openid-configuration"
export JWT_ISSUER="https://your-cluster-issuer"
export JWT_AUDIENCE="litellm-proxy"
```

將 token 的命名空間對應到 LiteLLM 團隊別名：

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    team_alias_jwt_field: 'kubernetes\.io.namespace'
```

### 2. 解析命名空間的團隊 {#2-resolve-the-namespaces-team}

`my-app` 命名空間必須與現有 LiteLLM 團隊的 `team_alias` 相符。在測試之前，請[建立團隊並指派其模型存取權](./access_management/llm.md#give-a-team-access)。使用 `my-app` 作為其別名，並包含已設定的 `my-model` 模型。API 設定與團隊強制設定請參閱 [JWT 團隊權限](./access_management/jwt_permissions.md#control-model-access-with-teams)。

### 3. 掛載具有相符 audience 的 token {#3-mount-a-token-with-the-matching-audience}

在現有的 `my-app` 命名空間中建立 ServiceAccount 與 Pod。將 `your-application-image` 換成您的工作負載映像。

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: llm-client
  namespace: my-app
---
apiVersion: v1
kind: Pod
metadata:
  name: llm-client
  namespace: my-app
spec:
  serviceAccountName: llm-client
  containers:
    - name: app
      image: your-application-image
      volumeMounts:
        - name: litellm-token
          mountPath: /var/run/secrets/litellm
          readOnly: true
  volumes:
    - name: litellm-token
      projected:
        sources:
          - serviceAccountToken:
              path: token
              audience: litellm-proxy
              expirationSeconds: 3600
```

Kubernetes 會輪替投射的 token。傳送請求時請讀取掛載的檔案，讓應用程式使用目前的 token。叢集需求與輪替行為請參閱 [Kubernetes ServiceAccount token 投射](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#serviceaccount-token-volume-projection)。

### 4. 從 pod 呼叫 LiteLLM {#4-call-litellm-from-the-pod}

將 proxy 主機名稱換成您部署的位址：

```bash
curl 'http://litellm:4000/v1/chat/completions' \
  -H "Authorization: Bearer $(cat /var/run/secrets/litellm/token)" \
  -H 'Content-Type: application/json' \
  -d '{"model":"my-model","messages":[{"role":"user","content":"Hello"}]}'
```

若也要將個別 ServiceAccount 作為使用者追蹤，請加入 `user_id_jwt_field: "sub"` 與 `user_id_upsert: true`。ServiceAccount 主體的形式為 `system:serviceaccount:my-app:llm-client`。

## 驗證 AWS IAM 工作負載 {#aws-iam-workload-authentication}

在本教學中，您將使用短效 AWS STS token，讓 AWS 工作負載存取 `data-platform` LiteLLM 團隊。團隊 ID 出現在 IAM 政策與已簽署的 token claim 中。LiteLLM 使用該 claim 套用團隊的模型權限、預算與支出追蹤。

**IAM 政策允許 `data-platform` → AWS 簽署團隊標籤 → LiteLLM 解析團隊 `data-platform`**

您建立團隊一次，並設定 LiteLLM 從 AWS token 讀取 `litellm_team_id`。不需要虛擬金鑰或 role-ARN 對應。AWS 仍將呼叫身分包含在 `sub` 中，但本教學使用團隊標籤選取 LiteLLM 團隊。

這適用於來自 EC2 執行個體角色、ECS 任務角色、Lambda 執行角色或本機 AWS profile 的憑證。AWS 將此稱為[對外身分聯盟](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound.html)。

### 開始之前 {#before-you-begin}

使用執行中的 LiteLLM Enterprise proxy（具備 JWT 驗證功能）、PostgreSQL 資料庫，以及名為 `my-model` 的模型。如果您的 proxy 使用不同的模型，請在下方替換該名稱。安裝 AWS CLI v2、Python 3 與 `jq`。如果 CLI 不辨識 `get-web-identity-token` 或其 `--tags` 選項，請更新 CLI。

對於一次性設定，請使用獲准建立團隊的 LiteLLM 憑證；這些範例使用 proxy 的主金鑰。AWS 設定需要 `iam:GetOutboundWebIdentityFederationInfo`，如果聯盟已停用還需要 `iam:EnableOutboundWebIdentityFederation`，如果您在步驟 3 加入政策，還需要工作負載角色上的 `iam:PutRolePolicy`。工作負載需要 `sts:GetWebIdentityToken` 與 `sts:TagGetWebIdentityToken`，並限制為其指派的團隊。

範例使用 `http://localhost:4000` 作為本機 proxy。透過網路呼叫時，請使用您 proxy 的 HTTPS URL。將主金鑰保留在設定終端機中；工作負載只需要其 AWS 憑證、團隊 ID 與 proxy URL。

在您的設定終端機中，設定您的 AWS profile 與 proxy 連線：

```bash
export AWS_SETUP_PROFILE="your-setup-profile"
export AWS_REGION="us-west-1"
export LITELLM_PROXY_URL="http://localhost:4000"
export LITELLM_MASTER_KEY="<your-proxy-master-key>"
export TEAM_ID="data-platform"

# For an IAM Identity Center profile, sign in first.
aws sso login --profile "$AWS_SETUP_PROFILE"
aws sts get-caller-identity --profile "$AWS_SETUP_PROFILE"
```

### 1. 找出您 AWS 帳戶的發行者 {#1-find-your-aws-accounts-issuer}

檢查對外身分聯盟是否已啟用：

```bash
aws iam get-outbound-web-identity-federation-info \
  --profile "$AWS_SETUP_PROFILE"
```

如果 AWS 回傳 `FeatureDisabled`，請為此帳戶啟用一次，然後重複檢查：

```bash
aws iam enable-outbound-web-identity-federation \
  --profile "$AWS_SETUP_PROFILE"
```

已啟用的帳戶會回傳發行者與 `JwtVendingEnabled: true`：

```json
{
  "IssuerIdentifier": "https://<id>.tokens.sts.global.api.aws",
  "JwtVendingEnabled": true
}
```

儲存發行者以供其餘步驟使用。不要停用再重新啟用聯盟來重複本教學；那會替換帳戶的簽章金鑰。

```bash
export AWS_ISSUER="$(aws iam get-outbound-web-identity-federation-info \
  --profile "$AWS_SETUP_PROFILE" \
  --query IssuerIdentifier --output text)"
```

### 2. 建立 LiteLLM 團隊 {#2-create-the-litellm-team}

建立一個 ID 為易讀的 `data-platform`、可存取 `my-model`，且共用 $50 預算的團隊：

```bash
jq -n --arg team_id "$TEAM_ID" \
  '{team_id:$team_id, team_alias:"Data Platform", models:["my-model"], max_budget:50}' \
  | curl --fail-with-body -sS \
      "$LITELLM_PROXY_URL/team/new" \
      -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
      -H 'Content-Type: application/json' \
      --data-binary @- \
  | jq '{team_id, team_alias, models, max_budget}'
```

預期得到 `team_id: "data-platform"`。如果您的團隊已存在，請略過建立，並將 `TEAM_ID` 設定為其現有 ID。在下方的 IAM 政策與工作負載指令中使用同一個 ID。`team_alias` 是顯示名稱；它不用於授權。

### 3. 允許工作負載為此團隊請求 token {#3-allow-the-workload-to-request-tokens-for-this-team}

將此政策儲存為 `litellm-token-policy.json`。如果您使用不同的團隊 ID，請替換全部三個 `data-platform` 值。將此政策附加到專屬於此團隊的工作負載角色。

**團隊 ID 放在 `Condition` 中，而不是 `Resource` 中。** AWS 要求這些 STS 動作使用 `"Resource": "*"`，因為它們不支援資源層級權限。`aws:RequestTag/litellm_team_id` 條件控制工作負載可以將哪個團隊放入其 token。請參閱 [AWS STS 授權參考](https://docs.aws.amazon.com/service-authorization/latest/reference/list_sts.html)。

```json title="litellm-token-policy.json"
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IssueTeamToken",
      "Effect": "Allow",
      "Action": "sts:GetWebIdentityToken",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        },
        "ForAllValues:StringEquals": {
          "sts:IdentityTokenAudience": "litellm-proxy",
          "aws:TagKeys": ["litellm_team_id"]
        },
        "Null": { "sts:IdentityTokenAudience": "false" }
      }
    },
    {
      "Sid": "IncludeTeamTag",
      "Effect": "Allow",
      "Action": "sts:TagGetWebIdentityToken",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        },
        "ForAllValues:StringEquals": {
          "aws:TagKeys": ["litellm_team_id"]
        }
      }
    },
    {
      "Sid": "DenyWrongOrMissingTeam",
      "Effect": "Deny",
      "Action": ["sts:GetWebIdentityToken", "sts:TagGetWebIdentityToken"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        }
      }
    }
  ]
}
```

兩個動作都是發行帶有請求標籤的 token 所必需的。明確的 Deny 會封鎖不同或缺失的團隊 ID，即使另一個政策授予更廣泛的 token 存取權限。它也適用於此角色為其他服務提出的 token 請求，因此請使用專屬於此流程的角色。audience 條件適用於 `GetWebIdentityToken`；LiteLLM 也會獨立檢查 audience。

將政策附加到您現有的工作負載角色。`AWS_WORKLOAD_ROLE` 是角色的名稱。

```bash
export AWS_WORKLOAD_ROLE="data-pipeline"

aws iam put-role-policy \
  --profile "$AWS_SETUP_PROFILE" \
  --role-name "$AWS_WORKLOAD_ROLE" \
  --policy-name LiteLLMTeamToken \
  --policy-document file://litellm-token-policy.json
```

對於 IAM Identity Center 角色，請透過其權限集管理權限。對於本機試用，請使用已允許兩個 token 動作並帶有所需標籤的角色 profile。

:::important 限制誰可以主張團隊 ID

工作負載提供標籤；AWS 在檢查 IAM 權限後簽署它。LiteLLM 信任此帳戶的發行者，因此每個獲准為此 proxy 發行帶標籤 token 的角色，都必須限制為其指派的團隊 ID。具有不受限制的 token 與標籤權限的角色可以主張另一個團隊的 ID。對這些角色套用同等的限制，或透過權限邊界或組織政策強制執行。

:::

### 4. 設定 LiteLLM 讀取團隊 ID {#4-configure-litellm-to-read-the-team-id}

將此內容合併到您 proxy 的 `config.yaml` 中，保留其現有的 `model_list`。將發行者預留位置替換為步驟 1 的 `AWS_ISSUER` 值，然後以其現有的資料庫、主金鑰與授權環境變數重新啟動 proxy。

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_jwt_auth: true
  litellm_jwtauth:
    public_key_ttl: 600
    enforce_team_based_model_access: true
    team_id_upsert: false
    team_claim_fallback: false
    fallback_to_db_teams: false
    team_allowed_routes: ["openai_routes"]
    issuers:
      - issuer: https://<id>.tokens.sts.global.api.aws
        audience: litellm-proxy
        team_id_jwt_field: 'https://sts\.amazonaws\.com/.request_tags.litellm_team_id'
```

AWS 將請求標籤放在 `https://sts.amazonaws.com/` claim 之下。反斜線跳脫該 claim 名稱中的點；請保留 YAML 單引號。LiteLLM 從已驗證的 token 讀取 `litellm_team_id`，並在其資料庫中查詢該確切的團隊 ID。`enforce_team_based_model_access: true` 拒絕沒有團隊的 token；其他旗標防止自動建立團隊與備援存取。

如果您先前設定了虛擬金鑰對應流程，請移除 `virtual_key_claim_field`。此流程直接選取團隊。LiteLLM 讀取發行者的 OIDC 探索文件並擷取其公開簽章金鑰，因此 `jwks_url` 是選用的。proxy 需要對該發行者的對外 HTTPS 存取。

對於只信任這些發行者項目的 proxy，請不要設定全域 `JWT_PUBLIC_KEY_URL` 環境變數與 `litellm_jwtauth.public_key_url`。否則，未相符的發行者會退回到該全域組態；僅有 `issuers` 並不是允許清單。

### 5. 以團隊 ID 請求 AWS token {#5-request-an-aws-token-with-the-team-id}

為工作負載指令開啟第二個終端機。對於本機測試，請以 `export AWS_PROFILE="your-workload-profile"` 選取其 profile，如果它使用 SSO 則登入。在 EC2、ECS 或 Lambda 上，請改用提供給工作負載的角色憑證，而不是設定本機 profile。

```bash
export AWS_REGION="us-west-1"
export LITELLM_PROXY_URL="http://localhost:4000"
export TEAM_ID="data-platform"
aws sts get-caller-identity

get_litellm_token() {
  aws sts get-web-identity-token \
    --region "$AWS_REGION" \
    --endpoint-url "https://sts.${AWS_REGION}.amazonaws.com" \
    --audience litellm-proxy \
    --signing-algorithm ES384 \
    --duration-seconds 300 \
    --tags Key=litellm_team_id,Value="$TEAM_ID" \
    --query WebIdentityToken --output text
}

export AWS_JWT="$(get_litellm_token)"
```

`GetWebIdentityToken` 需要區域 STS 端點。AWS 支援 `ES384` 與 `RS256`；兩者都可與 LiteLLM 搭配使用。上述端點適用於標準 AWS 區域；在 AWS 中國區域請使用您分割區的區域 STS 端點。

在不印出完整 token 的情況下檢查發行者、audience 與團隊標籤：

```bash
python3 - <<'PY'
import base64
import json
import os

payload = os.environ["AWS_JWT"].split(".")[1]
claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
print(json.dumps({
    "iss": claims["iss"],
    "aud": claims["aud"],
    "team_id": claims["https://sts.amazonaws.com/"]["request_tags"]["litellm_team_id"],
}, indent=2))
PY
```

預期得到您帳戶的發行者、`litellm-proxy` audience，以及 `team_id: "data-platform"`。此解碼僅供檢查；LiteLLM 會在下一個請求驗證 token 的簽章。token 的 `sub` 仍識別 AWS 呼叫者，但您不需要將它複製或登記到 LiteLLM 中。請參閱 [AWS token claim](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound_token_claims.html)。

### 6. 呼叫 LiteLLM 並檢查團隊用量 {#6-call-litellm-and-check-team-usage}

如果已過五分鐘，請重新整理 token，然後呼叫團隊的模型：

```bash
export AWS_JWT="$(get_litellm_token)"

curl --fail-with-body -sS -w '\nHTTP %{http_code}\n' \
  "$LITELLM_PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $AWS_JWT" \
  -H 'Content-Type: application/json' \
  -d '{"model":"my-model","messages":[{"role":"user","content":"Hello"}]}'
```

預期得到 `HTTP 200` 以及 `choices` 中的聊天完成。LiteLLM 將已簽署的 `data-platform` 標籤解析為步驟 2 建立的團隊。呼叫使用該團隊的模型存取權限與共用預算。

在設定終端機中，在 proxy 寫入其支出更新後檢查團隊：

```bash
curl --fail-with-body -sS --get "$LITELLM_PROXY_URL/team/info" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --data-urlencode "team_id=$TEAM_ID" \
  | jq '.team_info | {team_id, team_alias, models, max_budget, spend}'
```

預期得到 `team_id: "data-platform"`、`team_alias: "Data Platform"` 與 `max_budget: 50`。對已設定定價的模型的成功呼叫會增加此團隊的 `spend`。若要讓另一個工作負載存取同一個團隊，請授予其角色相同的團隊限制 token 政策；不需要新的 LiteLLM 對應。

### 7. 從您的工作負載使用 OpenAI SDK {#7-use-the-openai-sdk-from-your-workload}

在您應用程式的 Python 環境中安裝目前的 `boto3` 與 `openai` 套件。boto3 版本必須公開支援 `Tags` 的 `get_web_identity_token`。

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install --upgrade boto3 openai
```

將此儲存為 `call_litellm.py`，並以工作負載憑證、`TEAM_ID` 與 `LITELLM_PROXY_URL` 執行 `python3 call_litellm.py`。它為本次呼叫取得新的 token，並將它作為 OpenAI 用戶端的 API 金鑰傳送。

```python title="call_litellm.py"
import os

import boto3
from openai import OpenAI

region = os.environ.get("AWS_REGION", "us-west-1")
sts = boto3.client(
    "sts",
    region_name=region,
    endpoint_url=f"https://sts.{region}.amazonaws.com",
)
token = sts.get_web_identity_token(
    Audience=["litellm-proxy"],
    SigningAlgorithm="ES384",
    DurationSeconds=300,
    Tags=[{"Key": "litellm_team_id", "Value": os.environ["TEAM_ID"]}],
)["WebIdentityToken"]

with OpenAI(
    base_url=f"{os.environ['LITELLM_PROXY_URL'].rstrip('/')}/v1",
    api_key=token,
) as client:
    response = client.chat.completions.create(
        model="my-model",
        messages=[{"role": "user", "content": "Hello"}],
    )
    print(response.choices[0].message.content)
```

對於長時間執行的應用程式，請在 token 的 `Expiration` 之前重新整理它，並更新用戶端的 API 金鑰。重複使用上述用戶端不會自動重新整理其 JWT。

### 疑難排解與金鑰輪替 {#troubleshooting-and-key-rotation}

| 結果 | 要檢查什麼 |
| --- | --- |
| 設定期間 AWS `FeatureEnabled` | 聯盟已啟用。以 `get-outbound-web-identity-federation-info` 取得其發行者。 |
| 請求 token 時 AWS `AccessDenied` | 檢查兩個 token 動作、audience、確切的 `litellm_team_id` 標籤，以及任何權限邊界或組織政策。 |
| AWS 拒絕端點或持續時間 | 使用區域 STS。所請求的 token 存活時間不得超過 AWS 工作階段；如有需要請重新整理 SSO 憑證。 |
| LiteLLM `403` 且找不到團隊 | 包含團隊標籤，並保留 `team_id_jwt_field` 中已跳脫的 claim 路徑。 |
| LiteLLM 拒絕未知的團隊 | 先建立團隊或使用其現有的 `team_id`；顯示別名不是 ID。 |
| LiteLLM `401`，原因是 audience、簽章或到期 | 使用 `litellm-proxy`、鑄造新的 token，並檢查對受信任發行者 JWKS 的存取。 |
| 驗證成功但模型存取失敗 | 使用 proxy 上存在且團隊允許的模型；檢查團隊的預算。 |

有了步驟 3 的政策，變更或省略團隊標籤會被 AWS 明確拒絕。LiteLLM 也拒絕團隊缺失或未知的已驗證 token。給另一個 audience 的 token 會被 LiteLLM 以 `401` 拒絕；政策的 Allow 陳述將發行限制為預期的 audience，除非另一個政策授予更廣泛的存取。

AWS 在自動輪替期間會在使用新簽章金鑰之前先發佈它們。停用再重新啟用聯盟會替換簽章金鑰。LiteLLM 將探索與 JWKS 回應快取 `public_key_ttl`，且不會為未知的 `kid` 提早重新整理。如果新簽署的 token 在輪替或重新啟用後失敗，請讓設定的快取 TTL 到期，並以新的 token 重試。請參閱[快取公開金鑰](#caching-public-keys)與 [AWS 輪替指南](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound.html#verification-key-rotation)。

## 將 JWT 綁定到已註冊的代理程式 {#bind-jwts-to-registered-agents}

設定 `agent_id_jwt_field`，以從已驗證的 claim 識別[已註冊的代理程式](../a2a.md#adding-your-agent)。LiteLLM 會先以 `agent_id` 查找該值，然後以 `agent_name` 查找。

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    agent_id_jwt_field: "agent_client_id"
    team_id_jwt_field: "team"
```

存在的 claim 若與任何已註冊的代理程式都不相符，會以 `403` 拒絕，包括管理員 token。缺少 claim 時，一般的驗證流程維持不變。解析後，呼叫者會使用該代理程式的[政策與支出歸屬](./access_management/jwt_permissions.md#registered-agent-policies)。

選擇僅由應被視為代理程式的呼叫者攜帶的 claim。例如，Microsoft Entra ID 的 `azp` claim 也可能出現在委派的使用者 token 上；對應它也會綁定或拒絕這些使用者。

當 JWT 解析為現有的[虛擬金鑰對應](./jwt_key_mapping.md) 時，會套用對應金鑰的 `agent_id`，且不會參考 `agent_id_jwt_field`。

## 疑難排解 {#troubleshooting}

診斷被拒絕的請求時，使用 `--detailed_debug` 檢查 `JWT Auth:` 記錄項目。

| 錯誤或症狀 | 檢查 |
| --- | --- |
| `No matching public key found` | 確認 token 的 `kid` 出現在提供者的 JWKS 中。金鑰輪替後，快取的金鑰集可能會保留到 `public_key_ttl` 到期為止。沒有 `kid` 的 token 需要單一金鑰的 JWKS。 |
| `Signature verification failed`（多個提供者時） | 檢查各提供者之間是否有重複的 `kid` 值。使用依 issuer 的設定來限定金鑰查找範圍。 |
| `Invalid issuer` | 將確切的 `iss` 值與 `JWT_ISSUER` 或相符的 issuer 項目比較。 |
| `Audience doesn't match` 或缺少 `aud` | 讓提供者發出設定的 audience，並驗證相符的 `JWT_AUDIENCE` 或依 issuer 的 `audience`。 |
| 演算法不被允許 | 使用受支援的非對稱演算法之一，例如 RS256。 |
| 探索文件沒有 `jwks_uri` | 提供真實的探索 URL，或路徑不包含 `/.well-known/openid-configuration` 的 JWKS URL。 |
| `Missing JWT Public Key URL` | Token 與任何 issuer 項目都不相符，且未設定全域 JWKS URL。請加入預期的 issuer。 |
| JWKS 端點無法到達時的 `503` | 檢查 proxy 到提供者的出口連線，以及設定的快取/過期金鑰視窗。 |
| 團隊或模型存取被拒絕 | 請參閱 [JWT 權限疑難排解](./access_management/jwt_permissions.md#troubleshooting)。 |

<a id="all-jwt-params"></a>

完整的設定結構描述請參閱[原始碼中的 `LiteLLM_JWTAuth`](https://github.com/BerriAI/litellm/blob/main/litellm/proxy/_types.py)。
