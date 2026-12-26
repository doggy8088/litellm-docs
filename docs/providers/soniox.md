---
title: "透過 LiteLLM 使用 Soniox 語音轉文字"
sidebar_label: "Soniox"
description: "以 Soniox 轉錄音訊：透過 litellm.transcription()、與 OpenAI 相容的 /audio/transcriptions 端點，或 LiteLLM AI Gateway 上的 /v1/realtime WebSocket 即時進行。"
---

# Soniox {#soniox}

<SinceVersion v="1.89.0" />

LiteLLM 支援 Soniox 的非同步語音轉文字 API，可處理錄音，proxy 也會透過與 OpenAI 相容的 `/v1/realtime` WebSocket 將即時音訊串流至 Soniox（[見下文](#realtime-transcription)）。

| 屬性 | 詳細資訊 |
|-------|-------|
| 說明 | Soniox 可轉錄錄製與即時語音，具備說話者分離與語言識別功能。 |
| LiteLLM 上的提供者路由 | `soniox/` |
| 支援的模型 | 錄音使用 `soniox/stt-async-v6`，即時使用 `soniox/stt-rt-v6` |
| 提供者文件連結 | [Soniox 語音轉文字 ↗](https://soniox.com/docs/stt/async/async-transcription) |
| 支援的 OpenAI 端點 | `/audio/transcriptions`、`/realtime`（僅轉錄，proxy） |

將 `SONIOX_API_KEY` 設定為您的 Soniox 金鑰，或傳入 `api_key`。若錄音要使用不同的提供者主機，請設定 `SONIOX_API_BASE` 或傳入 `api_base`。預設主機為 `https://api.soniox.com`。

## 快速開始 {#quick-start}

```python
import os
from pathlib import Path

import litellm

os.environ["SONIOX_API_KEY"] = "your-api-key"

result = litellm.transcription(model="soniox/stt-async-v6", file=Path("lecture.wav"), language="en")
print(result.text)
```

`language` 會作為語言提示傳送給 Soniox。`response_format` 由 LiteLLM 處理。

## LiteLLM Proxy 用法 {#litellm-proxy-usage}

儲存為 `config.yaml`，設定 `SONIOX_API_KEY` 與 `LITELLM_MASTER_KEY`，並以 `litellm --config config.yaml` 啟動 proxy。

```yaml
model_list:
  - model_name: soniox-async
    litellm_params:
      model: soniox/stt-async-v6
      api_key: os.environ/SONIOX_API_KEY
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=soniox-async \
  -F file=@lecture.wav
```

## 即時轉錄 {#realtime-transcription}

<SinceVersion v="1.109.0" />

proxy 透過其與 OpenAI 相容的 `/v1/realtime` WebSocket 提供 Soniox 的即時模型（名稱皆以 `stt-rt-` 開頭）。用戶端使用 OpenAI Realtime 轉錄協定，LiteLLM 將音訊傳送至 Soniox 的串流 API。

### 1. 將模型加入您的設定 {#1-add-the-model-to-your-config}

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: soniox-rt
    litellm_params:
      model: soniox/stt-rt-v6
      api_key: os.environ/SONIOX_API_KEY
      enable_speaker_diarization: false
      context:
        terms: ["LiteLLM"]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

`api_key` 會回退為 `SONIOX_API_KEY`。`api_base` 是 Soniox WebSocket URL，預設為 `wss://stt-rt.soniox.com/transcribe-websocket`。以下 Soniox 選項可在 `litellm_params` 中設定，作為部署預設值：`language_hints`、`language_hints_strict`、`enable_language_identification`、`enable_speaker_diarization`、`context`、`translation`、`client_reference_id`、`max_endpoint_delay_ms`、`endpoint_sensitivity` 與 `endpoint_latency_adjustment_level`。

### 2. 設定工作階段 {#2-configure-the-session}

在音訊之前傳送 `session.update`。輸入音訊必須是單聲道 PCM16，取樣率預設為 24 kHz。

```json
{
  "type": "session.update",
  "session": {
    "type": "transcription",
    "audio": {
      "input": {
        "format": {"type": "audio/pcm", "rate": 16000},
        "transcription": {
          "language": "es",
          "prompt": "UN Security Council briefing",
          "context": {"terms": ["Gaza", "Rafah"]},
          "enable_speaker_diarization": true,
          "enable_language_identification": true
        }
      }
    }
  }
}
```

用戶端可為自己的工作階段在 `transcription` 下設定這些欄位。除 `language` 外的所有欄位都需要較新的 proxy <SinceVersion v="1.117.0" />。

| 欄位 | 規則 |
| --- | --- |
| `language` | 作為初始語言提示傳送給 Soniox，排在部署的 `language_hints` 之前。當部署以自己的提示設定 `language_hints_strict` 時會被忽略。 |
| `prompt` | 字串。LiteLLM 將其作為 Soniox context `text` 傳送，加在部署的 context 文字之後。 |
| `context` | 作為 context `text` 傳送的字串，或僅包含 `general`、`text`、`terms` 與 `translation_terms` 的物件。每個區段都會加入部署的 context，重複項目只傳送一次。 |
| `enable_speaker_diarization` | `true` 或 `false`。覆寫部署的設定。 |
| `enable_language_identification` | `true` 或 `false`。覆寫部署的設定。 |

類型錯誤的設定會被省略，其餘更新仍會套用，用戶端會收到一個 `error` 事件，列出被省略的項目。若部署設定了 [`drop_params`](/docs/completion/drop_params)，LiteLLM 會省略它並僅記錄警告。

Soniox 將 context 上限設為 8k token。若 LiteLLM 估計工作階段的 prompt 與 context 加上部署的 context 超過該上限，它會捨棄工作階段的 prompt 與 context，保留部署的 context 並記錄警告。

Soniox 將 context 以文字計費，因此 LiteLLM 會在音訊時間之外，將該成本加到工作階段的支出與預算上 <SinceVersion v="1.117.0" />。部署的 context、工作階段的 prompt 與 context 全都計入，每個工作階段計算一次，而 `translation_terms` 僅在部署設定了 `translation` 時才計入。Soniox 不會回傳 context 的 token 數，因此 LiteLLM 會加以估計，並以模型的 `input_cost_per_token` 定價。設為 `null` 的 context 區段會被視為不存在。

第一個 `session.update` 或音訊 append 會啟動 Soniox 串流。之後任何變更 prompt、context 或任一旗標的 `session.update`，都會導致 `Soniox realtime can't change the session once the stream has started` 錯誤。使用 `drop_params` 時，LiteLLM 只會忽略該變更並記錄警告。您需要開啟新的工作階段才能使用不同的設定。

### 3. 讀取逐字稿 {#3-read-transcripts}

開啟說話者分離或語言識別時，每個 `conversation.item.input_audio_transcription.delta` 事件都會帶有 Soniox 為該文字回報的 `speaker` 與 `language`。`conversation.item.input_audio_transcription.completed` 事件有一個 `segments` 清單，會在每次說話者或語言變更處分割逐字稿。

```json
{
  "type": "conversation.item.input_audio_transcription.completed",
  "transcript": "Hi doctor Salam Hi",
  "segments": [
    {"speaker": "1", "language": "en", "text": "Hi doctor"},
    {"speaker": "2", "language": "fa", "text": "Salam"},
    {"speaker": "1", "language": "en", "text": "Hi"}
  ]
}
```
