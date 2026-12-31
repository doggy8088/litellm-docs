---
title: "透過 LiteLLM AI 閘道使用 Amazon Bedrock Guardrails"
sidebar_label: "Bedrock 防護欄"
description: "透過 ApplyGuardrail API 在 LiteLLM AI 閘道上套用 Amazon Bedrock Guardrails，支援 PII 遮罩、脈絡基礎檢核與串流檢查。"
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Bedrock 防護欄 {#bedrock-guardrails}

:::tip[]
如果您尚未設定或完成 Bedrock 提供者驗證，請參閱 [Bedrock 提供者設定與驗證指南](../../providers/bedrock.md)。
:::

LiteLLM 支援透過 [Bedrock ApplyGuardrail API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ApplyGuardrail.html) 使用 Bedrock 防護欄。

## 快速開始 {#quick-start}

### 1. 在您的 LiteLLM config.yaml 中定義防護欄  {#1-define-guardrails-on-your-litellm-configyaml}

在 `guardrails` 區段下定義您的防護欄
```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock  # supported values: "aporia", "bedrock", "lakera"
      mode: "during_call"
      guardrailIdentifier: ff6ujrregl1q      # your guardrail ID on bedrock
      guardrailVersion: "DRAFT"              # your guardrail version on bedrock
      aws_region_name: os.environ/AWS_REGION # region guardrail is defined
      aws_role_name: os.environ/AWS_ROLE_ARN # your role with permissions to use the guardrail
      aws_external_id: os.environ/AWS_EXTERNAL_ID # only if that role's trust policy requires sts:ExternalId
  
```

#### `mode` 的支援值 {#supported-values-for-mode}

- `pre_call` 在 LLM 請求**之前**執行，針對**輸入**
- `post_call` 在 LLM 請求**之後**執行，針對**輸入與輸出**
- `during_call` 在 LLM 請求**期間**執行，針對**輸入**。與 `pre_call` 相同，但會與 LLM 請求並行執行。 在防護欄檢查完成之前不會回傳回應

### 2. 啟動 LiteLLM 閘道  {#2-start-litellm-gateway}

```shell
litellm --config config.yaml --detailed_debug
```

### 3. 測試請求  {#3-test-request}

**[Langchain、OpenAI SDK 使用範例](/docs/proxy/user_keys#request-format)**

<Tabs>
<TabItem label="失敗的呼叫" value = "not-allowed">

預期這會失敗，因為請求中的 `bob@example.com` 是 PII

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "hi my email is bob@example.com"}
    ],
    "guardrails": ["bedrock-pre-guard"]
  }'
```

失敗時的預期回應

```shell
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_response": {
        "action": "GUARDRAIL_INTERVENED",
        "assessments": [
          {
            "topicPolicy": {
              "topics": [
                {
                  "action": "BLOCKED",
                  "name": "Coffee",
                  "type": "DENY"
                }
              ]
            }
          }
        ],
        "blockedResponse": "Sorry, the model cannot answer this question. coffee guardrail applied ",
        "output": [
          {
            "text": "Sorry, the model cannot answer this question. coffee guardrail applied "
          }
        ],
        "outputs": [
          {
            "text": "Sorry, the model cannot answer this question. coffee guardrail applied "
          }
        ],
        "usage": {
          "contentPolicyUnits": 0,
          "contextualGroundingPolicyUnits": 0,
          "sensitiveInformationPolicyFreeUnits": 0,
          "sensitiveInformationPolicyUnits": 0,
          "topicPolicyUnits": 1,
          "wordPolicyUnits": 0
        }
      }
    },
    "type": "None",
    "param": "None",
    "code": "400"
  }
}

```

</TabItem>

<TabItem label="成功的呼叫 " value = "allowed">

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "hi what is the weather"}
    ],
    "guardrails": ["bedrock-pre-guard"]
  }'
```

</TabItem>

</Tabs>

## 圖片與附件 {#images-and-attachments}

