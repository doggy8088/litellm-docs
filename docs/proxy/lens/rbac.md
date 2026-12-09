---
title: "存取控制與工作區篩選器"
description: "Lens 會沿用您的 LiteLLM 閘道使用者、團隊與權限。了解哪些人可以讀取追蹤、為團隊與金鑰啟用追蹤，並依組織、團隊、專案或金鑰篩選。"
slug: "/proxy/lens/rbac"
---

# 存取控制與工作區篩選器 {#access-control-and-workspace-filters}

{/* keep-version-note: The team and key controls and workspace filters ship independently. */}

:::info 工作區控制

團隊與金鑰追蹤開關 <SinceVersion v="1.113.0" />。下方顯示的組織、團隊、專案與金鑰篩選器為預覽。Lens 0.13.0 不包含這些選擇器。

:::

將 Lens 連接到您的 LiteLLM 閘道，您已在該處設定好的權限就會套用到 Lens。您不需要再次建立 Lens 使用者、對應團隊或定義角色。您的 Gateway 帳號決定您可以讀取哪些追蹤，且這適用於每個透過閘道執行的請求。

## 使用您已有的權限 {#gateway-permissions}

管理員[將 Lens 連接到 LiteLLM](./deployment/litellm.md)一次即可，閘道上需要四個環境變數，Lens 上需要兩個。此後，Lens 會向閘道詢問每個人的身分與可見內容。

| 已經在 LiteLLM 中設定 | 它在 Lens 中的作用 |
| --- | --- |
| 使用者與單一登入 (SSO) | 使用者以其 LiteLLM 登入登入 Lens。Lens 沒有獨立的使用者清單或身分提供者設定。 |
| Proxy 管理員與管理員檢視者角色 | 這些角色可以讀取每筆追蹤。 |
| 團隊與團隊管理員 | 追蹤屬於發出請求的金鑰所屬團隊。團隊管理員可以讀取其團隊的追蹤。 |
| 團隊成員權限 | 當團隊授予 `/spend/logs` 時，成員可以讀取其團隊的追蹤，該權限與分享其支出記錄的權限相同。 |
| 虛擬金鑰 | 每筆追蹤都會記錄傳送它的金鑰、使用者與團隊，因此使用者無需額外設定即可看到自己的流量。 |

閘道上的變更也會沿用。將某人加入團隊或在 LiteLLM 中變更成員權限，會在該人下次開啟 Lens 或登入時套用到 Lens。Lens 中沒有需要對應變更的設定。

### 使用您的 LiteLLM 登入 {#log-in-with-litellm}

