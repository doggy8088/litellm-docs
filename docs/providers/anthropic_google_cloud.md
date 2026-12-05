---
title: "使用 LiteLLM 呼叫 Google Cloud 上的 Claude（Anthropic 代管）"
sidebar_label: "Google Cloud 上的 Claude（Anthropic 代管）"
description: "從 LiteLLM Python SDK 或 AI 閘道，透過 /chat/completions、/messages 與 /responses 呼叫由 Anthropic 代管、部署於 Google Cloud（claude.googleapis.com）的 Claude，費用計入您的 Google Cloud 帳戶。"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 使用 LiteLLM 呼叫 Google Cloud 上的 Claude（Anthropic 代管） {#claude-on-google-cloud-anthropic-managed}

<SinceVersion v="1.114.0" />

[Google Cloud 上的 Claude，Anthropic 代管](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed)是由 Anthropic 營運、透過 Google Cloud 計費的 Claude API。請求會傳送至 `claude.googleapis.com`，並以 Google 憑證進行驗證。請求主體、串流與模型名稱與 Claude API 相同，LiteLLM 則依 Claude API 的價格追蹤其花費。

這是與 [Vertex AI 上的 Claude](./vertex_partner.md) 不同的產品，後者由 Google 在 `aiplatform.googleapis.com` 上營運。Anthropic 代管的產品請使用 `anthropic_google_cloud/` 前綴，Google 代管的產品則使用 `vertex_ai/`。

| 屬性 | 詳細內容 |
|---|---|
| 提供者路由 | `anthropic_google_cloud/` |
| 支援的端點 | `/chat/completions`、`/messages`、`/responses` |
| 驗證 | Google Cloud 憑證（服務帳戶金鑰或應用程式預設憑證） |
| 成本追蹤 | 是，依 Claude API 價格計費 |

## 先決條件 {#prerequisites}

1. 在您的 Google Cloud 專案中，於 Google Cloud Marketplace 訂閱 **Google Cloud 上的 Claude 模型（Anthropic 代管）**，在每個會呼叫此 API 的專案上啟用 `claude.googleapis.com` 與 `anthropic-managed-claude.cloudpartnerservices.goog` 服務，並從主控台啟用 Anthropic 組織。Anthropic 的[設定指南](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed)會逐步說明每個步驟。
2. 將 LiteLLM 執行身分授予專案上的 `roles/claude.user` 角色。
3. 從 Claude Console 的 **Settings > Workspaces** 複製您的工作區 ID。它以 `wrkspc_` 開頭。

## 參數 {#parameters}

| 參數 | 環境變數 | 說明 |
|---|---|---|
| `vertex_credentials` | `GOOGLE_APPLICATION_CREDENTIALS` | 服務帳戶金鑰檔案的路徑，或該金鑰的 JSON。兩者皆未設定時，會使用應用程式預設憑證。 |
| `vertex_project` | `ANTHROPIC_GOOGLE_CLOUD_PROJECT` | Google Cloud 專案 ID。預設為憑證所屬的專案。使用應用程式預設憑證時，若已設定 Google 的 `GOOGLE_CLOUD_PROJECT`，會優先採用它。 |
| `workspace_id` | `ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID` | Claude 工作區 ID。除非已設定 `api_base`，否則為必填。 |
| `api_base` | `ANTHROPIC_GOOGLE_CLOUD_BASE_URL` | 完整的 `.../invoke` 基礎 URL。會覆寫 LiteLLM 依專案與工作區建立的 URL。此環境變數僅適用於既未設定 `vertex_project`、也未設定 `workspace_id` 的部署。 |
| `api_key` | | 現成的 Google 存取權杖。LiteLLM 會原樣傳送，因此權杖過期後便無法使用。請搭配 `vertex_project`、`ANTHROPIC_GOOGLE_CLOUD_PROJECT` 或 `api_base` 一起設定。若三者皆未設定，LiteLLM 會載入應用程式預設憑證以找出專案，因此在 Google Cloud VM 上，請求會傳送至該 VM 自身的專案。 |

此路由不會讀取 `VERTEXAI_PROJECT`、`VERTEXAI_LOCATION` 或 `VERTEXAI_CREDENTIALS`，這些變數僅供 `vertex_ai/` 路由使用。

LiteLLM 會為每個部署建立並重新整理 Google 存取權杖，因此長時間執行的閘道絕不會傳送過期的權杖。

## 用法 {#usage}

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import os
import litellm

os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "/path/to/service-account.json"
os.environ["ANTHROPIC_GOOGLE_CLOUD_PROJECT"] = "my-gcp-project"
os.environ["ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID"] = "wrkspc_01..."

response = litellm.completion(
    model="anthropic_google_cloud/{{anthropic_large}}",
    messages=[{"role": "user", "content": "Write a haiku about the sea."}],
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="ai-gateway" label="AI 閘道">

**1. 加入 config.yaml**

```yaml
model_list:
  - model_name: claude-opus-gcp
    litellm_params:
      model: anthropic_google_cloud/{{anthropic_large}}
      vertex_credentials: os.environ/GOOGLE_APPLICATION_CREDENTIALS
      vertex_project: my-gcp-project
      workspace_id: os.environ/ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID
```

**2. 啟動 LiteLLM AI 閘道**

```shell
litellm --config /path/to/config.yaml
```

**3. 透過三個端點中的任一個呼叫它**

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "messages": [{"role": "user", "content": "Write a haiku about the sea."}]
  }'
```

```bash
curl http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Write a haiku about the sea."}]
  }'