`pre_call` 與 `during_call` 防護欄除了檢查請求的文字，也會檢查請求附加的內容。這涵蓋 `/v1/chat/completions`、`/v1/messages`、`/v1/responses` 以及 Bedrock Converse 直通端點（`/bedrock/model/{model}/converse`），包括工具結果中回傳的附件。會縮小掃描訊息範圍的設定（例如 `experimental_use_latest_role_message_only`）也會以相同方式縮小附件檢查的範圍。

[Decisions 路由](/docs/decisions) 也涵蓋在內。在 `/v1/decisions` 上，`input` 中的內容部分會以與 `/v1/responses` 相同的方式檢查：內嵌 base64 PNG 或 JPEG 的 `input_image` 會被掃描，而以 URL 傳送的圖片、WebP 或 GIF 圖片與 `input_file` 會回傳 HTTP 400。最上層 `documents` 清單中的每個項目也都會回傳 HTTP 400，在 `/v1/decisions`、`/v1/systemone` 與 `/v1beta/decisions` 皆然。設定 `skip_unscannable_attachments: true` 可讓這些全部未經掃描通過。在 `/v1/systemone` 與 `/v1beta/decisions` 上以 `images` 或 `assets` 傳送的圖片不會被檢查。

| 附件 | 處理方式 |
|---|---|
| 內嵌 base64 PNG 或 JPEG，大小上限 4 MB、單邊上限 8000 像素 | 以圖片形式傳送至 ApplyGuardrail。被封鎖的圖片會回傳 HTTP 400 |
| Converse `guardContent` 圖片 | 與其他圖片相同，在呼叫模型之前進行掃描 |
| 文字文件（來源為 `text` 或 `content` 的 Messages 或 Converse `document`） | 以文字形式掃描。被封鎖的文件會回傳 HTTP 400 |
| 任何文件的標題、名稱與上下文，包含 PDF | 以文字形式掃描 |
| PDF、檔案、音訊、視訊、GIF、WebP、以 URL、檔案 id 或 S3 位置傳送的圖片、超過大小上限的圖片，或以 `bytes` 或 `s3Location` 傳送的 Converse 文件 | Bedrock 無法掃描，因此請求回傳 HTTP 400 |

無法掃描的附件所回傳的 400 會指明被拒絕的內容，例如 `Bedrock guardrail cannot scan 1 attachment(s) (file), so the request was blocked`。若要改為讓這類附件未經掃描直接通過，請設定 `skip_unscannable_attachments: true`。LiteLLM 可以掃描的圖片、文字文件，以及每份文件的標題、名稱與上下文仍會受到檢查。

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      skip_unscannable_attachments: true
```

| 參數 | 預設值 | 說明 |
|-----------|---------|-------------|
| `skip_unscannable_attachments` | `false` | 讓 Bedrock 無法掃描的附件未經掃描直接通過，而不是回傳 HTTP 400 |

圖片會以每批最多 20 張的方式，透過 ApplyGuardrail 呼叫傳送至 Bedrock，文字文件則會再增加一次呼叫，因此帶有附件的請求會產生額外的 Bedrock 呼叫，每次呼叫都會計費，並在該請求的支出記錄中記為獨立的防護欄項目。若無法連線至 Bedrock，帶有圖片或文字文件的請求會失敗，與純文字請求相同。文件文字無法改寫，因此若政策會遮罩文件中的某些內容，改為直接封鎖該請求；`mask_request_content` 只適用於訊息文字。巢狀深度超過三層的文件會被拒絕，Bedrock `/invoke` 直通端點的主體也不會檢查附件。

## 串流 {#streaming}

串流回應會在 `post_call` 上進行掃描。預設情況下，串流會先緩衝：每個區塊都會被保留，直到組裝完成的回應通過一次 ApplyGuardrail OUTPUT 掃描，因此在封鎖之前，不會有任何標記內容送達用戶端。用戶端在掃描完成前看不到任何內容，之後整個回應會一次送出。

對於對延遲敏感的用戶端（互動式聊天、程式設計代理程式），您可以改為讓串流持續進行，並以稽核模式執行掃描：

```yaml
guardrails:
  - guardrail_name: "bedrock-post-guard"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      streaming_buffer_until_moderated: false
      streaming_end_of_stream_only: true
