---
description: 執行 LiteLLM 的 FIPS 映像，其加密運算使用經 FIPS 140-3 驗證的模組，並了解它改變了什麼、未涵蓋什麼。
---

# FIPS 映像 {#fips-image}

<SinceVersion v="1.113.4" />

LiteLLM 的 FIPS 映像在經 FIPS 140-3 驗證的模組中執行 LiteLLM 的加密運算：Python 使用 OpenSSL FIPS 提供者，該映像則將 AWS-LC FIPS 模組編譯進 LiteLLM 的 Rust 層。LiteLLM 本身未取得 FIPS 140-3 認證。本頁說明如何執行 FIPS 映像、它改變了什麼，以及它未涵蓋哪些設定與操作。

:::warning[僅限新部署]
請以新的資料庫啟動 FIPS 映像。在 FIPS 映像與標準映像之間移動現有部署不受支援：由其中一者儲存的密碼、加密祕密與 token，另一者無法讀取，也沒有任何機制會遷移它們。
:::

## 執行 FIPS 映像 {#run-the-fips-image}

請向 [Enterprise 支援](../enterprise/support.md) 申請存取 FIPS 映像，然後從[私人容器登錄檔](../enterprise/private_registry.md)拉取 `litellm/enterprise/litellm-fips`。沒有任何設定能開啟或關閉該映像的 FIPS 模組。在讀取組態檔之前進行的 AWS 請求，例如從 S3 擷取組態、KMS 解密、組態載入期間的 AWS Secrets Manager 讀取，以及 RDS IAM 登入 token，也會在 FIPS 模組內簽署。當 Helm 或 Terraform 分別執行各元件時，請為每個元件執行 FIPS 映像，並使用相同的 `LITELLM_SALT_KEY`，因為使用標準映像的元件會為儲存的祕密衍生出不同的金鑰。標準映像與 `pip install` 不使用 FIPS 模組。

該映像需要 salt 金鑰與主金鑰，各至少 14 位元組：

```shell
export LITELLM_SALT_KEY="sk-$(openssl rand -hex 32)"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
```

FIPS 映像從 `LITELLM_SALT_KEY` 衍生其加密金鑰，絕不從主金鑰衍生，因此請保持 salt 金鑰穩定並加以備份。主金鑰簽署管理 UI 登入 cookie、邀請連結發出的 onboarding token 與其他 HS256 token。當它較短時，這些操作會失敗，proxy 會記錄一則要求 HMAC 金鑰至少 112 位元的錯誤。

## 啟動檢查 {#startup-checks}

FIPS 映像會在啟動時檢查加密環境。在以下情況下，它會以說明如何修復的錯誤拒絕啟動：

| 檢查 | 拒絕啟動的情況 |
|---|---|
| Python 的 OpenSSL | FIPS 提供者未以 `default_properties = fips=yes` 啟用 |
| `cryptography` 程式庫 | 未使用可運作的 FIPS 提供者 |
| `LITELLM_SALT_KEY` | 未設定，或短於 14 位元組 |

若 OpenSSL 完全無法載入其 FIPS 提供者，Python 會在這些檢查執行之前以 `ssl.SSLError` 失敗。

啟動時不會檢查主金鑰的長度。

## FIPS 映像改變了什麼 {#what-the-fips-image-changes}

