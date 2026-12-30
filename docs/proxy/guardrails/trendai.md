---
title: "LiteLLM AI 閘道上的 TrendAI 防護欄"
sidebar_label: "TrendAI Guard"
description: "將 TrendAI Vision One AI Guard API 與 LiteLLM 整合，對 LLM 請求與回應強制執行內容防護欄與 PII 遮蔽。"
---

# TrendAI Guard {#trendai-guard}

<SinceVersion v="1.118.0" />

將 TrendAI Vision One AI Guard API 與 LiteLLM 整合，對 LLM 請求與回應套用內容防護欄。

## 前置條件 {#prerequisites}

### 取得 API 金鑰 {#obtain-an-api-key}

1. 在 Vision One 主控台前往 **Workflow and Automation** > **Third-Party Integrations** > **LiteLLM**。
2. 按一下 **Generate Token** 建立 API 金鑰。

**注意**：用來產生 API 金鑰的帳號應與您的 LiteLLM 部署位於同一個 V1 區域。

### 取得 AI Guard 基礎 URL {#obtain-the-ai-guard-base-url}

在 Vision One 的 LiteLLM 第三方整合頁面中，複製 **Endpoint URL**。

## 快速入門 {#quick-start}

### 設定範例 {#example-configuration}

將以下內容加入您的 `config.yaml` 檔案：

```yaml
guardrails:
  - guardrail_name: "trendai-guard"
    litellm_params:
      guardrail: trendai                                       # 必填
      mode: [pre_call, post_call]                              # 必填
      api_base: https://api.xdr.trendmicro.com/v3.0/aiSecurity # 必填；依您的部署調整 URL
      api_key: os.environ/TMV1_API_KEY                         # 必填；設定環境變數
      app_name: litellm                                        # 選用；依您的應用程式自訂
      default_on: true                                         # 選用；預設啟用
      unreachable_fallback: fail_closed                        # 選用；API 錯誤時封鎖請求
      timeout: 5.0                                             # 選用；請求逾時秒數
```

### 啟動 LiteLLM Proxy {#start-litellm-proxy}

```bash
export TMV1_API_KEY="<your-api-key>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
litellm --config config.yaml
```

### 測試防護欄 {#test-the-guardrail}

透過 proxy 傳送請求：

