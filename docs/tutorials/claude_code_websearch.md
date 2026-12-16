import Image from '@theme/IdealImage';

# Claude Code - 跨所有提供者的 WebSearch {#claude-code---websearch-across-all-providers}

啟用 Claude Code 的 web search 工具，使其可與任何提供者（Bedrock、Azure、Vertex 等）搭配使用。LiteLLM 會自動攔截 web search 請求，並在伺服器端執行。

<Image img={require('../../img/claude_code_websearch.png')} />

## Proxy 設定 {#proxy-configuration}

將 WebSearch 攔截加入您的 `litellm_config.yaml`：

```yaml showLineNumbers title="litellm_config.yaml"
model_list:
  - model_name: bedrock-sonnet
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1

# Enable WebSearch interception for providers
litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers:
      - bedrock
      - azure
      - vertex_ai
    search_tool_name: perplexity-search  # Optional: specific search tool

# Configure search provider
search_tools:
  - search_tool_name: perplexity-search
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY
```

## 快速開始 {#quick-start}

### 1. 設定 LiteLLM Proxy {#1-configure-litellm-proxy}

建立 `config.yaml`：

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: bedrock-sonnet
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1

litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers: [bedrock]

search_tools:
  - search_tool_name: perplexity-search
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY
```

若要改用 Parallel Search，請設定 `PARALLEL_API_KEY`，並取代 `litellm_settings` 與 `search_tools` 區段：

```yaml showLineNumbers title="Parallel Search configuration"
litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers: [bedrock]
    search_tool_name: parallel-search

search_tools:
  - search_tool_name: parallel-search
    litellm_params:
      search_provider: parallel_ai
      api_key: os.environ/PARALLEL_API_KEY
```

### 2. 啟動 Proxy {#2-start-proxy}

```bash showLineNumbers title="Start LiteLLM Proxy"
# For Parallel Search, export PARALLEL_API_KEY=your-key instead.
export PERPLEXITY_API_KEY=your-key
litellm --config config.yaml
```

### 3. 與 Claude Code 搭配使用 {#3-use-with-claude-code}

```bash showLineNumbers title="Configure Claude Code"
export ANTHROPIC_BASE_URL=http://localhost:4000
export ANTHROPIC_API_KEY=sk-<your-api-key>
claude
```

現在可在 Claude Code 中使用 web search——它可與任何提供者搭配運作！

## 運作方式 {#how-it-works}

當 Claude Code 傳送 web search 請求時，LiteLLM：
1. 攔截原生的 `web_search` 工具
2. 將其轉換為 LiteLLM 的標準格式
3. 使用已設定的提供者執行搜尋，例如 Parallel、Perplexity 或 Tavily
4. 將最終答案回傳給 Claude Code

```mermaid
sequenceDiagram
    participant CC as Claude Code
    participant LP as LiteLLM Proxy
    participant B as Bedrock/Azure/etc
    participant P as Configured search provider

    CC->>LP: Request with web_search tool
    Note over LP: Convert native tool<br/>to LiteLLM format
    LP->>B: Request with converted tool
    B-->>LP: Response: tool_use
    Note over LP: Detect web search<br/>tool_use
    LP->>P: Execute search
    P-->>LP: Search results
    LP->>B: Follow-up with results
    B-->>LP: Final answer
    LP-->>CC: Final answer with search results
