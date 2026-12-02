---
slug: amazon-ergo-1-0
title: "Amazon Ergo-1.0 API 定價與 LiteLLM 的 Day 0 支援"
date: 2026-12-01T10:00:00
authors:
  - misbah
  - kerry
description: "Amazon Ergo-1.0 在 Amazon Bedrock 上每 1M 輸入 token 為 $1、每 1M 輸出 token 為 $3。透過 LiteLLM 在 Day 0 即可搭配 Claude Code、Codex 與 OpenCode 使用。"
card_title: "Amazon Ergo-1.0"
card_summary: "Amazon 在 Bedrock 上的開放權重程式設計模型，每 1M token 為 $1 / $3，具備 1M 上下文視窗與 128K 輸出。"
image: ./hero.png
tags: [bedrock, amazon, amazon-ergo-1-0, pricing, day 0 support]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import AmazonErgoHero from './Hero';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/amazon-ergo-1-0/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/amazon-ergo-1-0/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = AmazonErgoHero;

LiteLLM 現在在 Day 0 即支援 Amazon Bedrock 上的 [Amazon Ergo-1.0](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html)。Ergo-1.0 是用於代理式程式設計與長時間專業工作的開放權重模型，AWS [將 Claude Code 列為支援的 harness](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html#model-card-amazon-ergo-1-0-capabilities)，可透過 LiteLLM 代理使用。請透過 LiteLLM AI Gateway 使用它，在同一處管理支出、速率限制與記錄。

{/* truncate */}

## Amazon Ergo-1.0 定價 {#amazon-ergo-10-pricing}

以下為全球跨區域設定檔 `global.amazon.ergo-1.0` 每 1M token 的價格：

- **輸入：** $1.00 / MTok
- **快取輸入：** $0.03 / MTok
- **輸出：** $3.00 / MTok
- **快取寫入（30 分鐘 TTL）：** $1.25 / MTok

美國設定檔 `us.amazon.ergo-1.0` 貴 10%：輸入 $1.10、快取輸入 $0.033、輸出 $3.30。AWS 對 Flex 與 Batch 的收費與 Standard 相同。

Ergo-1.0 共有 1.1T 參數、1M token 的上下文視窗，以及最多 128K 輸出 token。它接收文字並回傳文字，權重可在 [Hugging Face](https://huggingface.co/Amazon-FMR/Ergo) 取得。

## 搭配 LiteLLM 使用 Amazon Ergo-1.0 {#use-amazon-ergo-10-with-litellm}

無須升級：在 UI 中開啟 **Models + Endpoints** 下的 **Price Data**，再點選 **Reload Price Data**（或呼叫 `POST /reload/model_cost_map`），適用於 `v1.76.0` 及以上版本。

<Tabs>
<TabItem value="proxy" label="LiteLLM Proxy">

**1. 設定 config.yaml**

```yaml
model_list:
  - model_name: amazon-ergo-1.0
    litellm_params:
      model: bedrock/global.amazon.ergo-1.0
      api_key: os.environ/AWS_BEARER_TOKEN_BEDROCK
      aws_region_name: us-west-2
```

使用 `bedrock/us.amazon.ergo-1.0` 可將流量保留在美國區域。`api_key` 為 Bedrock API 金鑰；AWS 憑證與 IAM 角色也適用。

**2. 啟動代理**

```bash
docker run -d \
  -p 4000:4000 \
  -e AWS_BEARER_TOKEN_BEDROCK=$AWS_BEARER_TOKEN_BEDROCK \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.109.1 \
  --config /app/config.yaml
```

**3. 測試**

```bash
curl -X POST "http://0.0.0.0:4000/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "amazon-ergo-1.0",
    "messages": [
      {"role": "user", "content": "Write a Python function that checks whether a number is prime."}
    ],
    "max_tokens": 8192
  }'
```

</TabItem>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python
from litellm import completion

response = completion(
    model="bedrock/global.amazon.ergo-1.0",
    messages=[
        {"role": "user", "content": "Write a Python function that checks whether a number is prime."}
    ],
    aws_region_name="us-west-2",
    max_tokens=8192,
)

print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

Ergo-1.0 一律會先推理，並在回答前將部分輸出上限用於推理。AWS 建議上限至少為 8,192 token；`reasoning_effort` 設為 `none` 會回傳 400 錯誤。

## 搭配 Claude Code 使用 Amazon Ergo-1.0 {#use-amazon-ergo-10-with-claude-code}

Claude Code 使用 Anthropic Messages API，因此可透過 LiteLLM 代理連接 Ergo-1.0。請使用上述設定與主金鑰啟動代理，再將 Claude Code 指向它：

```bash
export ANTHROPIC_BASE_URL="http://0.0.0.0:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_KEY"
export ANTHROPIC_MODEL="amazon-ergo-1.0"
export ANTHROPIC_DEFAULT_SONNET_MODEL="amazon-ergo-1.0"
export ANTHROPIC_DEFAULT_HAIKU_MODEL="amazon-ergo-1.0"
unset CLAUDE_CODE_USE_BEDROCK
claude
```

每個 Claude Code 工作階段隨後都會以 Ergo-1.0 的價格出現在 LiteLLM 支出記錄中。完整設定請參閱[搭配非 Anthropic 模型使用 Claude Code](/docs/tutorials/claude_non_anthropic_models)，Ergo-1.0 相關內容請參閱 AWS 的 [Claude Code 搭配 LiteLLM 指南](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0-coding-tools.html#model-card-amazon-ergo-1-0-coding-tools-claudecode)。

## 常見問題 {#faq}

### Amazon Ergo-1.0 的費用是多少？ {#how-much-does-amazon-ergo-10-cost}

全球設定檔每 1M 輸入 token 為 $1.00、每 1M 輸出 token 為 $3.00。快取輸入每 1M token 為 $0.03。美國設定檔的費用為 $1.10、$3.30 與 $0.033。

### Amazon Ergo-1.0 的上下文視窗有多大？ {#what-is-the-context-window-of-amazon-ergo-10}

1M token，最多 128K（131,072）輸出 token。LiteLLM 記錄 868,928 個輸入 token，即視窗減去最大輸出。

### Amazon Ergo-1.0 是開放權重模型嗎？ {#is-amazon-ergo-10-open-weights}

是。AWS 依據 Amazon Ergo 開放權重授權在 Hugging Face 上發布權重，因此您也可以自行託管。

### 為什麼基礎模型 ID amazon.ergo-1.0 會回傳錯誤？ {#why-does-the-base-model-id-amazonergo-10-return-an-error}

Ergo-1.0 只能透過跨區域推論執行。請改呼叫 `global.amazon.ergo-1.0` 或 `us.amazon.ergo-1.0`。

### Amazon Ergo-1.0 支援工具呼叫嗎？ {#does-amazon-ergo-10-support-tool-calling}

支援。它支援用戶端工具使用、結構化輸出、提示快取與系統提示，但不接受圖片。

## 意見回饋 {#feedback}

問題與意見回饋請至 [GitHub discussion #55574](https://github.com/BerriAI/litellm/discussions/55574)。

## 參考資料 {#references}

- `global.amazon.ergo-1.0` 與 `us.amazon.ergo-1.0` 的 LiteLLM 定價：[PR #55517](https://github.com/BerriAI/litellm/pull/55517)
- AWS：[Amazon Ergo-1.0 模型卡](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0.html)、[程式設計工具指南](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-ergo-1-0-coding-tools.html)與 [Amazon Bedrock 定價](https://aws.amazon.com/bedrock/pricing/)
