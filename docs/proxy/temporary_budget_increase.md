# 暫時增加預算 {#temporary-budget-increase}

為 LiteLLM 虛擬金鑰或團隊成員設定暫時增加預算。如果有人請您暫時提高某把金鑰或某位團隊成員的預算，就可以使用此功能。


| 層級 | 是否支援 |
|-----------|-----------|
| LiteLLM 虛擬金鑰 | ✅ |
| 團隊成員 | ✅ |
| 使用者 | ❌ |
| 團隊 | ❌ |
| 組織 | ❌ |

若是團隊成員，請在 `/team/member_update` 上傳送 `temp_budget_increase` 與 `temp_budget_expiry`，或在 Admin UI 中編輯該成員時填寫這兩個欄位 <SinceVersion v="1.103.0" />。請參閱[更新團隊成員的預算](./users#update-a-team-members-budget)。以下步驟說明虛擬金鑰的做法。

<EnterpriseFeature feature="Temporary Budget Increase" />

1. 建立一把附帶預算的 LiteLLM 虛擬金鑰

```bash
curl -L -X POST 'http://localhost:4000/key/generate' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer LITELLM_MASTER_KEY' \
-d '{
    "max_budget": 0.0000001
}'
```

預期的回應：

```json
{
    "key": "sk-your-new-key"
}
```

2. 使用暫時增加預算來更新金鑰

```bash
curl -L -X POST 'http://localhost:4000/key/update' \
-H 'Authorization: Bearer LITELLM_MASTER_KEY' \
-H 'Content-Type: application/json' \
-d '{
    "key": "sk-your-new-key",
    "temp_budget_increase": 100, 
    "temp_budget_expiry": "2025-01-15"
}'
```

3. 測試看看！

```bash
curl -L -X POST 'http://localhost:4000/chat/completions' \
-H 'Authorization: Bearer sk-your-new-key' \
-H 'Content-Type: application/json' \
-d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello, world!"}]
}'
```

預期的回應標頭：

```
x-litellm-key-max-budget: 100.0000001
```