```

```bash
curl http://0.0.0.0:4000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "input": "Write a haiku about the sea."
  }'
```

</TabItem>
</Tabs>

串流、工具呼叫與提示快取的運作方式與 [Anthropic 提供者](./anthropic.md)相同。`/v1/messages/count_tokens` 與 SDK 的 `litellm.acount_tokens` 會回傳 Google 計數端點提供的精確計數，該端點會使用與請求相同的憑證呼叫。

[advisor 工具](../completion/anthropic_advisor_tool.md)會原樣傳送給 Google，並由 Google 執行。LiteLLM 會為 Claude Opus 5.5、Claude Fable 5.2 與 Claude Mythos 5.2（即 [Anthropic 列出支援快速模式的模型](https://platform.claude.com/docs/en/build-with-claude/fast-mode)）向 Google 傳送快速模式（`speed: "fast"`），並以 2 倍價格追蹤其成本。1.108.x LTS 版本未內建 Claude Fable 5.2 或 Claude Mythos 5.2 的項目。它會從啟動時下載的成本對照表取得其價格與快速模式，因此設定 `LITELLM_LOCAL_MODEL_COST_MAP=True` 的代理程式兩者皆無。對於其他模型，若已設定 `drop_params`，LiteLLM 會捨棄 `speed`；若未設定，則回應 400。

## 僅限美國的推論 {#us-only-inference}

傳入 `inference_geo: "us"` 可將推論限制在美國境內。LiteLLM 的成本追蹤會套用 Claude API 針對僅限美國的推論所訂的 [1.1 倍價格](https://platform.claude.com/docs/en/about-claude/pricing)。只有 Claude 4.6 及更新的模型接受此設定。Claude Haiku 4.5 等較舊的模型會回應 400。

```yaml
model_list:
  - model_name: claude-opus-gcp-us
    litellm_params:
      model: anthropic_google_cloud/{{anthropic_large}}
      vertex_project: my-gcp-project
      workspace_id: os.environ/ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID
      inference_geo: us
```

## 錯誤 {#errors}

| 狀態 | 含義 |
|---|---|
| 400 `too many total text bytes` | 請求的文字大於 32 MB。 |
| 401 | 未設定工作區，或未在 `vertex_project`、`ANTHROPIC_GOOGLE_CLOUD_PROJECT` 或憑證中設定專案，LiteLLM 會在呼叫 Google 之前先回應。Google 也會在權杖無效或過期時回應 401 `UNAUTHENTICATED`，例如超過一小時的 `api_key`。 |
| 403 `has not been used in project ... or it is disabled` | `claude.googleapis.com` API 未在 LiteLLM 呼叫的專案上啟用，訊息中會指明該專案。請檢查 `vertex_project`、`api_base` 及其環境變數是否指向已訂閱的專案。 |
| 403，其他訊息 | 該身分在專案上缺少 `roles/claude.user`。 |
| 404 `not_found_error` | 該模型不適用於您的 Anthropic 組織。 |
