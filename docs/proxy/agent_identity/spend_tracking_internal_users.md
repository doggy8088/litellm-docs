---
title: 內部使用者的代理程式支出追蹤
sidebar_label: 適用於內部使用者
description: 將委派代理程式的模型支出歸屬到使用 Okta 登入的員工，並在 LiteLLM Spend Logs 中驗證兩個 ID。
---

<SinceVersion v="1.114.0" />

使用本指南檢查是哪位員工與代理程式產生了模型支出。員工登入您的應用程式。LiteLLM 使用該次登入的 Okta 存取 token 來識別員工與代理程式。

本指南涵蓋委派模式的代理程式。背景代理程式的 token 只識別代理程式。若還要將請求歸屬到外部客戶，請參閱[追蹤客戶支出](./spend_tracking_customers.md)。

## 開始之前 {#before-you-begin}

- [以委派模式設定 Okta 代理程式](./okta_setup.md#option-b-delegated-agent-acting-for-an-employee)。如果代理程式已存在，請[綁定其 Okta 應用程式](./okta_setup.md#bind-an-okta-app-to-an-existing-agent)，並將模式設為 `delegated`。
- [佈建員工並授予呼叫者存取權](./okta_setup.md#step-4-provision-the-employee-and-grant-caller-access-delegated-only)。例如，如果 `user_id_jwt_field` 是 `sub`，已登入員工的 `sub` 必須與其 LiteLLM `user_id` 相符。
- 確認員工與代理程式都能呼叫測試所用的模型別名。
- 讓員工使用 Okta Authorization Code 流程登入您的應用程式，並請求 `litellm.invoke` 範圍。將 shell 中的 `OKTA_ACCESS_TOKEN` 設為傳回的存取 token。將 `LITELLM_BASE_URL` 設為您的閘道 URL，並備妥 `curl`。
- 以 proxy 管理員身分開啟 `http://localhost:4000/ui`，使用您的閘道位址。確認您可以開啟 **Logs**。

## 代表員工傳送請求 {#send-a-request-on-behalf-of-an-employee}

將員工的 Okta 存取 token 隨代理程式的模型請求一併傳送。不要設定請求內容的 `user` 欄位。LiteLLM 會從已驗證的 token 取得員工 ID。

```bash
curl --include --fail-with-body "$LITELLM_BASE_URL/v1/chat/completions" \
  --header "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

其中：

- `LITELLM_BASE_URL` 是閘道的根 URL，例如 `http://localhost:4000`。
- `OKTA_ACCESS_TOKEN` 是員工 Okta 登入的委派存取 token。
- `my-allowed-model` 是代理程式與員工都能呼叫的模型別名。

預期收到 HTTP `200`，且 `choices` 陣列非空。複製 `x-litellm-call-id` 回應標頭，以便在 **Logs** 中找到該請求。

## 在 Spend Logs 中驗證員工與代理程式 {#verify-the-employee-and-agent-in-spend-logs}

在您的閘道開啟 `/ui/logs/?log_id=<CALL_ID>`。將 `CALL_ID` 換成複製的呼叫 ID。若要檢視原始欄位，請[依呼叫 ID 查詢 Spend Logs API](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs)。確認相符的記錄包含這些值：

| 欄位 | 預期值 |
| --- | --- |
| `user` | 設定時員工的 LiteLLM `user_id`。 |
| `metadata.verified_human_user_id` | 相同的員工 ID。LiteLLM 從 Okta token 解析它。 |
| `metadata.billing_agent_id` | LiteLLM 註冊時的 `agent_id`，不是 Okta 用戶端 ID。 |

如果員工 ID 遺失，請檢查 token 是否來自員工登入，以及代理程式是否使用委派模式。

如果 LiteLLM 回傳 HTTP `403`，請檢查員工的 token claim 與其有效的 LiteLLM 使用者記錄。然後檢查使用者或其團隊是否能呼叫該代理程式，以及使用者與代理程式是否都能呼叫該模型別名。

## 下一步 {#whats-next}

- [查看 Agent Identity 疑難排解](./best_practices.md)。
- [追蹤外部客戶的支出](./spend_tracking_customers.md)。
