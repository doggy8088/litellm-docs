---
title: 每個模型的預算
description: 限制金鑰、使用者、團隊、團隊成員、客戶、組織、專案或標籤在個別模型上的花費，每個模型有自己的上限與重設視窗。
---

# 每個模型的預算 {#per-model-budgets}

<SinceVersion v="1.55.8" />

<EnterpriseFeature feature="每個模型的預算" />

`model_max_budget` 在某個範圍的整體預算之下，限制該範圍在個別模型上的花費。每個項目指名一個模型、一個 `*` 模式或一個模型存取群組，並給它一個以美元計的上限與自己的重設視窗。

## 運作方式 {#how-it-works}

每個範圍為每個項目保留一個花費計數器。視窗在該項目上第一個成功的請求完成時開啟，即使該請求成本為 $0 也一樣，並從該時刻起持續 `time_period`，因此行事曆邊界、[重設工作](./budget_reset_and_tz.md#reset-job)與該範圍自己的 `budget_duration` 都不會影響它。`1mo` 視窗在下個月的同一天同一 UTC 時間結束，若下個月較短，則在該月最後一天結束。在 LiteLLM 呼叫提供者之前，它會對照涵蓋該請求的每個每模型上限檢查已記錄的花費，範圍包括金鑰、其擁有者、團隊、團隊成員、客戶、組織、專案與標籤，一旦任何一個達到上限，就以 [`budget_exceeded` 錯誤](./budget_exceeded_errors.md)拒絕請求。該範圍的其他模型繼續可用，而在受限模型上的花費仍計入每個整體預算。

`/key/info`、`/user/info` 與 `/team/info` 會回傳 `model_max_budget_usage`，其中每個項目的 `current_spend` 來自強制執行所讀取的同一個計數器，`budget_reset_at` <SinceVersion v="1.107.0" /> 則是目前視窗結束的 UTC 時間。沒有視窗開啟時 `budget_reset_at` 為 `null`，`time_period` 缺失或無效的項目會被略去。若要測試金鑰的上限，請使用一支對該模型沒有[預算備援](./budget_fallbacks.md)的金鑰，以它在受限模型上發送請求，並從 `/key/info` 讀取 `info.model_max_budget_usage`，如[設定您的第一個預算](./budgets.md#set-your-first-budget)所示。一旦項目的 `current_spend` 達到其 `budget_limit`，下一個在該模型上的請求就會收到 `budget_exceeded` 錯誤，而金鑰的其他模型繼續可用。若設定了備援，該請求會改送到備援模型。

### 項目格式 {#genericbudgetinfo}

| 欄位 | 意義 |
| --- | --- |
| `budget_limit` | 該範圍在一個視窗內可在該項目的模型上花費的美元金額。`max_budget` 被接受為同一個欄位 |
| `time_period` | 視窗長度，例如 `30s`、`30m`、`1h`、`1d`、`1w` 或 `1mo`。`budget_duration` 被接受為同一個欄位。沒有此欄位的項目會被儲存但永不強制執行，團隊端點會拒絕它 |
| `tpm_limit`、`rpm_limit` | 僅限金鑰。當金鑰未設定 `model_tpm_limit` 或 `model_rpm_limit` 時，作為該模型的[速率限制](./rate_limits.md)。團隊端點會拒絕它們 |

### LiteLLM 如何比對模型名稱 {#how-litellm-matches-model-names}

對每個範圍，LiteLLM 使用第一個與所請求模型相符的項目。以該模型命名的項目優先，其次是以服務它的[模型存取群組](./model_access_groups.md)命名的項目，再其次是最具體的 `*` 模式，也就是字面字元最多的那個。模型也會與其去除提供者前綴後名稱的項目相符，因此 `{{anthropic_large}}` 的項目涵蓋 `anthropic/{{anthropic_large}}`。對於成本對照表中定價的 Bedrock 模型，它也會與 Bedrock 基礎模型及裸家族名稱相符，因此一個項目涵蓋 `us.` 與 `eu.` 跨區域 id，而 `router_settings.model_group_alias` 名稱會與它所指向群組的項目相符。

模式或存取群組項目涵蓋的每個模型，都從該項目的同一個計數器扣款 <SinceVersion v="1.109.0" />，而有自己項目的模型只計入該項目。請以 `model_list` 中的 `model_name` 值為項目命名。

## 支援的範圍 {#supported-scopes}

| 範圍 | 設定 `model_max_budget` 的位置 |
| --- | --- |
| 虛擬金鑰 | `/key/generate` 或 `/key/update`，或當金鑰自己未設定時，其 `budget_id` 指向的列 |
| 內部使用者 <SinceVersion v="1.99.0" /> | `/user/new`、`/user/update` 或 `/user/bulk_update`（在 `/user/update` 與 `/user/bulk_update` 上執行 enterprise 授權檢查 <SinceVersion v="1.114.0" />） |
| 團隊 <SinceVersion v="1.103.0" /> | `/team/new` 或 `/team/update`。每個項目一個計數器，涵蓋整個團隊 |
| 團隊成員 <SinceVersion v="1.107.0" /> | `/team/new` 或 `/team/update` 上的 `team_member_model_max_budget`（適用每位成員），或 `/team/member_update` 上的 `model_max_budget`（適用單一成員），其中 `{}` 會讓他們回到團隊預設 |
| 客戶 <SinceVersion v="1.82.0" /> | 客戶的[預算列](./shared_budgets.md)或[預設客戶預算](./default_budgets.md)，或在持有 enterprise 授權時於 `/customer/new` 設定 `model_max_budget` <SinceVersion v="1.114.0" />。[Customer Management](./customers.md) 預算不接受它 |
| 組織、專案、標籤 <SinceVersion v="1.114.0-rc.1" /> | `/organization/new`、`/organization/update`、`/project/new`、`/project/update`、`/tag/new` 或 `/tag/update`，或它們指向的預算列 |

模型存取群組、代理程式工作階段與整個 proxy 沒有自己的每模型上限，不過其他範圍上的項目可以指名一個模型存取群組。[預算路由](./provider_budget_routing.md)為每個呼叫者限制一個部署。金鑰、內部使用者、團隊與團隊成員的 Admin UI 編輯表單都有 **Per-Model Budgets** 區段。

### 虛擬金鑰 {#add-model-specific-budgets-to-keys}

這支金鑰每月總共取得 $100，其中在 `{{openai_large}}` 上每個 30 天視窗最多 $40，在符合 `claude-opus*` 的模型上每天 $10。在 Admin UI 中，金鑰表單在 **Optional Settings**、**Budget Settings**、**Advanced Budget Settings** 下有 **Per-Model Budgets**。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "max_budget": 100,
    "budget_duration": "30d",
    "model_max_budget": {
      "{{openai_large}}": {"budget_limit": 40, "time_period": "30d"},
      "claude-opus*": {"budget_limit": 10, "time_period": "1d"}
    }
  }'
```

金鑰自己以所請求模型命名的項目，會取代團隊同名的項目，該團隊項目之後既不限制也不計入該金鑰的請求，而團隊的模式與存取群組項目仍適用。[預算備援](./budget_fallbacks.md)可以把金鑰上限已用完的請求改送到另一個模型，而不是拒絕它。

### 內部使用者 {#internal-user-model-specific}

使用者的每模型預算適用於使用者擁有的每支金鑰，包括團隊金鑰，因此使用者無法以另一支金鑰繞過它。在有自己每模型預算的金鑰上發出的請求，會同時計入兩個上限。非 proxy 管理員的使用者不能變更自己的 `model_max_budget`。`/user/new` 也會把 `model_max_budget` 複製到它建立的金鑰上，除非 `auto_create_key` 為 `false`，而該金鑰在您之後變更使用者的上限時會保留其副本。

## 限制 {#limits}

LiteLLM 檢查已記錄的花費，並在回應後加上請求的成本，不事先預留，因此跨越上限的請求會完成，並行請求可能超出上限。

沒有 Redis 時，執行個體透過資料庫共用每個視窗的花費 <SinceVersion v="1.109.0" />，因此另一個執行個體會在下一次批次寫入後看到新花費，以預設 `proxy_batch_write_at` 10 秒而言，通常在約 20 秒內。客戶視窗從不以這種方式共用，因此沒有 Redis 時，每個執行個體強制執行自己的一份客戶上限。

當團隊成員在所請求模型上的上限已用完時，LiteLLM 會嘗試該模型的路由器 `fallbacks`，並把請求改寫到成員仍負擔得起的第一個備援，除非請求設定了 `disable_fallbacks`。
