import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# MCP - AWS SigV4 驗證 {#mcp---aws-sigv4-auth}

使用 AWS SigV4 將 LiteLLM MCP 閘道連線到接受 AWS 簽署請求的 MCP 端點。用戶端使用虛擬金鑰向 LiteLLM 驗證。LiteLLM 會使用其 AWS 憑證，對送往上游 MCP 伺服器的每個請求進行簽署。

## 為什麼選用 SigV4？ {#why-sigv4}

AWS 服務使用 [簽章版本 4](https://docs.aws.amazon.com/general/latest/gr/signature-version-4.html) 來驗證請求，這是一種逐次請求簽署協定，會將請求本文納入密碼學簽章中。這與靜態標頭驗證類型（`api_key`、`bearer_token` 等）不同，後者會在每次請求中送出相同的標頭。

LiteLLM 的 `aws_sigv4` 驗證類型會自動處理這件事：每個送出的 MCP 請求在傳送前都會使用您的 AWS 憑證進行簽署。

## 快速入門 {#quick-start}

下方範例會連線到 Amazon Bedrock AgentCore Runtime 上的 MCP 伺服器。若要註冊現有的 GPU 工具端點，或公開以 GPU 支援的 Lambda 函式，請參閱[將 GPU 支援的工具加入 LiteLLM MCP 閘道](#gpu-backed-tools)。

<Tabs>
<TabItem value="ui" label="LiteLLM UI">

1. 前往 **MCP Servers** 並點擊 **Add New MCP Server**
2. 將傳輸設定為 **Streamable HTTP**
3. 選取 **AWS SigV4** 作為驗證類型
4. 填入您的 AWS 憑證：

<Image
  img={require('../img/mcp_aws_sigv4_ui.png')}
  style={{width: '80%', display: 'block', margin: '0'}}
/>

<br/>

| 欄位 | 必填 | 說明 |
|-------|----------|-------------|
| **AWS Region** | 是 | 用於 SigV4 簽署的 AWS 區域（例如，`us-east-1`） |
| **AWS Service Name** | 否 | 預設為 `bedrock-agentcore` |
| **AWS Access Key ID** | 否 | 若留白，會回退至 boto3 憑證鏈 |
| **AWS Secret Access Key** | 否 | 如果提供了 Access Key ID，則為必填 |
| **AWS Session Token** | 否 | 僅在暫時性 STS 憑證時需要 |
| **AWS Role ARN** | 否 | 用於 STS AssumeRole 的 IAM role ARN（例如，`arn:aws:iam::123456789012:role/MyRole`）。如果設定，LiteLLM 會在簽署前先 assume 此角色 |
| **AWS Session Name** | 否 | AssumeRole 呼叫的 session 名稱——會顯示在 CloudTrail 中。若省略則自動產生 |

建立後，LiteLLM 會使用 SigV4 對每個送出的 MCP 請求進行簽署。伺服器的工具會自動顯示在 MCP Tools 清單中。

**編輯憑證：** 編輯既有的 SigV4 伺服器時，請將憑證欄位留空以保留目前值。只有您填入的欄位會被更新。

</TabItem>
<TabItem value="config" label="config.yaml">

### 1. 設定 AWS 憑證 {#1-set-aws-credentials}

```bash
export AWS_ACCESS_KEY_ID="AKIA..."
export AWS_SECRET_ACCESS_KEY="..."
export AWS_REGION_NAME="us-east-1"
```

### 2. 將您的 AgentCore MCP 伺服器加入 config.yaml {#2-add-your-agentcore-mcp-server-to-configyaml}

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: os.environ/AWS_ROLE_ARN          # IAM role to assume (recommended)
    aws_session_name: "litellm-prod"                 # optional — for CloudTrail auditing
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

:::info[URL 編碼]

AgentCore runtime ARN 必須在 `url` 欄位中進行 URL 編碼。範例：

```
arn:aws:bedrock-agentcore:us-east-1:123456789012:runtime/my-mcp-server
```

會變成：

```
arn%3Aaws%3Abedrock-agentcore%3Aus-east-1%3A123456789012%3Aruntime%2Fmy-mcp-server
```

:::

### 3. 啟動 proxy {#3-start-the-proxy}

```bash
litellm --config config.yaml
```

</TabItem>
</Tabs>

## 使用 MCP 工具 {#use-the-mcp-tools}

設定完成後，您的 AgentCore MCP 工具會像任何其他 MCP 伺服器一樣透過 LiteLLM 提供：

```bash title="List available tools"
curl http://localhost:4000/mcp-rest/tools/list \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

```bash title="Call a tool"
curl http://localhost:4000/mcp-rest/tools/call \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "server_id": "my_agentcore_mcp",
    "name": "my_agentcore_mcp-your_tool_name",
    "arguments": {"key": "value"}
  }'
```

請參閱 [MCP REST API](./mcp_rest_api.md) 以了解工具命名、`server_id` 格式，以及常見錯誤。

## 將 GPU 支援的工具加入 LiteLLM MCP 閘道 {#gpu-backed-tools}

註冊公開 GPU 工作負載的 MCP 伺服器。LiteLLM 會探索其工具、檢查每位呼叫者的存取權，並對送往該伺服器的請求進行簽署。上游處理常式會執行 GPU 運算。

### 註冊 MCP 端點 {#register-the-mcp-endpoint}

您需要該伺服器的 Streamable HTTP URL、其 AWS 簽署區域與服務名稱，以及一個可以呼叫該端點的 AWS 身分。如果您有 GPU Lambda 函式，但仍需要 MCP 端點，請依照 [AgentCore Gateway 範例](#gpu-lambda-endpoint)。

在 **MCP Servers → Add New MCP Server** 中，將伺服器命名為 `gpu_tools`，貼上其端點 URL，並選取 **Streamable HTTP** 與 **AWS SigV4**。輸入簽署區域與服務名稱。對於 AgentCore，服務名稱為 `bedrock-agentcore`。

若為檔案式部署，請在 proxy 環境中設定 `GPU_MCP_URL`、`GPU_MCP_REGION` 與 `GPU_MCP_SIGNING_SERVICE`，將此項目加入 `config.yaml`，然後重新啟動 proxy。LiteLLM 會使用 proxy 的 AWS 憑證鏈來簽署請求。

```yaml
mcp_servers:
  gpu_tools:
    url: os.environ/GPU_MCP_URL
    transport: "http"
    auth_type: "aws_sigv4"
    aws_region_name: os.environ/GPU_MCP_REGION
    aws_service_name: os.environ/GPU_MCP_SIGNING_SERVICE
```

### 授予存取權並呼叫工具 {#grant-access-and-call-a-tool}

[將伺服器與工具授予虛擬金鑰或團隊](./mcp_grant_access.md)。將 `LITELLM_API_KEY` 設定為呼叫者的金鑰，並將 `LITELLM_URL` 設定為 proxy 的基底 URL（例如，`https://litellm.example.com`）。列出該金鑰可見的工具。

```bash
curl --fail-with-body "$LITELLM_URL/mcp-rest/tools/list?server_id=gpu_tools" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

從清單中複製工具的 `name`，並提供符合其 `inputSchema` 的引數。例如，如果清單包含 `histogram`，且其必填引數為 `asset_id`，請以處理常式可以讀取的資產呼叫它。

```bash
curl --fail-with-body "$LITELLM_URL/mcp-rest/tools/call" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"server_id":"gpu_tools","name":"histogram","arguments":{"asset_id":"sample"}}'
```

回應會包含上游工具的結果。若要從 MCP 用戶端使用該工具，請透過 Streamable HTTP 連線到 `$LITELLM_URL/mcp`，並帶上標頭 `x-litellm-api-key: Bearer <virtual-key>`。用戶端可以探索並呼叫同一個工具。[MCP 用戶端設定](./mcp_config_reference.md)

### 透過 AgentCore Gateway 公開 GPU Lambda 函式 {#gpu-lambda-endpoint}

對於 [Lambda 受管執行個體上的 GPU 加速事件函式](https://docs.aws.amazon.com/lambda/latest/dg/lambda-managed-instances-gpu-getting-started.html)，請建立一個具有 IAM 入站授權（`AWS_IAM`）的 AgentCore Gateway。將該函式新增為 Lambda 目標，並設定與處理常式相符的工具名稱、描述與輸入結構描述。AgentCore 會在每個工具名稱前加上其目標名稱，因此 `textures` 目標上的 `histogram` 會顯示為 `textures___histogram`。[Lambda 目標設定與工具結構描述](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-add-target-lambda.html)

| AWS 身分 | 權限 |
| --- | --- |
| LiteLLM 的簽署角色 | 閘道 ARN 上的 `bedrock-agentcore:InvokeGateway`。[閘道呼叫者政策](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-inbound-auth.html) |
| AgentCore Gateway 服務角色 | 目標函式 ARN 上的 `lambda:InvokeFunction`。對於跨帳戶函式，也請在該函式的資源政策中授予此角色存取權。[Lambda 目標權限](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/gateway-prerequisites-permissions.html) |

將 `GPU_MCP_REGION` 與 `GATEWAY_ID` 設定為您的 AgentCore Gateway 的區域與 ID。在 LiteLLM 中註冊時，請使用回傳的 `gatewayUrl`（包含 `/mcp`）作為伺服器 URL。[AWS CLI `get-gateway`](https://docs.aws.amazon.com/cli/latest/reference/bedrock-agentcore-control/get-gateway.html)

```bash
export GPU_MCP_SIGNING_SERVICE=bedrock-agentcore
GPU_MCP_URL=$(aws bedrock-agentcore-control get-gateway \
  --region "$GPU_MCP_REGION" --gateway-identifier "$GATEWAY_ID" \
  --query gatewayUrl --output text)
