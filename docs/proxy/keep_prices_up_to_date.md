---
title: 讓模型價格保持最新
description: 讓 LiteLLM 模型價格保持最新的建議設定，包含排程成本對照表重新載入、變更摘要、驗證方式，以及對照表尚無價格時的覆寫做法。
keywords: [最新價格, 模型價格, 重新載入價格資料, 模型成本對照表, 定價更新, 同步 github 模型, 自動同步新模型, day-0 模型, 自訂模型成本對照表, 氣隙, LITELLM_MODEL_COST_MAP_URL]
---

# 讓模型價格保持最新 {#keep-model-prices-up-to-date}

{/* keep-version-note */}

LiteLLM 以其[模型成本對照表](./model_cost_map)為每個請求計價，該對照表在 GitHub 上維護，每當提供者推出模型或變更費率時就會更新。proxy 只知道它最後載入的那份副本，因此長時間執行的 proxy 若不重新載入，就會以舊價格計費。本頁是建議的設定，並指向深入說明每個環節的頁面。

## 建議的設定 {#the-recommended-setup}

讓成本對照表來源維持預設值、排程定期重新載入、訂閱您所執行模型的變更摘要，並以逐部署覆寫來修正個別價格，而不是 fork 對照表。大多數部署不需要其他設定。

預設來源在啟動時就已提供最新價格：每個 LiteLLM 程序在啟動時會從 BerriAI/litellm 的 `main` 分支擷取 `model_prices_and_context_window.json`，只有在該擷取失敗或驗證失敗時，才使用隨已安裝套件附帶的副本。因此，取得新價格不需要升級 LiteLLM。預設做法不會做的事，是重新整理正在執行的 proxy，所以請排程一次：

