---
title: "透過 LiteLLM 使用 Zoom AI Services 語音轉文字"
sidebar_label: "Zoom AI Services"
description: "使用 litellm.transcription() 或 LiteLLM AI 閘道上與 OpenAI 相容的 /audio/transcriptions 端點，以 Zoom Scribe 轉錄音訊。"
---

# Zoom AI Services {#zoom-ai-services}

<SinceVersion v="1.114.0" />

LiteLLM 支援 Zoom Scribe Fast（Zoom AI Services 中同步的檔案轉錄 API）。

| 屬性 | 詳細資訊 |
|-------|-------|
| 描述 | Zoom Scribe 可轉錄錄製的音訊，附說話者標籤、單詞時間與可選的文字潤飾。 |
| LiteLLM 上的提供者路由 | `zoom_ai/` |
| 支援的模型 | `zoom_ai/zoom-scribe-en`, `zoom_ai/zoom-scribe-en-pro`, `zoom_ai/zoom-scribe-multilingual`, `zoom_ai/whisper`, `zoom_ai/auto` 與單一語言模型 `zoom_ai/zoom-scribe-ar`, `-de`, `-es`, `-fr`, `-it`, `-ja`, `-ko`, `-pt` and `-zh` |
| 提供者文件 | [Zoom Scribe API ↗](https://developers.zoom.us/docs/ai-services/scribe/) |
| 支援的 OpenAI 端點 | `/audio/transcriptions` |

將 `ZOOM_AI_API_KEY` 設定為您的 Zoom AI Services 金鑰，或傳入 `api_key`。若要使用不同的主機，請設定 `ZOOM_AI_API_BASE` 或傳入 `api_base`。LiteLLM 會在其後附加 `/scribe/transcribe`，預設主機為 `https://api.zoom.us/v2/aiservices`。

`zoom_ai/auto` 讓 Scribe 自行選擇模型。未提供 `language` 時，LiteLLM 必須先讓 Scribe 判斷語言一次，再執行該語言的模型。僅數秒的片段可能會被誤判為錯誤的語言，因此在這種情況下，您需要傳入 `language`，或對短片段使用 `zoom-scribe-multilingual`。LiteLLM 會依 Scribe 回報實際執行的模型計價，按音訊的計費秒數計算；若該模型本身沒有價格，則採 Fast 費率，因為 Scribe 的自動選擇會挑選標準模型。

只要啟用說話者分離與語言偵測功能，就會在模型費率之外另外收費（按秒計費）。只要 Scribe 回傳 `polished_text`，文字潤飾也會以相同方式收費。當您傳入 `language_detection` 且值為 `once` 或 `continuous` 時，語言偵測會開啟；執行 `zoom-scribe-multilingual`，或在未提供 `language` 或文字潤飾的情況下執行 `auto` 時，也會開啟。

文字潤飾僅支援英文，且 Scribe 無法將它與語言偵測結合。因此，當 `text_polishing=True` 且未提供 `language` 時，LiteLLM 只會關閉語言偵測，Scribe 會將音訊以英文轉錄。以非英文的 `language` 或模型進行潤飾，會導致 Zoom 回傳 400。

Scribe 會一次接收整段錄音，若上傳過大會回傳 413。30 分鐘的錄音以 7MB MP3 可以通過，相同音訊若為 80MB WAV 就會收到 413，因此對於長錄音，您應該將其壓縮為 MP3、M4A 或 WebM。

## 快速開始 {#quick-start}

```python
import os
from pathlib import Path

import litellm

os.environ["ZOOM_AI_API_KEY"] = ""

audio = Path("meeting.wav")
result = litellm.transcription(model="zoom_ai/zoom-scribe-en", file=audio)
print(result.text)

detailed = litellm.transcription(
    model="zoom_ai/zoom-scribe-en",
    file=audio,
    response_format="diarized_json",
    text_polishing=True,
)
for segment in detailed.segments:
    print(segment.get("speaker"), segment["text"])
print(getattr(detailed, "polished_text", None))
```

當 Scribe 無法潤飾文字時，回應中會缺少 `polished_text`。

## LiteLLM Proxy 使用方式 {#litellm-proxy-usage}

另存為 `config.yaml`，設定 `ZOOM_AI_API_KEY` 與 `LITELLM_MASTER_KEY`，並以 `litellm --config config.yaml` 啟動 proxy。

```yaml
model_list:
  - model_name: zoom-scribe
    litellm_params:
      model: zoom_ai/zoom-scribe-en
      api_key: os.environ/ZOOM_AI_API_KEY
    model_info:
      mode: audio_transcription
  - model_name: zoom-scribe-auto
    litellm_params:
      model: zoom_ai/auto
      api_key: os.environ/ZOOM_AI_API_KEY
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

透過 curl 傳送錄音。

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=zoom-scribe \
  -F file=@meeting.wav \
  -F response_format=verbose_json
```

或使用 OpenAI SDK，將 Scribe 自己的選項傳入 `extra_body`。

```python
import os
from pathlib import Path

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000/v1", api_key=os.environ["LITELLM_MASTER_KEY"])
result = client.audio.transcriptions.create(
    model="zoom-scribe-auto",
    file=Path("meeting.wav"),
    response_format="verbose_json",
    extra_body={"vocabulary": ["LiteLLM"]},
)
print(result.text)
```

## 參數與回應 {#parameters-and-response}

`language` 接受兩個字母的代碼或地區設定（例如 `en` 或 `en-US`），LiteLLM 會將兩個字母的代碼作為其地區設定送出。未提供 `language` 時，單一語言模型（例如 `zoom-scribe-fr`）會使用自己的語言。`zoom-scribe-multilingual` 會持續偵測語言，除非文字潤飾已開啟；`zoom_ai/whisper` 則不會偵測語言，會以英文轉錄，因此請將 `language` 傳給 Whisper。

`response_format` 接受 `json`、`text`、`verbose_json`、`diarized_json`、`srt` 與 `vtt`。`diarized_json` 會開啟說話者標籤，`srt`／`vtt` 會依單詞時間建立字幕，並在說話者變更時建立新的字幕段。其他任何格式都會導致 400，或在設定 `drop_params` 時直接被捨棄。將 `timestamp_granularities=["word"]` 與 `verbose_json` 或 `diarized_json` 一併傳入，即可取得單詞時間。

LiteLLM 會將這些 Scribe 選項傳遞給 Zoom。`diarization`、`word_time_offsets`、`channel_separation` 與 `profanity_filter` 接受布林值。`segmentation_mode` 與 `vocabulary_id` 接受字串。`vocabulary` 接受要加強辨識的詞組清單。`language_detection` 接受模式（例如 `continuous`）或 Scribe 完整的 JSON 物件。`text_polishing=True` 會在原始 `text` 旁新增清理過的 `polished_text`。

`json` 會回傳 `text` 與 `usage`，`text` 只回傳逐字稿。`verbose_json` 還會回傳 `duration`、Scribe 回報時的 `language`、帶有數值 id 的 `segments`，以及 Scribe 回傳時的 `words` 及其時間。`diarized_json` 會以 OpenAI 的說話者分離形式回傳 `segments`（帶有字串 id、`type` 與 `speaker`）。`usage` 會回傳計費秒數。