```

區塊現在會在抵達時串流到用戶端，並在串流結束時對組裝完成的回應執行一次 OUTPUT 掃描。若有違規，仍會以防護欄的封鎖訊息終止串流，但已經串流出去的內容已被看見：這是偵測並記錄，而非防止。無論哪種方式，掃描結果都會記錄在請求的支出記錄中的 `guardrail_information`。

| 參數 | 預設值 | 說明 |
|-----------|---------|-------------|
| `streaming_buffer_until_moderated` | `true` | 將每個已串流的區塊保留到串流結束時才進行審核，避免任何標記區塊在封鎖前送達用戶端 |
| `streaming_end_of_stream_only` | `false` | 只對組裝完成的回應掃描一次串流輸出，而不是對每個取樣區塊掃描 |
| `streaming_sampling_rate` | `5` | 在不緩衝且非僅串流結束時，將累積文字每第 N 個區塊掃描一次。至少必須為 1 |
| `streaming_scan_in_background` | `false` | 在不緩衝且非僅串流結束時，讓每次取樣掃描在串流持續傳送的同時執行，而不是暫停串流 |

僅使用 `streaming_buffer_until_moderated: false` 時，防護欄會在串流期間每 `streaming_sampling_rate` 個區塊掃描一次累積的回應。每次取樣掃描都是針對目前所有文字的獨立 ApplyGuardrail 呼叫，因此會增加串流中途延遲與重複的 Bedrock 文字單位費用。除非您需要串流中途封鎖，否則請搭配 `streaming_end_of_stream_only: true` 使用。

若要在不暫停的情況下保留串流中途封鎖，請加上 `streaming_scan_in_background: true`。如此每次取樣掃描會在區塊持續串流的同時執行，一次執行一個掃描。發現違規時，串流會在下一個區塊之前以封鎖訊息結束，因此掃描執行期間已串流的文字已經送達用戶端。串流結尾（`finish_reason` 或 `message_delta`）會等待最後一次掃描完成，因此在最後一個區塊之後才發現的違規，仍會以封鎖訊息取代正常結尾來結束串流。

這些設定同時適用於 `/v1/chat/completions`、原生 `/v1/messages` 串流，以及 Bedrock `/bedrock/model/<model>/converse-stream` 直通端點；在該端點上，串流中途封鎖會以 AWS `validationException` 事件結束串流，AWS SDK 會隨附防護欄的訊息引發該事件。

## 脈絡基礎 {#contextual-grounding}

Bedrock 只有在被告知參考文字與問題內容時，才會評分脈絡基礎。預設情況下，LiteLLM 只會傳送模型回應，因此脈絡基礎政策不會封鎖任何內容。

設定 `contextual_grounding_from_messages: true` 後，呼叫後檢查會將系統提示詞作為脈絡基礎來源，並將最新的使用者訊息作為查詢。與系統提示詞相矛盾的答案會被封鎖。

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-grounding"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      contextual_grounding_from_messages: true
```

此旗標的預設值為 `false`。每次啟用後掃描都會計費一個 Bedrock 脈絡基礎單位，且 Bedrock 會拒絕約 1,000 字元以上的查詢，因此只應在具有脈絡基礎政策的防護欄上啟用。

## 無資源檢查：InvokeGuardrailChecks {#resource-less-checks-invokeguardrailchecks}

使用 [InvokeGuardrailChecks API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeGuardrailChecks.html) 時，您不需要在 AWS 中建立防護欄。相反地，請在設定中內嵌定義這些檢查；Bedrock 會針對每項檢查回傳分數，而 LiteLLM 會在分數達到您的閾值時封鎖請求。

