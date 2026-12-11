# AWS 金鑰管理 (KMS) {#aws-key-management-kms}

<EnterpriseFeature />

LiteLLM 有兩種方式以 AWS KMS 保持密鑰加密。[啟動解密 (v2)](#startup-decryption-v2) 在 proxy 啟動時解密環境變數，是新部署應使用的方式。[託管金鑰 (v1)](#hosted-keys-v1) 解密 `config.yaml` 中選定的 `os.environ/` 參考。

## 啟動解密 (v2) {#startup-decryption-v2}

您將每個密鑰作為 KMS 密文儲存在 proxy 的環境中。當 proxy 啟動時，它解密每個標記為 KMS 的值，並在讀取設定、連接資料庫或啟動 worker 之前，將明文寫回其自己的環境。之後讀取環境變數的任何內容都會看到明文，包括 `DATABASE_URL`、`LITELLM_MASTER_KEY`、`LITELLM_SALT_KEY`、提供者金鑰，以及 `config.yaml` 中的 `os.environ/<NAME>` 參考。

### 需求 {#requirements}

proxy 需要 `LITELLM_LICENSE` 中的 Enterprise 授權，或授權本身加密為 `LITELLM_SECRET_AWS_KMS_LITELLM_LICENSE`。兩者都沒有時，proxy 不會啟動。

proxy 的 AWS 身分需要對金鑰的 `kms:Decrypt`，加密值的人需要 `kms:Encrypt`。LiteLLM 使用標準 boto3 憑證鏈，因此執行個體角色、IRSA 或 ECS 工作角色、設定檔，或 `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_SESSION_TOKEN` 都有效。如果 proxy 無法取得憑證或解密失敗，它在啟動時退出。

使用對稱 KMS 金鑰並在沒有加密上下文的情況下加密。LiteLLM 僅將密文傳送到 KMS，因此以上下文加密的值不會解密。

### 1. 加密每個密鑰 {#1-encrypt-each-secret}

環境值是 base64 `CiphertextBlob`，即 AWS CLI 列印的內容。

```bash
aws kms encrypt \
  --region us-west-2 \
  --key-id alias/litellm \
  --plaintext fileb://<(printf %s "$LITELLM_MASTER_KEY") \
  --query CiphertextBlob \
  --output text
```

對每個密鑰重複此操作。`printf %s` 使尾隨換行不進入加密值。

### 2. 設定環境 {#2-set-the-environment}

```bash
export USE_AWS_KMS="True"
export AWS_REGION_NAME="us-west-2"
export LITELLM_LICENSE="<your-license>"

export LITELLM_SECRET_AWS_KMS_LITELLM_MASTER_KEY="AQICAHh..."
export LITELLM_SECRET_AWS_KMS_DATABASE_URL="AQICAHh..."
export LITELLM_SECRET_AWS_KMS_ANTHROPIC_API_KEY="AQICAHh..."
```

`USE_AWS_KMS` 必須是確切字串 `True`，`AWS_REGION_NAME` 必須是金鑰的區域。名為 `LITELLM_SECRET_AWS_KMS_<NAME>` 的變數會解密為 `<NAME>`，因此上述範例設定 `LITELLM_MASTER_KEY`、`DATABASE_URL` 與 `ANTHROPIC_API_KEY`。保留 `KMS` 後的底線。您也可以保留原始名稱並在值前加上 `aws_kms/`，例如 `ANTHROPIC_API_KEY="aws_kms/AQICAHh..."`。

僅標記 KMS 密文的值。如果一個標記值無法解碼或解密，proxy 不會啟動。恰好是 `True` 或 `False` 的明文在目前版本中也會停止啟動，因此加密金鑰、URL 與密碼等字串密鑰。

### 3. 參考密鑰並啟動 proxy {#3-reference-the-secrets-and-start-the-proxy}

解密的提供者金鑰如同任何其他環境變數一樣讀取。

```yaml
model_list:
  - model_name: claude
    litellm_params:
      model: anthropic/claude-opus-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
```

```bash
litellm --config config.yaml
```

解密在 `litellm` 命令中執行一次，在 uvicorn、gunicorn、hypercorn 或 granian 啟動之前，因此每個 worker 都繼承明文值。如果您以其他方式提供 ASGI 應用程式，什麼都不會解密。因為值僅在啟動時解密，停用或撤銷 KMS 金鑰不影響已在執行的 proxy。它在下次重新啟動時生效。

## 以 KMS 保護儲存的 MCP 憑證 {#protect-stored-mcp-credentials-with-kms}

LiteLLM 以從 `LITELLM_SALT_KEY` 衍生的金鑰加密它寫入資料庫的每個 MCP 憑證。這涵蓋伺服器憑證例如 `auth_value` 與 OAuth 用戶端密鑰、BYOK 金鑰、每使用者環境變數，以及每使用者 OAuth 權杖。LiteLLM 不將每個憑證傳送到 KMS。若要將這些憑證置於 KMS 金鑰之下，以[啟動解密 (v2)](#startup-decryption-v2)加密 salt key。

```bash
export USE_AWS_KMS="True"
export AWS_REGION_NAME="us-west-2"
export LITELLM_LICENSE="<your-license>"
export LITELLM_SECRET_AWS_KMS_LITELLM_SALT_KEY="AQICAHh..."
```

從環境中移除任何明文 `LITELLM_SALT_KEY`。儲存的憑證隨後僅在啟動時能呼叫 `kms:Decrypt` 的 proxy 中解密。沒有 AWS 憑證的 proxy 不會啟動，沒有 salt key 時資料庫副本無法讀取。

對於既有部署，加密您已在使用的 salt key。LiteLLM 無法在新 salt key 下重新加密儲存的憑證，因此變更其值會使每個儲存的憑證無法讀取。輪替或取代 KMS 金鑰是安全的，因為僅相同 salt key 的密文變更。

在 `config.yaml` 中定義的 MCP 伺服器永遠不會寫入資料庫。直接加密其權杖並以 `os.environ/` 參考它們。

```yaml
mcp_servers:
  github:
    url: https://api.githubcopilot.com/mcp
    transport: "http"
    auth_type: "bearer_token"
    auth_value: os.environ/GITHUB_MCP_TOKEN
```

```bash
export LITELLM_SECRET_AWS_KMS_GITHUB_MCP_TOKEN="AQICAHh..."
```

## 託管金鑰 (v1) {#hosted-keys-v1}

將加密值儲存在環境中並在 `hosted_keys` 中列出它。LiteLLM 在解析 `os.environ/` 參考時以 KMS 解密它。

```bash
export LITELLM_MASTER_KEY="djZ9xjVaZ..." # ENCRYPTED KEY
export AWS_REGION_NAME="us-west-2"
```

```yaml
general_settings:
  key_management_system: "aws_kms"
  key_management_settings:
    hosted_keys: ["LITELLM_MASTER_KEY"] # WHICH KEYS ARE STORED ON KMS
```

v1 不解密 LiteLLM 直接從環境讀取的值，例如 `LITELLM_SALT_KEY`。對那些值使用 v2。
