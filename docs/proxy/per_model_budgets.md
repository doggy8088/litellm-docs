---
title: 依模型設定預算
description: 限制金鑰、內部使用者、團隊、團隊成員或客戶在個別模型上的花費，每個模型各有自己的上限與重設期間。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 依模型設定預算 {#per-model-budgets}

<SinceVersion v="1.55.8" />

<EnterpriseFeature feature="Per-model budgets" />

`model_max_budget` 會限制某個範圍在個別模型上的花費，且位於該範圍整體預算之下。每個項目會指定一個模型、一個 `*` 模式或一個模型存取群組，並給予金額上限與各自的重設期間。當某個模型的花費達到上限，LiteLLM 會以 `budget_exceeded` 拒絕該模型的後續請求，而該範圍的其他模型仍可繼續使用。

金鑰、內部使用者、團隊與舊版客戶都接受 `model_max_budget`。團隊上的 `team_member_model_max_budget` 會給該團隊的每位成員相同的依模型上限，而 `/team/member_update` 可針對單一成員覆寫。在金鑰上，[預算備援](./budget_fallbacks.md) 可把達到上限的請求改送至另一個模型，而非直接拒絕。

## 運作方式 {#how-it-works}

```mermaid
flowchart LR
  accTitle: 金鑰整體預算內的依模型上限
  accDescr: 一把金鑰每 30 天有 100 美元預算。其 model_max_budget 把一個模型限制為每 30 天 40 美元，把另一個模型限制為每天 10 美元，第三個模型則不設上限。第一個模型已花掉 40 美元，因此對它的請求會以 budget_exceeded 遭到拒絕。另外兩個模型的請求仍會獲得服務，直到各自的上限或金鑰的 100 美元用完為止。
  KEY["金鑰<br/>每 30 天 max_budget 100 美元"]
  KEY --> A["{{openai_large}}<br/>每 30 天上限 40 美元<br/>已花費 40 美元"]
  KEY --> B["{{anthropic}}<br/>每天上限 10 美元<br/>已花費 3 美元"]
  KEY --> C["{{openai_small}}<br/>無依模型上限"]
  A --> AX["已拒絕<br/>budget_exceeded"]
  B --> BOK["已提供服務"]
  C --> COK["持續提供服務，直到<br/>金鑰的 100 美元用完"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

每個範圍會為每個項目保留一個花費計數器，且每個計數器會依各自的期間重設。一次請求必須符合所有適用於它的依模型上限，包括來自其金鑰、金鑰擁有者、團隊、團隊成員與客戶的上限，同時也必須符合所有整體預算，因此最嚴格的那一個會勝出。受上限約束的模型花費仍會計入該範圍的整體預算。

## 適用時機 {#when-to-use-it}

當某個模型的成本遠高於其他模型，而您想限制它卻不想切斷其他模型時，就適合使用依模型預算。典型情況包括：每位工程師每月在 `{{anthropic_large}}` 上有 200 美元額度，而較便宜的模型保持開放；試用金鑰每天在高階模型上有幾美元額度；團隊在某個模型家族上的花費至多占其預算的固定比例，透過 `claude-opus*` 這類模式設定；或對存取群組中的每個模型共用一個上限。

有幾個相鄰問題不適合用它來解決。若要限制所有模型合計的花費，請依 [預算與花費上限](./budgets.md) 的說明設定整體預算。若要限制所有呼叫者合計在某組模型上的花費，請使用 [模型存取群組預算](./model_access_group_budgets.md)；若要限制某個部署或提供者，請使用 [預算路由](./provider_budget_routing.md)。若要限制輸送量而非金額，請使用依模型的 [速率限制](./rate_limits.md)；若要讓某個模型完全不對某位呼叫者開放，請使用 [模型存取](./model_access.md)。

## 支援範圍 {#supported-scopes}

| 範圍 | 是否支援 | 設定方式 |
| --- | --- | --- |
| 整個代理程式 | 否 | 沒有整個代理程式層級的依模型上限。[預算路由](./provider_budget_routing.md#model-budgets) 會針對所有呼叫者限制某個部署。 |
| 組織 | 否 | 組織端點接受 `model_max_budget`，但不會強制執行。請在組織的團隊或金鑰上設定。 |
| 團隊 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `model_max_budget`。每個項目一個計數器，由團隊上的每把金鑰共用。 |
| 團隊成員 | 是 | 在 `/team/new` 或 `/team/update` 上設定 `team_member_model_max_budget` 套用至每位成員，或在 `/team/member_update` 上設定 `model_max_budget` 套用至單一成員。 |
| 專案 | 否 | 不會在專案上強制執行。請在專案的金鑰或團隊上設定。 |
| 虛擬金鑰 | 是 | 在 `/key/generate` 或 `/key/update` 上設定 `model_max_budget`，或在金鑰透過 `budget_id` 參照、且本身未設定時，設定於 `/budget/new` 預算列上。 |
| 內部使用者 | 是 | 在 `/user/new` 或 `/user/update` 上設定 `model_max_budget`。適用於該使用者擁有的每把金鑰，包含團隊金鑰。 |
| 客戶 | 是 | 僅限舊版終端使用者，透過客戶預算列或預設客戶預算上的 `model_max_budget` 設定。客戶管理不支援此功能。 |
| 標籤 | 否 | 標籤端點接受 `model_max_budget`，但不會強制執行。 |
| 模型存取群組 | 否 | 群組本身沒有依模型上限。其他範圍上的項目可以指定存取群組，以限制其中每個模型。 |
| AI 工具 | 否 | - |
| 代理程式工作階段 | 否 | - |

## 使用方式 {#how-to-use-it}

### 項目格式 {#genericbudgetinfo}

`model_max_budget` 對應表中每個鍵會指定該項目限制的對象，每個值則設定上限。

| 欄位 | 類型 | 意義 |
| --- | --- | --- |
| `budget_limit` | float | 該範圍在一個期間內可於該項目的模型上花費的最高金額，以美元計。`max_budget` 會被接受為相同欄位。 |
| `time_period` | string | 每個期間的長度：秒（`30s`）、分鐘（`30m`）、小時（`30h`）、天（`30d`）、週（`1w`）或月（`1mo`）。`budget_duration` 會被接受為相同欄位。 |

```json
{
  "{{openai_large}}": {"budget_limit": 40, "time_period": "30d"},
  "claude-opus*": {"budget_limit": 10, "time_period": "1d"}
}
```

請務必同時設定這兩個欄位。金鑰、內部使用者與預算列會儲存缺少 `time_period` 的項目，但 LiteLLM 永遠不會強制執行它，而團隊端點會拒絕這類項目。

項目的名稱可以是 `model_list` 中的模型名稱、其中 `*` 可比對任意字元序列的模式，或 [模型存取群組](./model_access_groups.md) 的名稱。<SinceVersion v="1.109.0" /> 模式與存取群組項目適用於每個支援的範圍，而模式或群組涵蓋的每個模型都會從該項目的單一計數器扣款。

### LiteLLM 如何比對模型名稱 {#how-litellm-matches-model-names}

針對每個範圍，LiteLLM 會依下列順序，使用第一個符合所請求模型的項目：

1. 以模型命名的項目。除了傳送時的名稱之外，這也會比對去除提供者前綴後的名稱，因此 `{{anthropic_large}}` 的項目也涵蓋 `anthropic/{{anthropic_large}}`。對於在成本對應表中有定價的 Bedrock 模型，它也會比對 Bedrock 基礎模型與裸家族名稱，因此一個項目就能涵蓋跨區域的 `us.` 與 `eu.` 識別碼。`router_settings.model_group_alias` 名稱也會比對其所指向模型群組的項目。
2. 以服務該模型的模型存取群組命名的項目。
3. 最具體的相符模式，也就是字面字元最多的那一個。

已有專屬項目的模型，不會再向同時涵蓋它的模式或群組計費。請依 `model_list` 中的 `model_name` 值來命名項目。當您以多個名稱路由同一個模型時，裸家族名稱上的項目或某個模式可用一個計數器涵蓋全部名稱。

### 虛擬金鑰 {#virtual-key}

將 `model_max_budget` 傳給 `/key/generate`，或傳給 `/key/update` 以設定現有金鑰：

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "max_budget": 100,
    "budget_duration": "30d",
    "model_max_budget": {
      "{{openai_large}}": {"budget_limit": 40, "time_period": "30d"},
      "{{anthropic}}": {"budget_limit": 10, "time_period": "1d"}
    }
  }'
```

未設定自有 `model_max_budget` 的金鑰，會使用其透過 `budget_id` 參照的預算列上的設定。如此一來，`/budget/new` 的一列預算就能讓多把金鑰共用相同的依模型上限，而每把金鑰仍會依各自花費計入。

在管理介面中，前往 **Virtual Keys**，點選 **Create New Key**，開啟 **Optional Settings**，再開啟 **Per-Model Budgets**。若要變更現有金鑰，請開啟該金鑰的編輯頁面，並使用相同區段。選取 **Add Model Budget**，選擇模型、模式或存取群組，設定花費上限並選擇預算期間。上限可以小於 0.01 美元。沒有企業授權時，該區段為唯讀。

![金鑰表單上的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-empty.png)

![已填寫的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/key-per-model-budget-filled.png)

### 內部使用者 {#internal-user-model-specific}

<SinceVersion v="1.99.0" />

內部使用者上的依模型預算適用於該使用者擁有的每把金鑰，包含團隊金鑰，因此使用者無法透過建立另一把金鑰來繞過它。例如，無論持有多少把金鑰，都給每位工程師每月 200 美元的 `{{anthropic_large}}` 預算。請以 `/user/new` 或 `/user/update` 設定：

```bash
curl 'http://0.0.0.0:4000/user/new' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "user_id": "engineer-1",
    "model_max_budget": {"{{anthropic_large}}": {"budget_limit": 200, "time_period": "1mo"}}
  }'
```

使用者達到上限後，LiteLLM 會在他們的每把金鑰上拒絕該模型：

```json
{
  "error": {
    "message": "LiteLLM User: engineer-1, exceeded budget for model={{anthropic_large}}",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

使用者上限與金鑰上限會分別計數。在有自有依模型預算的金鑰上發出的請求會同時計入兩者，而 LiteLLM 會在任一者用完時拒絕它。非代理程式管理員的使用者無法變更自己的依模型預算。

在管理介面中，前往 **Internal Users**，選取該使用者，開啟 **Details**，再開啟 **Edit**，然後開啟 **Per-Model Budgets**。表單會顯示該使用者在目前期間內於每個模型上的花費。

![內部使用者上的依模型預算](https://raw.githubusercontent.com/yassin-berriai/litellm-pr-media/main/lit-5894/user-per-model-budget.png)

### 團隊 {#team}

<SinceVersion v="1.103.0" />

在 `/team/new` 或 `/team/update` 上設定 `model_max_budget`，可限制整個團隊在某個模型上的花費。團隊會為每個項目保留一個計數器，由團隊上的每把金鑰共用。團隊項目需要同時具備 `budget_limit` 與 `time_period`，且不能帶有 `tpm_limit` 或 `rpm_limit`，因此請改在金鑰上設定依模型速率限制。

```bash
curl 'http://0.0.0.0:4000/team/update' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "team_id": "team-research",
    "model_max_budget": {
      "claude-opus*": {"budget_limit": 500, "time_period": "1mo"}
    }
  }'
