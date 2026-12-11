---
title: 速率限制
description: 在 LiteLLM 金鑰、使用者、團隊、代理程式與客戶上，整體或依模型限制每分鐘請求數與 token 數及並行請求數，並跨執行個體生效。
---

# 速率限制 {#rate-limits}

{/* keep-version-note */}

速率限制用來限制呼叫者透過 proxy 傳送流量的速度，單位包括每分鐘請求數（RPM）、每分鐘 token 數（TPM）以及同時進行中的請求數。proxy 管理員可以設定其中任一項，其他角色則可在[其權限](./access_control.md)允許的範圍內設定。若要改以美元限制支出，請參閱[預算](./budgets.md)。

標籤、MCP 伺服器與部署各有自己的限制，分別見[標籤速率限制](./tag_budgets.md#setting-tag-rate-limits)、[MCP 伺服器速率限制](../mcp_control.md#rate-limiting-per-mcp-server)與[部署速率限制](./load_balancing.md#enforce-model-rate-limits)。[速率限制層級](./rate_limit_tiers.md)讓許多金鑰共用同一個預算的限制，[動態速率限制](./dynamic_rate_limit.md)依優先順序分享模型的容量，[ITPM 與 OTPM 限制](./io_token_rate_limits.md)則分別限制輸入與輸出 token。

## 設定速率限制 {#set-rate-limits}

適用於某個請求的每一項限制都會各自檢查，第一個已達上限的限制就會拒絕該請求。每項限制以 60 秒為一個計算窗口，`LITELLM_RATE_LIMIT_WINDOW_SIZE` 可設定不同的窗口長度（秒）。

限制器從不檢查呼叫者的角色，只看呼叫者身分所帶的限制。master key 本身不帶金鑰、使用者、團隊或組織限制。JWT 若未對應到虛擬金鑰，就不帶金鑰限制；proxy 管理員的 JWT 也會捨棄該管理員的使用者限制。若未設定 `master_key`，proxy 不會查詢虛擬金鑰，因此其金鑰、使用者與團隊限制都不適用。請用已設定限制的虛擬金鑰來測試限制。

金鑰的限制在 `/key/generate` 與 `/key/update` 設定，內部使用者在 `/user/new` 與 `/user/update`，團隊在 `/team/new` 與 `/team/update`，團隊成員在 `/team/member_update`，組織在 `/organization/new` 與 `/organization/update`，代理程式在 `POST /v1/agents` 與 `PATCH /v1/agents/{agent_id}`。專案只有依模型的限制，在 `/project/new` 與 `/project/update` 設定。客戶限制放在客戶的預算上，見[客戶管理](./customers.md)；[舊版終端使用者](./legacy_end_users.md#setting-customer-budgets)則從 `/budget/new` 的一列取得 `tpm_limit` 與 `rpm_limit`。

| 欄位 | 設定位置 | 作用 |
| --- | --- | --- |
| `rpm_limit` | 金鑰、內部使用者、團隊、組織（Enterprise）、代理程式、客戶 | 每個窗口的請求數 |
| `tpm_limit` | 金鑰、內部使用者、團隊、組織（Enterprise）、代理程式、客戶 | 每個窗口的 token 數，依 [`token_rate_limit_type`](#tpm-rate-limit-type) 的規定計算 |
| `max_parallel_requests` | 金鑰 | 同時進行中的請求數。使用者、組織、專案、客戶與標籤接受此欄位，但從不強制執行 |
| `model_rpm_limit`、`model_tpm_limit` | 金鑰、團隊、組織（Enterprise）、專案（Enterprise）、客戶 | 每個模型的 RPM 與 TPM，以模型名稱對應限制的對照表表示。請參閱[依模型的速率限制](#add-model-specific-limits-to-keys) |
| `team_member_rpm_limit`、`team_member_tpm_limit` | 團隊 | 團隊每位成員的預設 RPM 與 TPM。`/team/member_update` 上的 `rpm_limit` 與 `tpm_limit` 可為單一成員設定 |
| `session_rpm_limit`、`session_tpm_limit` | 代理程式 | 代理程式每個工作階段的 RPM 與 TPM。請參閱[代理程式速率限制](#agent-rate-limits) |
| `default_estimated_output_tokens`、`default_estimated_output_tokens_per_model` | 金鑰、團隊，僅限 proxy 管理員 | 為沒有 `max_tokens` 的請求保留的輸出 token。請參閱[預估輸出 token](#estimated-output-tokens-requests-without-max_tokens) |
| `token_rate_limit_type` | `general_settings` | TPM 計算 `input`、`output` 或 `total` token |
| `disable_fallbacks_on_per_model_rate_limits` | `general_settings` | 讓依模型的限制回傳 429，而不是嘗試備援。請參閱[依模型的速率限制與備援](#per-model-rate-limits-and-fallbacks) |
| `fail_closed_rate_limit_enforcement` | `general_settings` | Redis 無法驗證計數器時，以 503 拒絕請求。請參閱[硬性速率限制強制執行](#hard-rate-limit-enforcement-fail-closed) |

使用者的限制計算該使用者擁有的每一把金鑰，包括團隊金鑰。團隊或組織的限制由其所有金鑰共用。`/user/new` 也會把收到的限制寫到它建立的金鑰上，這是使用者的 `max_parallel_requests`、`model_rpm_limit` 與 `model_tpm_limit` 唯一生效的地方。

這把金鑰允許每分鐘 60 個請求與 100,000 個 token、某個模型每分鐘 10 個請求，且最多 5 個同時進行中的請求。

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"rpm_limit": 60, "tpm_limit": 100000, "max_parallel_requests": 5, "model_rpm_limit": {"{{openai_large}}": 10}}'
```

超過限制的請求會收到 HTTP 429 與 `retry-after` 標頭，[這是哪一種 429？](./error_reference.md#which-429-is-this)說明了錯誤內容，其中會指名該限制。成功的回應會為每一項適用的限制帶上 `x-ratelimit-<scope>-remaining-requests`、`x-ratelimit-<scope>-remaining-tokens` 以及對應的 `x-ratelimit-<scope>-limit-*` 標頭，例如 `x-ratelimit-api_key-remaining-requests` 或 `x-ratelimit-model_per_key-remaining-tokens`。

### TPM 速率限制類型 {#tpm-rate-limit-type}

TPM 限制計算輸入加輸出 token。將 `general_settings.token_rate_limit_type` 設為 `input` 或 `output`，即可只計算其中一邊。`total` 是預設值，其他任何值也都以 `total` 計算。此設定適用於每一個 `tpm_limit` 與 `model_tpm_limit`。快取讀取的輸入 token 不計入，但團隊的 `model_tpm_limit` 例外：其 `model_tpm_limit_counts_cached_tokens` 對照表中設為 `true` 的模型會計入。

### 預估輸出 token（沒有 `max_tokens` 的請求） {#estimated-output-tokens-requests-without-max_tokens}

<SinceVersion v="1.98.0" />

LiteLLM 強制執行 TPM 限制的方式，是在呼叫前先保留請求的預估 token，呼叫後再以實際用量取代保留量。沒有 `max_tokens` 或 `max_completion_tokens` 的請求未宣告輸出大小，因此 LiteLLM 會保留其輸入預估量加上輸出預估量；輸出預估量取輸入預估量與 1,024 個 token（4,096 的四分之一）兩者中較大者，對每一把金鑰、團隊與模型都一樣。當模型輸出的量超過這個數字，同時進行的請求會以過小的保留量被放行，結束後便超出限制。當模型輸出的量遠小於這個數字，保留量又會擋下限制本可服務的請求。

`default_estimated_output_tokens` 宣告您的模型實際輸出的量，`default_estimated_output_tokens_per_model` 則依模型名稱宣告。proxy 管理員透過管理端點，或 Admin UI 中的金鑰與團隊設定頁面，在金鑰或團隊上設定它們。其他呼叫者會收到 403。保留量的輸出部分依序取：請求的 `max_tokens` 或 `max_completion_tokens`（若有）、金鑰的依模型值、金鑰的值、團隊的依模型值、團隊的值，最後是內建預估量。值必須是正整數，端點會以指名該欄位的 422 拒絕其他任何值。直接寫入 `metadata` 的格式錯誤值會被略過並記錄警告，改用順序中的下一個值。Embedding 請求不保留輸出 token。

請依模型實際輸出量的 p95 來設定此值，而不是其最大輸出量。值太大會限制本可服務的流量。當它加上輸入預估量後高於該請求所計入的最小 TPM 限制，每個這類請求都會被拒絕，proxy 會以 debug 等級記錄保留量與限制。值低於模型實際輸出量時，同時進行的請求會超出限制。由於它取代了內建預估量，只有當它同時也低於該預估量時，才會比不宣告更糟。

當適用於沒有輸出上限之請求的最小 TPM 限制低於 4,096 時，proxy 也會在請求中寫入該限制四分之一的 `max_tokens`。`NO_MAX_TOKENS_TPM_RESERVATION_FRACTION` 可改變此處與內建預估量中的四分之一比例。宣告值高於該上限時會提高上限，低於上限時則被忽略，因此宣告永遠不會截斷回應。

## 依模型的速率限制 {#add-model-specific-limits-to-keys}

`model_rpm_limit` 與 `model_tpm_limit` 把用戶端傳送的每個模型名稱（`model_list` 中的 `model_name`）對應到其限制。金鑰、團隊、組織與專案將它們存在 `metadata` 中，因此 `metadata.model_rpm_limit` 與 `metadata.model_tpm_limit` 也有效。團隊、組織、專案或客戶上的依模型限制，由其全部流量共用。

對金鑰而言，LiteLLM 會分別為 RPM 與 TPM 各挑選一張對照表。它先取金鑰自己的 `model_rpm_limit` 或 `model_tpm_limit`（若已設定），否則取金鑰 `model_max_budget` 中的 `rpm_limit` 或 `tpm_limit` 條目，再來是團隊的依模型對照表，最後是部署 `litellm_params` 中的 `default_api_key_rpm_limit` 或 `default_api_key_tpm_limit`。它只在那張對照表中查詢模型，因此對照表未列出的模型沒有依金鑰的限制，即使後面的來源有設定也一樣。金鑰自己對某個模型的限制，也會在該金鑰的請求上取代團隊對該模型的共用限制。

在 Admin UI 中，相同的限制是金鑰建立與編輯表單上的 **Per-Model Rate Limits** 欄位。較舊的 `x-litellm-key-remaining-requests-<model>` 與 `x-litellm-key-remaining-tokens-<model>` 標頭，只來自 `LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` 所選用的舊版限制器。

### 依模型的速率限制與備援 {#per-model-rate-limits-and-fallbacks}

當請求超過依模型的限制，且 `router_settings.fallbacks` 為該模型列了備援，LiteLLM 會在備援上重試該請求，並以呼叫者自己對該模型的依模型限制來判斷是否放行。<SinceVersion v="1.111.0" /> 用戶端會從備援收到 200，[備援標頭](./response_headers.md#retry-fallback-headers)會指名把它送到備援的限制。非依模型的限制，例如金鑰或客戶的 `tpm_limit`，也會拒絕備援，因此用戶端仍會收到 429。

`general_settings.disable_fallbacks_on_per_model_rate_limits: true` 讓依模型的限制成為硬性上限，直接回傳 429 而不嘗試備援，且不改變其他速率限制。<SinceVersion v="1.108.0" />

## 代理程式速率限制 {#agent-rate-limits}

透過 [Agent Gateway](../a2a.md) 註冊的代理程式可設定 `tpm_limit` 與 `rpm_limit`，限制其全部工作階段的總量；以及 `session_tpm_limit` 與 `session_rpm_limit`，限制每個工作階段。它們計算透過閘道呼叫該代理程式的呼叫、使用屬於該代理程式之金鑰的呼叫，以及在 `metadata.agent_id` 中指名它的呼叫。工作階段是 proxy 為請求解析出的工作階段 ID，見[請求標頭](./request_headers.md#litellm-headers)的說明。沒有工作階段 ID 的請求只受代理程式整體限制，除非 `general_settings.missing_session_id: generate` 為它產生一個新的專屬工作階段。若要限制單一工作階段的呼叫或支出，請參閱[代理程式工作階段預算](../a2a_iteration_budgets.md)。

## 影片生成的速率限制 {#rate-limits-for-video-generation}

`/v1/videos` 路由上的每次呼叫都計為一個請求，計入每一項適用的 `rpm_limit`，包括狀態檢查與內容下載，並回報 0 個 token，因此不消耗 `tpm_limit`；不過已被其他流量填滿的 `tpm_limit` 仍會拒絕它。每隔幾秒輪詢狀態的用戶端，傳送的請求遠多於它建立的影片，因此請依輪詢速率來設定 `rpm_limit`。

## 多執行個體速率限制 {#multi-instance-rate-limiting}

在多個 worker 或 proxy 執行個體之間，RPM、TPM 與 `max_parallel_requests` 計數器存放在 Redis 中，每個請求在被放行前都會先在 Redis 中遞增它們，因此每個 worker 都強制執行相同的限制。LiteLLM 依序使用 `general_settings.coordination_redis`、`litellm_settings.cache` 的 Redis，以及在啟動時有回應的 `REDIS_*` 環境變數所指的 Redis。沒有 Redis 時，每個 worker 各自計數，因此一項限制在每個 worker 上都可放行至其上限值。

### 硬性速率限制強制執行（fail closed） {#hard-rate-limit-enforcement-fail-closed}

<SinceVersion v="1.105.0" />

Redis 無法連線時，每個 worker 會退回使用自己的計數器並繼續服務，因此 `rpm_limit: 2` 的金鑰在 Redis 恢復前，在每個 worker 上最多可取得 2 個請求。`fail_closed_rate_limit_enforcement: true` 改以 503 拒絕這些請求，用戶端與負載平衡器可將它與 429 區分。未帶速率限制的請求不受影響，請求之後的記帳仍是盡力而為，因此已放行的請求事後永遠不會失敗。沒有 Redis 時，此設定沒有效果，proxy 會在啟動時記錄警告；`LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` 所選用的舊版限制器也會忽略它。