```bash
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

違反啟用中 Vision One 政策的請求（例如任一敏感資料規則）會回傳 HTTP `400`，並附 TrendAI 提供的違規原因。請求中的每則訊息都會在每個請求時受檢，因此若一則訊息被 TrendAI 封鎖，後續仍在歷程中包含它的請求會持續被封鎖。若您的政策啟用了 PII 遮蔽，則允許的提示詞與非串流回應都會就地遮蔽。政策會遮蔽的串流回應會以 `400` 錯誤終止（在 chat、Responses、Messages、Bedrock `converse-stream` 與 A2A `message/stream` 上），因為串流尚無法承載遮蔽結果。若要取得遮蔽後的回應，只要不使用串流重新傳送請求即可。Chat、Messages 與 Bedrock `converse-stream` 串流皆回傳 HTTP `400`。Responses 串流回傳 HTTP `200`，並以 `response.failed` 事件終止。A2A 串流回傳 HTTP `200`，並以 JSON-RPC 事件終止，錯誤碼為 `-32000`，`error.data.code` 為 `400`。使用 `streaming_buffer_until_moderated: false` 時，串流回傳 HTTP `200`，而在掃描完成前已串流的任何文字，在串流以錯誤事件結束時，已經以未遮蔽的形式抵達用戶端。

TrendAI 以最多 64 個視窗掃描每個請求與每個回應，每個視窗在容納得下時包含完整訊息。在預設視窗大小下，掃描文字量上限約在 1.6 MB 至 3 MB 之間（視訊息大小而定），更大的文字即使使用 `unreachable_fallback: fail_open` 仍會回傳 HTTP `400`。

```json
{
  "error": {
    "message": "Blocked by Trend AI Guard. Security violation: <reason>",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

您也可以在 [LiteLLM Admin UI](../ui.md) 的 **Guardrails** 下新增或設定 TrendAI，並直接在[測試遊樂場](./test_playground.md)測試您的提示詞。

## 參數 {#parameters}

### 必要參數 {#required-parameters}

| 參數 | 說明 | 用法 |
|-----------|-------------|-----|
| `guardrail` | 指定防護欄整合。 | 設定為 `trendai`。 |
| `mode` | 指定防護欄何時執行。 | 設定為 `[pre_call, post_call]` 以掃描提示詞與回應。也支援 `during_call`，它在模型呼叫執行期間掃描提示詞並可封鎖它，但永遠不會遮蔽它，因此遮蔽請使用 `pre_call`，且被封鎖的請求可能已經傳送給模型並計費。`logging_only` 掃描每個請求與回應的記錄副本，並把發現記錄在記錄的防護欄條目中，不遮罩記錄文字。在 Bedrock 直通路由 `/bedrock/model/{model}/converse` 與 `/bedrock/model/{model}/converse-stream` 上，它只掃描回應；在 A2A 上，它可以略過提示詞，甚至在 URL 代理的 `message/stream` 上略過整個呼叫。 |
| `api_base` | AI Guard API 的基礎 URL。 | 範例：`https://api.xdr.trendmicro.com/v3.0/aiSecurity`。備援使用 `TRENDAI_AI_GUARD_BASE_URL`。 |
| `api_key` | 向 AI Guard API 驗證的 API 金鑰。 | 設定為 `os.environ/TMV1_API_KEY`，或透過 `TMV1_API_KEY` 環境變數設定。 |

### 選用參數 {#optional-parameters}

| 參數 | 說明 | 用法 |
|-----------|-------------|-----|
| `app_name` | Vision One 中用於政策指派與追蹤的應用程式名稱。 | 備援依序使用 `TMV1_APPLICATION_NAME`、`litellm`。 |
| `default_on` | 無論是否已明確選取，防護欄是否在每個請求上執行？`logging_only` 防護欄無論如何都會在每個請求上執行。 | 預設：`false`。 |
| `unreachable_fallback` | 處理 AI Guard API 錯誤的政策。 | 指定 `fail_closed` 以 HTTP `503` 拒絕，或 `fail_open` 以允許請求。使用 `fail_open` 時，請求或回覆的任一掃描逾時或無法連線後，便會放行，不再掃描其餘部分。TrendAI 拒絕的金鑰或 URL（即除 `408` 或 `429` 外的任何 HTTP `4xx`）在使用 `fail_open` 時仍回傳 HTTP `503`，因此錯誤金鑰永遠不會關閉掃描。使用 `streaming_buffer_until_moderated: false` 時，串流的每個背景掃描仍會等待自己的逾時。預設：`fail_closed`。 |
| `timeout` | AI Guard API 請求的逾時秒數。 | 預設：`5.0`。 |
| `streaming_buffer_until_moderated` | 緩衝串流的 `post_call` 回應，直到審核完成。 | 設定為 `false` 以增量傳遞（每個掃描執行時區塊持續流動，掃描失敗會在下一個區塊前終止串流）。每個掃描傳送迄今的完整回應，且在沒有掃描執行時，每第 5 個區塊啟動一個新掃描，因此長回應會需要多次掃描，而非預設緩衝模式的一次掃描。預設：`true`。 |
| `request_content_chunk_size_bytes` | 每個請求掃描視窗的目標 UTF-8 位元組大小。 | 預設：`49500`。 |
| `response_content_chunk_size_bytes` | 每個回應掃描視窗的目標 UTF-8 位元組大小。 | 預設：`49500`。 |
| `stream_overlap_size` | 掃描視窗之間的字元重疊。 | 預設：`256`。 |

