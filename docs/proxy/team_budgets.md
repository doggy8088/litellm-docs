import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 設定團隊預算 {#setting-team-budgets}

若要限制整個團隊或某一位成員使用特定程式撰寫工具的花費，請設定[每個 AI 工具的限制](./ai_tool_budgets.md)。

## 前置需求 {#pre-requisites}

- 您必須先設定 Postgres 資料庫（例如 Supabase、Neon 等）。


## 自動產生的 JWT 團隊的預設預算 {#default-budget-for-auto-generated-jwt-teams}

使用 JWT 驗證並設定 `team_id_upsert: true` 時，您可以自動為任何新建立的團隊指派預設預算。

這項設定位於 `config.yaml` 中的 `default_team_settings`。

**範例：**
```yaml
# in your config.yaml

litellm_jwtauth:
  team_id_upsert: true
  team_id_jwt_field: "team_id"
  # ... other jwt settings

litellm_settings:
  default_team_settings: 
    - team_id: "default-settings"
      max_budget: 100.0
```
追蹤花費，為您的內部團隊設定預算。


## 設定每月團隊預算 {#setting-monthly-team-budgets}

### 1. 建立團隊 {#1-create-a-team}
- 設定 `max_budget=000000001`（團隊允許花費的金額，以美元計價）
- 設定 `budget_duration="1d"`（預算多久更新一次）

<Tabs>

<TabItem value="API" label="API">

建立新團隊並設定 `max_budget` 與 `budget_duration`
```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "team_alias": "QA Prod Bot", 
            "max_budget": 0.000000001, 
            "budget_duration": "1d"
        }' 
```

回應
```shell
{
 "team_alias": "QA Prod Bot",
 "team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a",
 "max_budget": 0.0001,
 "budget_duration": "1d",
 "budget_reset_at": "2024-06-14T22:48:36.594000Z"
}  
```
</TabItem>

<TabItem value="UI" label="Admin UI">
<Image img={require('../../img/create_team_gif_good.gif')} />

</TabItem>


</Tabs>

`budget_duration` 的可能值

| `budget_duration` | 預算重設時間 |
| --- | --- |
| `budget_duration="1s"` | 每 1 秒 |
| `budget_duration="1m"` | 每 1 分鐘 |
| `budget_duration="1h"` | 每 1 小時 |
| `budget_duration="1d"` | 每 1 天 |
| `budget_duration="30d"` | 每 1 個月 |


### 2. 為 `team` 建立一把金鑰 {#2-create-a-key-for-the-team}

為步驟 1 的 Team=`QA Prod Bot` 與 `team_id="de35b29e-6ca8-4f47-b804-2b79d07aa99a"` 建立一把金鑰

<Tabs>

<TabItem value="api" label="API">

**Team=`QA Prod Bot` 的預算將適用於這個團隊**

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
     -H "Authorization: Bearer $LITELLM_API_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a"}'
```

回應

```shell
{"team_id":"de35b29e-6ca8-4f47-b804-2b79d07aa99a", "key":"YOUR_LITELLM_VIRTUAL_KEY"}
```
</TabItem>

<TabItem value="UI" label="Admin UI">
<Image img={require('../../img/create_key_in_team.gif')} />
</TabItem>

</Tabs>

### 3. 測試 {#3-test-it}

使用步驟 2 的金鑰，執行這項請求兩次
<Tabs>

<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/chat/completions' \
     -H 'Authorization: Bearer YOUR_LITELLM_VIRTUAL_KEY' \
     -H 'Content-Type: application/json' \
     -d ' {
           "model": "llama3",
           "messages": [
             {
               "role": "user",
               "content": "hi"
             }
           ]
         }'
```

第二次回應將會是 HTTP 422 錯誤，如下所示

```shell
{
 "error": {
   "message": "Budget has been exceeded! Team=de35b29e-6ca8-4f47-b804-2b79d07aa99a Current cost: 3.5e-06, Max budget: 1e-09",
   "type": "budget_exceeded",
   "param": null,
   "code": "422"
 }
}
```

若要改為回傳 429，請在 config.yaml 的 `litellm_settings` 下設定 `budget_exceeded_status_code: 429`

</TabItem>

<TabItem value="UI" label="Admin UI">
<Image img={require('../../img/test_key_budget.gif')} />
</TabItem>
</Tabs>

## 進階 {#advanced}

### `remaining_budget` 的 Prometheus 指標 {#prometheus-metrics-for-remaining_budget}

[按一下這裡查看更多 Prometheus 指標資訊](https://docs.litellm.ai/docs/proxy/prometheus)

您的 proxy config.yaml 需要加入以下內容

```yaml
litellm_settings:
  success_callback: ["prometheus"]
  failure_callback: ["prometheus"]
```

在 Prometheus 上，您會看到這項指標，可用來追蹤團隊的剩餘預算

```shell
litellm_remaining_team_budget_metric{team_alias="QA Prod Bot",team_id="de35b29e-6ca8-4f47-b804-2b79d07aa99a"} 9.699999999999992e-06
```

## 另請參閱 {#see-also}

- [團隊的每個模型 TPM／RPM](./users.md#set-rate-limits) - 為團隊內所有金鑰設定每個模型的速率限制