export GPU_MCP_URL
```

## 設定參考 {#config-reference}

| 欄位 | 必填 | 說明 |
|-------|----------|-------------|
| `url` | 是 | 受 SigV4 保護的 MCP 端點。對於 AgentCore Runtime，請使用附帶 URL 編碼 runtime ARN 的叫用 URL。對於 AgentCore Gateway，請使用回傳的 `gatewayUrl`，包含 `/mcp`。 |
| `transport` | 是 | 必須為 `"http"` |
| `auth_type` | 是 | 必須為 `"aws_sigv4"` |
| `aws_access_key_id` | 否 | AWS access key。支援 `os.environ/VAR_NAME`。若省略則回退至 boto3 憑證鏈 |
| `aws_secret_access_key` | 否 | AWS secret key。支援 `os.environ/VAR_NAME`。若省略則回退至 boto3 憑證鏈 |
| `aws_region_name` | 是 | AWS 區域（例如，`us-east-1`） |
| `aws_service_name` | 否 | 用於簽署的 AWS 服務名稱。預設為 `bedrock-agentcore` |
| `aws_session_token` | 否 | 用於暫時性憑證的 AWS session token。支援 `os.environ/VAR_NAME` |
| `aws_role_name` | 否 | STS AssumeRole 的 IAM role ARN。支援 `os.environ/VAR_NAME`。設定後，LiteLLM 會先呼叫 `sts:AssumeRole` 取得暫時性憑證，再進行簽署 |
| `aws_session_name` | 否 | AssumeRole 呼叫的 session 名稱（會顯示在 CloudTrail 中）。若省略則自動產生。支援 `os.environ/VAR_NAME` |

## 運作方式 {#how-it-works}

LiteLLM 使用一個 `httpx.Auth` 子類別（`MCPSigV4Auth`），並掛接到 HTTP 請求生命週期：

1. 對於每個送出的 MCP 請求，驗證處理器會計算請求本文的 SHA-256 雜湊值
2. 它會使用您的 AWS 憑證、請求 URL、標頭和本文雜湊值建立 SigV4 簽章
3. 已簽署的 `Authorization` 和 `x-amz-date` 標頭會加入請求中
4. AWS 驗證簽章並處理 MCP 請求

這會自動發生，無需手動管理權杖。

## 使用暫時性憑證（STS） {#using-temporary-credentials-sts}

如果您使用 AWS STS 暫時性憑證（例如來自 IAM role 或 SSO），請包含 session token：

```yaml title="config.yaml with STS credentials" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    aws_session_token: os.environ/AWS_SESSION_TOKEN
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

