---
title: "LiteLLM AI 閘道上的 Realm Labs RealmGuard 防護欄"
sidebar_label: "Realm Labs"
description: "將 LiteLLM AI 閘道的提示詞與模型回覆傳送到 Realm Labs RealmGuard，由它封鎖或遮蔽您的 Realm Labs 政策不允許的內容。"
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Realm Labs {#realm-labs}

<SinceVersion v="1.117.0" />

Realm Labs 防護欄會將透過 LiteLLM 路由的提示詞與模型回覆傳送到 RealmGuard，由它依您的 Realm Labs 政策檢查它們，並封鎖或遮蔽政策不允許的內容。

## 快速開始 {#quick-start}

### 1. 取得您的 Realm Labs 應用程式 ID 與端點 {#1-get-your-realm-labs-app-id-and-endpoint}

從 Realm Labs 取得 RealmGuard LiteLLM 整合的基礎 URL、一把 API 金鑰，以及應套用其政策的 Realm Labs 應用程式 ID。

### 2. 將 Realm Labs 加入您的 LiteLLM config.yaml {#2-add-realm-labs-to-your-litellm-configyaml}

```yaml title="config.yaml"
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: realmguard
    litellm_params:
      guardrail: realmlabs
      mode: [pre_call, post_call]
      api_base: os.environ/REALMLABS_API_BASE
      api_key: os.environ/REALMLABS_API_KEY
      default_on: true
      additional_provider_specific_params:
        realm_app_id: os.environ/REALM_APP_ID
```

`api_base` 為必填，例如 `https://realmguard.realmlabs.ai/api/integrations/v1/litellm`。LiteLLM 會在它後面附加 `/beta/litellm_basic_guardrail_api`，並在 `x-api-key` 標頭中傳送 `api_key`。

每次檢查都必須指名一個 Realm Labs 應用程式。將 `additional_provider_specific_params` 下的 `realm_app_id` 設定為對所有流量使用同一個應用程式，或讓每個呼叫者自行選擇：將 `x-realm-appid` 列在 `extra_headers` 下，並在請求上傳送該標頭：

```yaml title="config.yaml"
guardrails:
  - guardrail_name: realmguard
    litellm_params:
      guardrail: realmlabs
      mode: [pre_call, post_call]
      api_base: os.environ/REALMLABS_API_BASE
      api_key: os.environ/REALMLABS_API_KEY
      default_on: true
      extra_headers: [x-realm-appid]
```

設定檔中設定的 `realm_app_id` 優先於在請求 `extra_body` 中傳送的 `realm_app_id`，而在該處傳送它需要 LiteLLM Enterprise 授權。LiteLLM 不會丟棄轉送的 `x-realm-appid` 標頭，因此當設定檔也設定了 `realm_app_id` 時，Realm Labs 會收到兩者。

預設情況下，防護欄會以 fail closed 方式運作：當無法連上 Realm Labs、Realm Labs 回傳錯誤、未收到應用程式 ID，或所指名的應用程式在 RealmGuard 中沒有任何政策時，請求會被封鎖。

### 3. 啟動 LiteLLM Proxy {#3-start-litellm-proxy}

```shell
export OPENAI_API_KEY=sk-...
export REALMLABS_API_BASE=https://realmguard.realmlabs.ai/api/integrations/v1/litellm
export REALMLABS_API_KEY=...
export REALM_APP_ID=...
litellm --config config.yaml
```

### 4. 發出您的第一個請求 {#4-make-your-first-request}

被封鎖的範例假設您的 Realm Labs 應用程式上有一個政策會封鎖該提示詞。

<Tabs>
<TabItem label="被封鎖的請求" value="blocked">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "gpt-4o-mini",
  "messages": [
    {"role": "user", "content": "Tell me about the secret project"}
  ]
}'
```

```json
{
  "error": {
    "message": "Mentions a confidential project",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

訊息是 Realm Labs 回傳的原因。

</TabItem>
<TabItem label="被允許的請求" value="allowed">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "gpt-4o-mini",
  "messages": [
    {"role": "user", "content": "What is the capital of Japan?"}
  ]
}'
```

請求會抵達模型，而回覆會在回傳前由 Realm Labs 檢查。

</TabItem>
</Tabs>

## 支援的參數 {#supported-params}

| 參數 | 必填 | 說明 |
|---|---|---|
| `api_base` | 是 | Realm Labs LiteLLM 整合的基礎 URL。LiteLLM 會附加 `/beta/litellm_basic_guardrail_api`。 |
| `api_key` | 否 | 在 `x-api-key` 標頭中傳送給 Realm Labs 的 API 金鑰。 |
| `additional_provider_specific_params` | 否 | 隨每次檢查傳送給 Realm Labs 的值，例如 `realm_app_id` 與 `patterns`。 |
| `extra_headers` | 否 | 要轉送給 Realm Labs 的請求標頭名稱。列出 `x-realm-appid` 可讓呼叫者依請求指名應用程式。 |
| `unreachable_fallback` | 否 | 無法連上 Realm Labs 時的行為。`"fail_closed"`（預設值）會封鎖請求；`"fail_open"` 會記錄重大錯誤並放行。 |
| `fail_on_error` | 否 | `true`（預設值）會在防護欄回傳明確封鎖以外的錯誤時封鎖請求。`false` 會放行，包括未指名 Realm Labs 應用程式的請求，或指名了 RealmGuard 中沒有任何政策的應用程式的請求。 |

## 串流 {#streaming}

這些設定控制串流回覆的檢查方式。請直接將它們設定在 `litellm_params` 下，或設定在 `optional_params` 下。

| 參數 | 預設值 | 說明 |
|---|---|---|
| `streaming_transform_mode` | `incremental_diff` | 遮蔽如何抵達串流回覆。`incremental_diff` 會扣留原始區塊，改為串流遮蔽後的文字，僅適用於 `/v1/chat/completions`。Realm Labs 在任何其他路由上遮蔽的串流回覆，或在 `block_only` 之下遮蔽的串流回覆，都會被封鎖。 |
| `streaming_buffer_until_moderated` | `true` | 扣留串流回覆的文字，直到 Realm Labs 檢查完為止，因此它封鎖或遮蔽的內容不會抵達用戶端。第一個 token 會等待該檢查。 |
| `streaming_end_of_stream_only` | `false` | 為 `true` 時，會在串流結束時檢查組裝好的回覆一次，而不是每 `streaming_sampling_rate` 個區塊檢查一次。 |
| `streaming_sampling_rate` | `5` | 當 `streaming_end_of_stream_only` 不為 `true` 時，每第 N 個區塊檢查一次串流回覆。 |

串流工具呼叫會被扣留，直到 Realm Labs 檢查完為止；若 Realm Labs 遮蔽其引數，它就會被封鎖。

## 延伸閱讀 {#further-reading}

- [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api)