```

**結果**：Claude Code 一次 API 呼叫 → 包含搜尋結果的完整答案

## 支援的提供者 {#supported-providers}

| 提供者 | 原生 Web Search | 使用 LiteLLM |
|----------|-------------------|--------------|
| **Anthropic** | ✅ 是 | ✅ 是 |
| **Bedrock** | ❌ 否 | ✅ 是 |
| **Azure** | ❌ 否 | ✅ 是 |
| **Vertex AI** | ❌ 否 | ✅ 是 |
| **其他提供者** | ❌ 否 | ✅ 是 |

## 搜尋提供者 {#search-providers}

LiteLLM 支援的任何搜尋提供者都能執行 Claude Code 的網路搜尋。在 `search_tools` 中設定其 `search_provider` 值：

| 提供者 | `search_provider` 值 | 環境變數 |
|----------|------------------------|----------------------|
| [**Perplexity AI**](../search/perplexity.md) | `perplexity` | `PERPLEXITYAI_API_KEY` |
| [**Tavily**](../search/tavily.md) | `tavily` | `TAVILY_API_KEY` |
| [**Exa AI**](../search/exa_ai.md) | `exa_ai` | `EXA_API_KEY` |
| [**Parallel AI**](../search/parallel_ai.md) | `parallel_ai` | `PARALLEL_AI_API_KEY` |
| [**Google PSE**](../search/google_pse.md) | `google_pse` | `GOOGLE_PSE_API_KEY`, `GOOGLE_PSE_ENGINE_ID` |
| [**DataForSEO**](../search/dataforseo.md) | `dataforseo` | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` |
| [**Firecrawl**](../search/firecrawl.md) | `firecrawl` | `FIRECRAWL_API_KEY` |
| [**SearXNG**](../search/searxng.md) | `searxng` | `SEARXNG_API_BASE`（必填） |
| [**Linkup**](../search/linkup.md) | `linkup` | `LINKUP_API_KEY` |
| [**Brave Search**](../search/brave.md) | `brave` | `BRAVE_API_KEY` |
| [**fastCRW**](https://fastcrw.com/docs/rest-api) | `fastcrw` | `CRW_API_KEY` |
| [**DuckDuckGo**](https://duckduckgo.com/api) | `duckduckgo` | 無 |
| [**SearchAPI.io**](../search/searchapi.md) | `searchapi` | `SEARCHAPI_API_KEY` |
| [**Serper**](../search/serper.md) | `serper` | `SERPER_API_KEY` |
| [**You.com**](../search/you_com.md) | `you_com` | `YOUCOM_API_KEY`（選填） |
| [**APISerpent**](../search/apiserpent.md) | `apiserpent` | `APISERPENT_API_KEY` |
| [**TinyFish**](https://docs.tinyfish.ai/search-api) | `tinyfish` | `TINYFISH_API_KEY` |
| [**Bedrock AgentCore**](../search/agentcore.md) | `agentcore` | `AGENTCORE_GATEWAY_URL`、AWS 憑證或 `AGENTCORE_GATEWAY_TOKEN` |
| [**Nimble**](../search/nimble.md) | `nimble` | `NIMBLE_API_KEY` |
| [**Grounding with Bing**](../search/bing_grounding.md) | `bing_grounding` | `BING_GROUNDING_PROJECT_ENDPOINT`、`BING_GROUNDING_MODEL`、Azure 憑證或 `BING_GROUNDING_TOKEN` |
| [**DeepSeek**](../search/deepseek.md) | `deepseek` | `DEEPSEEK_API_KEY` |
| [**xAI X Search**](https://docs.x.ai/developers/tools/x-search)（自 v1.109.0 起） | `xai` | `XAI_API_KEY` |
| [**Seltz**](../search/seltz.md) | `seltz` | `SELTZ_API_KEY` |

請參閱[所有支援的搜尋提供者](../search/index.md)，以取得詳細的設定說明與各提供者專屬參數。

## 設定選項 {#configuration-options}

### WebSearch 攔截參數 {#websearch-interception-parameters}

| 參數 | 類型 | 必填 | 說明 | 範例 |
|-----------|------|----------|-------------|---------|
| `enabled_providers` | List[String] | 否 | 要攔截 web search 的提供者。省略時僅攔截 Bedrock。自 v1.114.0 起，`[]` 同樣表示僅攔截 Bedrock，`["*"]` 則攔截所有提供者（包含 Anthropic）（[詳細說明](../integrations/websearch_interception.md#intercept-every-provider)）。在 v1.114.0 之前，在 `config.yaml` 中設定這兩者中的任一值都不會攔截任何提供者。 | `[bedrock, azure, vertex_ai]` |
| `search_tool_name` | String | 否 | `search_tools` 設定中的特定搜尋工具。若未設定，則使用第一個可用的搜尋工具。 | `perplexity-search` |

### 支援的提供者值 {#supported-provider-values}

在 `enabled_providers` 中使用這些值：

| 提供者 | 值 | 說明 |
|----------|-------|-------------|
| AWS Bedrock | `bedrock` | Amazon Bedrock Claude models |
| Azure OpenAI | `azure` | Azure-hosted models |
| Google Vertex AI | `vertex_ai` | Google Cloud Vertex AI |
| 其他任何 | Provider name | 任何 LiteLLM 支援的提供者 |

### 完整設定範例 {#complete-configuration-example}

```yaml showLineNumbers title="Complete config.yaml"
model_list:
  - model_name: bedrock-sonnet
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1

  - model_name: azure-gpt
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://my-azure.openai.azure.com
      api_key: os.environ/AZURE_API_KEY

litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers:
      - bedrock        # Enable for AWS Bedrock
      - azure          # Enable for Azure OpenAI
      - vertex_ai      # Enable for Google Vertex
    search_tool_name: perplexity-search  # Optional: use specific search tool

# Configure search tools
search_tools:
  - search_tool_name: perplexity-search
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY

  - search_tool_name: tavily-search
    litellm_params:
      search_provider: tavily
      api_key: os.environ/TAVILY_API_KEY
```

**搜尋工具選擇的運作方式：**
- 若指定 `search_tool_name` → 使用該特定搜尋工具
- 若未指定 `search_tool_name` → 使用 `search_tools` 清單中的第一個搜尋工具
- 在上方範例中：若未指定 `search_tool_name`，則會使用 `perplexity-search`（清單中的第一個）

## 相關內容 {#related}

- [Claude Code 快速入門](./claude_responses_api.md)
- [Claude Code 成本追蹤](./claude_code_customer_tracking.md)
- [使用非 Anthropic 模型](./claude_non_anthropic_models.md)