```

金鑰若有以所請求模型命名的自有項目，會改為在該項目上檢查與計費，而非使用同名的團隊項目。團隊的模式與存取群組項目仍會套用至該金鑰。團隊管理員可以調降團隊的依模型上限，而調高上限、變更其期間、移除項目，或新增一個優先於已設上限項目的項目，則需要代理程式管理員。

在管理介面中，開啟團隊，前往 **Settings**，點選 **Edit Settings**，並使用 **Per-Model Budgets**。團隊設定會顯示其在目前期間內於每個模型上的花費。

### 團隊成員 {#team-member}

<SinceVersion v="1.107.0" />

在 `/team/new` 或 `/team/update` 上設定 `team_member_model_max_budget`，可給團隊的每位成員相同的依模型上限。每位成員會各自計算自己的花費，因此某個模型每月 50 美元的上限，可讓每位成員在該模型上各花費最多 50 美元，而團隊自有的上限與預算仍會套用至總額。

```bash
curl 'http://0.0.0.0:4000/team/update' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "team_id": "team-research",
    "team_member_model_max_budget": {
      "{{anthropic_large}}": {"budget_limit": 50, "time_period": "1mo"}
    }
  }'
```

若要給某位成員不同的上限，請在 `/team/member_update` 上傳送 `model_max_budget`。該成員的上限接著會取代團隊預設值，而傳送空物件可讓該成員回到預設值。

```bash
curl 'http://0.0.0.0:4000/team/member_update' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "team_id": "team-research",
    "user_id": "engineer-1",
    "model_max_budget": {
      "{{anthropic_large}}": {"budget_limit": 150, "time_period": "1mo"}
    }
  }'
