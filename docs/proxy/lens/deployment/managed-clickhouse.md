---
title: "代管 ClickHouse"
description: "在 ClickHouse Cloud 上執行 Lens，您無須自行維運 ClickHouse。複製連線資訊、用一個指令啟動 Lens，並傳送追蹤。"
slug: "/proxy/lens/deployment/managed-clickhouse"
---

# 代管 ClickHouse {#managed-clickhouse}

Lens 可以把資料存放在 [ClickHouse Cloud](https://clickhouse.com/cloud)，因此您只需執行 Lens 容器，資料庫、副本與備份都由 ClickHouse Cloud 維運。Lens 會在首次啟動時建立自己的資料庫、資料表與應用程式狀態。您無須設定 Keeper 或任何伺服器設定 {/* keep-version-note: A setup guide for existing Lens storage settings; it documents no feature tied to a gateway release. */}

此設定已使用 Lens 0.8.0、於執行 ClickHouse 26.6 且具備三個副本的 ClickHouse Cloud 服務上驗證通過，涵蓋啟動與結構描述設定、追蹤擷取與讀取、追蹤金鑰變更，以及資料完整保留的重啟

## 1. 複製連線資訊 {#1-copy-the-connection-details}

在 [ClickHouse Cloud 主控台](https://console.clickhouse.cloud)中開啟您的服務並點選 **Connect**。複製主機名稱（格式如 `abc123.us-east-2.aws.clickhouse.cloud`）與 `default` 使用者的密碼。Lens 使用 HTTPS 連接埠 8443

## 2. 啟動 Lens {#2-start-lens}

```bash
docker run -d --name lens -p 4318:4318 \
  -e LENS_MODE=standalone \
  -e LENS_ADMIN_TOKEN=<a-long-random-token> \
  -e CLICKHOUSE_URL="https://default:<url-encoded-password>@<host>:8443" \
  -e CLICKHOUSE_DATABASE=lens \
  ghcr.io/berriai/lens:0.13.0
```

請對密碼中的特殊字元進行 URL 編碼。`curl --fail http://localhost:4318/health/ready` 成功時即表示 Lens 已就緒，通常只需幾秒鐘

## 3. 傳送追蹤 {#3-send-a-trace}

開啟 `http://localhost:4318/ui/`，使用管理權杖登入，並依照[傳送您的第一筆追蹤](../first-trace.md)操作。您的追蹤會存放在 ClickHouse Cloud 服務的 `lens` 資料庫中

## Kubernetes {#kubernetes}

將相同的 URL 存放在 Kubernetes Secret 中，並從 [Lens Helm chart](./kubernetes.md) 參照它。此參照會停用內建的 ClickHouse

```yaml
clickhouseSecret:
  name: lens-clickhouse
  key: url
clickhouseDatabase: lens
```

## 使用專用的資料庫使用者 {#use-a-dedicated-database-user}

`default` 使用者是最快的起點。正式環境請在 ClickHouse Cloud SQL 主控台執行一次以下指令，並改將 `lens` 及其密碼放入 `CLICKHOUSE_URL`：

```sql
CREATE DATABASE IF NOT EXISTS lens;
CREATE USER lens IDENTIFIED BY '<password>';
GRANT CURRENT GRANTS ON lens.* TO lens;
```

ClickHouse Cloud 會拒絕 `GRANT ALL ON lens.*`，因此請使用 `GRANT CURRENT GRANTS`

## 疑難排解 {#troubleshooting}

| Lens 啟動錯誤 | 檢查項目 |
| --- | --- |
| `Storage(Storage(Transport))` | 主機、連接埠 8443 與 `https` 通訊協定，以及服務的 IP 存取清單是否允許執行 Lens 的機器 |
| `Storage(Storage(SchemaFailed(500)))` 或 `SchemaFailed(403)` | 資料庫使用者在 Lens 資料庫上缺少權限，請套用上述授權 |

其他代管 ClickHouse 業者尚未通過驗證。它們需要 KeeperMap 資料表引擎，以及[儲存空間與密鑰](./storage.md#clickhouse-connection)中說明的權限
