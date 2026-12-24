---
slug: claude-opus-sonnet-5-6
title: "Claude Opus 5.6 與 Claude Sonnet 5.6 定價，以及 LiteLLM 的 Day 0 支援"
date: 2026-12-21T21:00:00
authors:
  - misbah
  - kerry
description: "Claude Opus 5.6 每 1M token 為 $4 / $20，Claude Sonnet 5.6 為 $2 / $10，與 5.5 模型相同。LiteLLM 會在 Claude API 與 Bedrock 上追蹤這兩個模型。"
card_title: "Claude Opus 5.6 and Sonnet 5.6"
card_summary: "與 5.5 模型相同的價格與 1M token 上下文，可在 Claude API 與 Amazon Bedrock 上使用。"
image: ./hero.png
tags: [anthropic, claude, opus 5.6, sonnet 5.6, bedrock, pricing, day 0 support]
hide_table_of_contents: false
---

import Head from '@docusaurus/Head';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import ClaudeHero from './Hero';
import {PricingCard} from './visuals';

<Head>
  <meta property="og:video" content="https://docs.litellm.ai/img/blog/claude-opus-sonnet-5-6/hero.mp4" />
  <meta property="og:video:secure_url" content="https://docs.litellm.ai/img/blog/claude-opus-sonnet-5-6/hero.mp4" />
  <meta property="og:video:type" content="video/mp4" />
  <meta property="og:video:width" content="1280" />
  <meta property="og:video:height" content="720" />
</Head>

export const Hero = ClaudeHero;

LiteLLM 的即時成本對應表現在會在 Claude API 與 Amazon Bedrock 上追蹤 [Claude Opus 5.6 與 Claude Sonnet 5.6](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6)。兩者都維持 5.5 模型的價格。Opus 5.6 是為長時間執行的代理程式程式設計與知識工作而打造，Sonnet 5.6 則適合範圍明確的程式設計、代理程式與企業工作負載。若 proxy 擷取的是預設遠端對應表，請重新啟動它以載入這兩個模型；若 proxy 有資料庫，請以管理員身分重新載入定價。`v1.114.2` 內附的對應表不包含它們，目前也尚無任何穩定版包含。

{/* truncate */}

## Claude Opus 5.6 與 Claude Sonnet 5.6 定價 {#claude-opus-56-and-claude-sonnet-56-pricing}

<PricingCard />