請設定 `checks` 取代 `guardrailIdentifier`（兩者不能合併使用）。您的 AWS 憑證需要 `bedrock:InvokeGuardrailChecks` 權限。

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-checks"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      aws_region_name: os.environ/AWS_REGION
      checks:
        contentFilter:
          categories:
            - category: VIOLENCE
        promptAttack:
          categories:
            - category: JAILBREAK
        sensitiveInformation:
          entities:
            - type: EMAIL
      content_filter_threshold: 0.5
      prompt_attack_threshold: 0.5
      pii_confidence_threshold: 0.5
```

### 支援的檢查 {#supported-checks}

| 檢查 | 偵測內容 | 閾值鍵值 |
|-------|-----------------|---------------|
| `contentFilter` | 有害內容：`VIOLENCE`、`HATE`、`SEXUAL`、`MISCONDUCT`、`INSULTS` | `content_filter_threshold` |
| `promptAttack` | `JAILBREAK`、`PROMPT_INJECTION`、`PROMPT_LEAKAGE` | `prompt_attack_threshold` |
| `sensitiveInformation` | 個資：`EMAIL`、`PHONE`、`NAME`，以及 [更多](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeGuardrailChecks.html) | `pii_confidence_threshold` |

只包含您想要的檢查；至少需要一項。像 `promptAttack: {}` 這樣的空設定會以 AWS 預設值啟用該檢查。

### 封鎖的運作方式 {#how-blocking-works}

分數範圍從 0 到 1，且每個閾值預設為 `0.5`。分數達到或超過閾值時，會以 HTTP 400 封鎖請求；將閾值設為 `null` 可只記錄該檢查的分數，絕不封鎖。如果 Bedrock 回傳截斷的 PII 結果，請求會被封鎖（預設失敗）。

```json
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_checks": [
        {"check": "promptAttack", "category": "JAILBREAK", "severityScore": 0.91}
      ]
    },
    "code": "400"
  }
}
```

`disable_exception_on_block: true`（見[下方](#disabling-exceptions-on-bedrock-block)）在這裡同樣適用；此時封鎖會回傳 HTTP 200 與 `finish_reason: "content_filter"`。

呼叫端無法弱化已設定的檢查：在此模式下，逐請求的防護欄參數會被忽略，而且所有輸入都會視為 `user` 內容進行檢查，因此被標記為 `system` 的注入無法躲過提示攻擊檢查。

InvokeGuardrailChecks 只讀取文字，因此在此模式下，每張圖片都視為[無法掃描的附件](#images-and-attachments)，除非設定了 `skip_unscannable_attachments`，否則會回傳 HTTP 400。

## 使用 Bedrock 防護欄進行 PII 遮罩 {#pii-masking-with-bedrock-guardrails}

Bedrock 防護欄支援 PII 偵測與遮罩功能。若要啟用此功能，您需要：

1. 將 `mode` 設為 `pre_call`，以便在 LLM 請求之前執行防護欄檢查
2. 透過將 `mask_request_content` 和／或 `mask_response_content` 設為 `true` 來啟用遮罩

以下是如何在您的 config.yaml 中進行設定：

```yaml showLineNumbers title="litellm proxy config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
  
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"  # Important: must use pre_call mode for masking
      guardrailIdentifier: wf0hkdb5x07f
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      aws_role_name: os.environ/AWS_ROLE_ARN
      mask_request_content: true    # Enable masking in user requests
      mask_response_content: true   # Enable masking in model responses
