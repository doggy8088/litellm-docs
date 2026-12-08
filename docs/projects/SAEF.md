---
description: SAEF 會根據 token 數量、模型與雲端區域，估算每次 LiteLLM 呼叫的 CO2e 與用水量。
---

# SAEF（碳與用水量估算）{#saef-carbon-and-water-estimates} {#saef-carbon-and-water-estimates}

{/* keep-version-note */}

:::tip

這是由社群維護的專案。如果您遇到 bug，請在 https://github.com/guillermollopis/soma-ai-emission-factors/issues 建立 issue。

:::

[SAEF](https://github.com/guillermollopis/soma-ai-emission-factors) 是一個 Python 套件，會根據 token 數量、模型與雲端區域，估算每次 LLM 呼叫的 CO2e 與用水量。這些係數是估算值，並非實際測量值。SAEF 自身的估算會附上每個數字背後的資料檔案與行號，而 LiteLLM logger 的記錄只會保留數字。程式碼與資料可免費供非商業用途使用，公司則需要商業授權（https://somaai.earth/licensing）。此方法已在一篇發表於 Sustainable Production and Consumption 的[論文](https://doi.org/10.1016/j.spc.2026.11.003)中說明。資料集的 DOI 為 [10.5281/zenodo.20443585](https://doi.org/10.5281/zenodo.20443585)。

## 開始使用 {#getting-started}

使用 LiteLLM extra 安裝套件。

```shell
pip install "saef[litellm]"
```

這會安裝最新版本，該版本適用上述授權條款。

每個程序在 `litellm.callbacks` 中加入一個 `SaefLogger`，因為 LiteLLM 只會保留它看到的第一個 `SaefLogger`，並忽略之後的任何一個。此 logger 可搭配 LiteLLM 支援的每個提供者使用，因為它只需要回應的 usage 區塊與模型名稱。SAEF 無法辨識的模型名稱，例如名稱與其模型不同的 Azure 部署，會套用 SAEF 最保守的模型類別。回應未帶 token 數量的呼叫，例如 `whisper-1` 轉錄與 `tts-1` 語音，不會被計算。

```python
import time

import litellm
from saef.integrations.litellm import SaefLogger

logger = SaefLogger(region="eu-west-1")
litellm.callbacks = [logger]

response = litellm.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Hello"}],
    mock_response="Hi there",
)

time.sleep(1)  # success callbacks run in a background thread

totals = logger.totals()
print(totals["calls"], totals["input_tokens"], totals["output_tokens"])
print(totals["kg_co2e"], totals["kg_co2e_high_case"], totals["water_ml"])
```

對於同步呼叫，LiteLLM 會在背景執行緒中執行成功回呼，因此請在短暫停頓後或在批次結束時讀取總計。`mock_response` 會回傳預先準備好的回覆，而不會呼叫提供者，因此若要估算真實呼叫，請將其移除。

回呼執行後，該次呼叫的估算也可從回應取得。串流呼叫不會取得該估算，因此請從 `logger.totals()` 或 `log_path` 讀取。

```python
print(response._hidden_params["saef"])
```

## 選擇區域 {#choosing-the-region}

該次呼叫提供者的 `region_map` 項目優先。否則，當 LiteLLM 有公開其區域時，Bedrock、SageMaker 或 Vertex AI 呼叫會使用自身的區域，其餘呼叫則依序備援至 `region` 引數、`SAEF_REGION` 環境變數，然後是全球平均值。使用 `region_map` 可為每個 LiteLLM 提供者設定區域，例如只透過 `VERTEXAI_LOCATION` 環境變數設定、而 LiteLLM 未公開的 Vertex AI 位置。

```python
logger = SaefLogger(region_map={"azure": "swedencentral"})
```

## 記錄每次呼叫 {#logging-each-call}

傳入 `log_path` 可為每次呼叫附加一行 JSON，並呼叫 `logger.reset()` 清除累計總計。

```python
logger = SaefLogger(region="eu-west-1", log_path="saef_calls.jsonl")
```

## 碳排放旁的成本 {#cost-beside-carbon}

適用於 saef 3.5.0 與更新版本。SAEF 不會為 token 定價，也沒有價格表。當 LiteLLM 回報某次呼叫的 `response_cost` 時，logger 會將其以 `cost` 與 `cost_currency`（USD）儲存在記錄上，位於估算旁邊。LiteLLM 無法定價的呼叫，其 `cost` 為 0.0，因為 LiteLLM 會為這類呼叫記錄 0.0。

```python
import time

import litellm
from saef.integrations.litellm import SaefLogger

logger = SaefLogger(region="eu-west-1")
litellm.callbacks = [logger]

response = litellm.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Hello"}],
    mock_response="Hi there",
)

time.sleep(1)  # success callbacks run in a background thread

record = response._hidden_params["saef"]
print(record["kg_co2e"], record["cost"], record["cost_currency"])

totals = logger.totals()
print(totals["cost"], totals["cost_currency"], totals["g_co2e_per_usd"])
```

`g_co2e_per_usd` 是以公克為單位的中央估算除以成本，計算範圍為具有成本的呼叫。未定價的呼叫會增加碳排放但不增加成本，因此將其與已定價的呼叫混合會提高 `g_co2e_per_usd`。當總成本為零時，其值為 `None`。若要總計您自行記錄的記錄，例如以 `log_path` 寫入的各行，請將其傳入 `saef.summarize(records)`，該函式會回傳相同的成本欄位。

## 備註 {#notes}

快取讀取會取得快取抵免，快取寫入則計為一般輸入。LiteLLM 快取命中會計為一次具有相同估算且成本為 0.0 的新呼叫，因此也會提高 `g_co2e_per_usd`。結果也會在中央估算旁回報一個高情境值，讓您可以顯示範圍，而不是單一數字。
