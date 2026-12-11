---
title: 客戶的代理程式支出追蹤
sidebar_label: 適用於客戶
description: 將代理程式的模型支出歸屬到外部客戶，並在 LiteLLM 客戶管理入口網站中驗證用量。
---

<SinceVersion v="1.114.0" />

當 Okta 代理程式為外部客戶提出請求時，請使用本指南追蹤模型支出。使用 **Customer Management** 檢視成員的總用量。使用 **Spend Logs** 確認 LiteLLM 為某個請求向哪位客戶收費。

已登入員工的身分，請參閱[追蹤員工支出](./spend_tracking_internal_users.md)。委派請求可以同時記錄員工與客戶。只使用 `user` 欄位的舊版整合，請參閱[追蹤扁平的終端使用者 ID](#track-a-flat-end-user-id-in-an-existing-integration)。

## 開始之前 {#before-you-begin}

- [將您的代理程式連接到 Okta](./okta_setup.md)，並確認測試模型請求成功。請使用該代理程式的 Okta 存取 token。
- 備妥 `curl`、閘道 URL 與代理程式的 Okta 存取 token。在您的 shell 中設定 `LITELLM_BASE_URL` 與 `OKTA_ACCESS_TOKEN`。
- 以 proxy 管理員身分開啟 `http://localhost:4000/ui`，使用您的閘道位址。確認您可以開啟 **Logs** 與 **Customer Management > Customers**。
- 確認您的閘道使用下方所示的預設標頭名稱。將三個 `customer_*_jwt_field` 設定全部保持未設定，無論是全域或每個發行者設定中，都是如此，才能使用這個標頭範例。如果您的部署對應了客戶 claim，即使該 claim 不存在，LiteLLM 也會忽略客戶標頭。該設定請遵循[從 JWT claim 追蹤客戶](../customer_management/jwt-customer-identity.md)。
- [註冊客戶組織與成員](../customer_management/track-customer-spend.md#2-import-a-customer)，或確認您的應用程式或閘道允許自動註冊客戶。本指南使用連結範例中的 `Acme` 組織與 `acme-alice` 成員。如果您註冊了不同的值，請在請求與兩個驗證步驟中使用它們。

## 為客戶傳送模型請求 {#send-a-model-request-for-a-customer}

請讓您的後端從已驗證的客戶工作階段中，選出客戶組織別名與成員 ID。將它們以標頭傳送在代理程式的模型請求上：

```bash
curl --include --fail-with-body "$LITELLM_BASE_URL/v1/chat/completions" \
  --header "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  --header "Content-Type: application/json" \
  --header "x-litellm-customer-org-alias: Acme" \
  --header "x-litellm-customer-member-id: acme-alice" \
  --data '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

其中：

- `LITELLM_BASE_URL` 是閘道的根 URL，例如 `http://localhost:4000`。
- `OKTA_ACCESS_TOKEN` 是代理程式的 Okta 存取 token，來自 [Get a Token](./okta_setup.md#get-a-token)。
- `Acme` 是客戶組織別名。
- `acme-alice` 是客戶成員 ID。
- `my-allowed-model` 是代理程式可呼叫的模型別名。

預期收到 HTTP `200`，且 `choices` 陣列非空。複製 `x-litellm-call-id` 回應標頭。`200` 確認模型已回應，但不確認向誰收費。

如果 LiteLLM 回傳 HTTP `403` 與 `Unknown customer`，請檢查別名與成員 ID 是否與已註冊的客戶相符，或允許自動註冊客戶。

## 在 Spend Logs 中驗證客戶歸屬 {#verify-customer-attribution-in-spend-logs}

在 Admin UI 中，於您的閘道開啟 `/ui/logs/?log_id=<CALL_ID>`。將 `CALL_ID` 換成複製的呼叫 ID。在請求詳細資料中，確認 **Customer** 顯示 `Acme` 組織與成員 `acme-alice`。若要查看原始欄位，請[依呼叫 ID 查詢 Spend Logs API](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs)，並檢查：

| 欄位 | 預期值 |
| --- | --- |
| `metadata.user_api_key_customer_org_alias` | `Acme` |
| `metadata.user_api_key_customer_member_id` | `acme-alice` |

如果記錄顯示錯誤的客戶或沒有客戶，請檢查您的後端傳送的標頭名稱與值。然後確認 JWT 設定未設定客戶 claim 對應。

## 在客戶管理入口網站中檢查成員用量 {#check-member-usage-in-the-customer-management-portal}

若要檢查成員的彙總用量：

1. 在 Admin UI 中開啟 **Customer Management > Customers**。
2. 選取 **Acme**，並使用 **Select Time Range** 涵蓋該請求。
3. 在 **Top customer members** 下，選取 **Alice**。表格會在名稱下方顯示成員 ID `acme-alice`。如果您註冊成員時未設定別名，請改選 `acme-alice`。檢查請求數與支出。零成本請求仍可顯示請求數與 token。

記帳在背景執行。如果記帳完成後請求仍未出現，請檢查日期範圍與兩個標頭。如果新的組織或成員遺失，請檢查[客戶管理容量限制](../customer_management/track-customer-spend.md#free-tier-limits)。

## 在既有整合中追蹤扁平的終端使用者 ID {#track-a-flat-end-user-id-in-an-existing-integration}

如果您的整合使用舊版終端使用者追蹤，請傳送相同的模型請求，但不帶客戶管理標頭，並在 JSON 內容中加入 `"user": "cust_123"`：

```json
{
  "model": "my-allowed-model",
  "user": "cust_123",
  "messages": [{"role": "user", "content": "Say hello."}]
}
```

其中：

- `my-allowed-model` 是代理程式可呼叫的模型別名。
- `cust_123` 是您的既有整合所追蹤的終端使用者 ID。

開啟 **Logs**，並依 **End User** 篩選 `cust_123`。支出記錄會將請求的 `user` 值存為 `end_user`。它不會變更已驗證員工的 ID，也不會建立客戶管理成員。若要檢視舊版總量，請開啟 **Usage > Customer Usage**。

## 下一步 {#whats-next}

- [設定預算並讀取客戶用量](../customer_management/track-customer-spend.md)。
- [從舊版終端使用者追蹤移轉到客戶管理](../customers.md#moving-from-legacy-end-user-tracking)。