在 LiteLLM 儀表板側邊欄中選取 **Lens**，即可使用您目前的閘道工作階段開啟 Lens。在 Lens 位址本身，請在登入頁面選取 **Log in with LiteLLM**。閘道會為您登入，透過 SSO 進行（如果您使用 SSO），再將您帶回 Lens，並套用您的閘道權限。[在 Lens 登入頁面提供「使用 LiteLLM 登入」](./deployment/litellm.md#log-in-with-litellm)涵蓋 Lens 登入頁面的一項額外設定。

![Lens 登入頁面在 Admin token 選項上方顯示 Log in with LiteLLM 按鈕。](/img/lens/rbac/log-in-with-litellm.png)

團隊成員不需要為每個金鑰另外輸入 Lens 整合憑證。工作區篩選器會縮小您可以讀取的追蹤。選取另一個組織、團隊、專案或金鑰並不會授予存取權。

Lens 也可以在沒有閘道的情況下執行。獨立 Lens 只有一個管理員 token，且沒有依團隊區分的權限，因此當不同的人需要不同的存取權時，請連接閘道。

組織與專案選單需要已設定的實體與列出它們的權限。組織管理遵循 Gateway 的 Enterprise 授權。這些管理權限不會授予追蹤存取權。

## 瞭解階層 {#understand-the-hierarchy}

常見的流量分組方式：

```mermaid
flowchart TD
    Organization["組織"] --> Team["團隊"]
    Team --> Project["專案（選填）"]
    Project --> Key["閘道金鑰"]
    Team -. "沒有專案" .-> Key
    Key --> Traces["請求與追蹤"]
```

一個金鑰可以屬於某個團隊而不屬於專案。個人金鑰也可以沒有團隊。就組織篩選器而言，金鑰上明確設定的組織優先；否則 Lens 會使用該金鑰所屬團隊的組織。這些指派用來分組流量，但並不構成另一項權限授予。

## 誰可以讀取追蹤 {#who-can-read-traces}

Lens 使用 Gateway 現有的追蹤權限。此表中的任何項目都不是在 Lens 中設定：

| 讀者 | 可見的追蹤 |
| --- | --- |
| 代理管理員或管理員檢視者 | 全部追蹤。 |
| 團隊管理員 | 自己擁有的追蹤，加上其管理或有權檢視的團隊的追蹤。 |
| 其他使用者，包括團隊成員 | 自己擁有的追蹤，加上與其分享記錄的團隊的追蹤。 |
| 組織管理員或專案擁有者 | 與上述使用者／團隊規則相同。僅憑組織或專案擁有權，並不會授予全部相關追蹤。 |
| 沒有使用者身分的非管理員金鑰 | 無法讀取追蹤；請求會傳回 `403`。 |

當 **Settings > Background analysis** 下的 **Run analysis for** 為 **Company usage only** 時，Lens UI 與 Lens 服務的公開追蹤 API 會將非管理員讀者限制為只能讀取自己的追蹤。Proxy 管理員與管理員檢視者仍可讀取全部追蹤。LiteLLM 自身的追蹤 API 仍遵循閘道的團隊權限。當管理員在新工作區完成 **Set up models** 時，Lens 會選取 **Company usage only**。切換為 **Agent development only** 或 **Both experiences**，即可在 Lens 中還原獲准的團隊追蹤。請參閱[背景分析](./index.md#background-analysis)。

若要分享某個團隊的追蹤，請開啟 **Teams**，選取該團隊，再選取 **Member Permissions**。授予 `/spend/logs` 權限。團隊管理員不需要這項成員授權就能讀取該團隊的追蹤。API 與預設團隊設定請參閱[分享團隊的追蹤](./api.md#trace-access)。

專用的 Lens 追蹤金鑰會上傳遙測資料並檢查自己的傳送回條；它們不會讀取追蹤。請參閱[上傳追蹤](./api.md#upload)。

## 為團隊與金鑰啟用 Lens {#enable-lens-for-a-team-and-key}

### 設定團隊預設值 {#set-the-team-default}

開啟 **Teams**，選取您的團隊，再開啟其 **Lens** 分頁。將開關設為 **On**，即可為繼承團隊設定的金鑰啟用追蹤。**Default for team keys** 指的就是這項控制。

![團隊的 Lens 分頁顯示 On 開關與 Open Lens 按鈕。](/img/lens/rbac/team-lens-enabled.png)

### 檢查金鑰 {#check-the-key}

開啟 **Virtual Keys**，選取該金鑰，再開啟 **Lens**。**On** 會為該金鑰啟用追蹤。**Use team setting** 會移除自訂的金鑰覆寫並恢復繼承。

![金鑰的 Lens 分頁顯示追蹤為 On、自訂設定、Use team setting 與 Open Lens。](/img/lens/rbac/key-lens-enabled.png)

金鑰明確設定的 On 或 Off 優先於其團隊，除非該金鑰的擁有者已選擇退出，或 proxy 管理員已將其排除。若無使用者限制或金鑰覆寫，則適用團隊設定。若兩者都沒有設定值，在已設定 Lens 的情況下，收集預設為 On。啟用 Lens 後，請驗證追蹤是否送達。

## 管理使用者收集隱私 {#user-collection-privacy}

在具備 Lens 使用者隱私控制的閘道版本上，選擇退出或管理員排除會停止該使用者所有指派金鑰透過閘道進行的新收集，包括之後建立的金鑰。任一限制都優先於明確設為 **On** 的金鑰。當兩種限制都不適用時，順序為明確的金鑰設定、團隊預設值，然後是在已設定 Lens 的情況下為 **On**。

具備匯出時隱私快取的閘道，預設會記住每位使用者的收集設定 60 秒。每個 worker 會將 Lens 決策儲存在各自獨立的記憶體快取中，因此填滿快取時，已快取的 API 金鑰、使用者與團隊會保留在原處。若要變更此時間範圍，請以秒為單位設定 `general_settings.user_api_key_cache_ttl`。worker 在儲存變更時會清除已快取的設定，並在已設定快取失效時廣播更新。設定 `litellm_settings.enable_redis_auth_cache: true` 且已設定 Redis 連線時，worker 也會透過 Redis 共用已快取的決策。從 Redis 讀取決策的 worker，會從讀取當下起，在設定的時間範圍內保留一份本機副本。

錯過更新的 worker，在快取項目到期前，仍可能在選擇退出後繼續傳送遙測資料，或在選擇加入後繼續捨棄遙測資料。如果 Redis 因逐出失敗而仍保留舊決策，另一個 worker 可能在 Redis 將其逐出前複製它。在此情況下，舊決策可能持續將近兩個快取時間範圍，預設約為兩分鐘。在滾動升級期間，若較舊的 worker 儲存偏好設定時未清除共用項目，也可能發生這種情況。

Proxy 管理員可以在 **Admin Settings > UI Settings** 下開啟 **Allow users to opt out of Lens collection**。預設為關閉。開啟後，使用者可以開啟其帳戶選單，並開啟 **Opt out of Lens collection**。關閉自助服務會隱藏此開關，但會保留現有的選擇退出。

在 **Admin Settings > Lens Settings** 下，proxy 管理員可以輸入 **User ID** 並選擇 **Add exclusion**，或在已排除的使用者旁邊選擇 **Remove**。**Excluded by an admin** 會在帳戶選單中與使用者自己的偏好設定分開顯示。移除排除並不會清除使用者自己的選擇退出。

這些控制不會變更追蹤存取權，也不會隱藏或刪除現有的追蹤、記錄，或已儲存在 Lens 中的分析結果。它們不適用於直接傳送到 Lens 的遙測資料。

### 透過閘道路由收集器 {#route-a-collector-through-the-gateway}

將 [Lens 連接到 LiteLLM](./deployment/litellm.md)，然後設定收集器，將 OTLP 追蹤轉送到閘道的 `/v1/traces`，並將記錄轉送到 `/v1/logs`。在轉送每次匯出時，請在授權標頭中保留原始使用者的 LiteLLM 虛擬金鑰。請在 LiteLLM 中將每把金鑰指派給其實際使用者。如果收集器以共用金鑰取代使用者金鑰，閘道會改為套用該共用金鑰的政策。

請驗證測試使用者的追蹤與記錄是否送達 Lens。使用相同的收集器設定，將該使用者選擇退出或排除，在測試錯過的逐出時等待兩個快取時間範圍，然後使用其現有金鑰與新建立的金鑰傳送新的匯出。請檢查兩把金鑰的新遙測資料都沒有出現，且另一位使用者的匯出仍會送達。閘道會以成功回應確認已捨棄的 OTLP 匯出，因此僅憑收集器的回應狀態無法證明已送達。如果您要求所有遙測資料都套用此政策，請將傳往 Lens 的流量透過閘道路由，並移除或限制任何直接傳往 Lens 的擷取路徑。

## 在 Lens 中區分流量 {#segment-traffic-in-lens}

從金鑰的 Lens 分頁選取 **Open Lens**，即可在 Lens 中開啟 **Traces**。Lens 0.13.0 不會預先選取金鑰或團隊。若要篩選已載入的執行，請在 Traces 搜尋中輸入 `key:`、`team:` 或 `user:`。在 **Executive** 檢視中，proxy 管理員與管理員檢視者也可以在範圍下拉選單中選擇團隊或人員。下方選擇器為預覽。

![Lens 顯示組織、團隊、專案與金鑰選擇器，團隊選單已開啟並可搜尋。](/img/lens/rbac/hierarchy-selectors.png)

| 選取 | 檢查內容 |
| --- | --- |
| **Organization** | 來自指派給該組織的金鑰的流量，包括繼承的團隊指派。 |
| **Team** | 為該團隊記錄的流量。 |
| **Project** | 來自目前指派給該專案的金鑰的流量。 |
| **Key** | 以該特定金鑰記錄的流量。 |

例如，選取您的組織、選擇一個團隊，再選取一個專案，即可比較該應用程式的流量。選取一個金鑰，即可隔離單一整合或服務。選取 **All keys** 會保留上層篩選器。變更上層會清除其下層項目與任何已開啟的追蹤；選取金鑰會填入其上層項目。**No project** 表示該金鑰沒有專案指派。

選取的篩選器以 AND 組合，且維持在您授權的資料列範圍內。不相符的組合不會傳回任何結果。追蹤詳情、span、對話記錄、分頁、複製的追蹤查詢與分享連結都會保留該選取。追蹤 SQL 使用相同範圍；請參閱[使用 SQL 查詢追蹤](./api.md#query-traces)。

這些選擇器只篩選追蹤檢視與追蹤 SQL。它們不會自動篩選 Datasets 或 Evals，也不會授予對這些物件的存取權。

組織與專案篩選器使用目前的金鑰指派，而非歷史快照。符合超過 2,048 個金鑰的範圍需要更窄的團隊、專案或金鑰選取。組織篩選器也會在 2,048 個候選團隊處停止。Gateway 會傳回錯誤，而非靜默省略相符的金鑰。

若沒有出現任何追蹤，請檢查時間範圍、追蹤政策與連線，再依照[傳送您的第一筆追蹤](./first-trace.md)操作。