## 使用 IAM role 假設（AssumeRole） {#using-iam-role-assumption-assumerole}

對於 LiteLLM 執行個體透過 IAM role 進行驗證的正式環境（例如 EKS pod role、EC2 instance profile），您可以設定 `aws_role_name`，讓 LiteLLM 在簽署 MCP 請求前先呼叫 `sts:AssumeRole`：

```yaml title="config.yaml with AssumeRole" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: "arn:aws:iam::123456789012:role/BedrockAgentCoreRole"
    aws_session_name: "litellm-prod"    # optional
    aws_region_name: "us-east-1"
    aws_service_name: "bedrock-agentcore"
```

LiteLLM 會使用環境中的憑證（pod role、instance profile，或 env vars）呼叫 `sts:AssumeRole`，然後使用被假設角色的暫時性憑證簽署 MCP 請求。

您也可以將 `aws_role_name` 與明確的存取金鑰結合使用。接著，這些金鑰會作為 AssumeRole 呼叫的來源身分：

```yaml title="config.yaml with AssumeRole + explicit source keys" showLineNumbers
mcp_servers:
  my_agentcore_mcp:
    url: "https://bedrock-agentcore.us-east-1.amazonaws.com/runtimes/<url-encoded-ARN>/invocations"
    transport: "http"
    auth_type: "aws_sigv4"
    aws_role_name: os.environ/AWS_ROLE_ARN
    aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
    aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
    aws_region_name: "us-east-1"
```