```

在管理介面中，請在團隊的 **Member Defaults** 索引標籤下使用 **Edit Defaults** 與 **Default Per-Model Budget** 設定預設值。若要設定單一成員，請開啟 **Members** 索引標籤，點選 **Edit member**，並使用 **Per-Model Budgets**。成員需要一把同時帶有其 `user_id` 與團隊 `team_id` 的金鑰。請參閱 [團隊成員](./team_member_budgets.md)。

### 客戶 {#customer}

<SinceVersion v="1.82.0" />

由舊版 `user` 欄位或客戶標頭識別的客戶，會從其預算列取得依模型上限。請先以 `/budget/new` 建立預算列，再以 `/customer/new` 或 `/customer/update` 上的 `budget_id` 連結它：

```bash
curl 'http://0.0.0.0:4000/budget/new' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "budget_id": "free-tier",
    "model_max_budget": {"{{openai_large}}": {"budget_limit": 1, "time_period": "1d"}}
  }'

curl 'http://0.0.0.0:4000/customer/new' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{"user_id": "customer-123", "budget_id": "free-tier"}'
```

沒有自有預算列的客戶會使用 [預設客戶預算](./default_budgets.md#customers)，因此該列上的 `model_max_budget` 會限制每位這類客戶。[客戶管理](./customers.md) 不支援依模型預算。

### 查看目前用量 {#view-current-usage}

`/key/info`、`/user/info` 與 `/team/info` 會在 `model_max_budget` 旁回傳 `model_max_budget_usage`。針對每個項目，它會回報該範圍在目前期間內的花費，讀取自強制執行時使用的同一個計數器。項目會依其設定的名稱作為鍵，因此模式或存取群組項目會回報其涵蓋所有模型的總額。

```bash
curl 'http://0.0.0.0:4000/key/info?key=sk-...' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "info": {
    "model_max_budget": {"{{openai_large}}": {"budget_limit": 0.0001, "time_period": "30d"}},
    "model_max_budget_usage": {
      "{{openai_large}}": {
        "current_spend": 0.0002,
        "budget_limit": 0.0001,
        "time_period": "30d",
        "budget_reset_at": "2030-11-14T09:30:12.418093+00:00"
      }
    }
  }
}
```

<SinceVersion v="1.107.0" /> `budget_reset_at` 是該項目目前期間結束、且 `current_spend` 回到 0 的時間，以 UTC 的 ISO 8601 時間戳記表示。超出上限的模型會在該時間再次接受請求，除非另一個預算仍會阻擋它。這與同一回應中頂層的 `budget_reset_at` 不同，後者屬於以 `budget_duration` 設定的整體預算。

期間會在該項目的第一個成功請求完成時開啟，即使是花費 0 美元的請求，例如快取命中，而且會從該時刻起持續 `time_period`，而非從行事曆邊界起算。同一期間內的後續請求不會移動 `budget_reset_at`。`1d` 期間會在開啟後 24 小時結束，而 `1mo` 期間會在下個月同一天同一時間結束（以 UTC 計），若該月較短，則在該月最後一天結束。在第一次請求之前，以及期間結束之後，`budget_reset_at` 為 `null`，直到下一個請求開啟新的期間為止。缺少或無效 `time_period` 的項目不會出現在 `model_max_budget_usage` 中。

團隊成員與客戶上限的強制執行方式相同，但資訊端點上沒有用量讀數。

### 測試預算 {#test-the-budget}

給金鑰一個非常小的上限，例如 `{"{{openai_large}}": {"budget_limit": 0.0000001, "time_period": "1d"}}`。第一次請求會成功，而下一次請求會在第一次請求的成本被記錄後遭到拒絕。

<Tabs>
<TabItem label="Successful call" value="allowed">

```bash
curl 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer <sk-generated-key>' \
  --data '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "testing request"}]
  }'
