import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 移除不支援的參數  {#drop-unsupported-params}

依據您的 LLM 提供者移除不支援的 OpenAI 參數。

## 預設行為 {#default-behavior}

**預設情況下，LiteLLM 會擲回例外**，如果您將某個參數傳給不支援該參數的模型。

例如，如果您將 `temperature=0.2` 傳給不支援 `temperature` 參數的模型，LiteLLM 會擲回例外。

**當 `drop_params=True` 已設定時**，LiteLLM 會捨棄不支援的參數，而不是擲出例外。這讓您的程式碼能跨不同提供者運作，而不必為每一個提供者自訂參數。

在 proxy 上，來自 Claude Code 與 Codex 的請求預設會捨棄不支援的參數。請參閱 [Claude Code 與 Codex 在 proxy 上](#claude-code-and-codex-on-the-proxy)。

## 快速開始  {#quick-start}

```python 
import litellm 
import os 

# set keys 
os.environ["COHERE_API_KEY"] = "co-.."

litellm.drop_params = True # KEY CHANGE

response = litellm.completion(
                model="command-r",
                messages=[{"role": "user", "content": "Hey, how's it going?"}],
                response_format={"key": "value"},
            )
```


LiteLLM 會依據提供者 + 模型對應所有支援的 openai 參數（例如，function calling 在 bedrock 上的 anthropic 支援，但 titan 不支援）。 

請參閱 `litellm.get_supported_openai_params("command-r")` [**程式碼**](https://github.com/BerriAI/litellm/blob/main/litellm/utils.py#L3584)

如果某個提供者/模型不支援特定參數，您可以將其移除。

## OpenAI Proxy 使用方式 {#openai-proxy-usage}

```yaml
litellm_settings:
    drop_params: true
```

### Claude Code 與 Codex 在 proxy 上 {#claude-code-and-codex-on-the-proxy}

來自 Claude Code 與 Codex 的請求（依其 user agent 辨識）即使未設定 `drop_params`，預設也會捨棄不支援的參數，因此其用戶端專屬參數不會在其他提供者上失敗。在 `litellm_settings` 中設定 `drop_params: false`，可讓這些請求同樣擲回例外。在 `model_list` 中對單一模型設定 `drop_params: false`，不會關閉此預設行為。

```yaml
litellm_settings:
    drop_params: false
```

在 v1.103.0 至 v1.108.x 中，有一個錯誤會使這些請求忽略 `litellm_settings` 中的 `drop_params: false`，此問題已在 v1.109.0 修正。

### 成本對照表未列模型的工具參數 {#tool-params-on-models-missing-from-the-cost-map}

LiteLLM 以 JSON 定義的供應商（例如 [NanoGPT](../providers/nano-gpt.md)）會為成本對照表中沒有條目的聊天模型保留 `tools`、`tool_choice` 與其他工具參數 <SinceVersion v="1.118.0" />。較早版本會在 `drop_params` 下捨棄這些參數，因此新模型只會以純文字回答。成本對照表有列的模型仍遵循其 `supports_function_calling` 值。

若供應商拒絕未列模型的工具，請求現在會收到供應商的錯誤。若要繼續為該模型捨棄工具參數，請在其 `model_info` 中設定 `supports_function_calling: false`。這適用於該模型的每個部署。

```yaml
model_list:
  - model_name: my-model
    litellm_params:
      model: nano-gpt/my-new-model
      api_key: os.environ/NANOGPT_API_KEY
    model_info:
      supports_function_calling: false

litellm_settings:
    drop_params: true
```

若只要在單一部署上捨棄，請在其 `litellm_params` 的 `additional_drop_params` 中列出：`["tools", "tool_choice", "parallel_tool_calls", "functions", "function_call"]`。

### 與延伸思考衝突的 Claude 參數 {#claude-params-that-conflict-with-extended-thinking}

當請求開啟 `thinking`，同時又將 `temperature` 設定為 1 以外的值、`top_p` 低於 0.95、設定 `top_k`，或強制 `tool_choice` 時，Anthropic 會回傳 400。開啟 `drop_params` 後，傳送給 `anthropic/` 模型的 chat completion 請求會在送出前移除這些參數 <SinceVersion v="1.118.0" />。強制 `tool_choice`（`any` 或指定工具）會改為 `auto`，讓工具仍可使用，且僅在 `thinking.type` 為 `enabled` 時才如此；adaptive thinking 會保留它。Anthropic 可接受的值，例如 `temperature: 1` 或 `top_p: 0.95`，會原樣送出。LiteLLM 會記錄一則警告，列出被移除的內容。未開啟 `drop_params` 時，請求會照原樣送出，並回傳 Anthropic 的錯誤。

## 在 `completion(..)` 中傳入 drop_params {#pass-drop_params-in-completion}

在呼叫特定模型時直接傳入 drop_params 

<Tabs>
<TabItem value="sdk" label="SDK">

```python 
import litellm 
import os 

# set keys 
os.environ["COHERE_API_KEY"] = "co-.."

response = litellm.completion(
                model="command-r",
                messages=[{"role": "user", "content": "Hey, how's it going?"}],
                response_format={"key": "value"},
                drop_params=True
            )
```
</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
- litellm_params:
    api_base: my-base
    model: openai/my-model
    drop_params: true # KEY CHANGE
  model_name: my-model
```
</TabItem>
</Tabs>

## 指定要移除的參數  {#specify-params-to-drop}

在呼叫提供者時移除特定參數（例如 vllm 的 'logit_bias'）

使用 `additional_drop_params`

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import litellm 
import os 

# set keys 
os.environ["COHERE_API_KEY"] = "co-.."

response = litellm.completion(
                model="command-r",
                messages=[{"role": "user", "content": "Hey, how's it going?"}],
                response_format={"key": "value"},
                additional_drop_params=["response_format"]
            )
```
</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
- litellm_params:
    api_base: my-base
    model: openai/my-model
    additional_drop_params: ["response_format"] # KEY CHANGE
  model_name: my-model
```
</TabItem>
</Tabs>

**additional_drop_params**：List 或 null - 這是一個您希望在呼叫模型時移除的 openai 參數清單。

`additional_drop_params` 接受參數名稱清單。若請求傳送其他形式（例如單一字串、數字，或清單中含非字串項目），會收到 `400` 回應，且其 `param` 為 `additional_drop_params` <SinceVersion v="1.118.0" />：

```json
{
  "error": {
    "message": "litellm.BadRequestError: additional_drop_params must be a list of parameter names, such as [\"temperature\"].",
    "type": "invalid_request_error",
    "param": "additional_drop_params",
    "code": "400"
  }
}
```

### 巢狀欄位移除 {#nested-field-removal}

使用類似 JSONPath 的表示法，移除複雜物件中的巢狀欄位：

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import litellm

response = litellm.completion(
    model="bedrock/us.anthropic.{{anthropic}}",
    messages=[{"role": "user", "content": "Hello"}],
    tools=[{
        "name": "search",
        "description": "Search files",
        "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}},
        "input_examples": [{"query": "test"}]  # Will be removed
    }],
    additional_drop_params=["tools[*].input_examples"]  # Remove from all tools
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: my-bedrock-model
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      additional_drop_params: ["tools[*].input_examples"]  # Remove from all tools
```

</TabItem>
</Tabs>

**支援的語法：**
- `field` - 頂層欄位
- `parent.child` - 巢狀物件欄位
- `array[*]` - 所有陣列元素
- `array[0]` - 特定陣列索引
- `tools[*].input_examples` - 所有陣列元素中的欄位
- `tools[0].metadata.field` - 特定索引 + 巢狀欄位

**使用範例：**
- 從工具定義中移除 `input_examples`（Claude Code + AWS Bedrock）
- 移除巢狀結構中的提供者特定欄位
- 在傳送給 LLM 之前清理巢狀參數

## 在請求中指定允許的 openai 參數 {#specify-allowed-openai-params-in-a-request}

告訴 litellm 在請求中允許特定的 openai 參數。如果您收到 `litellm.UnsupportedParamsError` 並希望允許某個參數，請使用此功能。LiteLLM 會原樣將該參數傳遞給模型。

<Tabs>
<TabItem value="sdk" label="LiteLLM Python SDK">

在此範例中，我們傳入 `allowed_openai_params=["tools"]`，以允許 `tools` 參數。

```python showLineNumbers title="Pass allowed_openai_params to LiteLLM Python SDK"
await litellm.acompletion(
    model="azure/o_series/<my-deployment-name>",
    api_key="xxxxx",
    api_base=api_base,
    messages=[{"role": "user", "content": "Hello! return a json object"}],
    tools=[{"type": "function", "function": {"name": "get_current_time", "description": "Get the current time in a given location.", "parameters": {"type": "object", "properties": {"location": {"type": "string", "description": "The city name, e.g. San Francisco"}}, "required": ["location"]}}}],
    allowed_openai_params=["tools"],
)
```
</TabItem>
<TabItem value="proxy" label="LiteLLM Proxy">

使用 litellm proxy 時，您可以透過兩種方式傳入 `allowed_openai_params`：

1. 在請求中動態傳入 `allowed_openai_params`
2. 在特定模型的 config.yaml 檔案中設定 `allowed_openai_params`

#### 在請求中動態傳入 allowed_openai_params {#dynamically-pass-allowed_openai_params-in-a-request}
在此範例中，我們傳入 `allowed_openai_params=["tools"]`，以允許送往 proxy 上設定之模型的請求使用 `tools` 參數。

```python showLineNumbers title="Dynamically pass allowed_openai_params in a request"
import openai
from openai import AsyncAzureOpenAI

import openai
client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages = [
        {
            "role": "user",
            "content": "this is a test request, write a short poem"
        }
    ],
    extra_body={ 
        "allowed_openai_params": ["tools"]
    }
)
```

#### 在 config.yaml 中設定 allowed_openai_params {#set-allowed_openai_params-on-configyaml}

您也可以在特定模型的 config.yaml 檔案中設定 `allowed_openai_params`。這表示所有對此部署的請求都允許傳入 `tools` 參數。

```yaml showLineNumbers title="Set allowed_openai_params on config.yaml"
model_list:
  - model_name: azure-o1-preview
    litellm_params:
      model: azure/o_series/<my-deployment-name>
      api_key: xxxxx
      api_base: https://openai-prod-test.openai.azure.com/openai/deployments/o1/chat/completions?api-version=2025-01-01-preview
      allowed_openai_params: ["tools"]
```
</TabItem>
</Tabs>
