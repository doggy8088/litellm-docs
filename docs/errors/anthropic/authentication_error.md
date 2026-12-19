---
title: "修復 Anthropic 401 authentication_error 與 403 permission_error"
description: "透過檢查 x-api-key 憑證、工作區權限與閘道虛擬金鑰，解決 LiteLLM 中的 Anthropic HTTP 401 authentication_error 與 403 permission_error。"
sidebar_label: "401 與 403 驗證錯誤"
slug: /errors/anthropic/authentication-error
keywords:
  [
    anthropic 401 authentication_error,
    anthropic 403 permission_error,
    anthropic invalid x-api-key,
    litellm anthropic auth error,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `401 authentication_error` 與 `403 permission_error` {#anthropic-401-authentication_error-and-403-permission_error}

當 `x-api-key` 憑證遺失、已撤銷或格式錯誤時，Anthropic 回傳 HTTP `401`（`authentication_error`）；當金鑰有效但缺乏呼叫所請求模型或工作區資源的權限時，回傳 HTTP `403`（`permission_error`）。

## 錯誤負載 {#error-payload}

```json
{
  "error": {
    "message": "litellm.AuthenticationError: AnthropicException - {\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"invalid x-api-key\"}}",
    "type": "authentication_error",
    "param": null,
    "code": "401"
  }
}
```

## LiteLLM 如何對應 {#how-litellm-maps-it}

LiteLLM 將 Anthropic `401`（以及包含 `Invalid API Key` 的訊息）對應至 `litellm.AuthenticationError`，並將 Anthropic `403` 對應至 `litellm.PermissionDeniedError`。兩者都不會在同一部署上重試。

如果您透過 `/v1/messages` 或 `/claude_code_gateway/v1/messages` 呼叫 LiteLLM AI Gateway，請確認錯誤來自 Anthropic 還是閘道：閘道的驗證拒絕包含 `litellm_error_type`（例如 `token_not_found_in_db`、`expired_key` 或 `key_model_access_denied`），而上游 Anthropic 的拒絕則在 `error.message` 中標明 `AnthropicException`。請參閱 [Anthropic Messages 路由上的錯誤](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)。

## 修復：驗證 `ANTHROPIC_API_KEY` 並設定備援部署 {#fix-validate-anthropic_api_key-and-configure-a-backup-deployment}

在 `config.yaml` 中參照 `os.environ/ANTHROPIC_API_KEY`，確認金鑰在 Anthropic Console 中為啟用狀態且有權存取目標工作區，並可選擇性地加入 Bedrock 或 Vertex AI 備援，讓憑證輪替問題不中斷呼叫者。

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-bedrock-backup
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1

router_settings:
  fallbacks:
    - claude-prod:
        - claude-bedrock-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="anthropic/{{anthropic}}",
        api_key=os.environ["ANTHROPIC_API_KEY"].strip(),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Anthropic rejected the API key: {e.message}")
except litellm.PermissionDeniedError as e:
    print(f"API key lacks permission for this model or workspace: {e.message}")
```

</TabItem>
</Tabs>

## 相關指南 {#related-guides}

- [診斷錯誤：提供者 vs 閘道](/docs/proxy/error_diagnosis)
- [Anthropic 提供者文件](/docs/providers/anthropic)
- [錯誤參考：Anthropic Messages 路由](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)
