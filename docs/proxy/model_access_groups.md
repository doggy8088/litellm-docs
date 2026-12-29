import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 模型存取群組 {#model-access-groups}

### 總覽 {#overview}

將多個模型歸組到單一名稱下，然後授權金鑰或團隊存取整個群組。可在不更新個別金鑰的情況下，將模型加入或移出群組。

使用情境：
- 將正式環境與開發環境模型分開
- 將昂貴模型限制給特定團隊
- 依提供者或能力整理模型
- 使用萬用字元控制對模型家族的存取（例如，`openai/*`）

### 運作方式 {#how-it-works}

```mermaid
graph LR
    subgraph AG1["Access Group: 'prod-models'"]
        M1["{{openai_large}}"]
        M2["claude-opus"]
    end
    
    subgraph AG2["Access Group: 'dev-models'"]
        M3["{{openai_small}}"]
        M4["claude-haiku"]
    end
    
    K1["Production API Key"] --> AG1
    K2["Development API Key"] --> AG2
    
    style AG1 fill:#e3f2fd
    style AG2 fill:#fff8e1
```

**重點概念：** 將模型分組 → 將群組附加到金鑰 → 金鑰即可存取群組中的所有模型

**步驟 1. 在 config.yaml 中指定 model, access group**

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
    model_info:
      access_groups: ["beta-models"] # Model Access Group
  - model_name: fireworks-llama-v3-70b-instruct
    litellm_params:
      model: fireworks_ai/accounts/fireworks/models/llama-v3-70b-instruct
      api_key: "os.environ/FIREWORKS"
    model_info:
      access_groups: ["beta-models"] # Model Access Group
```

<Tabs>

<TabItem value="key" label="金鑰存取群組">

**建立具有存取群組的金鑰**

```bash showLineNumbers title="Create Key with Access Group"
curl --location 'http://localhost:4000/key/generate' \
-H 'Authorization: Bearer <your-master-key>' \
-H 'Content-Type: application/json' \
-d '{"models": ["beta-models"], # Model Access Group
			"max_budget": 0,}'
```

測試金鑰

<Tabs>
<TabItem label="允許的存取" value = "allowed">

```bash showLineNumbers title="Test Key - Allowed Access"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>

<TabItem label="不允許的存取" value = "not-allowed">

:::info

預期這會失敗，因為 gpt-5.6-luna 不在 `beta-models` 存取群組中

:::

```bash showLineNumbers title="Test Key - Disallowed Access"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>

</Tabs>

</TabItem>

<TabItem value="team" label="團隊存取群組">

建立團隊

```bash showLineNumbers title="Create Team"
curl --location 'http://localhost:4000/team/new' \
-H 'Authorization: Bearer sk-<key-from-previous-step>' \
-H 'Content-Type: application/json' \
-d '{"models": ["beta-models"]}'
```

為團隊建立金鑰

```bash showLineNumbers title="Create Key for Team"
curl --location 'http://0.0.0.0:4000/key/generate' \
--header 'Authorization: Bearer sk-<key-from-previous-step>' \
--header 'Content-Type: application/json' \
--data '{"team_id": "0ac97648-c194-4c90-8cd6-40af7b0d2d2a"}
```

測試金鑰

<Tabs>
<TabItem label="允許的存取" value = "allowed">

```bash showLineNumbers title="Test Team Key - Allowed Access"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>

<TabItem label="不允許的存取" value = "not-allowed">

:::info

預期這會失敗，因為 gpt-5.6-luna 不在 `beta-models` 存取群組中

:::

