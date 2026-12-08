---
description: 了解如何在 LiteLLM 中啟用 FIPS 模式、目前支援的範圍，以及仍在開發中的部分。
---

# FIPS 模式（開發中） {#fips-mode-work-in-progress}

<SinceVersion v="1.110.0" />

:::danger[FIPS 支援尚未完整]
FIPS 模式仍在開發中，且本頁的某些變更尚未進入穩定版。有些設定在開啟 FIPS 模式時不受支援，少數功能的部分加密運算在 FIPS 模組之外執行。兩者都列在[已知限制](#known-limitations)之下。

**FIPS 模式僅適用於新部署。** 在現有部署上啟用不受支援。現有的密碼、加密祕密與 token 不會被遷移：在未開啟 FIPS 模式時儲存的密碼列與祕密，在開啟後無法讀取。

LiteLLM 本身未取得 FIPS 140-3 認證。它仰賴經 FIPS 140-3 驗證的加密模組：Python 使用環境的 OpenSSL FIPS 提供者，FIPS 建置則將 AWS-LC FIPS 模組編譯進 LiteLLM 的 Rust 層。
:::

## 啟用 FIPS 模式 {#enabling-fips-mode}

若要啟用 FIPS 模式，請將以下內容加入您的 LiteLLM 組態：

```yaml
general_settings:
  fips_mode: true
```

啟用後，LiteLLM 會在啟動期間檢查加密環境。在以下情況下，proxy 將拒絕啟動：

- Python 的 OpenSSL 未在啟用 FIPS 提供者的情況下執行，且 `default_properties = fips=yes`。
- `cryptography` 程式庫未使用可運作的 FIPS 提供者。
- `LITELLM_SALT_KEY` 未設定或短於 14 位元組。FIPS 模式從它衍生加密金鑰，絕不從主金鑰衍生。
- `fips_mode` 未設定為有效的布林值，或參照了缺失的環境變數。

若有任何一項檢查失敗，LiteLLM 會擲出 `FipsModeError` 說明問題。

主金鑰也必須至少有 14 個字元。啟動時不會檢查它，但 FIPS 模式以它簽署管理 UI 登入 cookie、邀請連結與其他 HS256 token，當它較短時，這些操作會以 `general_settings.fips_mode is on and needs an HMAC key of at least 112 bits` 失敗。

## FIPS 模式下有什麼改變 {#what-changes-in-fips-mode}

開啟 FIPS 模式時，管理 UI 密碼以 PBKDF2 雜湊，且登入會逐一檢查，因此大量登入會排隊。儲存的祕密以 AES-256-GCM 加密，不論 `encryption_algorithm` 的設定為何，金鑰以 KBKDF 從 `LITELLM_SALT_KEY` 衍生。MCP 工作階段與 OAuth 橋接金鑰也以 KBKDF 衍生，因此輪替 `LITELLM_SALT_KEY` 會結束開啟中的 MCP 工作階段。HS256 token 以 FIPS 提供者的 HMAC 簽署。

Python 的對外 TLS 使用 TLS 1.2 或更新版本，不使用 RSA 金鑰交換或 ChaCha20。若 `SSL_SECURITY_LEVEL` 沒有留下任何 TLS 1.2 密碼套件，則只提供 TLS 1.3，只支援 TLS 1.2 的伺服器會失敗。Rust 層的 TLS 在 AWS-LC FIPS 模組中執行，並忽略 `SSL_ECDH_CURVE=X25519` 與 ChaCha20 密碼套件。在 FIPS 建置中，JWT 驗證拒絕小於 2048 位元或位元數為奇數的 RSA 金鑰。

### UI 外掛金鑰 {#ui-plugin-keys}

在 FIPS 模式下，proxy 以 KBKDF 在 FIPS 模組中衍生每個 [UI 外掛](./plugins.md)的工作階段 claim 金鑰，而不是使用外掛頁面上的 `HMAC-SHA256(LITELLM_SALT_KEY, plugin_name)` 金鑰。在 v1.112.0 與之後的版本，請在 proxy 主機上以此指令計算外掛的金鑰，將 `my-plugin` 換成外掛的名稱，並將結果作為 `PLUGIN_AUTH_KEY` 提供給外掛：

```bash
python -c 'import base64,os; from cryptography.hazmat.primitives import hashes; from cryptography.hazmat.primitives.kdf.kbkdf import KBKDFHMAC, CounterLocation, Mode; \
print(base64.urlsafe_b64encode(KBKDFHMAC(hashes.SHA256(), Mode.CounterMode, 32, 4, 4, CounterLocation.BeforeFixed, b"litellm-plugin:session-claim:", b"my-plugin", None).derive(os.environ["LITELLM_SALT_KEY"].encode())).decode())'
```

外掛以與未開啟 FIPS 模式時相同的方式解密其 claim。

## 已知限制 {#known-limitations}

FIPS 支援仍在實作中，因此有些設定尚不受支援。

### PostgreSQL 登入 {#postgresql-logins}

FIPS 模式不支援 SCRAM-SHA-256 或 MD5 Postgres 登入。SCRAM-SHA-256 是 Postgres 預設的密碼方法，而 LiteLLM 使用的每個資料庫用戶端都在 FIPS 模組之外計算這些雜湊：Prisma 的引擎、LiteLLM 的 Rust 資料庫集區、啟動時遷移步驟使用的 libpq，以及容器內的 PgBouncer。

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

當 Redis 要求用戶端憑證，且 `ssl_keyfile` 是由 `ssl_password` 解鎖的 PKCS#8 `ENCRYPTED PRIVATE KEY` 時，LiteLLM 的 FIPS 建置會在 FIPS 模組內解密該金鑰。它會拒絕模組無法以核准服務解密的金鑰。這包括以 `des-ede3-cbc` 或 `scrypt` 加密的金鑰、PBKDF2 使用 `hmacWithSHA224` 的金鑰，以及 PBKDF2 使用短於 16 位元組的 salt、少於 1,000 次迭代，或 `ssl_password` 短於 14 位元組的金鑰。

OpenSSL 3.0 與 3.1 預設寫入 8 位元組的 salt，因此請以 OpenSSL 3.2 或更新版本與至少 14 個字元的 `ssl_password` 重新加密其金鑰：

```bash
openssl pkcs8 -topk8 -v2 aes-256-cbc -v2prf hmacWithSHA256 -in client.key -out client-fips.key
```

LiteLLM 仍會以被拒絕的金鑰啟動，並記錄 `Redis is not usable from the Rust stores, their state stays in memory` 與原因。在您更換金鑰之前，LiteLLM Rust 層中的儲存（例如速率限制、支出計數器與路由器冷卻）會將狀態保留在每個執行個體的記憶體中而非 Redis，因此每個執行個體執行自己的限制。

### 在 FIPS 模組之外執行的操作 {#operations-that-run-outside-the-fips-module}

以下操作在開啟 FIPS 模式時可運作，但其部分加密運算在經 FIPS 140-3 驗證的模組之外執行。若您的政策要求每個加密操作都使用該模組，請勿使用這些功能。

**AWS Signature Version 4。** LiteLLM 的 Rust 層自行簽署某些 AWS 請求：`/v1/messages` 上的 Bedrock 呼叫與音訊轉錄、Textract OCR、Redis 的 ElastiCache IAM token、STS 角色承擔，以及 `s3_v2` 記錄回呼的上傳。它們的 HMAC-SHA-256 步驟，以及其中大多數的 SHA-256 雜湊，在模組之外的 Rust 實作中執行，而 `s3_v2` 也在模組之外計算每次上傳的 `Content-MD5` 檢查碼。`/v1/chat/completions` 上的 Bedrock 呼叫與較舊的 `s3` 記錄回呼由 AWS SDK for Python（botocore）簽署，它以 Python 的 `hmac.new` 計算每個 HMAC。該 HMAC 在 OpenSSL 中執行，位於 FIPS 提供者的 HMAC 服務之外。

**源自 AWS 的 Google Cloud 憑證。** 當 `vertex_credentials` 持有 credential_source 為 AWS 的 Workload Identity Federation 憑證（`"type": "external_account"`）時，LiteLLM 以 Signature Version 4 簽署 AWS `GetCallerIdentity` 請求，以取得 Google 存取 token。在 Rust 層服務的路由上，例如 `/v1/messages` 上的 Vertex AI 呼叫，該簽章（包括其 SHA-256 雜湊）在模組之外計算。在其他路由上，Google 的 Python 驗證程式庫以 `hmac.new` 計算其 HMAC，方式與 botocore 相同。

## 後續計畫 {#whats-next}

我們正在著手發佈預先建置的 LiteLLM FIPS Docker 映像。可用時我們會更新此頁面。
