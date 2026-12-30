---
title: "LiteLLM vs OpenRouter"
sidebar_label: "LiteLLM vs OpenRouter"
description: "比較 LiteLLM（自架開源 AI 閘道）與 OpenRouter（託管模型彙整服務）在架構、計費、VPC 資料駐留、延遲，以及兩者並用方面的差異。"
---

import QuickStartBox from '@site/src/components/QuickStartBox';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs OpenRouter {#litellm-vs-openrouter}

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) 與 OpenRouter 都為應用程式提供單一與 OpenAI 相容的 API，涵蓋數十個 LLM 提供者，但它們解決的是不同的營運問題。OpenRouter 是託管的管理式彙整服務，透過 `openrouter.ai` 代理流量並集中計費。LiteLLM 是自架的開源 AI 閘道，執行於您自己的基礎架構內，並呼叫您直接的提供者帳戶（OpenAI、Anthropic、AWS Bedrock、Azure OpenAI、Google Vertex AI，或自架的 vLLM/SGLang），請求路徑中沒有第三方 proxy。

您不必二選一：LiteLLM 也支援 [OpenRouter 作為提供者](/docs/providers/openrouter)，因此您可以透過 OpenRouter 路由長尾模型，同時保留 LiteLLM 作為您管理預算、虛擬金鑰與直接雲端端點的中央閘道。

<QuickStartBox variant="gateway" showTitle={false} heading="在本機執行 LiteLLM" source="compare-openrouter">

約一分鐘內在 `http://localhost:4000/ui` 啟動自架閘道與 Admin UI，或參閱完整的 [Docker 快速入門](/docs/proxy/docker_quick_start)。

</QuickStartBox>

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub 儲存庫',
      path: 'BerriAI/litellm',
      description: '查看自架 AI 閘道原始碼、虛擬金鑰、預算，以及 100 多種提供者整合。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: '版本與變更記錄',
      path: 'BerriAI/litellm/releases',
      description: '查看釘選的 Docker 映像標籤、已簽署的版本與閘道更新。',
      href: 'https://github.com/BerriAI/litellm/releases',
    },
  ]}
/>

## 架構與功能比較 {#architecture-and-feature-comparison}

| 面向 | LiteLLM Gateway | OpenRouter |
|---|---|---|
| 部署模型 | 自架於您的 VPC / Kubernetes / Docker | 託管 SaaS（`openrouter.ai/api/v1`） |
| 資料路徑 | 用戶端 -> 您的 LiteLLM Gateway -> 提供者 | 用戶端 -> OpenRouter 伺服器 -> 提供者 |
| 提供者計費 | 直接付給提供者（使用 AWS EDP、Azure MACC、GCP CUD） | 在 OpenRouter 預付額度或 BYOK |
| 每權杖／額度加價 | 無（開源閘道） | 額度費用；BYOK 在隨用隨付方案每月有 $25,000 免費額度（Enterprise 為客製），之後收取 5% 費用 |
| 私有與自架端點 | 內建（PrivateLink、VPC vLLM/SGLang、本機 Ollama） | Enterprise 方案 + 私有端點附加元件 |
| 多租戶治理 | 虛擬金鑰、使用者、團隊、組織、預算、RPM/TPM | 帳戶／金鑰額度限制 |
| 可觀測性與防護欄 | PostgreSQL 支出記錄、S3、Prometheus、OpenTelemetry、內嵌內容／PII 防護欄 | 儀表板、活動記錄、Broadcast 追蹤匯出（OTel、Datadog、S3、Langfuse 等），以及支出／存取／ZDR 防護欄（無內嵌內容／PII 篩選器） |
| 通訊協定涵蓋 | `/v1/chat/completions`、`/v1/messages`、`/v1/responses`、[MCP](/docs/mcp)、[A2A](/docs/a2a) | `/api/v1/chat/completions`、`/api/v1/messages`、`/api/v1/responses`（無 MCP 或 A2A 閘道） |
| 營運負擔 | 您執行並擴展 proxy（Docker、Helm、Terraform） | 無需管理任何基礎架構 |

## 延遲額外負擔 {#latency-overhead}

由於 OpenRouter 是託管服務，每個請求在抵達上游模型提供者之前，都要多經過一跳公開網際網路。自架的 LiteLLM 執行於與您的應用程式相同的 VPC 或叢集內。

在 2026 年 11 月的 [Better Benchmarks](/blog/better-benchmarks) 報告中，一項獨立的 20 分鐘延遲測試從 Azure `eastus` 以 8 RPS（500 權杖提示詞、50% 串流）量測 OpenRouter 對 `eastus` 中 mock 上游的表現。OpenRouter 增加了 **61.8 ms p50** 額外負擔（減去對同一 mock 的直接呼叫）與 **935 ms p99** 額外負擔。獨立的 50 RPS 叢集內自架閘道掃描請參閱 [Better Benchmarks](/blog/better-benchmarks)。

:::note[方法注意事項]
OpenRouter 無法在私有 AWS Kubernetes 叢集內執行，因為非 Enterprise 的 OpenRouter 帳戶無法設定私有 mock 端點。Azure `eastus` 測試使用 OpenRouter 的舊版 Azure BYOK 設定，透過網際網路抵達公開 mock 端點，而 935 ms p99 數字是 OpenRouter 本身的 p99 額外負擔，未減去直接連到 mock 的基準。如 [Better Benchmarks](/blog/better-benchmarks) 所述，公開網際網路的網路拓撲會引入額外變異，因此這些數字僅供方向參考，並非與 50 RPS 叢集內掃描的同等比較。
:::

## 何時選擇 LiteLLM vs OpenRouter {#when-to-choose-litellm-vs-openrouter}

在以下情況選擇 **LiteLLM**：合規或資料駐留規則不允許透過第三方 SaaS proxy 路由提示詞；您希望消耗既有的 AWS/Azure/GCP 雲端承諾而不支付彙整服務加價；您呼叫私有或自架端點（透過 PrivateLink 的 Bedrock、內部 vLLM 叢集）；或您需要全組織的[虛擬金鑰](/docs/proxy/virtual_keys)、[預算](/docs/proxy/budgets)、[防護欄](/docs/proxy/guardrails/quick_start) 與 [OpenTelemetry](/docs/observability/opentelemetry_v2) 記錄。

如果您希望零基礎架構設定，並以單一預付帳戶在數百個第三方模型上進行原型開發而無需建立個別提供者帳戶，請選擇 **OpenRouter**。

## 在 LiteLLM 內使用 OpenRouter {#using-openrouter-inside-litellm}

許多團隊對高流量正式環境流量使用直接的提供者帳戶（OpenAI、Anthropic、Bedrock、Vertex），並在 LiteLLM 內設定 OpenRouter 作為備援容量或長尾開放權重模型之用。

```yaml
model_list:
  - model_name: prod-chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: openrouter-fallback
    litellm_params:
      model: openrouter/openai/{{openai_small}}
      api_key: os.environ/OPENROUTER_API_KEY

router_settings:
  fallbacks:
    - prod-chat:
        - openrouter-fallback
```

完整的提供者參數請參閱 [OpenRouter 提供者指南](/docs/providers/openrouter)，或以 [Docker 快速入門](/docs/proxy/docker_quick_start) 開始自架。
