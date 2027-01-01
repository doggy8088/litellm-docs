---
description: 在您的閘道上啟用 LiteLLM Artifacts、檢查金鑰權限，並為頁面選擇 Postgres、S3 或 Azure Blob Storage。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 設定 Artifacts {#configure-artifacts}

<SinceVersion v="1.115.0" />

## 啟用 Artifacts {#enable-artifacts}

Artifacts 預設為關閉。將您的閘道連接到 Postgres，並以 proxy 管理員身分登入儀表板。開啟 **Artifacts** 並選取 **Enable Artifacts**。您可以立即[發佈私人頁面](../mcp_artifacts.md#publish-a-page)。

若要在 `config.yaml` 中管理啟用狀態，請將此設定加入您既有的 `general_settings`，然後重新啟動閘道。

```yaml
general_settings:
  artifacts_enabled: true
```

明確的 `true` 或 `false` 會優先於儀表板。停用 Artifacts 會停止發佈以及對已儲存頁面的存取。重新啟用會恢復存取。

當 `config.yaml` 關閉 Artifacts 時，非管理員金鑰將不再在 `GET /v1/mcp/server` 中看到內建的 `artifacts` 伺服器，也看不到其詳細資料與健康狀態路由，或其已儲存的 MCP 憑證。`GET /mcp-rest/tools/list` 與公開的 `GET /v1/mcp/registry.json` 對所有呼叫者也都會省略它。Proxy 管理員仍會在管理清單中看到該伺服器，以便在啟用 Artifacts 之前設定權限。僅在儀表板中關閉 Artifacts，或未設定該值，都不會隱藏該伺服器。

如果您的閘道位於反向 proxy 之後，請將 `PROXY_BASE_URL` 設定為讀者使用的外部閘道 URL，包含任何路徑前置詞。否則 LiteLLM 會從請求 URL 建立連結。

## 哪些金鑰可以使用 artifacts {#which-keys-can-use-artifacts}

請使用屬於既有閘道使用者的金鑰。該使用者的任何合格金鑰都可以跨團隊管理該使用者的頁面。金鑰的團隊決定新的 artifact 屬於哪個團隊。

主要的 `/mcp` 端點會公開內建的 `artifacts` 伺服器，受 [MCP 權限](../mcp_grant_access.md)約束。如果您將連線限制為特定伺服器、工具組或 OAuth 資源，請將 `artifacts` 包含在其範圍內。帶有 `no-mcp-servers` 的金鑰無法使用這些工具。

管理員金鑰透過 MCP 發佈、分享或刪除時，也以其擁有者身分行事。若要管理其他使用者的頁面，請使用[儀表板](./sharing.md#who-can-open-a-page)。

## 儲存空間 {#storage}

Postgres 預設同時儲存中繼資料與頁面內容。除非您想將頁面內容移到物件儲存空間，否則請略過本節。請保持 Postgres 連接，以進行擁有權與存取檢查。讀者開啟的是閘道連結，因此儲存桶或容器可以保持私人。

將相關設定加入 `config.yaml` 的 `general_settings` 之下，然後重新啟動閘道。

<Tabs>
<TabItem value="s3" label="S3 與相容 S3 的服務">

替換範例的儲存桶與區域。對於相容 S3 的服務，也請將 `s3_endpoint_url` 設定為其端點。

```yaml
general_settings:
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: example-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts
```

閘道使用 AWS SDK 憑證鏈。請在該前置詞上授予 `s3:PutObject`、`s3:GetObject` 與 `s3:DeleteObject`。如果您使用儲存桶版本控制，請加入生命週期規則，讓被取代或刪除頁面的非目前版本過期。

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml
general_settings:
  artifact_settings:
    storage_backend: azure_storage
```

使用與 [Azure Blob Storage 回呼](../proxy/logging.md#azure-blob-storage)相同的環境變數，設定閘道的帳戶、容器與憑證。

</TabItem>
</Tabs>

發佈一個測試頁面、開啟它，並檢查您的儲存空間中是否有新物件。既有的 Postgres 頁面會在您重新發佈時移到儲存桶。在切換儲存桶或後端之前，請規劃重新發佈儲存在舊儲存桶中的頁面。切換之後，它們可能變得無法讀取。

## 設定參考 {#settings-reference}

這些欄位直接放在 `general_settings.artifact_settings` 之下。無效的設定會讓 Artifacts 保持停用，並記錄一則錯誤。

| 設定 | 預設值 | 用途 |
|---|---|---|
| `storage_backend` | `litellm_db` | 將內容儲存在 Postgres、`s3` 或 `azure_storage`。 |
| `s3_bucket_name`、`s3_region_name` | 未設定 | S3 兩者皆為必要。 |
| `s3_path` | `artifacts` | 物件金鑰前置詞。 |
| `s3_endpoint_url` | 未設定 | 自訂 S3 端點。 |
| `allow_public_links` | `false` | 允許擁有者選擇 **Public link**。關閉此項會暫停既有的公開連結。 |
| `max_artifacts_per_user` | `200` | 每位擁有者的頁面上限。更新不會占用另一個名額。 |
| `allowed_link_domains`、`allowed_image_domains`、`allowed_data_origins` | 除非在儀表板中設定，否則關閉 | 控制[外部內容](./viewer.md)。每個明確的清單都會覆寫其儀表板設定。 |

頁面最多可包含 3 MiB 的 UTF-8 內容。標題最多可包含 200 個字元。若要限制受眾，請[設定分享限制](./sharing-limits.md)。

## 防護欄與記錄 {#guardrails-and-logs}

[呼叫前與呼叫中的 MCP 防護欄](../mcp_guardrail.md)可以封鎖或改寫內容，包括從檔案上傳組裝而成的文件。呼叫後防護欄會檢查結果。支出記錄會記錄 MCP 工具與文件大小，內容經過遮蔽。金鑰、團隊與使用者的速率限制適用於工具呼叫。

如果您限制 `allowed_routes`，讀者需要 `/artifact/list` 與 `/artifact/{artifact_id}`。如果您啟用公開連結，請對 `/public/artifact` 套用邊緣速率限制。訪客使用該路由時不帶金鑰。

## 清理 {#cleanup}

刪除團隊會讓頁面留在其擁有者處，並結束團隊存取。刪除使用者會從 Postgres 移除其頁面與邀請。LiteLLM 會在您取代或刪除頁面時移除先前的物件。使用者刪除或清理失敗之後，物件可能殘留。在移除未使用的物件之前，請將前置詞下的物件與 `LiteLLM_ArtifactTable.storage_url` 進行比對。

## 疑難排解 {#troubleshooting}

| 您看到的情況 | 要檢查的項目 |
|---|---|
| 工具出現了，但發佈時顯示 Artifacts 已停用 | 檢查儀表板開關與任何明確的 `artifacts_enabled` 值。僅列出工具並不能驗證啟用狀態。 |
| 沒有 artifact 工具 | 檢查資料庫連線、金鑰的使用者、伺服器範圍與工具授權。重新連接 MCP 用戶端。 |
| 只有 `litellm_publish_files` 缺少 | 檢查[共用 Redis 與兩個發佈權限](./files.md#gateway-setup)。 |
| 讀者無法開啟連結 | 以受邀帳號登入，並檢查可見性、目前的成員身分與分享限制。閘道對不存在與無法存取的頁面回傳相同的 404。 |