:::tip
對於大多數 Kubernetes 部署，您只需要 `aws_role_name` 和 `aws_region_name`；pod 的 IAM 角色會自動提供來源憑證。
:::

## 疑難排解 {#troubleshooting}

### AWS 回傳 403 Forbidden {#403-forbidden-from-aws}

- 確認您的 AWS 憑證有效且未過期
- 檢查 `aws_region_name` 是否與 AgentCore URL 中的區域相符
- 確認 `aws_service_name` 已設定為 `bedrock-agentcore`
- 如果使用 STS 憑證，請確認 `aws_session_token` 已設定且未過期

### AssumeRole 存取遭拒 {#assumerole-accessdenied}

如果在使用 `AccessDenied` 時收到 `aws_role_name`：

- 確認 role ARN 正確
- 檢查目標 role 上的信任政策是否允許您的來源身分 assume 它
- 如果在 EKS 上執行，請確認 pod 的 service account 已使用正確的 IAM role 註解
- 檢查 CloudTrail 中失敗的 `sts:AssumeRole` 呼叫，以查看確切錯誤

### 啟動時的健康檢查錯誤 {#health-check-errors-on-startup}

具 SigV4 驗證的 MCP 伺服器會在 proxy 啟動時略過標準健康檢查。這是預期行為，而且在工具被叫用時，proxy 仍會正確簽署請求。

### 「botocore not found」錯誤 {#botocore-not-found-error}

安裝 `botocore` 套件：

```bash
uv add botocore
```

`botocore` 會用於 SigV4 憑證處理，且在使用 `aws_sigv4` 驗證時為必要套件。