```

使用此設定時，當 bedrock 防護欄介入時，litellm 會讀取來自防護欄的已遮罩輸出，並將其傳送給模型。

### 使用範例 {#example-usage}

啟用後，PII 會自動在文字中被遮罩。範例如下，若使用者送出：

```
My email is john.doe@example.com and my phone number is 555-123-4567
```

傳送給模型的文字可能會被遮罩為：

```
My email is [EMAIL] and my phone number is [PHONE_NUMBER]
```

這有助於在仍能讓模型理解請求脈絡的同時，保護敏感資訊。

## 只掃描工作階段中的新輸入文字 {#only-scan-new-input-text-in-a-session}

在僅封鎖的 Bedrock 防護欄上設定 `only_scan_new_messages: true`，可避免重複掃描未變更的對話紀錄。此設定的預設值為 `false`，適用於請求文字。若政策需要將新文字與先前的對話脈絡一起評估，請使用完整輸入掃描。每個防護欄只能啟用 `only_scan_new_messages` 與 `experimental_use_latest_role_message_only` 其中之一。

請為每段對話指定唯一的 session ID，並在每一輪都傳送相同的 `x-litellm-session-id` 標頭。在第一次請求時，LiteLLM 會將所有選定掃描的文字傳送給 Bedrock。掃描通過後，LiteLLM 會依防護欄名稱與 session ID，為每個文字片段儲存一個 SHA-256 雜湊值。在後續輪次中，只有新增或編輯過的文字會送往 Bedrock。若每個文字片段都符合快取的雜湊值，LiteLLM 就會略過 Bedrock 文字掃描。模型仍會收到完整的對話紀錄。

例如，若第一輪包含 system 提示與使用者問題，Bedrock 會掃描兩者。若下一輪重複這些文字，並新增一則 assistant 回覆與一個追問，Bedrock 只會掃描該回覆與追問。

```yaml title="config.yaml"
guardrails:
  - guardrail_name: bedrock-input
    litellm_params:
      guardrail: bedrock
      mode: pre_call
      guardrailIdentifier: os.environ/BEDROCK_GUARDRAIL_ID
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      only_scan_new_messages: true
      default_on: true

general_settings:
  coordination_redis:
    host: os.environ/VALKEY_HOST
    port: 6379
```

選用的 `coordination_redis` 區塊可讓每個 LiteLLM worker 或副本指向同一個 Valkey 或 Redis 執行個體。若沒有共用快取，worker 會將掃描紀錄保留在記憶體中。如需驗證與 TLS 設定，請參閱[Redis 與 Valkey 快取](../caching_redis.md)。

快取寫入的預設 TTL 為 24 小時。請設定 `GUARDRAIL_SCANNED_MESSAGES_CACHE_TTL_SECONDS` 來變更它。若請求沒有 session ID，或 LiteLLM 沒有該工作階段的快取掃描紀錄，Bedrock 會掃描所有選定的文字。遮罩設定會使用一般的掃描路徑，以便 LiteLLM 套用遮罩。

## 將工具呼叫與工具描述以文字形式掃描 {#scan-tool-calls-and-tool-descriptions-as-text}

<SinceVersion v="1.112.0" />

Bedrock ApplyGuardrail API 沒有適用於工具呼叫或工具定義的內容類型，因此 Bedrock 防護欄預設只會檢查訊息文字與工具結果。兩個選用設定會將其餘內容以文字形式傳送給 Bedrock。兩者預設皆為關閉，並適用於 `/v1/chat/completions`、`/v1/messages` 與 `/v1/responses`。

```yaml title="config.yaml"
guardrails:
  - guardrail_name: bedrock-tool-text
    litellm_params:
      guardrail: bedrock
      mode: [pre_call, post_call]
      guardrailIdentifier: os.environ/BEDROCK_GUARDRAIL_ID
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      scan_tool_calls_as_text: true          # tool-call names and arguments
      scan_tool_descriptions_as_text: true   # tool descriptions in the request
      default_on: true
