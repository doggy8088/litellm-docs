# 輪換 Master Key {#rotating-the-master-key}

主金鑰用於驗證管理請求。當 `LITELLM_SALT_KEY` 未設定時，proxy 也會使用主金鑰加密已儲存的憑證。輪替任一把金鑰之前，請先備份資料庫。

| 您要輪替什麼？ | 程序 |
| --- | --- |
| 主金鑰，未設定 salt key | [在啟動時輪替主金鑰](#rotate-master-at-startup) |
| 主金鑰，已設定 salt key | [變更主金鑰並保留目前的 salt key](#if-you-use-a-salt-key-recommended-setup) |
| 現有的 salt key | [檢查您的版本，然後輪替 salt key](#rotating-the-salt-key) |

**規劃維護時段。** 兩種啟動時遷移都會在 proxy 提供流量之前，在主要資料庫上重新加密已儲存的值。僅以資料庫總大小估算重新啟動時間並不準確。例如，[v1.110.4 主金鑰輪替](https://github.com/BerriAI/litellm/blob/v1.110.4/litellm/proxy/db/master_key_migration.py) 會略過 spend logs，但會讀取模型憑證，並檢查金鑰、使用者與團隊資料列上的 metadata。即使需要更新的資料列很少，大型資料表也可能需要時間掃描。對於大型部署，請在具有相同 proxy 版本、且資料庫與 proxy 資源相當的隔離還原環境上演練。計時從重新啟動到就緒，並成功請求一個儲存在資料庫中的模型。

:::warning

若您已經使用 [salt key](./prod.md#set-the-salt-key)，請[在您的部署中變更主金鑰](#if-you-use-a-salt-key-recommended-setup)，並讓 salt key 保持不變。在此設定下避免使用搭配 `new_master_key` 的 `POST /key/regenerate`。較舊版本可能以新的主金鑰重新加密憑證，而 proxy 仍以 salt key 讀取它們。

:::

選用的 `/key/regenerate` 程序會刪除並重新建立模型資料列，並可能略過遷移失敗的憑證。請將原始金鑰保留在您的秘密管理系統中，以便還原備份。

虛擬金鑰是以雜湊儲存，而不是加密，所以在任一輪替之後都仍可正常運作。只有儲存在資料庫中的模型（`store_model_in_db`）會在 regenerate 流程中重新加密；在設定檔中定義的模型不受影響。這在開源版本中即可使用；主金鑰輪替並不受企業版限制。基於設計，這裡沒有 Admin UI 流程；您可以透過 API 或在啟動時進行輪替。

## 如果您使用 salt key（建議設定） {#if-you-use-a-salt-key-recommended-setup}

當 `LITELLM_SALT_KEY` 已設定時，salt key 會用來加密與解密您儲存的憑證，而主金鑰只是一個驗證憑證。輪替它不會碰到任何靜態儲存的加密內容，因此不需要重新加密。

產生新的主金鑰值，更新秘密所在的位置（`LITELLM_MASTER_KEY` 環境變數，或您設定檔中的 `general_settings.master_key`），並重新啟動每個 proxy 執行個體，讓它們載入新值。

不要在主金鑰輪替中變更或移除 `LITELLM_SALT_KEY`。單獨變更它會讓每個儲存的憑證都無法讀取。若要輪替 salt key，請遵循[輪替 salt key](#rotating-the-salt-key)。

## 輪替 salt key {#rotating-the-salt-key}

**變更 salt key 之前，請先檢查執行中的版本。** 啟動時 salt key 輪替可在 [v1.108.32](https://github.com/BerriAI/litellm/releases/tag/v1.108.32) 與 1.108 LTS 線上更新的修補版本中使用，也可在 [v1.116.0](https://github.com/BerriAI/litellm/releases/tag/v1.116.0) 與更新的每週版本中使用。

在 1.108.0 至 1.108.31 上，請先升級到 1.108.32 或更新的 1.108 修補版本。在每週版本 1.109 至 1.115 上，請先升級到 1.116.0 或更新版本。升級期間讓兩把金鑰保持不變，並確認對現有資料庫儲存模型的請求成功。較早的建置不會對 `LITELLM_MIGRATE_FROM_SALT_KEY` 採取行動。給這類建置一把新的 salt key，可能讓其已儲存憑證無法讀取。

在 salt key 輪替全程讓 `LITELLM_MASTER_KEY` 保持不變。proxy 會在開始服務流量之前，把每個儲存值從先前的 salt key 重新加密為新的 salt key，因此不需要重新註冊任何東西，資料庫也不會重建。

這需要維護時段。一個 proxy 執行個體只用一把金鑰讀取儲存值，因此仍以先前 salt key 運行的執行個體，無法讀取已被另一個執行個體重新加密的值。在以新金鑰啟動第一個執行個體之前，請停止每個執行個體；此輪替不支援滾動重新啟動。

1. 確認現有虛擬金鑰可以呼叫儲存在資料庫中的模型。備份您的資料庫，並將目前的 salt key 保留在您的秘密管理系統中以便復原。

2. 停止每個 proxy 執行個體。

3. 在今天設定 `LITELLM_SALT_KEY` 的同一位置，將 `LITELLM_MIGRATE_FROM_SALT_KEY` 設為目前的 salt key，並將 `LITELLM_SALT_KEY` 設為新值。

   ```bash
   export LITELLM_MIGRATE_FROM_SALT_KEY="$LITELLM_SALT_KEY"
   export LITELLM_SALT_KEY="$(openssl rand -hex 32)"
   ```

4. 啟動 proxy。資料庫連線後不久，它會以 WARNING 記錄遷移：

   ```text
   Re-encrypting 6 stored value(s) from the LITELLM_MIGRATE_FROM_SALT_KEY key to the new salt key.
   Done re-encrypting 6 stored value(s) with the new salt key. You may now delete the LITELLM_MIGRATE_FROM_SALT_KEY environment variable.
   ```

5. 完成記錄出現後，從部署中移除 `LITELLM_MIGRATE_FROM_SALT_KEY`。以新的 salt key 重新啟動所有執行個體，並使用您在輪替前使用的同一把虛擬金鑰，[呼叫現有儲存在資料庫中的模型](#after-rotating)。讓目前的主金鑰保持原位。

若記錄說有些值「are still encrypted with the previous key because they changed during the migration」，請讓兩個變數都保持設定，再重新啟動一次。若遷移因資料庫錯誤失敗，啟動會以「Could not migrate stored values from the LITELLM_MIGRATE_FROM_SALT_KEY key」停止。修好資料庫問題後，以同樣的兩個變數再次啟動；下次啟動會從失敗處繼續。遷移是冪等的，在多個 worker 或複本同時啟動時也安全，且涵蓋與[主金鑰啟動時遷移](#boot-time-migration)相同的儲存值。

若 `LITELLM_SALT_KEY` 本身儲存在資料庫的已儲存環境變數中，啟動會在不遷移任何東西的情況下停止，因為 proxy 會在啟動後套用已儲存的環境變數，而儲存值會取代新的 salt key。錯誤訊息會指出修法：以任何大小寫刪除該項目，然後以同樣的兩個變數再次啟動。

```sql
UPDATE "LiteLLM_Config"
SET param_value = (
  SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb)
  FROM jsonb_each(param_value)
  WHERE upper(key) <> 'LITELLM_SALT_KEY'
)
WHERE param_name = 'environment_variables';
```

同一個變數也處理兩個相鄰情況。若儲存值是以主金鑰加密，因為從未設定 salt key，而您想改用值不同的專用 salt key，請將 `LITELLM_MIGRATE_FROM_SALT_KEY` 設為主金鑰，並將 `LITELLM_SALT_KEY` 設為新的 salt key。若您移除 `LITELLM_SALT_KEY`，並讓 `LITELLM_MIGRATE_FROM_SALT_KEY` 保持其最後的值，這些值會移至主金鑰。

有些東西不在此遷移範圍內。虛擬金鑰以雜湊形式儲存，仍可運作。由 salt key 衍生的短效值，例如進行中的 MCP OAuth 狀態與 Redis 中快取的 MCP token，不會被遷移，會在下次使用時重新核發。control plane 有自己的儲存；若它以 `LITELLM_SALT_KEY` 而非 `CONTROL_PLANE_SALT_KEY` 運行，其儲存的秘密不會被此遷移重新加密。在 FIPS 模式中，proxy 需要 salt key，因此 `LITELLM_SALT_KEY` 必須保持設定。

若您是因為 salt key 或資料庫可能已外洩而輪替，單獨輪替 salt key 並不足夠。任何持有舊金鑰與資料庫副本的人，仍可讀取當時儲存的提供者憑證，因此也要向每個提供者輪替那些憑證，並輪替主金鑰與任何可能已外洩的虛擬金鑰。

### 撤銷 Admin UI 工作階段與虛擬金鑰 {#revoking-ui-sessions-and-virtual-keys}

輪替 salt key 與主金鑰不會結束已開啟的 Admin UI 工作階段。每次 UI 登入都會在 `litellm-dashboard` 團隊中建立一把 24 小時後到期的虛擬金鑰，而 proxy 會像檢查其他虛擬金鑰一樣檢查它，因此在兩把金鑰都變更後，它仍保有存取權。`GET /key/list` 可能不會回傳這些金鑰，因此逐一刪除它列出的每把金鑰，仍可能讓它們留下來。請在每個 proxy 執行個體都停止時、在上述步驟 2 與 4 之間，於資料庫中刪除它們。它們從第一次啟動起就會被拒絕，每個人都要重新登入 Admin UI。例外是部署了 [`litellm_settings.enable_redis_auth_cache: true`](./caching_redis#virtual-key-authentication-cache-redis) 的情況：快取的金鑰屆時也保存在 Redis 中，而 proxy 重新啟動不會清除 Redis，因此已刪除的金鑰可能在其項目到期前仍被接受。請讓執行個體保持停止至少下述的快取期間。

```sql
DELETE FROM "LiteLLM_VerificationToken" WHERE team_id = 'litellm-dashboard';
```

運行中的 proxy 執行個體會把每個已檢查的虛擬金鑰預設快取 60 秒（`general_settings.user_api_key_cache_ttl`）。`POST /key/delete` 在處理該呼叫的執行個體上立即生效，而其他每個執行個體都可能繼續接受已刪除的金鑰，直到其快取項目到期。直接在資料庫中刪除的一列，會被每個運行中的執行個體接受同樣的期間。當您在運行中的執行個體上撤銷金鑰時，請等該期間過去再將它們視為失效，或在執行個體停止時進行刪除。開啟 `enable_redis_auth_cache` 時，該期間也適用於 Redis 項目。


## 如果 master key 就是您的加密金鑰 {#if-the-master-key-is-your-encryption-key}

當未設定 salt key 時，主金鑰同時也是靜態儲存加密的金鑰，因此輪替它需要重新加密儲存的資料。

### 在啟動時輪替主金鑰 {#rotate-master-at-startup}

啟動時主金鑰輪替[自 v1.104.0 起](https://github.com/BerriAI/litellm/releases/tag/v1.104.0)可用，包括所有 1.108.x LTS 修補版本。它會在 proxy 啟動時重新加密[儲存在資料庫中的值](#boot-time-migration)。

1. 確認現有虛擬金鑰可以呼叫儲存在資料庫中的模型。備份資料庫，將目前的主金鑰保留以便復原，並停止所有 proxy 執行個體。讓 `LITELLM_SALT_KEY` 保持未設定。
2. 在您的部署讀取的秘密來源中，將 `LITELLM_MIGRATE_FROM_MASTER_KEY` 設為目前的主金鑰，並將 `LITELLM_MASTER_KEY` 設為一把新的隨機金鑰。若您的設定包含字面主金鑰，請[讓它讀取環境變數](#where-to-set-the-new-key)。對於從此 shell 啟動、且目前金鑰已載入的 proxy：

   ```bash
   export LITELLM_MIGRATE_FROM_MASTER_KEY="$LITELLM_MASTER_KEY"
   export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
   ```

3. 以兩個變數啟動 proxy。等待記錄 `Done re-encrypting N stored value(s) with the new master key`。若另一個執行個體已遷移這些值，其同儕可能記錄已沒有東西需要遷移。若仍有值以先前的金鑰加密，請讓兩個變數保持設定並重新啟動，然後再繼續。
4. 從部署中移除 `LITELLM_MIGRATE_FROM_MASTER_KEY`，並以新的主金鑰重新啟動所有執行個體。更新使用主金鑰的用戶端與工作。[檢查管理存取權，並以同一把虛擬金鑰重複模型請求](#after-rotating)。

### 執行中 proxy 的替代方式 {#alternative-for-a-running-proxy}

以目前的主金鑰作為 `key`，新的主金鑰作為 `new_master_key`，呼叫 `POST /key/regenerate`。只有當 `key` 是目前的主金鑰時，proxy 才會輪替主金鑰；若為其他值，則會將此呼叫視為一般的虛擬金鑰重新產生。

```bash
curl -L -X POST 'http://localhost:4000/key/regenerate' \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "key": "sk-<current-master-key>",
  "new_master_key": "sk-<your-master-key>"
}'
```

這會在新的主金鑰下重新加密儲存的模型、設定表中儲存的 `environment_variables`、憑證表，以及 MCP 伺服器、使用者與每位使用者環境憑證表。它會回傳新的金鑰：

```json
{
  "key": "sk-<your-master-key>",
  "token": "sk-<your-master-key>",
  "key_name": "sk-<your-master-key>",
  "expires": null
}
```

收到成功回應後，將新的主金鑰儲存在 [proxy 讀取的秘密來源](#where-to-set-the-new-key)中。更新任何使用主金鑰的用戶端，並重新啟動所有 proxy 執行個體，讓它們載入它。然後在下方驗證存取權。

## 輪換後 {#after-rotating}

將 `PROXY_URL` 設為您的 proxy 基礎 URL，並使用目前的主金鑰發出管理請求。主金鑰輪替後，新金鑰必須成功，舊金鑰必須回傳 HTTP 401。salt key 輪替後，繼續使用同一把主金鑰。

```bash
curl --fail-with-body "$PROXY_URL/key/list" -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

重複一個在輪替前成功的請求。將 `DB_MODEL` 設為現有儲存在資料庫中的聊天模型別名，將 `VIRTUAL_KEY` 設為同一把虛擬金鑰。成功的 completion 可檢查 proxy 是否仍能使用已儲存的供應商憑證。

```bash
curl --fail-with-body "$PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $VIRTUAL_KEY" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg model "$DB_MODEL" '{model: $model, messages: [{role: "user", content: "Reply OK"}]}')"
```

## Proxy 會拒絕以已知不安全的 master key 啟動 {#proxy-refuses-to-start}

當 proxy 在啟動時解析到的主金鑰未設定、為空或只有空白，或與公開已知的不安全值相符時，會以非零狀態結束，並列印修正方式。如果沒有主金鑰，proxy 會在沒有驗證的情況下執行，並接受每個請求。那個已知的不安全值曾在 LiteLLM 自己的文件與教學中廣泛宣傳，因此任何能連到 proxy 的人都能猜到它。

接下來要做什麼，取決於舊金鑰是否曾加密您資料庫中的任何內容。proxy 會替您判斷。當已設定資料庫且 `LITELLM_SALT_KEY` 未設定時，它會在拒絕期間連線，並計算可用不安全金鑰解密的儲存值，而它列印的步驟取決於結果。

### 沒有任何內容是以舊金鑰加密的 {#nothing-is-encrypted-with-the-old-key}

當數量為 0、沒有資料庫，或 `LITELLM_SALT_KEY` 已設定時，就屬於這種情況。沒有任何東西需要遷移，因此錯誤只會告訴您替換金鑰。如果金鑰來自 `general_settings.master_key`，它會先提醒您確認設定檔是從環境變數讀取金鑰。設定新金鑰的步驟取決於 `LITELLM_MASTER_KEY` 是否已在 proxy 的環境中設定。

當該變數完全未設定時，錯誤會印出一個產生金鑰並將其儲存至 `.env` 的命令。[應將新金鑰放在哪裡](#where-to-set-the-new-key) 涵蓋了不讀取 `.env` 檔案的設定方式。

```bash
echo "LITELLM_MASTER_KEY=sk-$(openssl rand -hex 32)" | tee -a .env
```

當該變數已設定為已知不安全值，或為空時，錯誤會印出一個只會產生金鑰的命令。請在目前 `LITELLM_MASTER_KEY` 值所在的任何位置，以新金鑰取代它：shell export、您的容器或部署環境，或 `.env` 中的那一行。不要只是把它加到 `.env`。proxy 會載入 `.env`，但不會覆寫已存在的變數，因此環境中已 export 的值會優先，而追加的一行永遠不會生效。

```bash
echo "sk-$(openssl rand -hex 32)"
```

接著再次啟動 proxy。這與 [使用 salt key 進行輪替](#if-you-use-a-salt-key-recommended-setup) 的交換與重新啟動相同。

### 資料庫中保存著以舊金鑰加密的值 {#the-database-holds-values-encrypted-with-the-old-key}

當未設定 salt key 時，主金鑰也會加密儲存在資料庫中的憑證，因此只替換它會讓這些憑證無法讀取。錯誤會如此說明，並附上找到的值數量：

```text
Your database holds 6 value(s) encrypted with this master key,
which encrypts stored credentials while LITELLM_SALT_KEY is not set. Replacing the key alone makes them
unreadable, so also tell the proxy which key to migrate from:
```

如果在拒絕期間無法連上資料庫，第一行則會改為「Your database could not be checked for values encrypted with this master key,」，並接續相同的步驟。無論哪種情況，照著做都是安全的，因為當沒有東西需要遷移時，遷移不會做任何事。

請遵循[在啟動時輪替主金鑰](#rotate-master-at-startup)。若舊金鑰為空，請為遷移將 `LITELLM_MIGRATE_FROM_MASTER_KEY` 設為空值。

`LITELLM_MIGRATE_FROM_MASTER_KEY` 只會在搭配安全的主金鑰時生效。如果您在 `LITELLM_MASTER_KEY` 仍未設定、為空，或具有已知不安全值時設定它，proxy 會拒絕再次啟動。

如果在遷移執行期間有已儲存的值被編輯，該值會維持原狀，記錄會顯示：「已重新加密 N 個已儲存值，但其中 M 個仍以先前的金鑰加密，因為它們在遷移期間發生了變更。請保持設定 LITELLM_MIGRATE_FROM_MASTER_KEY，並重新啟動 proxy 以遷移它們。」請照做並再重新啟動一次。

遷移期間若發生資料庫錯誤，啟動會停止，因此 worker 絕不會在無法讀取已儲存值的情況下提供流量服務。proxy 會以 WARNING 記錄此事，然後以非零狀態碼結束：

```text
Could not migrate stored values from the LITELLM_MIGRATE_FROM_MASTER_KEY key (<ErrorType: message>). Values still encrypted with the previous key cannot be read until the migration succeeds. Keep LITELLM_MIGRATE_FROM_MASTER_KEY set and restart the proxy once the database is reachable.
```

修正資料庫問題，並使用相同的兩個變數再次啟動 proxy。下一次啟動會從上次失敗處繼續：如果它已遷移 6 個值中的 2 個，下一次啟動會記錄「正在重新加密 4 個已儲存值」接著記錄「完成」那一行。唯一的例外遵循 proxy 在啟動時對資料庫連線已採用的規則。當 `general_settings.allow_requests_on_db_unavailable` 為 true 且錯誤為連線中斷時，啟動會繼續，而仍以先前金鑰加密的值會維持無法讀取，直到之後某次啟動完成遷移為止。

在這些步驟期間不要加入 `LITELLM_SALT_KEY`。若已設定 salt key，proxy 會預期已儲存值是以 salt key 加密，因此會跳過遷移並記錄沒有任何內容需要遷移，而仍以舊金鑰加密的值會維持無法讀取。若要稍後改用專用的 salt key，請參閱[輪替 salt key](#rotating-the-salt-key)。

### 開機時遷移涵蓋的內容 {#boot-time-migration}

這個遷移適用於任何先前的主金鑰，不僅限於不安全的那些，因此它也可作為搭配 `new_master_key` 的 `POST /key/regenerate` 離線替代方案：設定新的 `LITELLM_MASTER_KEY`，將 `LITELLM_MIGRATE_FROM_MASTER_KEY` 設為舊值，然後重新啟動。它是冪等的，而且在多個 worker 或複本同時啟動時也安全，因為每一列只有在仍然保留讀取時的值時才會更新。即使設定了讀取複本，它也會透過主要資料庫進行讀寫。較舊 schema 中不存在的資料表或欄位會被略過，因此在 schema 升級前後都能運作。虛擬金鑰之所以能繼續運作，是因為它們是以雜湊方式儲存，而非加密。若未連接資料庫，proxy 會記錄沒有任何內容被遷移。

它會重新加密的內容比 regenerate 呼叫更多：儲存在資料庫中的模型（`litellm_params`）、認證資料、`LiteLLM_Config` 值（環境變數、CloudZero 和 Vantage 設定等）、SSO 設定、快取設定、設定覆寫、MCP 伺服器認證、靜態標頭與環境變數、MCP OAuth 用戶端認證、每位使用者的 MCP 認證與環境變數、SSO 身分斷言，以及 team、key 和 user metadata 中已加密的回呼變數，包括已刪除 team 與已刪除 key 的資料表。

### 要在哪裡設定新金鑰 {#where-to-set-the-new-key}

新金鑰必須以 `LITELLM_MASTER_KEY` 環境變數的形式傳給 proxy。只有在您從 repo 的 checkout 執行 proxy，或透過 Docker Compose `env_file` 載入該檔案時，才會讀取工作目錄中的 `.env` 檔案。若使用 pip install、單純的 `docker run`，或 Kubernetes，請直接將該變數傳給 process 或 container。

如果 `LITELLM_MASTER_KEY` 已經在某處設定，例如 shell export、container 或 deployment 環境，或 `.env` 中的一行，請直接在那裡替換值，不要在 `.env` 後面再新增一行。proxy 會載入 `.env`，但不會覆寫環境中已存在的變數，因此已 export 的值會優先於檔案中的值。

如果舊金鑰是以常值寫在 `general_settings.master_key` 下，請確保您的 `config.yaml` 是從環境讀取金鑰，因為設定檔中的常值會優先於環境變數。

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

下次登入 Admin UI 時使用新的主金鑰。若要撤銷現有工作階段，請參閱[撤銷 Admin UI 工作階段與虛擬金鑰](#revoking-ui-sessions-and-virtual-keys)。
