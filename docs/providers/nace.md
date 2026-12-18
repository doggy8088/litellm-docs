---
title: "透過 LiteLLM 使用 Nace Drex 決策模型"
sidebar_label: "Nace Drex"
description: "透過 LiteLLM Python SDK 或 AI Gateway 的 /v1/decisions 與 /v1/systemone 路由，向 Nace Drex 模型提出關於文字與圖片的型別化決策問題。"
---

# Nace Drex {#nace-drex}

<SinceVersion v="1.109.0-rc.1" />

[Nace](https://nace.ai) 在 `console.nace.ai` 的代管 API 後方提供 Drex 決策模型。Drex 模型不會生成文字。它回答關於輸入的型別化問題，例如是或否問題、從固定選項清單中挑選，或量表上的一個等級，並為每個答案提供校準過的機率。Drex Max 模型也會讀取圖片。LiteLLM 在[決策路由](../decisions.md)上提供 Drex 模型：`/v1/decisions` 使用 OpenAI Decisions 格式，`/v1/systemone` 使用 System One 格式。

| 屬性 | 詳細資訊 |
|----------|---------|
| LiteLLM 上的提供者路由 | `nace/` |
| 模型 | `nace/drex-max-v1.2`（推薦）、`nace/drex-max-finance`、`nace/drex-latest`（指向 `drex-max-v1.2`）。已退役的 id `nace/drex-max-v1.1`、`nace/drex-max`、`nace/drex-v2.0`、`nace/drex-v1.5`、`nace/drex-v1.1` 與 `nace/drex-v1.0` 仍可運作，Nace 會以 `drex-max-v1.2` 回應它們 |
| LiteLLM 端點 | `/v1/decisions`、`/v1/systemone` |
| 問題類型 | `predicate` 或 `noul`、`choice`、`score` |
| 圖片輸入 | 除 `drex-v2.0` 外的每個模型 id，每個請求最多 8 張 PNG、JPEG 或 WebP 圖片 |
| 價格 | Nace 對 `drex-max-v1.2` 與已退役 id 每百萬輸入 token 計費 $0.04，`drex-max-finance` 為 $0.03。輸出 token 不計費。LiteLLM 成本對照表請參閱[成本追蹤](#cost-tracking) |

該提供者首次在 [v1.109.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.109.0-dev.1) 透過 [PR #46523](https://github.com/BerriAI/litellm/pull/46523) 推出。圖片輸入首次在 v1.111.0-dev.2 透過 [PR #48426](https://github.com/BerriAI/litellm/pull/48426) 推出，並包含在 <SinceVersion v="1.111.0-rc.1" /> 中。Nace 在 2026-09-28 至 2026-11-25 之間退役了較早的 id，並將它們轉送至 `drex-max-v1.2`，這不需要升級 LiteLLM。Nace 在 [Drex Max 指南](https://console.nace.ai/docs/drex/guides/drex-max)與[模型參考](https://console.nace.ai/docs/drex/reference/models)中記錄了模型、價格與限制。

## 環境變數 {#environment-variables}

| 變數 | 是否必要 | 值 |
|----------|----------|-------|
| `NACE_API_KEY` | 是 | 來自 [Nace 主控台](https://console.nace.ai) 的 API 金鑰 |
| `NACE_API_BASE` | 否 | 預設為 `https://console.nace.ai`。也會讀取 `NACE_BASE_URL` |

LiteLLM 會移除基底結尾的 `/` 或 `/v1` 並加上 `/v1/systemone`，因此 `https://console.nace.ai/v1` 抵達的是同一條路由。v1.111.0-dev.2 起的版本會在每個 Drex 請求上傳送 `X-Nace-Client: litellm/<version>` 標頭。在部署上傳入 `api_key` 與 `api_base` 可覆寫環境設定。

## Proxy 設定 {#proxy-setup}

將模型加入 `config.yaml`。`input_cost_per_token` 設定 Nace 價格以供支出追蹤，因為 LiteLLM 成本對照表尚無 `drex-max-v1.2` 項目。

```yaml showLineNumbers
model_list:
  - model_name: drex-max-v1.2
    litellm_params:
      model: nace/drex-max-v1.2
      api_key: os.environ/NACE_API_KEY
      input_cost_per_token: 0.00000004
    model_info:
      mode: evaluation
```

啟動 proxy。

```bash showLineNumbers
export NACE_API_KEY="your-nace-key"
litellm --config config.yaml
```

## /v1/decisions {#v1decisions}

以 OpenAI Decisions 格式，每種類型各問一個問題。

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/decisions' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "input": "Help! My payouts have been failing for 3 days!",
  "questions": [
    {"type": "predicate", "name": "is_urgent", "instructions": "Does this convey urgency?"},
    {
      "type": "choice",
      "name": "team",
      "instructions": "Which team should handle this?",
      "choices": [
        {"value": "billing", "description": "payments, payouts and invoices"},
        {"value": "sales", "description": "new plans and upgrades"},
        {"value": "retail", "description": "in-store orders"}
      ]
    },
    {
      "type": "score",
      "name": "frustration",
      "instructions": "How frustrated is the writer?",
      "levels": [{"label": "calm"}, {"label": "frustrated"}, {"label": "angry"}]
    }
  ]
}'
```

回應，機率已四捨五入。

```json
{
  "model": "drex-max-v1.2",
  "answers": [
    {"type": "predicate", "name": "is_urgent", "probability": 0.9644},
    {
      "type": "choice",
      "name": "team",
      "choice": "billing",
      "probabilities": [
        {"value": "billing", "probability": 0.9943},
        {"value": "sales", "probability": 0.0037},
        {"value": "retail", "probability": 0.0019}
      ],
      "confidence": 0.9915
    },
    {
      "type": "score",
      "name": "frustration",
      "score": 1.1415,
      "probabilities": [
        {"value": 0, "label": "calm", "probability": 0.0356},
        {"value": 1, "label": "frustrated", "probability": 0.7873},
        {"value": 2, "label": "angry", "probability": 0.1771}
      ],
      "confidence": 0.681
    }
  ],
  "usage": {
    "input_tokens": 166,
    "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
    "output_tokens": 307,
    "output_tokens_details": {"reasoning_tokens": 0},
    "total_tokens": 473
  }
}
```

## /v1/systemone {#v1systemone}

以 System One 格式提問。Nace 接受 `noul`、`choice` 與 `score` 問題。LiteLLM 會在呼叫 Nace 之前以 400 拒絕 `box` 問題，或在 `drop_params` 下且仍有其他問題時將其捨棄。

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "state": "A customer writes: my parcel arrived crushed and the mug inside is in pieces.",
  "questions": {
    "damaged": {"type": "noul", "instructions": "Does the customer report damaged goods?"},
    "urgency": {"type": "score", "instructions": "How urgent is this?", "criteria": ["low", "medium", "high"]}
  }
}'
```

回應，機率已四捨五入。

```json
{
  "model": "drex-max-v1.2",
  "answers": {
    "damaged": {"type": "noul", "noul": 0.995, "confidence": 0.995},
    "urgency": {
      "type": "score",
      "score": 1.3417,
      "confidence": 0.341,
      "legend": {"0": "low", "1": "medium", "2": "high"},
      "probabilities": {"0": 0.0488, "1": 0.5607, "2": 0.3905}
    }
  },
  "usage": {"input_tokens": 127, "output_tokens": 187},
  "evaluation_time_ms": 224.8,
  "request_id": "req_dc634820e96312f1aa4404507cdbb0b4"
}
```

Nace 以陣列形式回傳 score 的 `legend`，LiteLLM 將其正規化為其他提供者回傳的對應表。`evaluation_time_ms` 與 `request_id` 來自 Nace，並在 `/v1/systemone` 上原封不動傳遞。

## 圖片 {#images}

<SinceVersion v="1.111.0-rc.1" />

除 `drex-v2.0` 外的每個模型 id 每個請求最多讀取 8 張圖片。將它們放在 System One 請求的 `images` 陣列中，或作為 `/v1/decisions` 訊息的 `input_image` 部分，並在文字中依陣列順序以 `Image 1`、`Image 2` 等方式參照它們。LiteLLM 將每張圖片以 data URL 內嵌傳送，並將 `{"content_type": ..., "base64": ...}` 項目轉換為該形式。遠端 `http(s)` 圖片 URL 會在呼叫 Nace 之前被拒絕，訊息為 `Nace requires inline base64 images or data URLs, not remote image URLs`，因為 LiteLLM 不會擷取它。內嵌圖片會計入 Nace 的 4 MiB 請求主體限制。即使 Nace 現在以 `drex-max-v1.2` 回應 `drex-v2.0` id，LiteLLM 仍會拒絕附圖片的 `drex-v2.0` 請求。在 `drop_params` 下，它會在不含圖片的情況下傳送請求，除非圖片是唯一輸入，此時仍會收到 400。圖片請傳送 `drex-max-v1.2`。

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "state": "Image 1 is a small colour swatch.",
  "questions": {
    "red": {"type": "noul", "instructions": "Is Image 1 mostly red?"},
    "colour": {"type": "choice", "instructions": "Which colour dominates Image 1?", "criteria": {"red": null, "green": null, "blue": null}}
  },
  "images": ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGO4IycHRwzEcQDTIxGBFNCZswAAAABJRU5ErkJggg=="]
}'
```

該 4 乘 4 紅色 PNG 的回應，機率已四捨五入。

```json
{
  "model": "drex-max-v1.2",
  "answers": {
    "red": {"type": "noul", "noul": 0.9945, "confidence": 0.9945},
    "colour": {
      "type": "choice",
      "choice": "red",
      "confidence": 0.9977,
      "probabilities": {"red": 0.9984, "green": 0.001, "blue": 0.0006}
    }
  },
  "usage": {"input_tokens": 189, "output_tokens": 151, "image_tokens": 64},
  "evaluation_time_ms": 237.1,
  "request_id": "req_75ce3d0510cd6c9db481f0f3f8356291"
}
```

圖片 token 是 `input_tokens` 的一部分，並以輸入價格計費。

## SDK {#sdk}

使用 `litellm.decisions` 以 OpenAI Decisions 格式，或 `litellm.systemone` 以 System One 格式，從 Python 呼叫 Nace。[SDK 用法](../decisions.md#sdk-usage)涵蓋非同步版本與其他引數。

```python showLineNumbers title="OpenAI Decisions format"
import os
import litellm

os.environ["NACE_API_KEY"] = "<your-key>"

response = litellm.decisions(
    model="nace/drex-max-v1.2",
    input="Help! My payouts have been failing for 3 days!",
    questions=[
        {"type": "predicate", "name": "is_urgent", "instructions": "Does this convey urgency?"},
    ],
)
print(response.answers[0].probability)
```

```python showLineNumbers title="System One format with an image"
import os
import litellm

os.environ["NACE_API_KEY"] = "<your-key>"

response = litellm.systemone(
    model="nace/drex-max-v1.2",
    state="Image 1 is a small colour swatch.",
    questions={
        "red": {"type": "noul", "instructions": "Is Image 1 mostly red?"},
    },
    images=["data:image/png;base64,<base64-png-bytes>"],
)
print(response.answers["red"].noul)
```

## 成本追蹤 {#cost-tracking}

LiteLLM 成本對照表將 `nace/drex-max`、`nace/drex-max-v1.1`、`nace/drex-latest`、`nace/drex-v1.0`、`nace/drex-v1.5` 與 `nace/drex-v2.0` 定價為每百萬輸入 token $0.03，無輸出價格。LiteLLM 在啟動時下載目前的成本對照表，因此較舊的版本也使用這些價格。當設定 `LITELLM_LOCAL_MODEL_COST_MAP=True` 或 `LITELLM_OFFLINE_MODE=true`，或下載失敗時，版本改用[隨附的副本](../proxy/keep_prices_up_to_date.md#air-gapped-and-egress-restricted-deployments)，而 `LITELLM_MODEL_COST_MAP_URL` 從另一個 URL 載入對照表。v1.111.0-dev.1（含）以前的版本隨附 `nace/drex-v1.0` 為 $0.04、`nace/drex-v1.5` 為 $0.05、`nace/drex-v2.0` 與 `nace/drex-latest` 為 $0.06。當成本對照表中有 Nace 在回應中回報的模型時，LiteLLM 以該模型為呼叫定價，否則以所請求的模型定價。成本對照表沒有 `drex-max-v1.2`、`drex-max-finance` 或 `drex-v1.1` 項目，因此對 `drex-latest` 或除 `drex-v1.1` 外的已退役 id 的呼叫記錄為 $0.03，而 Nace 計費 $0.04；對 `nace/drex-max-v1.2`、`nace/drex-max-finance` 或 `nace/drex-v1.1` 的呼叫則記錄為無成本。如 [Proxy 設定](#proxy-setup)所示，在部署的 `litellm_params` 中設定 `input_cost_per_token` 以記錄 Nace 價格：`drex-max-v1.2`、`drex-latest` 與已退役 id 為 `0.00000004`，`drex-max-finance` 為 `0.00000003`。當 LiteLLM 有價格時，proxy 在 `x-litellm-response-cost` 標頭中回傳成本並將其寫入支出記錄。沒有價格時，該標頭會被省略。

## 將其用作 Auto Router 分類器 {#use-it-as-the-auto-router-classifier}

Drex 可以在 LiteLLM Auto Router 中為每個請求挑選模型層級。將上述部署加入 `model_list`，並將路由器 `opensource_classifier_config` 中的 `deployment_name` 設為其 `model_name`，如[使用已部署的決策模型](../auto_router/decision_classifiers.md#use-a-deployed-decision-model)所示。分類器呼叫透過該部署進行，並使用其憑證與價格。