```bash
curl -X POST "http://localhost:4000/schedule/model_cost_map_reload?hours=6" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

排程儲存在 proxy 資料庫中，因此能在重新啟動後保留，並套用到每個複本。六小時是合理的間隔；更短的間隔每次重新載入也只花一個小型 HTTP 請求。若要立即拉取變更，例如在提供者公告之後，請呼叫 `POST /reload/model_cost_map`，或使用 Admin UI 中 **Models + Endpoints** 下的 **Price Data Reload** 分頁，管理員也可以在該處設定或取消排程。同一次重新載入也會帶入 proxy 啟動後發佈模型的內容視窗與能力，因此 day-0 模型無需重新啟動即可使用。

重新載入失敗時，已載入的對照表會保持不變，並在下一個間隔重試，因此 GitHub 中斷不會讓正在執行的 proxy 退回較舊的價格。只有啟動時的擷取會備援到隨附副本。

### 重新載入端點 {#reload-endpoints}

這些端點全都需要管理員角色或 master key。`POST` 與 `DELETE` 端點還需要已連線的 proxy 資料庫，沒有資料庫時會回傳 HTTP `500`；沒有資料庫的 proxy 只有在重新啟動時才會取得新對照表。兩個 `GET` 端點不需要資料庫即可運作。

| 端點 | 方法 | 說明 |
|----------|--------|-------------|
| `/reload/model_cost_map` | POST | 立即重新載入 |
| `/schedule/model_cost_map_reload?hours={hours}` | POST | 排程定期重新載入 |
| `/schedule/model_cost_map_reload` | DELETE | 取消排程 |
| `/schedule/model_cost_map_reload/status` | GET | 是否已設定排程，以及上次執行時間 |
| `/model/cost_map/source` | GET | 已載入對照表的來源與修訂版 |

兩個環境變數適用於啟動擷取與每次重新載入。`LITELLM_MODEL_COST_MAP_URL` 變更 proxy 擷取的檔案，`LITELLM_LOCAL_MODEL_COST_MAP=True` 則停用遠端擷取，永遠使用隨附副本。兩者都在[當對照表沒有您需要的價格時](#when-the-map-does-not-have-the-price-you-need)一節中說明。

## 查看 proxy 正在使用哪些價格 {#check-which-prices-a-proxy-is-running}

`GET /model/cost_map/source` 會回報已載入對照表的來源、載入時間，以及該檔案的修訂版：

```bash
curl -s http://localhost:4000/model/cost_map/source \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "source": "remote",
  "url": "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json",
  "is_env_forced": false,
  "fallback_reason": null,
  "loaded_at": "2026-12-17T02:49:04.839070+00:00",
  "source_revision": "cb22c37d65d65a746182c1d134b9ba839525e75d",
  "etag": "W/\"a503143305cc2696996c88dbbd3fbfad726249765682b966ef3b41b8a6b62f65\"",
  "model_count": 7586
}
```

請針對 `source` 不是 `remote`，或 `fallback_reason` 已設定的情況發出警示：兩者都表示 proxy 是以隨附副本啟動，其價格與已安裝版本的年代一樣舊。透過您的負載平衡器呼叫該端點數次，確認每個複本都回報相同的 `source_revision`。`GET /schedule/model_cost_map_reload/status` 顯示是否已設定排程以及上次執行時間，Admin UI 也在 **Models + Endpoints** 下的 **Price Data Reload** 分頁顯示相同的值。若要讀取 LiteLLM 為某個部署保存的價格，請呼叫 `GET /model/info`，查看其 `model_info` 中的 `input_cost_per_token` 與 `output_cost_per_token`。

### 將已載入的修訂版與 `main` 比較 {#compare-the-loaded-revision-with-main}

`source_revision` 是 proxy 所解析位元組的 git blob id，也就是在 litellm checkout 中 `git rev-parse <commit>:model_prices_and_context_window.json` 印出的同一個 id。它也會由 `POST /reload/model_cost_map` 與 `GET /schedule/model_cost_map_reload/status` 回傳。兩個回報相同值的 proxy 提供位元組完全相同的對照表，不論各自從哪個 URL 擷取。

若要將 proxy 與 `main` 比對，請執行 `git rev-parse origin/main:model_prices_and_context_window.json`；相符表示 proxy 使用的是目前的檔案。沒有 checkout 時，`gh api 'repos/BerriAI/litellm/contents/model_prices_and_context_window.json?ref=main' --jq .sha` 會印出 `main` 目前提供的 id。若要查看 `main` 是何時推出 proxy 所在修訂版，請執行 `git log --first-parent --find-object=<source_revision> --format='%h %cs %s' origin/main -- model_prices_and_context_window.json`。較舊的那一行是推出它的合併，較新的那一行（若有）是取代它的合併。`--first-parent` 很重要，因為大多數修訂版是透過來自 `litellm_internal_staging` 的合併進入 `main`，一般的 `git log` 會將其排除。

`etag` 是 GitHub 為該次擷取提供的值。當對照表來自隨附副本時它為 `null`，此時 `source_revision` 是隨附檔案的 id。JSON 本身沒有任何戳記，因此該檔案沒有 `_metadata` 項目，也沒有 `generated_at`。

## 取得價格變更通知 {#hear-about-price-changes}

重新載入會套用變更，但不會告訴您變更發生了。[models.litellm.ai](https://models.litellm.ai/) 發佈新模型、價格變更與棄用的 RSS 摘要，可依您執行的提供者與模型篩選，並傳送到 Slack 頻道或任何 RSS 閱讀器。請讓負責您預算的頻道訂閱，這樣您路由到的模型漲價時，當天就能看到。請參閱[訂閱模型與價格更新](./model_updates_feed)。

## 當對照表沒有您需要的價格時 {#when-the-map-does-not-have-the-price-you-need}

對照表可能缺少今天剛推出的模型、可能落後於提供者的價格變更，也可能單純不適用於您，因為您支付的是議定費率。請選擇能涵蓋該情況的最小修正方式。

| 情況 | 做法 | 詳情 |
|---|---|---|
| 一個或少數部署需要不同的價格（議定費率、區域變體、對照表中尚無的模型） | 在 `model_info` 或 `litellm_params` 中設定該部署的價格 | [自訂 LLM 計價](./custom_pricing) |
| Azure 或其他部署名稱無法識別底層模型 | 設定 `base_model`，讓部署使用該模型的對照表項目並持續接收其更新 | [自訂 LLM 計價](./custom_pricing#set-base_model-for-cost-tracking-eg-azure-deployments) |
| 不使用 proxy 的 SDK 用法 | 在啟動時呼叫 `litellm.register_model()` | [Token 使用量與成本](../completion/token_usage#9-register_model) |
| proxy 無法連到 GitHub | 將上游檔案鏡像到它能連到的 URL、S3 或 GCS 位置，並設定 `LITELLM_MODEL_COST_MAP_URL` | [氣隙與外送受限部署](#air-gapped-and-egress-restricted-deployments) |
| 修正涵蓋的模型多到逐部署設定難以維護 | 自行託管對照表的完整副本 | [提供您自己的成本對照表](#serve-your-own-cost-map) |

逐部署價格是預設建議，因為它們能挺過每次重新載入與上游更新，且不需要託管。請記住，已覆寫的部署在您設定的欄位上不再跟隨上游變更，因此提供者變更費率時請檢視覆寫。請將覆寫視為該部署完整的費率表：具有任何自訂價格的部署只會依您設定的欄位計費，因此您省略的長內容層級鍵（例如 `input_cost_per_token_above_272k_tokens`）不會從對照表取得，超過該門檻的請求會以您的基本費率計費。[自訂 LLM 計價](./custom_pricing)說明了當部署價格、提供者回報成本與對照表有多項同時適用於一個請求時，它們如何互動。

自訂對照表會取代整個定價資料庫。從那時起，價格只有在您更新自己的副本時才會變動，因此請自動化定期與上游同步，並監控 `/model/cost_map/source`，因為啟動時您的 URL 擷取失敗會悄悄讓 proxy 使用隨附副本，並捨棄您的修正。設定 `LITELLM_LOCAL_MODEL_COST_MAP=True` 更進一步，完全停用遠端擷取：價格屆時只有在您升級 LiteLLM 時才會變更。僅將它用於完全氣隙的部署，並以定期節奏升級。

若上游價格錯誤或缺失，也請在來源處修正它，讓覆寫得以移除。請依[新增模型計價與內容視窗](../provider_registration/add_model_pricing)，針對 [`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 開一個 pull request，並附上提供者定價頁面的連結。一旦它進入 `main`，每個使用預設來源的 proxy 都會在下次重新載入時取得它。