| 領域 | 在 FIPS 映像中 |
|---|---|
| 管理 UI 密碼 | 以 PBKDF2 雜湊。登入會逐一檢查，因此大量登入會排隊 |
| 儲存的祕密 | 以 AES-256-GCM 加密，不論 `encryption_algorithm` 的設定為何，金鑰以 KBKDF 從 `LITELLM_SALT_KEY` 衍生 |
| MCP 工作階段 | 金鑰以 KBKDF 從 `LITELLM_SALT_KEY` 衍生，並以主金鑰作為上下文，因此輪替任一金鑰都會結束開啟中的 MCP 工作階段 |
| MCP OAuth 橋接 | 金鑰以 KBKDF 從 `LITELLM_SALT_KEY` 衍生。`dcr_bridge: true` 的授權以 FIPS 提供者的 AES-256-GCM 封存 |
| 工作階段與 MCP 狀態 token | `litellm_login_` 工作階段 token、Control Plane SSO return-to cookie，以及 MCP 狀態 token（`tools/list` 分頁游標與互動 token）會以 FIPS 提供者的 AES-256-GCM 封存，所用金鑰以 KBKDF 從 `LITELLM_SALT_KEY` 衍生 |
| HS256 token | 以 FIPS 提供者的 HMAC 簽署 |
| AWS Signature Version 4 | 在 FIPS 模組內簽署，由 LiteLLM 的 Rust 簽署器與 botocore 進行。botocore 需要至少 10 個字元的 AWS secret access key，否則會以說明此事的錯誤失敗 |
| Python 的對外 TLS | TLS 1.2 或更新版本，不使用 RSA 金鑰交換或 ChaCha20。若 `SSL_SECURITY_LEVEL` 沒有留下任何 TLS 1.2 密碼套件，則只提供 TLS 1.3，只支援 TLS 1.2 的伺服器會失敗 |
| Rust 層的 TLS | 在 AWS-LC FIPS 模組中執行，並忽略 `SSL_ECDH_CURVE=X25519` 與 ChaCha20 密碼套件 |
| JWT 驗證 | 拒絕小於 2048 位元或位元數為奇數的 RSA 金鑰 |
| UI 外掛工作階段 claim | 以 KBKDF 衍生的金鑰加密，請參閱 [UI 外掛金鑰](#ui-plugin-keys) |

### UI 外掛金鑰 {#ui-plugin-keys}

在 FIPS 映像中，proxy 以 KBKDF 在 FIPS 模組中衍生每個 [UI 外掛](./plugins.md)的工作階段 claim 金鑰，而不是使用外掛頁面上的 `HMAC-SHA256(LITELLM_SALT_KEY, plugin_name)` 金鑰。請在 proxy 主機上以此指令計算外掛的金鑰，將 `my-plugin` 換成外掛的名稱，並將結果作為 `PLUGIN_AUTH_KEY` 提供給外掛：

```bash
python -c 'import base64,os; from cryptography.hazmat.primitives import hashes; from cryptography.hazmat.primitives.kdf.kbkdf import KBKDFHMAC, CounterLocation, Mode; \
print(base64.urlsafe_b64encode(KBKDFHMAC(hashes.SHA256(), Mode.CounterMode, 32, 4, 4, CounterLocation.BeforeFixed, b"litellm-plugin:session-claim:", b"my-plugin", None).derive(os.environ["LITELLM_SALT_KEY"].encode())).decode())'
```

外掛以與使用標準映像時相同的方式解密其 claim。

## FIPS 映像不支援的設定 {#setups-the-fips-image-doesnt-support}

### PostgreSQL 登入 {#postgresql-logins}

FIPS 映像不支援 SCRAM-SHA-256 或 MD5 Postgres 登入。SCRAM-SHA-256 是 Postgres 預設的密碼方法，而 LiteLLM 使用的每個資料庫用戶端都在 FIPS 模組之外計算這些雜湊：Prisma 的引擎、LiteLLM 的 Rust 資料庫集區、啟動時遷移步驟使用的 libpq，以及容器內的 PgBouncer。

唯一支援的登入是透過 TLS 的 `password` 方法。用戶端在 FIPS 模組加密的 TLS 連線內傳送密碼，且不自行計算密碼雜湊。在 `pg_hba.conf` 中，只允許 LiteLLM 的資料庫使用者透過 TLS 連線：

```text
hostssl  litellm  litellm_user  all  password
host     litellm  litellm_user  all  reject
```

`DATABASE_URL` 必須驗證伺服器的憑證，讓密碼只傳送到您的 Postgres 伺服器。Prisma 將 `sslcert` 讀作簽署伺服器憑證的 CA：

```bash
DATABASE_URL="postgresql://<user>:<password>@<host>:5432/<dbname>?sslmode=require&sslcert=/path/to/ca.pem&sslaccept=strict"
```

TLS 用戶端憑證（`pg_hba.conf` 中的 `cert` 搭配 `DATABASE_URL` 中的 `sslidentity`）不受支援。遷移鎖透過 libpq 連線時不帶憑證，因此 proxy 會在啟動時以 `connection requires a valid client certificate` 停止。容器內的 PgBouncer（`LITELLM_PGBOUNCER_ENABLED`）也不受支援，因為它以 SCRAM-SHA-256 登入 worker。

### 加密的 Redis 用戶端金鑰 {#encrypted-redis-client-keys}

當 Redis 要求用戶端憑證，且 `ssl_keyfile` 是由 `ssl_password` 解鎖的 PKCS#8 `ENCRYPTED PRIVATE KEY` 時，FIPS 映像會在 FIPS 模組內解密該金鑰。它會拒絕模組無法以核准服務解密的金鑰。這包括以 `des-ede3-cbc` 或 `scrypt` 加密的金鑰、PBKDF2 使用 `hmacWithSHA224` 的金鑰，以及 PBKDF2 使用短於 16 位元組的 salt、少於 1,000 次迭代，或 `ssl_password` 短於 14 位元組的金鑰。

OpenSSL 3.0 與 3.1 預設寫入 8 位元組的 salt，因此請以 OpenSSL 3.2 或更新版本與至少 14 個字元的 `ssl_password` 重新加密其金鑰：

```bash
openssl pkcs8 -topk8 -v2 aes-256-cbc -v2prf hmacWithSHA256 -in client.key -out client-fips.key
```

LiteLLM 仍會以被拒絕的金鑰啟動，並記錄 `Redis is not usable from the Rust stores, their state stays in memory` 與原因。在您更換金鑰之前，LiteLLM Rust 層中的儲存（例如速率限制、支出計數器與路由器冷卻）會將狀態保留在每個執行個體的記憶體中而非 Redis，因此每個執行個體執行自己的限制。

## FIPS 模組之外的操作 {#operations-outside-the-fips-module}

以下操作在 FIPS 映像中可運作，但其部分加密運算在經 FIPS 140-3 驗證的模組之外執行。若您的政策要求每個加密操作都使用該模組，請勿使用它們。

### AWS 簽署 {#aws-signing}

LiteLLM 在模組內簽署 AWS Signature Version 4 請求，以下情況除外：

- **SigV4a。** 對 S3 Multi-Region Access Points 的請求由 `awscrt` 簽署。
- **Bedrock 知識庫擷取與 Bedrock realtime。** 它們以自己的程式碼簽署，知識庫擷取使用 `requests_aws4auth`。
- **`s3_v2` 上傳。** `s3_v2` 記錄回呼在模組之外計算每次上傳的 `Content-MD5` 檢查碼。

### 源自 AWS 的 Google Cloud 憑證 {#google-cloud-credentials-sourced-from-aws}

當 `vertex_credentials` 持有 `credential_source` 為 AWS 的 Workload Identity Federation 憑證（`"type": "external_account"`）時，LiteLLM 簽署 AWS `GetCallerIdentity` 請求，以取得 Google 存取 token。在 Python 層服務的路由上，Google 的 Python 驗證程式庫以 `hmac.new` 計算該簽章的 HMAC，位於 FIPS 提供者的 HMAC 服務之外。

若要讓 Vertex AI 登入保留在模組內，請在 `vertex_credentials` 中使用服務帳戶金鑰，或使用 `credential_source` 為持有來自非 AWS 身分提供者的 OIDC token 的 `file` 或 `url` 的 Workload Identity Federation 憑證，無論是否帶有 `service_account_impersonation_url`。兩者都不會簽署 AWS 請求。
