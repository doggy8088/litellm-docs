---
title: 來自 JWT 聲明的客戶身分
sidebar_label: 來自 JWT 聲明的身分
description: 使用已簽署的 JWT 聲明追蹤客戶支出，或以 JWT 識別應用程式，並在請求標頭中傳遞客戶身分。
---

# 來自 JWT 聲明的客戶身分 {#customer-identity-from-jwt-claims}

請先 [啟用 JWT 驗證](../token_auth.md)，再選擇 LiteLLM 從何處讀取客戶身分。您可以將客戶組織與成員放入已簽署的聲明中，或以 JWT 識別應用程式，並在請求標頭中傳送客戶身分。

## 在 JWT 聲明中傳送客戶身分 {#send-customer-identity-in-jwt-claims}

若要在沒有客戶標頭的情況下追蹤客戶支出，請將客戶身分包含在您已簽署的 JWT 中。在 `general_settings.litellm_jwtauth` 下設定聲明路徑。

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    customer_org_alias_jwt_field: "customer.org_alias"
    customer_member_id_jwt_field: "customer.member_id"
    customer_team_id_jwt_field: "customer.team_id"
```

您的身分提供者可以發行帶有這些聲明的 token：

```json
{
  "customer": {
    "org_alias": "example-org",
    "member_id": "member-123",
    "team_id": "example-org:default"
  }
}
```

以 `Authorization: Bearer <JWT>` 傳送 token。LiteLLM 會先驗證 token，再讀取客戶身分。一旦對應了任何客戶聲明，JWT 請求的客戶身分就只取自 token，並忽略客戶標頭，包括自訂標頭名稱。缺少的客戶聲明不會退回使用標頭。不使用 JWT 的請求仍會讀取標頭。

組織 alias 與成員 ID 使用與標頭相同的查詢、自動註冊、預算與支出追蹤。新成員會加入組織的 `default` 團隊。選擇性的客戶團隊聲明會選取該成員的其中一個團隊，而不是一般的 LiteLLM 團隊，且無法新增團隊成員資格。省略它即可使用成員的預設團隊。

若有多個身分提供者，請在 `litellm_jwtauth.issuers` 的每個項目上設定相同的欄位。當發行者的聲明提供了值時，發行者專屬的對應會覆寫全域對應。這些客戶對應與 `org_id_jwt_field`、`team_id_jwt_field` 及舊版的 `end_user_id_jwt_field` 各自獨立。

## 以 JWT 傳送應用程式，以標頭傳送客戶 {#app-jwt-customer-headers}

將 JWT 的 `client_id` 對應到代表該應用程式的 LiteLLM 團隊。`client_id` 的值必須與 LiteLLM 團隊 ID 相符。請讓三項 `customer_*_jwt_field` 設定保持未設定，無論是全域設定或發行者設定皆然，如此 LiteLLM 才會從標頭讀取客戶。

預設請使用 `x-litellm-customer-org-alias` 與 `x-litellm-customer-member-id`。如果您的呼叫者已傳送 `X-Tenant-ID` 與 `X-User-ID`，請改為設定 LiteLLM 讀取這些名稱：

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    team_id_jwt_field: client_id
  customer_org_alias_header: X-Tenant-ID
  customer_member_id_header: X-User-ID
```

設定的名稱會取代對應的預設值。租戶標頭攜帶客戶組織的 **alias**，使用者標頭攜帶客戶成員的 **ID**。請在同一個請求中，將兩個標頭與 JWT 一起傳送。請將 `example-model` 換成該應用程式團隊可用的模型。

```bash
curl https://your-proxy.example.com/v1/chat/completions \
  -H "Authorization: Bearer ${LITELLM_JWT}" \
  -H "Content-Type: application/json" \
  -H "X-Tenant-ID: example-org" \
  -H "X-User-ID: member-123" \
  -d '{"model":"example-model","messages":[{"role":"user","content":"Hello"}]}'
```

LiteLLM 會將應用程式的團隊，以及客戶組織與成員，記錄在同一筆支出記錄中。

### 要求指定的客戶標頭 {#require-selected-customer-headers}

除非您要求，否則客戶標頭為選填。請將 `required_customer_headers` 設為呼叫者必須傳送的實際標頭名稱。組織標頭使用 `["X-Tenant-ID"]`，成員標頭使用 `["X-User-ID"]`，兩個標頭都要時使用兩個名稱。

對於同時服務內部與客戶流量的閘道，請透過一般 LiteLLM 團隊或虛擬金鑰的 `metadata` 設定此要求。這些是應用程式的 LiteLLM 團隊與金鑰，與客戶預算所用的客戶組織、團隊與成員不同。