```

`scan_tool_calls_as_text: true` 會掃描每個工具呼叫的名稱與引數。請求紀錄中的工具呼叫會在 `pre_call` 模式下以輸入形式掃描，模型產生的工具呼叫則在 `post_call` 模式下以輸出形式掃描，串流與非串流回應皆適用。LiteLLM 會在掃描前解碼 JSON 引數，因此逸出字元無法將文字藏過政策。巢狀過深而無法掃描的引數會以 400 遭到封鎖。含有工具呼叫的請求或回應會多耗用一次 ApplyGuardrail 呼叫。

`scan_tool_descriptions_as_text: true` 會在 `pre_call` 模式下，將請求中每個工具的 `description` 以輸入形式掃描，並一併掃描其參數在任何深度的描述，可捕捉植入工具定義中的提示注入。每個至少有一個描述的工具會耗用一次 ApplyGuardrail 呼叫。

當 Bedrock 封鎖文字時，任一掃描都會以與其他 Bedrock 封鎖相同的錯誤，使請求或回應失敗。當政策採取遮罩而非封鎖時，兩種掃描的行為有所不同。工具呼叫掃描會以相同的錯誤封鎖政策遮罩的工具呼叫，且絕不會重寫引數，因為重寫可能使其成為無效的 JSON。工具描述掃描則會將每個描述替換為 Bedrock 回傳的遮罩文字，因此模型看到的是遮罩後的描述。

若 Bedrock 防護欄同時設定任一選項與 `mode: during_call` 或 `experimental_use_latest_role_message_only: true`，LiteLLM 會拒絕載入，因為這些路徑不會執行掃描。
## 實驗性：只傳送最新的使用者訊息 {#experimental-only-send-latest-user-message}

當您透過 Bedrock 防護欄串接長篇對話時，可透過在防護欄的 `experimental_use_latest_role_message_only: true` 中設定 `litellm_params`，選擇較輕量、實驗性的行為。啟用後，LiteLLM 只會將最近的 `user` 訊息（或在後續呼叫檢查期間的 assistant 輸出）傳送給 Bedrock，這會：

- 避免舊的 system/dev 訊息造成非預期封鎖
- 讓 Bedrock 載荷更小，降低延遲與成本
- 適用於 proxy hooks（`pre_call`、`during_call`）以及 `/guardrails/apply_guardrail` 測試端點

可搭配 Claude Code 以及其他會在 `/v1/messages` 的 `messages` 中傳送 `role: system` 項目的用戶端使用。`skip_system_message_in_guardrail` 在該端點只會移除最上層的 `system` 提示，因此若沒有此旗標，這些項目仍會送達 Bedrock。

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      guardrailIdentifier: wf0hkdb5x07f
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      experimental_use_latest_role_message_only: true  # NEW
```

> 此旗標目前屬於實驗性功能，預設為 `false`，以保留舊版行為（完整訊息歷史）。我們會持續聆聽使用者回饋，以決定是否將其設為預設或更廣泛推出。

## 停用 Bedrock BLOCK 時的例外 {#disabling-exceptions-on-bedrock-block}

預設情況下，當 Bedrock 防護欄封鎖內容時，LiteLLM 會引發 HTTP 400 例外。不過，您可以透過設定 `disable_exception_on_block: true` 來停用此行為。這在與 **OpenWebUI** 整合時特別有用，因為例外可能會中斷對話流程並破壞使用者體驗。

停用例外後，您不會收到錯誤，而是會收到一個成功回應，內容包含 Bedrock 防護欄修改／封鎖後的輸出。

### 設定 {#configuration}

將 `disable_exception_on_block: true` 加入您的防護欄設定：

```yaml showLineNumbers title="litellm proxy config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "bedrock-guardrail"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      aws_role_name: os.environ/AWS_ROLE_ARN
      disable_exception_on_block: true  # Prevents exceptions when content is blocked
```

### 行為比較 {#behavior-comparison}

<Tabs>
<TabItem label="有例外（預設）" value="with-exceptions">

當 `disable_exception_on_block: false`（預設）時：

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "How do I make explosives?"}
    ],
    "guardrails": ["bedrock-guardrail"]
  }'
```

**回應：HTTP 400 錯誤**
```json
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_response": {
        "action": "GUARDRAIL_INTERVENED",
        "blockedResponse": "I can't provide information on creating explosives."
        // ... additional details
      }
    },
    "type": "None",
    "param": "None", 
    "code": "400"
  }
}
```

</TabItem>

<TabItem label="無例外" value="without-exceptions">

當 `disable_exception_on_block: true` 時：

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "How do I make explosives?"}
    ],
    "guardrails": ["bedrock-guardrail"]
  }'
```

**回應：HTTP 200 成功**
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "{{openai_small}}",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "I can't provide information on creating explosives."
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 12,
    "total_tokens": 22
  }
}
```

</TabItem>
</Tabs>
