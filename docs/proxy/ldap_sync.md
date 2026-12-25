---
title: LDAP 團隊同步
description: 依排程將 LDAP 群組同步至 LiteLLM 團隊、比對既有使用者，並在成員離開時移除其成員資格與團隊金鑰。
---

# LDAP 團隊同步 {#ldap-team-sync}

<SinceVersion v="1.113.0" />

<EnterpriseFeature free />

讓 LiteLLM 團隊成員名單與選定的 LDAP 群組保持一致。代理伺服器會依排程讀取目錄、建立缺少的團隊，並將**既有的 LiteLLM 使用者**加入或移出這些團隊。它絕不刪除團隊或使用者，也不建立使用者、變更其個人資料或全域角色，更不處理登入。它也可以選擇性地[停用目錄帳號已停用的使用者](#deactivate-users-whose-directory-account-is-disabled)。

如果您的身分提供者需要同時佈建使用者和團隊，請使用 [SCIM](../tutorials/scim_litellm.md)。LDAP 同步是從您的目錄拉取群組成員名單；SCIM 則是接收來自身分提供者的更新。避免讓兩者管理同一份團隊名單。

## 開始之前 {#before-you-start}

您需要一個具備資料庫、共用 Redis 與 `litellm[proxy]` 相依套件的代理伺服器。即使只有單一 worker，也必須使用 Redis。每個複本都必須使用相同的資料庫、協調用 Redis 與 LDAP 設定。

LDAP 帳號需要能讀取每個選定群組、其完整成員名單，以及每位使用者的比對身分屬性。請使用 LDAPS 或 StartTLS，並搭配受信任的伺服器憑證。在期待使用者加入團隊之前，請先透過您既有的流程讓他們完成上線。

:::warning[LDAP 掌控已比對團隊的成員名單]

啟用寫入後，LDAP 會取代每個已比對團隊的名單，包括手動加入的成員。移除成員也會刪除該成員在該團隊的金鑰。請先從範圍狹窄的群組篩選條件與試執行（dry run）開始。

:::

## 設定試執行 {#configure-a-dry-run}

將以下內容加入您既有的代理伺服器設定。`approved-model` 是您 `model_list` 中的模型名稱。

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
  ldap_sync:
    enabled: true
    server_url: ldaps://ldap.example.org:636
    bind_dn: os.environ/LDAP_BIND_DN
    bind_password: os.environ/LDAP_BIND_PASSWORD
    group_search_base: ou=groups,dc=example,dc=org
    group_filter: "(cn=project-*)"
    user_search_base: ou=people,dc=example,dc=org
    group_id_attribute: cn
    group_name_attribute: cn
    member_attribute: member
    user_match_attribute: mail
    litellm_match_field: user_email
    schedule: "*/30 * * * *"
    max_run_seconds: 600
    dry_run: true

litellm_settings:
  default_team_params:
    models: [approved-model]
    max_budget: 100
    budget_duration: 30d
```

啟動前請先設定所參照的環境變數。`LDAP_BIND_DN` 與 `LDAP_BIND_PASSWORD` 請使用唯讀服務帳號。只有在您的目錄允許匿名讀取時，才可省略這兩個 bind 欄位。若使用私有憑證授權單位，請加入 `ca_cert_path`，指向掛載在每個代理伺服器複本中的 CA 憑證包路徑。憑證驗證一律啟用。

若使用 StartTLS，請將 `server_url` 換成 `ldap://ldap.example.org:389`，並加入 `start_tls: true`。啟用的同步一律拒絕明文 LDAP，包括匿名存取與試執行。

啟用資訊層級記錄，啟動或重新啟動代理伺服器：

```bash
LITELLM_LOG=INFO litellm --config config.yaml --num_workers 2
```

工作會依設定的 UTC cron 排程執行，而不是在啟動時立即執行。例如，`schedule: "0 1 * * *"` 會每天在 01:00 UTC 執行，不受代理伺服器重新啟動時間影響。若要提早測試試執行，請暫時使用較頻繁的 cron 運算式，例如 `"*/5 * * * *"`，並檢視代理伺服器一般 stdout／容器記錄中的 `LDAP sync` 訊息。試執行訊息會回報團隊 ID、是否會建立團隊，以及要加入或移除的使用者 ID。比對訊息會計算已比對與未比對的使用者數。略過的群組與團隊會以警告記錄並附上原因。例如：

```text
LDAP sync skipped group_dn=cn=project-delta,ou=groups,dc=example,dc=org: LDAP member is not a user entry
LDAP sync team_id=project-gamma matched_users=0 unmatched_users=0
LDAP sync skipped team_id=project-gamma: group resolved to no LiteLLM users but the team has 1 members; set allow_empty_groups to remove them
LDAP sync team_id=project-beta matched_users=2 unmatched_users=0
LDAP sync dry_run team_id=project-beta create_team=False add=['alice'] remove=['carol']
LDAP sync team_id=project-alpha matched_users=1 unmatched_users=1
LDAP sync dry_run team_id=project-alpha create_team=True add=['alice'] remove=[]
```

在將 `dry_run` 改為 `false` 並重新啟動每個複本之前，請先確認名單。由於 Redis 工作鎖會持續到下一個 cron 觸發時間前一秒，每次排程觸發只有一個複本會執行同步。因此在一次執行後不久重新啟動，變更會在下一次排程執行時才套用，而不是立即套用。

下一次成功執行後，請在 Admin UI 或透過 API 檢查團隊。將 `LITELLM_PROXY_URL` 設為您的代理伺服器基底 URL，不要加結尾斜線。對於使用預設連接埠的本機代理伺服器，請在第二個終端機中設定好 `LITELLM_MASTER_KEY` 後執行以下命令。

```bash
export LITELLM_PROXY_URL=http://localhost:4000
curl "$LITELLM_PROXY_URL/team/info?team_id=project-alpha" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## 比對群組與使用者 {#match-groups-and-users}

設定的 `group_id_attribute` 會與 LiteLLM 的 `team_id` **完全**比對。使用預設的 `cn` 時，`cn` 為 `project-alpha` 的群組會建立或更新團隊 ID `project-alpha`。只有顯示名稱相同但 ID 不同的團隊不會被接管。請選擇在群組改名後仍保持穩定的唯一字串；不支援二進位 ID。

團隊 ID 只能在建立團隊時選定，透過 Admin UI 中選填的 **Team ID** 欄位，或 `/team/new` 的 `team_id`。未指定 ID 而建立的團隊會取得產生的 ID，沒有任何 LDAP 群組能與之比對。要讓既有團隊納入 LDAP 同步，它必須已經使用該群組的 ID；否則同步會建立一個新團隊。

`group_name_attribute` 只在建立團隊時設定顯示名稱。新團隊會繼承 `default_team_params`，與 SCIM 建立的團隊相同。既有的名稱、預算、模型存取權與其他團隊設定保持不變。保留的成員維持其角色；新加入的成員取得一般成員角色。

預設情況下，群組的 `member` 屬性包含使用者 DN，也就是使用者記錄的完整位址。工作會讀取每筆使用者記錄的 `mail` 屬性，並將其與既有的 LiteLLM `user_email` 比對，電子郵件大小寫不計。未比對到的使用者會被略過，直到完成一般上線流程後的後續執行才會處理。

若要使用其他身分欄位，請將 `user_match_attribute` 設為 LDAP 欄位，並將 `litellm_match_field` 設為 `user_id` 或 `sso_user_id`。這些值須完全相符。對於 POSIX 群組，請設定 `member_attribute: memberUid`；工作會使用 `member_lookup_attribute`（預設為 `uid`）在 `user_search_base` 中搜尋。其他成員屬性，例如 `uniqueMember` 或 `roleOccupant`，會被視為完整 DN。每位成員都必須是具有 `person`、`organizationalPerson`、`inetOrgPerson`、`user` 或 `posixAccount` object class 的使用者項目。任何其他成員（包括巢狀群組）都會使所屬群組被略過。

:::warning[保護比對身分]

請使用由受信任的管理員或您的身分系統控制其值的比對欄位。電子郵件比對不會驗證電子郵件位址的所有權。如果有人能變更 LiteLLM 的比對欄位，同步就可能把他們的帳號與另一個目錄身分連結起來。只有在寫入權限同樣受到控制時，選擇其他欄位才安全。

:::

變更 LDAP 身分卻未更新對應的 LiteLLM 欄位，會使該使用者變成未比對。下一次同步可能會移除該使用者及其團隊金鑰。預設情況下，如果沒有任何使用者比對成功，LiteLLM 會略過已有成員的團隊。請在下一次執行前協調身分變更。

## 停用目錄帳號已停用的使用者 {#deactivate-users-whose-directory-account-is-disabled}

在目錄中停用帳號會停止登入，但會讓 LiteLLM 使用者及其金鑰繼續運作。將 `disabled_user_filter` 設為選取已停用帳號的 LDAP 篩選條件，每次執行也會停用那些帳號所比對到的 LiteLLM 使用者。此設定預設關閉，篩選條件取決於您的目錄。Active Directory 以 `userAccountControl` 的第 2 位元標記已停用帳號：

```yaml
general_settings:
  ldap_sync:
    disabled_user_filter: "(userAccountControl:1.2.840.113556.1.4.803:=2)"
```

OpenLDAP 沒有標準的對應方式，因此請使用您的目錄所設定的任何屬性，例如 `(pwdAccountLockedTime=000001010000Z)` 或 `(employeeType=disabled)`。

工作會以該篩選條件搜尋 `user_search_base`，從它回傳的每個使用者項目讀取 `user_match_attribute`，並以與比對群組成員相同的方式將它比對到 `litellm_match_field`。每位比對成功的使用者都會以 SCIM `active: false` 更新停用使用者的方式被停用：使用者被標記為非作用中，該使用者擁有的每個金鑰（個人或團隊）都被封鎖並停止驗證。使用者資料列、其金鑰、其支出與其團隊成員資格都會保留。啟用稽核記錄時（`litellm_settings.store_audit_logs: true`，企業授權），每次停用都會為該使用者寫入一筆稽核記錄項目，由 `ldap_sync` 變更。沒有稽核記錄時，使用者仍會被停用，但沒有稽核項目，且 proxy 會在啟動時記錄警告。

只有比對到已停用目錄項目的 LiteLLM 使用者會受到影響。本機管理員、服務帳號，以及其他任何沒有目錄比對的人都不受影響，而沒有 LiteLLM 使用者的已停用帳號絕不會建立一個。如果已停用帳號搜尋失敗或回傳部分結果，該次執行不會停用任何人。如果兩位 LiteLLM 使用者比對到同一個已停用身分，兩者都保持作用中，並記錄警告。如果篩選條件未選取的帳號與已停用帳號具有相同的 `user_match_attribute` 值，例如重新聘僱者其舊帳號保留了電子郵件，LiteLLM 使用者會保持作用中，並記錄警告。篩選條件與此檢查都只看得到 `user_search_base` 下的帳號，因此請將它指向包含每個使用者帳號的子樹。在 Active Directory 上，請使用組織單位，例如 `OU=People,DC=corp,DC=example,DC=org`，而非網域根目錄：從網域根目錄搜尋會回傳轉介，工作會將其視為不完整的讀取，因此執行會停止且不會停用任何人。一次執行最多停用 200 位使用者，後續執行會繼續處理其餘使用者。請先以 `dry_run: true` 測試新的篩選條件，因為過於寬泛的篩選條件會在一次執行中停用它比對到的每位使用者。使用 `dry_run: true` 時，工作會為每位它原本會停用的使用者記錄 `LDAP sync dry_run deactivate user_id=...`，且不寫入任何內容。

同步只會停用。在目錄中再次啟用帳號不會重新啟用 LiteLLM 使用者。若要重新啟用一位，請傳送將 `active` 設為 `true` 的 SCIM 更新，它也會解除停用所封鎖的金鑰。SCIM 端點需要企業授權：

```bash
curl -X PATCH "$LITELLM_PROXY_URL/scim/v2/Users/<user_id>" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"schemas": ["urn:ietf:params:scim:api:messages:2.0:PatchOp"], "Operations": [{"op": "replace", "path": "active", "value": true}]}'
```

從目錄刪除的帳號不會被停用，因為已刪除的項目不再符合任何篩選條件。

## 每次執行的工作內容 {#what-each-run-does}

1. 一個 worker 取得共用 Redis 工作鎖。其他 worker 略過該次嘗試。
2. 它在進行成員變更之前，先將選定的群組與使用者身分讀入目錄快照。
3. 設定了 `disabled_user_filter` 時，它讀取已停用帳號並停用它們比對到的 LiteLLM 使用者。
4. 對於每個有效的群組，它先找出既有的 LiteLLM 使用者，再查詢完全相符的團隊 ID。
5. 在試執行中，它記錄建議的變更。否則，它建立缺少的團隊並調和成員名單，保留留任者的角色，並撤銷被移除成員的團隊金鑰。
6. 它記錄結果並保持鎖定直到下一個排程 cron 觸發前一秒，因此在同一次觸發中稍晚觸發排程的複本會略過。未變更的名單不會被重寫。

成員變更以每個團隊為交易單位，而不是整個執行。後續的失敗不會還原已提交的群組。每次執行的時間預算為 `max_run_seconds`（上限為 Redis 租約的一半，因此鎖一定會比執行持續更久）。目錄讀取若超過預算，就不會進行任何變更。一旦開始寫入，預算會在團隊之間檢查，因此已開始更新的團隊一定會完成。其餘團隊會在下一次排程執行時依目前的目錄狀態重試。如果代理伺服器在某個團隊更新期間關閉，被移除成員的金鑰可能會從驗證快取中保持可用，直到 `user_api_key_cache_ttl` 到期，與其他金鑰刪除的情況相同。

## 成員與失敗行為 {#membership-and-failure-behavior}

| 情況 | 結果 |
|---|---|
| 群組與既有團隊 ID 相符 | 調和其名單，包括手動加入的成員。 |
| 群組沒有相符的團隊 | 以團隊預設值與比對成功的既有使用者建立團隊。 |
| 目錄使用者沒有 LiteLLM 帳號 | 略過該使用者。絕不建立帳號。 |
| 使用者離開成功讀取的群組 | 移除成員資格並刪除該使用者在該團隊的金鑰。保留使用者帳號與其他成員資格。 |
| 群組解析不到任何 LiteLLM 使用者，但其團隊有成員 | 略過該團隊並記錄警告。設定 `allow_empty_groups: true` 則改為移除每位成員及其團隊金鑰。 |
| 群組從搜尋結果中消失 | 保持既有團隊與成員資格不變。 |
| 成員 DN 已不存在，或成功的成員搜尋包含轉介（referral） | 略過每個受影響的群組並保留其名單。健康的群組繼續處理。 |
| 群組 ID 缺失、空白或多值；使用者不明確；非使用者成員（包括巢狀群組）；分段成員名單 | 略過受影響的群組。健康的群組繼續處理。 |
| 目錄中斷、群組搜尋不完整、群組搜尋轉介、群組 ID 重複，或讀取目錄時發生未處理的例外 | 中止該快照，不套用其成員名單。 |
| 某個團隊的成員寫入失敗 | 保留該交易先前的狀態，並繼續處理其他有效群組。另行建立的團隊可能保留下來。 |

僅支援直接的使用者成員資格。Active Directory 的分段成員回應，以及包含巢狀群組或其他非使用者成員的群組，都會被略過而不是展開。

LDAP 存取控制可以隱藏某個屬性，方式與空屬性被省略相同。工作不一定能區分無法讀取的成員欄位與空群組，這就是為什麼解析不到使用者的群組不會清空已有成員的團隊，除非設定了 `allow_empty_groups`。啟用寫入前，請驗證完整的讀取權限與試執行輸出；在變更目錄存取控制或群組結構後，請再執行一次試執行。

## 設定參考 {#settings-reference}

以下所有設定都屬於 `general_settings.ldap_sync` 之下。

| 設定 | 預設值 | 意義 |
|---|---|---|
| `enabled` | `false` | 排程此工作。為 true 時，URL、兩個搜尋基底與群組篩選條件都是必填。 |
| `server_url` | 空 | `ldaps://host:636`，或搭配 StartTLS 的 `ldap://host:389`。不要內嵌認證資訊或搜尋路徑。 |
| `bind_dn` | `null` | 服務帳號 DN。支援 `os.environ/VARIABLE`。與 `bind_password` 一起設定。 |
| `bind_password` | `null` | 服務帳號密碼。建議使用 `os.environ/VARIABLE`。 |
| `start_tls` | `false` | 在 bind 之前，將 `ldap://` 連線升級為經過驗證的 TLS。 |
| `ca_cert_path` | `null` | CA 憑證包路徑。否則使用系統信任。 |
| `group_search_base` | 空 | 搜尋群組的樹狀位置。 |
| `group_filter` | 空 | 選取要管理群組的 LDAP 搜尋篩選條件。 |
| `user_search_base` | 空 | `memberUid` 使用者搜尋的樹狀位置。啟用時必填。 |
| `group_id_attribute` | `cn` | 與 LiteLLM 團隊 ID 比對的唯一字串。 |
| `group_name_attribute` | `cn` | 新建立團隊的顯示名稱。 |
| `member_attribute` | `member` | 包含成員 DN（`member`、`uniqueMember`、`roleOccupant`）或 `memberUid` 值的群組屬性。 |
| `member_lookup_attribute` | `uid` | 用來查詢 `memberUid` 值的使用者屬性。 |
| `user_match_attribute` | `mail` | 保存 LiteLLM 比對身分的 LDAP 使用者屬性。 |
| `litellm_match_field` | `user_email` | 既有使用者欄位：`user_email`、`user_id` 或 `sso_user_id`。 |
| `schedule` | `"*/30 * * * *"` | 控制同步執行時間的標準 5 欄位 UTC crontab 運算式，例如 `"0 1 * * *"` 表示每天 01:00 UTC 執行。 |
| `max_run_seconds` | `600` | 單次同步執行可用於讀取與更新團隊的最多秒數，介於 `1` 到 `86400`。會被限制為距離下一次排程執行時間的一半，因此 Redis 鎖一定會比執行持續更久。 |
| `timeout_seconds` | `30` | LDAP socket／搜尋逾時上限，介於 1 到 120 秒。較短的 cron 間隔可能縮短實際逾時。 |
| `dry_run` | `false` | 記錄計畫中的變更，但不寫入使用者、團隊、成員資格或金鑰。第一次執行請明確設為 true。 |
| `allow_empty_groups` | `false` | 讓解析不到 LiteLLM 使用者的群組移除已有成員團隊的每位成員。預設情況下這類團隊會被略過。 |
| `disabled_user_filter` | `null` | 選取 `user_search_base` 下已停用帳號的 LDAP 篩選條件，例如 Active Directory 的 `(userAccountControl:1.2.840.113556.1.4.803:=2)`。設定後，比對成功的 LiteLLM 使用者會被停用且其金鑰被封鎖。 |

## 管理或停止工作 {#manage-or-stop-the-job}

設定以 YAML 為基礎，需要重新啟動代理伺服器。沒有專用的 LDAP UI、立即執行端點或執行歷程資料表。結果與失敗會出現在一般代理伺服器記錄的 `LDAP sync` 之下。請在既有的 Teams UI 或 `/team/info` 檢視團隊成員名單。

要停止未來的同步，請設定 `enabled: false` 或移除該區塊，並重新啟動每個複本。既有的團隊與成員資格保持原樣。這不會還原先前執行所移除的成員資格或金鑰。