使用 `/team/update` 要求 LiteLLM 團隊傳送租戶標頭：

```bash
curl https://your-proxy.example.com/team/update \
  -H "Authorization: Bearer ${LITELLM_MASTER_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"team_id":"customer-app","metadata":{"required_customer_headers":["X-Tenant-ID"]}}'
```

此要求適用於該團隊的虛擬金鑰、透過 `team_id_jwt_field` 對應到該團隊的 JWT 請求，以及解析為該團隊的 OAuth2 或受信任 OAuth2-proxy 請求。使用 `/team/new` 建立團隊時，也可以使用相同的 metadata。

使用 `/key/update` 要求單一虛擬金鑰傳送使用者標頭：

```bash
curl https://your-proxy.example.com/key/update \
  -H "Authorization: Bearer ${LITELLM_MASTER_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"key":"sk-your-virtual-key","metadata":{"required_customer_headers":["X-User-ID"]}}'
```

只有 proxy 管理員可以在團隊與金鑰上設定、變更或清除此政策。金鑰擁有者仍可編輯不相關的欄位，但取代用的 metadata 必須保留已儲存的政策。相同的保護也適用於大量金鑰更新與金鑰輪替。只有 proxy 管理員可以將金鑰移出具有必要標頭的團隊，或將其從該團隊分離。

相同的 metadata 也適用於 `/key/generate`。團隊與金鑰的要求會疊加。上述團隊中的金鑰若其自身的 metadata 要求 `X-User-ID`，則兩個標頭都要傳送。空的金鑰清單不會移除團隊的要求。沒有要求的團隊與金鑰會保持標頭為選填，除非閘道另有要求。請將此欄位合併到您想保留的既有 metadata 中。

若要對每個經驗證的推論請求都要求標頭，請在 YAML 中設定閘道層級的選項並重新啟動 proxy：

```yaml
general_settings:
  required_customer_headers: [X-Tenant-ID, X-User-ID]
```

閘道層級的清單也會疊加到團隊與金鑰的要求上。省略某個範圍的設定，或使用 `[]`，即不在該範圍增加要求。團隊與金鑰的 metadata 也可以接受此欄位為 `null`。閘道層級的設定僅限 YAML，無法透過 Admin API 或儀表板變更，儲存在資料庫中的值會被忽略。範圍設定使用團隊與金鑰管理 API；沒有專用的儀表板控制項。

在適用的推論路由上，LiteLLM 會使用現有的驗證快取解析已驗證的團隊，並在客戶註冊與預算預留之前檢查合併後的要求。現有的驗證與預算檢查保持原有順序。較早發生的預算失敗可能在缺少標頭的檢查執行前就回傳 HTTP 422。自訂驗證部署仍維持現有的 common-checks 契約。請啟用 `custom_auth_run_common_checks` 以載入已儲存的團隊政策，或由自訂驗證器回傳受信任的團隊 metadata。

必要標頭缺少或為空白時，LiteLLM 會回傳 HTTP 403。標頭名稱不區分大小寫。健康狀態、資訊與管理路由不需要這些標頭。這些路由上附帶的客戶身分標頭不會觸發客戶查詢或自動註冊。JWT 不能取代必要標頭，此要求也不會改變 LiteLLM 是從聲明還是標頭讀取客戶身分。若要讓這些標頭識別客戶，標頭名稱也必須與 `customer_org_alias_header` 及 `customer_member_id_header` 相符。

啟用實驗性的 Rust-first 轉發（`LITELLM_RUST_FIRST=true`）時，若啟動時閘道層級清單非空，主金鑰的 `POST /v1/messages` 請求會送往 Python 進行標頭驗證。虛擬金鑰與 JWT 請求本來就使用 Python，並在該處檢查團隊與金鑰的要求。

Rust-first 模式不會與 Python 協調設定重新載入。若閘道啟動時未要求標頭，之後 YAML 變更且 Python 重新載入檔案，Rust 可能仍依啟動時的政策繼續放行主金鑰的 Messages 請求。管理員讀取設定就可能觸發該次 Python 重新載入。這是新的閘道層級政策所暴露的既有 Rust-first 限制。在支援協調式重新載入之前，請為此功能保持 `LITELLM_RUST_FIRST=false`。重新啟動整個閘道可以恢復一致的啟動政策，但無法防止之後再次漂移。

:::warning
客戶標頭未經 JWT 簽署。僅在呼叫者可信，或入口會剝離傳入的身分標頭並依據已驗證的身分重新設定時，才使用它們。如果不受信任的用戶端可以直接連到 proxy，請使用已簽署的客戶聲明。
:::