## 氣隙與外送受限部署 {#air-gapped-and-egress-restricted-deployments}

對照表位於 LiteLLM repo 中的 [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)，我們會例行以新模型與價格更新它。proxy 在啟動時、在 `POST /reload/model_cost_map` 時，以及在您設定的重新載入排程（例如 `POST /schedule/model_cost_map_reload?hours=6`，請參閱[排程重新載入](#the-recommended-setup)）時，從 `raw.githubusercontent.com` 下載它。在氣隙部署中該下載會失敗，LiteLLM 會備援到隨您安裝版本附帶的對照表。該副本凍結在發佈當下，因此之後發佈的模型會在提供者清單與 Admin UI 的模型選擇器中缺失，對它們的請求價格為 $0。

客戶通常以三種方式之一處理。最簡單的是在您的外送規則中將 `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json` 加入允許清單，讓下載成功，然後開啟重新載入排程，讓新模型無需重新啟動即可出現。若不允許任何外送存取，請依排程將檔案從我們的 repo 鏡像到內部 repo 或儲存貯體，並將 `LITELLM_MODEL_COST_MAP_URL` 指向該鏡像，如[提供您自己的成本對照表](#serve-your-own-cost-map)所述，或隨 proxy 附上已審查的副本，並以 [`file://` URL](#reading-the-map-from-a-local-file) 將該變數指向它。若您只在意少數模型，請訂閱 [models.litellm.ai/changelog](https://models.litellm.ai/changelog) 的 RSS 摘要（摘要 URL 為 `https://models.litellm.ai/changelog.xml`，`?providers=` 與 `?models=` 可縮小範圍），並在您使用的模型新增或價格變更時，更新您的鏡像或您的[逐部署計價](./custom_pricing)。

無論您選擇哪種方式，請在首次部署後查看 `GET /model/cost_map/source`。當 proxy 仍在使用隨附副本時，它會回報 `source: "local"` 與一個 `fallback_reason`。若要完全略過下載、刻意使用隨附副本，請設定 `LITELLM_LOCAL_MODEL_COST_MAP=True` 或開啟[離線模式](./outbound_requests)。

## 提供您自己的成本對照表 {#serve-your-own-cost-map}

將 proxy 指向您自己的對照表副本：

```bash
export LITELLM_MODEL_COST_MAP_URL="https://your-host.example.com/model_prices.json"
# or read it straight from a private S3 bucket
export LITELLM_MODEL_COST_MAP_URL="s3://my-bucket/prices/model_prices.json"
# or from a private Google Cloud Storage bucket
export LITELLM_MODEL_COST_MAP_URL="gs://my-bucket/prices/model_prices.json"
# or from a file on the proxy's own host
export LITELLM_MODEL_COST_MAP_URL="file:///etc/litellm/model_prices.json"
```

對照表在啟動時以 5 秒逾時擷取，因此該變數必須在 proxy 啟動前就設定在其環境中（`.env` 檔案、`docker run -e`，或 Kubernetes 的 `env:` 區塊）；在 `config.yaml` 的 `environment_variables` 下設定就太晚了。URL 可以是 HTTP(S)、`s3://`、`gs://` 或 `file://` <SinceVersion v="1.117.0" />。若要改為完全離線執行，請設定 `LITELLM_LOCAL_MODEL_COST_MAP=True`，它會略過擷取並使用隨套件附帶的備份對照表（`litellm/model_prices_and_context_window_backup.json`），您可以在自己的映像中覆寫該檔案。

### 從 S3 讀取對照表 {#reading-the-map-from-s3}

使用 `s3://bucket/key` URL 時，proxy 會在啟動時、在 `POST /reload/model_cost_map` 時，以及在排程重新載入時，以 boto3 `get_object` 讀取該物件。這需要包含 [PR #46972](https://github.com/BerriAI/litellm/pull/46972) 的 LiteLLM 版本。

LiteLLM 本身沒有這些憑證的設定。boto3 會以標準 AWS 方式在 proxy 的程序中找到它們：pod 或執行個體的 IAM 角色（EKS IRSA、ECS task role、EC2 instance role）、`AWS_ACCESS_KEY_ID` 與 `AWS_SECRET_ACCESS_KEY`（臨時金鑰另加 `AWS_SESSION_TOKEN`），或搭配已掛載 AWS 設定檔的 `AWS_PROFILE`。`config.yaml` 中的 AWS 憑證，包括 Bedrock 的 `aws_access_key_id` 與 `aws_role_name` 參數，都不會被使用，因為對照表是在設定載入前擷取的。設定 `AWS_REGION_NAME` 可固定儲存貯體的區域；它是選用的。

該身分需要對該物件的 `s3:GetObject` 權限：

```json
{
  "Effect": "Allow",
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::my-bucket/prices/model_prices.json"
}
```

若儲存貯體位於另一個 AWS 帳號，儲存貯體的政策也必須允許 proxy 的角色作為主體。若物件以客戶管理的 KMS 金鑰加密，該角色還需要對該金鑰的 `kms:Decrypt` 權限。不支援 MinIO 等 S3 相容端點。

S3 錯誤不會重試。啟動時憑證缺失、`AccessDenied` 或 `NoSuchKey` 會備援到隨附對照表，並在 `fallback_reason` 中附上錯誤（例如 `Remote fetch failed: S3 NoCredentialsError fetching s3://my-bucket/prices/model_prices.json: Unable to locate credentials`），而重新載入會保留目前的對照表，因此請如[查看 proxy 正在使用哪些價格](#check-which-prices-a-proxy-is-running)所述，在首次部署後查看 `/model/cost_map/source`。

### 從 Google Cloud Storage 讀取對照表 {#reading-the-map-from-google-cloud-storage}

使用 `gs://bucket/object` URL 時，proxy 會在啟動時、在 `POST /reload/model_cost_map` 時，以及在排程重新載入時，透過 Cloud Storage JSON API 讀取該物件。這需要包含 [PR #51108](https://github.com/BerriAI/litellm/pull/51108) 的 LiteLLM 版本。

proxy 以 Google 應用程式預設憑證驗證，在 proxy 的程序中依下列順序查找：`GOOGLE_APPLICATION_CREDENTIALS` 指定的服務帳號金鑰檔、gcloud 應用程式預設憑證檔，然後是 GKE pod 或 GCE 執行個體的中繼資料伺服器（GKE Workload Identity，或執行個體附加的服務帳號）。與 S3 路徑相同，它不會讀取 `config.yaml` 中的 Vertex 或 GCS 記錄憑證，也不會讀取 `GCS_PATH_SERVICE_ACCOUNT`。該身分需要對該物件的 `storage.objects.get` 權限，例如在儲存貯體上授予的 Storage Object Viewer 角色（`roles/storage.objectViewer`）。

HTTP 429 與 5xx 回應會重試，取得存取權杖失敗也會重試，因為新 GKE pod 的中繼資料伺服器可能在最初幾秒拒絕請求。啟動時 proxy 會在該重試於背景執行期間提供隨附對照表，然後安裝儲存貯體的對照表。401、403 或 404 不會重試；啟動會備援到隨附對照表，並在 `fallback_reason` 中附上狀態（例如 `Remote fetch failed: HTTP 403 from gs://my-bucket/prices/model_prices.json`），而重新載入會保留目前的對照表。

設定 `STORAGE_EMULATOR_HOST` 時，擷取會前往該模擬器而非 `storage.googleapis.com`，且不傳送憑證，與 Google 自己的儲存用戶端相同。沒有 scheme 的值，例如 `localhost:4443`，會被讀作 `http://localhost:4443`。物件名稱在第一個 `?` 或 `#` 處結束，因此包含任一字元的物件名稱，以及 gsutil 的 `#generation` 後綴，都不受支援。

### 從本機檔案讀取對照表 {#reading-the-map-from-a-local-file}

<SinceVersion v="1.117.0" />

`file://` URL 從 proxy 自身的檔案系統讀取對照表，因此氣隙 proxy 無需任何網路存取即可提供已審查的副本。路徑必須為絕對路徑（例如 `file:///etc/litellm/model_prices.json`）。`file://localhost/etc/litellm/model_prices.json` 也可以運作，路徑中的 `%20` 會被讀作空格。相對路徑（例如 `file:model_prices.json`）以及指名其他主機的 URL 會被拒絕。

LiteLLM 會在 proxy 提供其第一個請求之前讀取該檔案（而非像遠端 URL 那樣在背景讀取）。每個 uvicorn worker 在啟動時最多等待該檔案 1 秒，若屆時檔案尚未讀取完成，則提供隨附對照表。`POST /reload/model_cost_map`、排程重新載入與 Rust 閘道全都等待至 5 秒擷取逾時。每次重新載入都會重新讀取該檔案，因此您可以就地編輯它，然後重新載入以變更價格，無需重新啟動。

該檔案會經過與下載的對照表相同的檢查（請參閱[從完整的上游檔案開始](#start-from-the-full-upstream-file)），任何超過 100 MiB 的檔案都會被拒絕。檔案缺失、無法讀取或被拒絕時，proxy 在啟動時會維持使用隨附對照表（重新載入後則維持目前的對照表），`GET /model/cost_map/source` 會在 `fallback_reason` 中包含原因。檔案載入後，相同端點會回報 `"source": "remote"`，並附上 `file://` URL 與該檔案的 git blob id 作為 `source_revision`。

請在 proxy 的程序環境中設定該 URL。儲存在 `config.yaml` 的 `environment_variables` 下或資料庫中的 `file://` URL 會被忽略，因此僅存取 Admin UI 或設定 API 無法讓 proxy 指向其主機上的檔案。[離線模式](./outbound_requests)仍會讀取 `file://` URL，因為它不需要任何網路，而 `LITELLM_LOCAL_MODEL_COST_MAP=True` 仍具優先權並提供隨附副本。`litellm.register_model()` 也接受 `file://` URL（包括離線模式）。

### 從完整的上游檔案開始 {#start-from-the-full-upstream-file}

請一律以完整的 [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) 為 fork 基礎來建置您的自訂對照表，並將修正編輯進去。只包含您模型的小檔案會被拒絕：擷取的對照表必須包含至少 50 個模型項目，且項目數至少為隨附備份的一半，否則 LiteLLM 會捨棄它。若您接受損壞的對照表通過驗證的風險，這兩個門檻都可透過 `MODEL_COST_MAP_MIN_MODEL_COUNT` 與 `MODEL_COST_MAP_MAX_SHRINK_RATIO` 調整。

### 當您的對照表擷取失敗時 {#when-the-fetch-of-your-map-fails}

若擷取在啟動時失敗、逾時，或檔案驗證失敗，proxy 不會當機。它會記錄警告並備援到隨附副本，因此請求會以該副本的價格計費。對正式部署而言，這是要監看的失敗模式：pod 啟動時的暫時性網路錯誤會悄悄還原您所有的定價修正，且不會讓健康檢查失敗。正在執行的 proxy 重新載入失敗時，會保留已載入的對照表。請如[查看 proxy 正在使用哪些價格](#check-which-prices-a-proxy-is-running)所述，針對 `GET /model/cost_map/source` 回報 `source` 不是 `remote` 或 `fallback_reason` 非 null 的情況發出警示。

### 正式環境檢查清單 {#production-checklist}

1. 將檔案作為具版本的成品託管在您控制的基礎設施上（透過 `s3://` 讀取的 S3 物件、CDN 後方的物件儲存，或內部端點），且每個 proxy pod 都能在 5 秒內連到。
2. 針對 `/model/cost_map/source` 回報備援的情況發出警示。
3. 設定與上游對照表的重新同步節奏，讓新發佈模型的定價不會凍結在 fork 當下。
4. 盡可能將自訂對照表視為暫時的：將您的修正上游到預設對照表，然後捨棄該 fork。

## 提前公告的價格變更 {#price-changes-announced-in-advance}

當提供者公告在未來日期生效的價格時，對照表項目會以 `scheduled_pricing` 攜帶它，LiteLLM 會在該時間切換到新費率，無需重新載入恰好落在正確時刻。proxy 仍必須已載入包含該排程的對照表，這也是保持定期重新載入開啟的另一個理由。相同欄位在自訂對照表與 `register_model()` 中也有效；請參閱[排程計價](../provider_registration/add_model_pricing#scheduled-pricing)。

## 疑難排解 {#troubleshooting}

若您預期的模型或價格在重新載入後仍缺失，通常原因是該項目尚未進入 `main`，或複本持有不同的修訂版。[重新載入價格資料後模型缺失](../troubleshoot/missing_model)會逐步說明這兩種情況。若請求以 `$0` 或非預期費率計費，請參閱[當請求成本為 $0 時](./model_cost_map#when-a-request-costs-0)。
