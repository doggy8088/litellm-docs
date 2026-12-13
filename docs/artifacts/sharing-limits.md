---
description: 設定 LiteLLM artifacts 的最廣受眾，並檢查哪個限制適用於某個頁面。
---

# 設定分享限制 {#set-sharing-limits}

<SinceVersion v="1.115.0" />

proxy 管理員可以為閘道設定預設受眾限制，並為個別 artifact、使用者、團隊或組織設定例外。每個限制控制擁有者可以多廣泛地[分享頁面](./sharing.md)。它本身永遠不會分享頁面。

LiteLLM 依序檢查 artifact、其擁有者、發佈團隊、組織與閘道。它找到的第一個限制即適用。較具體的規則可以放寬或收緊繼承的限制。

| `max_audience` | 允許的最廣受眾 |
|---|---|
| `none` | 只有擁有者與 proxy 管理員。 |
| `users` | 受邀的人員。 |
| `team` | 受邀的人員與發佈團隊。 |
| `org` | 上述對象加上頁面的組織。 |
| `everyone` | 所有已登入使用者，前提是閘道允許跨組織分享。 |
| `public` | 任何持有連結的人，前提是 `allow_public_links` 也已啟用。 |

## 檢查生效的限制 {#check-the-effective-limit}

使用您環境中的 proxy 管理員金鑰，放在 `LITELLM_ADMIN_KEY` 中。將 `LITELLM_BASE_URL` 設定為不帶結尾斜線的閘道 URL，並將 `ARTIFACT_ID` 設定為發佈時回傳的 ID。

```bash
curl -fsS "$LITELLM_BASE_URL/artifact/sharing_limit/effective?artifact_id=$ARTIFACT_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

結果會給出最大受眾以及設定它的層級。若要在發佈前檢查，請傳入 `user_id` 與金鑰的 `team_id`，取代 `artifact_id`。

## 設定閘道預設值與團隊例外 {#set-a-gateway-default-and-a-team-exception}

此範例將整個閘道的分享限制為個別邀請。然後它讓一個團隊可以與其組織分享。將 `TEAM_ID` 設定為該團隊的 ID。

```bash
curl -fsS -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/gateway" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "users"}'

curl -fsS -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "org"}'
```

檢查以該團隊金鑰發佈的頁面的生效限制。除非使用者或 artifact 例外優先，否則應為團隊層級的 `org`。其他有效的例外路徑使用 `organization`、`user` 或 `artifact` 以及對應的 ID。

較嚴格的限制會封鎖超出它的新分享，並暫停超出它的既有存取。解除限制會恢復那些分享。擁有者與 proxy 管理員保留存取權。

## 移除例外 {#remove-an-exception}

向相同路徑送出 `DELETE` 以恢復繼承。

```bash
curl -fsS -X DELETE "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

`GET /artifact/sharing_limit/list` 最多回傳 100 個限制，依最近變更優先排序。當 `has_more` 為 true 時，將 `offset` 增加 100。您最多可以設定 500 個限制。刪除例外目標時請移除過時的例外，因為重複使用 ID 也會重複使用其限制。