Bedrock `us.` 設定檔的費用高 10%。所有費率請見 models.litellm.ai 上的 [Opus 5.6](https://models.litellm.ai/models/claude-opus-5-6) 與 [Sonnet 5.6](https://models.litellm.ai/models/claude-sonnet-5-6)。

## 與 5.5 模型相比有哪些變更 {#what-changes-from-the-55-models}

兩個模型都會對某些 5.5 模型可接受的請求回傳 400。若您重新傳送 thinking 區塊，請保持前面的訊息、系統提示詞與工具不變。使用結構化輸出或 strict 工具時，請移除 `nullable` 等非標準 schema 關鍵字。兩個模型都使用 adaptive thinking，而且 Sonnet 5.6 不再接受 Sonnet 5.5 上用來關閉 thinking 的 `between_tools` 設定。Anthropic 列出了 [Opus 5.6](https://platform.claude.com/docs/en/models/opus-5-6/whats-new-opus-5-6) 與 [Sonnet 5.6](https://platform.claude.com/docs/en/models/sonnet-5-6/whats-new-sonnet-5-6) 的所有變更。

## 在 LiteLLM 中使用 Claude Opus 5.6 與 Claude Sonnet 5.6 {#use-claude-opus-56-and-claude-sonnet-56-with-litellm}

proxy 會在啟動時讀取即時成本對應表，因此重新啟動即可載入這兩個模型。若要更新執行中的 proxy，請在 UI 中開啟 **Models + Endpoints** 底下的 **Price Data**，然後點擊 **Reload Price Data**（或 `POST /reload/model_cost_map`）。重新載入需要 `v1.76.0` 或更新版本、資料庫與管理員金鑰。

在 `v1.110.0` 及以上版本，一旦 proxy 載入新的對應表，`bedrock/claude-opus-latest` 與 `bedrock/claude-sonnet-latest` 就會移至 5.6 模型（[PR #60228](https://github.com/BerriAI/litellm/pull/60228)）。若設定 `LITELLM_LOCAL_MODEL_COST_MAP=true`，proxy 只會使用內附的對應表，因此請等待包含這兩個定價 PR 的版本。

<Tabs>
<TabItem value="anthropic" label="Claude API">

**1. 設定 config.yaml**

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: anthropic/claude-opus-5-6
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-sonnet-5-6
    litellm_params:
      model: anthropic/claude-sonnet-5-6
      api_key: os.environ/ANTHROPIC_API_KEY
```

**2. 啟動 proxy**

```bash
docker run -d \
  -p 4000:4000 \
  -e ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.114.2 \
  --config /app/config.yaml
```

</TabItem>
<TabItem value="bedrock" label="Amazon Bedrock">

**1. 設定 config.yaml**

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/global.anthropic.claude-opus-5-6
      aws_region_name: us-east-1
  - model_name: claude-sonnet-5-6
    litellm_params:
      model: bedrock/global.anthropic.claude-sonnet-5-6
      aws_region_name: us-east-1
```

:::note
`global.` 可以從任何商用 AWS 區域提供請求服務。若要讓請求留在美國境內，請使用 `bedrock/us.anthropic.claude-opus-5-6` 或 `bedrock/us.anthropic.claude-sonnet-5-6`，費用高 10%。LiteLLM 會追蹤兩者的成本。
:::

**2. 啟動 proxy**

```bash
docker run -d \
  -p 4000:4000 \
  -e AWS_ACCESS_KEY_ID=$AWS_ACCESS_KEY_ID \
  -e AWS_SECRET_ACCESS_KEY=$AWS_SECRET_ACCESS_KEY \
  -v $(pwd)/config.yaml:/app/config.yaml \
  ghcr.io/berriai/litellm:v1.114.2 \
  --config /app/config.yaml
```

</TabItem>
</Tabs>

**3. 測試**

對任一設定執行下列指令。若您的 proxy 需要驗證，請設定 `LITELLM_KEY` 並附上 Authorization 標頭：

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_KEY" \
  -d '{
    "model": "claude-sonnet-5-6",
    "messages": [{"role": "user", "content": "Find the bug in this function."}],
    "reasoning_effort": "medium"
  }'
```

## FAQ {#faq}

### Claude Opus 5.6 與 Claude Sonnet 5.6 的費用是多少？ {#how-much-do-claude-opus-56-and-claude-sonnet-56-cost}

Claude Opus 5.6 每 1M 輸入 token 為 $4，每 1M 輸出 token 為 $20。Claude Sonnet 5.6 為 $2 與 $10。兩者都與 5.5 模型相同，而 Claude Batch API 會讓輸入與輸出費用減半。

### 上下文視窗與最大輸出量是多少？ {#what-are-the-context-window-and-max-output}

兩個模型都有 1M token 的上下文視窗與 128K 的最大輸出 token。

### 為什麼我對 Claude Opus 5.6 的請求會回傳 400？ {#why-does-my-request-to-claude-opus-56-return-a-400}

常見原因包括：在前面的訊息、系統提示詞或工具變更後重新傳送 thinking 區塊；結構化輸出或 strict 工具 schema 中有 `nullable` 等非標準關鍵字；以及 MCP 連接器伺服器名稱含有冒號。在 Claude API 上，Opus 5.6 也要求 30 天的資料保留期，但有資格以零資料保留方式使用的組織除外。在 Bedrock 上，Opus 5.6 會回傳 `data retention mode 'default' is not available for this model`，直到您將 AWS 帳戶的資料保留模式設為 `aws_review` 為止；請參閱[較新 Claude 模型的資料保留模式](/docs/providers/bedrock#data-retention-mode-for-newer-claude-models)。

### claude-opus-latest 是否指向 Claude Opus 5.6？ {#does-claude-opus-latest-point-at-claude-opus-56}

在 Claude API 上還沒有，`claude-opus-latest` 與 `claude-sonnet-latest` 仍停留在 5.5 模型。在 Bedrock 上，只要 proxy 載入新的成本對應表，`v1.110.0` 及以上版本的 `bedrock/claude-opus-latest` 與 `bedrock/claude-sonnet-latest` 就會移至 `global.` 的 5.6 id。

### Claude Opus 5.6 與 Claude Sonnet 5.6 是否支援快速模式？ {#do-claude-opus-56-and-claude-sonnet-56-support-fast-mode}

在 Claude API 或 Amazon Bedrock 上不支援。Anthropic [列出 Opus 5.6 快速模式](https://platform.claude.com/docs/en/build-with-claude/fast-mode#feature-availability) 僅在 Google Cloud 上提供，本文未涵蓋該平台，而且清單中沒有 Sonnet 5.6。在 Claude API 上，Claude Opus 5.5 支援快速模式。

## 意見回饋 {#feedback}

透過 LiteLLM 執行 Claude Opus 5.6 或 Claude Sonnet 5.6 時遇到意料之外的情況？歡迎在 [GitHub discussion #60238](https://github.com/BerriAI/litellm/discussions/60238) 分享。

## 參考資料 {#references}

- Anthropic：[公告](https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6)、[Opus 5.6 概覽](https://platform.claude.com/docs/en/models/opus-5-6/overview)、[Sonnet 5.6 概覽](https://platform.claude.com/docs/en/models/sonnet-5-6/overview) 與[定價](https://platform.claude.com/docs/en/about-claude/pricing)
- LiteLLM Claude API 列的定價：[PR #60229](https://github.com/BerriAI/litellm/pull/60229)
- LiteLLM Bedrock 列與 `bedrock/claude-*-latest` 別名的定價：[PR #60228](https://github.com/BerriAI/litellm/pull/60228)
