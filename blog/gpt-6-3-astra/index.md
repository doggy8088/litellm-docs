---
slug: gpt-6-3-astra
title: "GPT-6.3 Astra API 定價與 LiteLLM 首日支援"
date: 2026-12-11T10:00:00
authors:
  - misbah
  - mateo
  - kerry
description: "GPT-6.3 Astra 每 1M 輸入 token 為 $8、每 1M 輸出 token 為 $40，與 GPT-6.2 Astra 相同，並移除了 Pro 模式與 Ultrafast。LiteLLM 自首日起支援。"
card_title: "GPT-6.3 Astra"
card_summary: "每 1M token 為 $8 / $40，原生音訊輸入、video_read 與 24 小時推理。Pro 模式與 Ultrafast 現在會回傳 400。"
image: ./hero.png
tags: [openai, gpt-6.3, gpt-6.3-astra, pricing, day 0 support]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GptAstraHero from './Hero';
import {PricingCard, ChangeTable, AliasDiagram} from './visuals';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/gpt-6-3-astra/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/gpt-6-3-astra/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = GptAstraHero;

LiteLLM 現在自首日起支援 [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra)。它維持 GPT-6.2 Astra 的價格，並新增原生音訊輸入、影片理解，以及每回合最長可執行 24 小時的持久推理。它也移除了 Pro 模式與 Ultrafast，因此切換流量前請先檢查這兩項設定。

{/* truncate */}

## GPT-6.3 Astra 定價 {#gpt-63-astra-pricing}

<PricingCard />

定價詳情：https://models.litellm.ai/models/gpt-6.3-astra

## 與 GPT-6.2 Astra 相比的變更 {#what-changes-from-gpt-62-astra}

<ChangeTable />

切換前，請移除 `reasoning.mode: "pro"`，並將 `service_tier: "ultrafast"` 改為 `"fast"` 或預設層級。一旦 `gpt-astra-latest` 指向 6.3（在 `v1.110.0` 以上版本重新載入價格時發生），設定在 `gpt-6.2-astra` 上的預算與速率限制就不再涵蓋 `gpt-astra-latest` 的流量。託管提供者的別名（`azure/`、`azure_ai/`、`bedrock/`、`bedrock_mantle/`、`github_copilot/`）仍指向 GPT-6.2 Astra。

<AliasDiagram />

## 在 LiteLLM 中使用 GPT-6.3 Astra {#use-gpt-63-astra-with-litellm}

無需升級：在 UI 中開啟 **Models + Endpoints** 下的 **Price Data**，並點選 **Reload Price Data**（或呼叫 `POST /reload/model_cost_map`），適用於 `v1.76.0` 以上版本。`gpt-astra-latest` 別名僅在 `v1.110.0` 以上版本才會改指向 GPT-6.3 Astra。

<Tabs>
<TabItem value="proxy" label="LiteLLM Proxy">

**1. 設定 config.yaml**

```yaml
model_list:
  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY
```

**2. 啟動代理程式**

```bash
docker run -d \
  -p 4000:4000 \
  -e OPENAI_API_KEY=$OPENAI_API_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.113.2 \
  --config /app/config.yaml
```

**3. 測試**

```bash
curl -X POST "http://0.0.0.0:4000/v1/responses" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "gpt-6.3-astra",
    "input": "Plan the migration of this service to a new database.",
    "reasoning": {"effort": "medium"}
  }'
```

</TabItem>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python
from litellm import completion

response = completion(
    model="openai/gpt-6.3-astra",
    messages=[
        {"role": "user", "content": "Plan the migration of this service to a new database."}
    ],
    reasoning_effort="medium",
)

print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

若您是登入 ChatGPT 而非使用 API 金鑰，請使用 `chatgpt/gpt-6.3-astra`。該路由沒有逐 token 的價格。

## 常見問題 {#faq}

### GPT-6.3 Astra 的費用是多少？ {#how-much-does-gpt-63-astra-cost}

每 1M 輸入 token 為 $8.00、每 1M 輸出 token 為 $40.00，與 GPT-6.2 Astra 相同。快取輸入每 1M token 為 $0.40。輸入超過 272K token 時，價格分別為 $16.00、$60.00 與 $0.80。

### GPT-6.3 Astra 的上下文視窗有多大？ {#what-is-the-context-window-of-gpt-63-astra}

1.05M token，其中輸入最多 922,000 token、輸出最多 128,000 token。

### 為什麼我送往 gpt-astra-latest 的請求會回傳 400？ {#why-does-my-request-to-gpt-astra-latest-return-a-400}

該別名現在指向 GPT-6.3 Astra，而它不支援 Pro 模式或 Ultrafast。請移除 `reasoning.mode: "pro"`，或將 `service_tier` 從 `"ultrafast"` 改為 `"fast"`。若要繼續使用舊模型，請以名稱呼叫 `gpt-6.2-astra`。

### GPT-6.3 Astra 接受哪些推理強度值？ {#which-reasoning-effort-values-does-gpt-63-astra-accept}

`low`、`medium`、`high`、`xhigh` 與 `max`。它不接受 `none` 或 `minimal`。

### GPT-6.3 Astra 支援哪些端點？ {#which-endpoints-does-gpt-63-astra-support}

`/v1/chat/completions`、`/v1/responses` 與 `/v1/batch`。音訊輸入、`video_read` 工具與持久推理都在 Responses API 中。

## 意見回饋 {#feedback}

問題與意見回饋請至 [GitHub discussion #58200](https://github.com/BerriAI/litellm/discussions/58200)。

## 參考資料 {#references}

- `gpt-6.3-astra` 與 `chatgpt/gpt-6.3-astra` 的 LiteLLM 定價：[PR #58143](https://github.com/BerriAI/litellm/pull/58143)
- Bedrock 項目 `global.openai.gpt-6.3-astra` 與 `us.openai.gpt-6.3-astra`：[PR #58146](https://github.com/BerriAI/litellm/pull/58146)
- OpenAI：[GPT-6.3 Astra 模型頁面](https://developers.openai.com/api/docs/models/gpt-6.3-astra)、[遷移指南](https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra) 與 [定價](https://developers.openai.com/api/docs/pricing)
