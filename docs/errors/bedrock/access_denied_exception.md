---
title: "修復 AWS Bedrock AccessDeniedException (403)"
description: "透過修復 IAM invoke 權限、模型存取授權與跨區域推論設定檔 ARN，解決 LiteLLM 中的 AWS Bedrock AccessDeniedException（HTTP 403）。"
sidebar_label: "AccessDeniedException (403)"
slug: /errors/bedrock/access-denied-exception
keywords:
  [
    aws bedrock accessdeniedexception,
    bedrock 403 error,
    bedrock iam permissions,
    litellm bedrock permission denied,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `AccessDeniedException` (403) {#aws-bedrock-accessdeniedexception-403}

當 IAM 主體缺乏目標模型 ARN 上的 `bedrock:InvokeModel` 或 `bedrock:InvokeModelWithResponseStream`、模型未在目標 AWS 區域啟用，或 AWS Organizations SCP 或 VPC 端點政策封鎖呼叫時，AWS Bedrock 回傳 `AccessDeniedException`（HTTP `403`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.PermissionDeniedError: BedrockException PermissionDeniedError - {\"message\":\"You don't have access to the model with the specified model ID.\"}",
    "type": "permission_denied",
    "param": null,
    "code": "403"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 比對 Bedrock 回應中的 `AccessDeniedException`，並拋出 `litellm.PermissionDeniedError`（HTTP `403`，繼承自 `openai.PermissionDeniedError`）。如果 AWS 憑證遺失或過期（`Unable to locate credentials` 或 `The security token included in the request is invalid`），LiteLLM 改拋出 `litellm.AuthenticationError`（HTTP `401`）。

由於 `403` 是設定或 IAM 權限錯誤，LiteLLM 預設不會重試同一部署。

## 修復：確認 IAM 角色、區域與跨區域設定檔權限 {#fix-verify-iam-role-region-and-cross-region-profile-permissions}

檢查 AWS 端三個常見原因。第一，如果您使用 `us.` 或 `eu.` 跨區域推論設定檔，請確認您的 IAM 政策在每個目的地區域中，同時授予推論設定檔 ARN 與底層基礎模型 ARN 上的 `bedrock:InvokeModel` 與 `bedrock:InvokeModelWithResponseStream`。第二，確認模型已在 LiteLLM 所設定確切 `aws_region_name` 的 Bedrock Model Access 中啟用。第三，如果您擔任跨帳戶角色，請明確傳入 `aws_role_name`，讓 LiteLLM 擔任擁有 Bedrock 存取權的角色，而非主機的預設執行個體角色。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_role_name: arn:aws:iam::123456789012:role/BedrockInvokeRole
      aws_session_name: litellm-gateway
  - model_name: claude-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - bedrock-claude:
        - claude-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import litellm

try:
    response = litellm.completion(
        model="bedrock/us.anthropic.{{anthropic}}",
        messages=[{"role": "user", "content": "Hello from Bedrock."}],
        aws_region_name="us-east-1",
        aws_role_name="arn:aws:iam::123456789012:role/BedrockInvokeRole",
    )
except litellm.PermissionDeniedError as e:
    print(f"Check IAM policy and Bedrock model access in region: {e.message}")
except litellm.AuthenticationError as e:
    print(f"Check AWS credentials or STS session token: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [AWS Bedrock 提供者文件](/docs/providers/bedrock)
- [診斷錯誤：提供者 vs 閘道](/docs/proxy/error_diagnosis)
- [AWS Bedrock ThrottlingException (429)](/docs/errors/bedrock/throttling-exception)