```

</TabItem>
<TabItem label="Rejected call" value="not-allowed">

再次傳送相同請求。LiteLLM 會拒絕它，因為金鑰已超出其 `{{openai_large}}` 上限：

```json
{
  "error": {
    "message": "LiteLLM Virtual Key: 9769f3f6768a199f76cc29xxxx, key_alias: None, exceeded budget for model={{openai_large}}",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```

</TabItem>
</Tabs>

狀態碼會遵循 `litellm_settings.budget_exceeded_status_code`，如 [變更狀態碼](./budget_exceeded_errors.md#change-the-status-code) 所述。

### 改為重新路由 {#reroute}

預設情況下，用完的依模型上限會拒絕請求。有兩個範圍可改為將它送往另一個模型。在金鑰上，`budget_fallbacks` 會列出當金鑰自有上限在所請求模型上用完時要嘗試的模型鏈。請參閱 [預算備援](./budget_fallbacks.md)。當團隊成員的上限用完時，LiteLLM 會依路由器的 `fallbacks` 逐一嘗試該模型，先看金鑰或團隊的 `router_settings`，再看代理程式的設定，並將請求改寫為成員仍負擔得起且獲准呼叫的第一個備援模型。設定 `disable_fallbacks` 的請求、多部分上傳，或參照提供者檔案或批次的請求，則會改為遭到拒絕。內部使用者、團隊與客戶的上限一律拒絕。

## 限制 {#limits}

每個項目的期間都是獨立的，不會遵循範圍的 `budget_duration` 或預算重設工作，因此重設範圍的整體花費不會動到其依模型計數器。變更項目的 `time_period` 會讓該項目改用全新的計數器。

LiteLLM 會在呼叫提供者之前，將已記錄的花費與上限比較，並在收到回應後記錄成本，且不會先行保留。因此，跨越上限的請求會完成，而並行請求可能會超出上限。

當代理程式有 Redis 時，計數器會存放在 Redis 中。<SinceVersion v="1.109.0" /> 沒有 Redis 時，各執行個體會透過資料庫共用金鑰、內部使用者、團隊與團隊成員的期間，因此未處理開啟期間請求的執行個體，會在該期間的花費寫入資料庫之前，將 `budget_reset_at` 讀為 `null`，通常在使用預設 `proxy_batch_write_at` 為 10 秒的情況下約為 20 秒內，若 `proxy_batch_write_at` 較大或 [讀取複本](./db_read_replica.md) 落後，則會更久。客戶期間絕不會以這種方式共用，因此沒有 Redis 時，每個執行個體會各自強制執行客戶上限的複本。

定價為 0 美元的模型請求會跳過預算檢查。當路由器在提供者錯誤後備援至另一個模型時，它只會針對備援模型重新檢查團隊成員的依模型上限，不會檢查金鑰、使用者或團隊上限，並將花費計入提供服務的模型群組。請參閱 [在備援上強制執行預算](./reliability.md#enforce-budget-on-fallbacks)。

`/user/new` 也會把 `model_max_budget` 複製到它建立的金鑰上，除非 `auto_create_key` 為 `false`。該金鑰在您之後以 `/user/update` 變更使用者上限時仍會保留其複本，因此也請在金鑰上更新或清除它。

金鑰上的項目也可以帶有 `tpm_limit` 與 `rpm_limit`。當金鑰的中繼資料未設定 `model_tpm_limit` 或 `model_rpm_limit` 時，LiteLLM 會將它們用作該模型的速率限制。請參閱 [速率限制](./rate_limits.md)。

## 相關內容 {#related}

依模型預算與 [預算與花費上限](./budgets.md) 中的其他限制並列，可透過 [預算備援](./budget_fallbacks.md) 重新路由，且不同於 [模型存取群組預算](./model_access_group_budgets.md) 與 [預算路由](./provider_budget_routing.md)，後兩者會針對每位呼叫者限制某個模型。