```bash showLineNumbers title="Test Team Key - Disallowed Access"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>

</Tabs>

</TabItem>

</Tabs>

### 控制萬用字元模型的存取 {#control-access-on-wildcard-models}

控制對所有具有特定前綴的模型的存取（例如 `openai/*`）。

也可用於讓使用者存取所有模型，但排除少數您不希望他們使用的模型（例如 `openai/o1-*`）。

<EnterpriseFeature feature="Setting model access groups on wildcard models" />

1. 設定 config.yaml

```yaml showLineNumbers title="config.yaml - Wildcard Models"
model_list:
  - model_name: openai/*
    litellm_params:
      model: openai/*
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      access_groups: ["default-models"]
  - model_name: openai/o1-*
    litellm_params:
      model: openai/o1-*
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      access_groups: ["restricted-models"]
```

2. 產生可存取 `default-models` 的金鑰

```bash showLineNumbers title="Generate Key for Wildcard Access Group"
curl -L -X POST 'http://0.0.0.0:4000/key/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "models": ["default-models"],
}'
``` 

3. 測試金鑰

<Tabs>
<TabItem label="成功的請求" value = "success">

```bash showLineNumbers title="Test Wildcard Access - Allowed"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "openai/{{openai_large}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```
</TabItem>
<TabItem value="bad-request" label="遭拒的請求">

```bash showLineNumbers title="Test Wildcard Access - Rejected"
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-<key-from-previous-step>" \
  -d '{
    "model": "openai/o1-mini",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### 團隊管理員與存取群組 {#team-admins-and-access-groups}

團隊管理員只有在該群組中沒有團隊以外的模型時，才能透過 `model_info.access_groups` 把團隊模型加入存取群組。他們團隊自己的群組與新的群組名稱都可以使用。加入一個已有 proxy 全域模型或其他團隊模型的群組，會回傳 HTTP 403，`param: "access_groups"`，必須改由 proxy 管理員把模型加入該群組。對團隊管理員而言，`access_groups` 必須是群組名稱的清單。保留或移除模型既有的群組永遠允許。

## 透過 API 管理存取群組 {#managing-access-groups-via-api}

:::warning[僅限資料庫模型]
存取群組管理 API 僅適用於儲存在資料庫中的模型（透過 `/model/new` 新增）。 

定義於 `config.yaml` 的模型無法透過這些 API 管理，且必須直接在設定檔中設定。
:::

使用存取群組管理端點可動態建立、更新及刪除存取群組，而無需重新啟動 proxy。

### 教學：完整的存取群組工作流程 {#tutorial-complete-access-group-workflow}

本教學將示範如何建立存取群組、檢視其詳細資訊、將其附加到金鑰，以及更新群組中的模型。

**必要條件：**
- 模型必須先新增至資料庫（不能只在 config.yaml 中）
- 您需要使用 master key 進行授權

#### 步驟 1：將模型新增至資料庫 {#step-1-add-models-to-database}

首先，將一些模型新增至資料庫：

```bash showLineNumbers title="Add Models to Database"
# Add {{openai_large}} to database
curl -X POST 'http://localhost:4000/model/new' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "model_name": "{{openai_large}}",
    "litellm_params": {
      "model": "{{openai_large}}",
      "api_key": "os.environ/OPENAI_API_KEY"
    }
  }'

# Add Claude to database
curl -X POST 'http://localhost:4000/model/new' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "model_name": "{{anthropic}}",
    "litellm_params": {
      "model": "{{anthropic}}",
      "api_key": "os.environ/ANTHROPIC_API_KEY"
    }
  }'
```

#### 步驟 2：建立存取群組 {#step-2-create-access-group}

建立一個包含多個模型的存取群組：

```bash showLineNumbers title="Create Access Group"
curl -X POST 'http://localhost:4000/access_group/new' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "access_group": "production-models",
    "model_names": ["{{openai_large}}", "{{anthropic}}"]
  }'
```

**回應：**
```json showLineNumbers title="Response"
{
  "access_group": "production-models",
  "model_names": ["{{openai_large}}", "{{anthropic}}"],
  "models_updated": 2
}
```

#### 步驟 3：檢視存取群組資訊 {#step-3-view-access-group-info}

檢查存取群組詳細資訊：

```bash showLineNumbers title="Get Access Group Info"
curl -X GET 'http://localhost:4000/access_group/production-models/info' \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**回應：**
```json showLineNumbers title="Response"
{
  "access_group": "production-models",
  "model_names": ["{{openai_large}}", "{{anthropic}}"],
  "deployment_count": 2
}
```

#### 步驟 4：建立具有存取群組的金鑰 {#step-4-create-key-with-access-group}

建立一個可存取群組中所有模型的 API 金鑰：

```bash showLineNumbers title="Create Key with Access Group"
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "models": ["production-models"],
    "max_budget": 100
  }'
```

**回應：**
```json showLineNumbers title="Response"
{
  "key": "sk-...",
  "models": ["production-models"]
}
```

**測試金鑰：**
```bash showLineNumbers title="Test Key Access"
# This succeeds - {{openai_large}} is in production-models
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H 'Authorization: Bearer sk-...' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'

# This succeeds - {{anthropic}} is in production-models
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H 'Authorization: Bearer sk-...' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{anthropic}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

#### 步驟 5：更新存取群組 {#step-5-update-access-group}

將模型新增至或從存取群組中移除：

```bash showLineNumbers title="Update Access Group"
curl -X PUT 'http://localhost:4000/access_group/production-models/update' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "model_names": ["{{openai_large}}", "{{anthropic}}", "{{gemini_flash}}"]
  }'
```

**回應：**
```json showLineNumbers title="Response"
{
  "access_group": "production-models",
  "model_names": ["{{openai_large}}", "{{anthropic}}", "{{gemini_flash}}"],
  "models_updated": 3
}
```

第 4 步的 API 金鑰現在會自動存取 `{{gemini_flash}}`，而無需對金鑰本身做任何變更。

### 預算 {#budgets}

群組也可以包含一個所有被授予該群組的金鑰共用的單一預算。請參閱[模型存取群組預算](model_access_group_budgets.md)。

### API 參考文件 - 存取群組管理 {#api-reference---access-group-management}

如需包含所有端點、參數與回應 schema 的完整 API 文件，請參閱 [存取群組管理 API 參考文件](https://docs.litellm.ai/api-reference/#tag/model~20management/create_model_group_access_group_new_post)。

## 透過 UI 管理存取群組 {#managing-access-groups-via-ui}

您也可以透過 LiteLLM Admin UI 管理存取群組。

### 步驟 1：將模型新增至存取群組 {#step-1-add-model-to-access-group}

將模型新增至資料庫時，請使用「Model Access Group」欄位將其指派給存取群組：

![新增具有存取群組的模型](../../img/add_model_access.png)

在此範例中，`{{openai_large}}` 被新增至 `production-models` 存取群組。

### 步驟 2：建立具有存取群組的金鑰 {#step-2-create-key-with-access-group}

建立 API 金鑰時，請在「Models」欄位中指定存取群組：

![建立具有存取群組的金鑰](../../img/add_model_key.png)

該金鑰將可存取 `production-models` 群組中的所有模型。

### 步驟 3：測試金鑰 {#step-3-test-the-key}

使用產生的金鑰發出請求：

```bash showLineNumbers title="Test Key with Access Group"
# This succeeds - {{openai_large}} is in production-models
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H 'Authorization: Bearer sk-...' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

**回應：**
```json showLineNumbers title="Success Response"
{
  "id": "chatcmpl-...",
  "object": "chat.completion",
  "created": 1234567890,
  "model": "{{openai_large}}",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello! How can I help you today?"
      },
      "finish_reason": "stop"
    }
  ]
}
```

如果您嘗試存取不在該存取群組中的模型，該請求將會被拒絕：

```bash showLineNumbers title="Test Rejected Request"
# This fails - {{openai_small}} is not in production-models
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H 'Authorization: Bearer sk-...' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

**回應：**
```json showLineNumbers title="Error Response"
{
  "error": {
    "message": "Invalid model for key",
    "type": "invalid_request_error"
  }
}
```
