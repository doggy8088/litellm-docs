---
displayed_sidebar: tutorialSidebar
---

# CLI 引數 {#cli-arguments}

此頁面說明 LiteLLM proxy server 可用的所有命令列介面（CLI）參數。

## 伺服器設定 {#server-configuration}

### --host {#--host}
  - **預設：** `'0.0.0.0'`
  - 伺服器要監聽的主機。
  - **用法：** 
     ```shell
     litellm --host 127.0.0.1
     ```
   - **用法 - 設定環境變數：** `HOST`
    ```shell
    export HOST=127.0.0.1
    litellm
    ```

### --port {#--port}
  - **預設：** `4000`
  - 要繫結伺服器的連接埠。
  - **用法：** 
     ```shell
     litellm --port 8080
     ```
  - **用法 - 設定環境變數：** `PORT`
    ```shell
    export PORT=8080
    litellm
    ```

### --num_workers {#--num_workers}
  - **預設：** `1`，或若已設定則為 `DEFAULT_NUM_WORKERS_LITELLM_PROXY` 環境變數的值
  - 要啟動的工作程序數量（uvicorn、gunicorn，或 Granian `--workers`）。
  - **用法：** 
     ```shell
     litellm --num_workers 4
     ```
  - **用法 - 設定環境變數：** `NUM_WORKERS`
    ```shell
    export NUM_WORKERS=4
    litellm
    ```

### --config {#--config}
  - **短格式：** `-c`
  - **預設：** `None`
  - proxy 設定檔的路徑（例如 config.yaml）。
  - **用法：** 
     ```shell
     litellm --config path/to/config.yaml
     ```

### --log_config {#--log_config}
  - **預設：** `None`
  - **類型：** `str`
  - uvicorn 的記錄設定檔路徑。
  - **用法：** 
     ```shell
     litellm --log_config path/to/log_config.conf
     ```

### --keepalive_timeout {#--keepalive_timeout}
  - **預設：** `None`
  - **類型：** `int`
  - 將 uvicorn keepalive 逾時設定為秒數（uvicorn timeout_keep_alive 參數）。Uvicorn 的預設值為 5 秒。若位於會重複使用連線的負載平衡器後方，請將它設定為高於該負載平衡器的閒置逾時，詳見 [Keepalive 逾時](./server_tuning.md#keepalive-timeout)。
  - `--run_gunicorn` 會忽略它，其 workers 會保留 Gunicorn 的 2 秒 keep-alive。
  - **用法：** 
     ```shell
     litellm --keepalive_timeout 30
     ```
  - **用法 - 設定環境變數：** `KEEPALIVE_TIMEOUT`
    ```shell
    export KEEPALIVE_TIMEOUT=30
    litellm
    ```

### --log_pipelined_requests {#--log_pipelined_requests}

此布林值預設為關閉。設定 `--log_pipelined_requests` 或 `LOG_PIPELINED_REQUESTS=True`，即可在新 HTTP/1.1 請求於前一個回應尚未完成前抵達連線時記錄一則警告。proxy 會保持連線開啟，並依序處理這些請求。若同時啟用記錄與重設，[`--reset_pipelined_requests`](#--reset_pipelined_requests) 優先。

### --reset_pipelined_requests {#--reset_pipelined_requests}

此布林值預設為關閉。設定 `--reset_pipelined_requests` 或 `RESET_PIPELINED_REQUESTS=True`，即可在新請求於前一個回應尚未完成前抵達時重設連線。proxy 會針對每次這類重設記錄一則帶有對端位址的警告。刻意以管線化方式傳送請求的用戶端也會收到重設。當然，用戶端在每次回應完成後仍可重複使用連線。

支援的伺服器請參閱 [管線化請求](./server_tuning.md#pipelined-requests)。

### --max_request_header_size {#--max_request_header_size}

預設為 `16384` 位元組（16 KiB）。接受正整數，可透過 `--max_request_header_size` 或 `MAX_REQUEST_HEADER_SIZE` 環境變數設定。明確指定的 CLI 值優先於環境變數。

```shell
litellm --config config.yaml --max_request_header_size 131072
```

```shell
MAX_REQUEST_HEADER_SIZE=131072 litellm --config config.yaml --run_gunicorn
```

當預設的 Uvicorn 伺服器或 `--run_gunicorn` 下的 Uvicorn workers 使用 h11 時適用。設定 CLI 旗標或環境變數會保留 Uvicorn 的自動 parser 選擇。安裝 httptools 時，Uvicorn 通常會選用它並忽略此設定。選用 h11 時，其預設緩衝區為 16 KiB，而此設定會變更該緩衝區。在 `--run_hypercorn` 與 `--run_granian` 下會被忽略。

這會設定 Uvicorn 的 `h11_max_incomplete_event_size`，即為不完整的 HTTP 事件所緩衝的位元組數。[Uvicorn 文件記載其預設值為 16384 位元組](https://uvicorn.dev/settings/#implementation)。它不是每個完整標頭區塊總大小的嚴格上限。大型標頭區塊在一次讀取中送達時可以通過，但分段或以 TLS 記錄送達時，可能回傳 `400 Invalid HTTP request received.`。若上游閘道會加入大型身分標頭，請提高此值。它不會變更該閘道所強制執行的限制。

### --timeout_worker_healthcheck {#--timeout_worker_healthcheck}
  - **預設：** `None`（套用 uvicorn 預設的 5 秒）
  - **類型：** `int`
  - 將 uvicorn worker 健康檢查逾時設定為秒數（uvicorn `timeout_worker_healthcheck` 參數）。當以 `--num_workers` > 1 執行 uvicorn 時，supervisor process 會輪詢每個 worker；若 worker 在此時間窗內沒有回應（例如因為事件迴圈被同步工作阻塞），它會被 SIGKILL 終止並替換。被終止時會在記錄中顯示為 `Waiting for child process [<pid>]`，後面接著 `Child process [<pid>] died`。如果健康的 worker 在長時間同步操作期間被回收，請提高此值。
  - 需要 `uvicorn>=0.37.0`。在較舊的 uvicorn 版本上，此旗標不會生效：LiteLLM 會在啟動時印出 `Ignoring the flag` 警告，並套用 uvicorn 內建的 5 秒逾時。如果您設定此旗標，請檢查啟動記錄中是否有該警告，以確認它已生效。
  - 僅在直接以 `--num_workers` > 1 執行 uvicorn 時適用；在 `--run_gunicorn` / `--run_hypercorn` 下會被忽略。
  - **用法：** 
     ```shell
     litellm --num_workers 4 --timeout_worker_healthcheck 30
     ```
  - **用法 - 設定環境變數：** `TIMEOUT_WORKER_HEALTHCHECK`
    ```shell
    export TIMEOUT_WORKER_HEALTHCHECK=30
    litellm
    ```

### --max_requests_before_restart {#--max_requests_before_restart}
  - **預設：** `None`
  - **類型：** `int`
  - 在每個 worker 服務這麼多 HTTP 請求（包含健康探針）後將其回收。這有助於緩解記憶體隨時間成長的問題。
  - 僅在 `--num_workers` 為 2 以上時才安全。使用單一 worker 時，一旦達到上限，整個 proxy 就會停止服務：Uvicorn 會結束程序，Gunicorn 在替代 worker 啟動完成前不會接受連線。在這種情況下，proxy 會在啟動時印出警告。
  - 每次回收都會丟棄 keep-alive 反向 proxy 後方的請求，且自 v1.108.0 起，會取消在 `GRACEFUL_SHUTDOWN_TIMEOUT` 之後仍在執行的請求。請僅將它作為處理記憶體成長的最後手段，詳見 [回收 workers](./server_tuning.md#recycle-workers)。
  - 對 uvicorn：對應到 `limit_max_requests`
  - 對 gunicorn：對應到 `max_requests`
  - **用法：** 
     ```shell
     litellm --max_requests_before_restart 10000
     ```
  - **用法 - 設定環境變數：** `MAX_REQUESTS_BEFORE_RESTART`
    ```shell
    export MAX_REQUESTS_BEFORE_RESTART=10000
    litellm
    ```

### --max_requests_before_restart_jitter {#--max_requests_before_restart_jitter}
  - **預設：** `None`
  - **類型：** `int`（旗標）
  - 為每個 worker 加上一個介於 `[0, jitter]` 到 `--max_requests_before_restart` 的隨機值，讓各個 worker 以錯開的請求數量回收，而不是同時回收。若沒有 `--max_requests_before_restart`，則不會生效。
  - 對 uvicorn：對應到 `limit_max_requests_jitter`（需要 `uvicorn>=0.41.0`；在較舊版本上，此旗標會被忽略並顯示警告）
  - 對 gunicorn：對應到 `max_requests_jitter`
  - **用法：** 
     ```shell
     litellm --max_requests_before_restart 10000 --max_requests_before_restart_jitter 1000
     ```
  - **用法 - 設定環境變數：** `MAX_REQUESTS_BEFORE_RESTART_JITTER`
    ```shell
    export MAX_REQUESTS_BEFORE_RESTART=10000
    export MAX_REQUESTS_BEFORE_RESTART_JITTER=1000
    litellm
    ```

## 伺服器後端選項 {#server-backend-options}

### --run_gunicorn {#--run_gunicorn}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - 改以 gunicorn 啟動 proxy，而不是 uvicorn。較適合在正式環境中管理多個 worker。
  - **用法：** 
     ```shell
     litellm --run_gunicorn
     ```

### --run_hypercorn {#--run_hypercorn}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - 改以 hypercorn 啟動 proxy，而不是 uvicorn。支援 HTTP/2。
  - **用法：** 
     ```shell
     litellm --run_hypercorn
     ```

### --run_granian {#--run_granian}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - **狀態：** Beta。當您想要更高的 gateway 吞吐量時可選用；uvicorn 仍是預設值。
  - 改以 [Granian](https://github.com/emmett-framework/granian)（由 Rust 支援的 ASGI server）啟動 proxy，而不是 uvicorn。支援 HTTP/1 與 HTTP/2。
  - **為什麼要使用它：** Granian 將 HTTP 層從 Python 移到 Rust runtime，通常比單獨使用 uvicorn 更能穩定地處理並發 proxy 流量。在 LiteLLM 壓力測試中，Granian 相較於等效的 uvicorn 多 worker 設定，展現出 **10–20 RPS 的提升**，且在持續負載下**更穩定、請求失敗更少**。
  - **需求：** Python {{python_min_version}}+ 與 `granian` 套件（已包含於 `litellm[proxy]`）。
  - **使用 Granian 時的限制：**
    - 不支援 `--max_requests_before_restart`（Granian 使用以秒為單位的 `workers_lifetime`，而不是每個請求的限制）。
    - 不會套用 `--ciphers`。
    - `--keepalive_timeout` 與 `--log_config` 僅適用於 uvicorn。
  - **用法：** 
     ```shell
     litellm --config config.yaml --run_granian --num_workers 4
     ```

### --skip_server_startup {#--skip_server_startup}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - 在設定完成後不要啟動伺服器（僅供資料庫遷移時使用）。
  - **用法：** 
     ```shell
     litellm --skip_server_startup
     ```

## SSL/TLS 設定 {#ssltls-configuration}

### --ssl_keyfile_path {#--ssl_keyfile_path}
  - **預設：** `None`
  - **類型：** `str`
  - SSL keyfile 的路徑。當您想在啟動 proxy 時提供 SSL 憑證時使用此項。
  - **用法：** 
     ```shell
     litellm --ssl_keyfile_path /path/to/key.pem --ssl_certfile_path /path/to/cert.pem
     ```
  - **用法 - 設定環境變數：** `SSL_KEYFILE_PATH`
    ```shell
    export SSL_KEYFILE_PATH=/path/to/key.pem
    litellm
    ```

### --ssl_certfile_path {#--ssl_certfile_path}
  - **預設：** `None`
  - **類型：** `str`
  - SSL certfile 的路徑。當您想在啟動 proxy 時提供 SSL 憑證時使用此項。
  - **用法：** 
     ```shell
     litellm --ssl_certfile_path /path/to/cert.pem --ssl_keyfile_path /path/to/key.pem
     ```
  - **用法 - 設定環境變數：** `SSL_CERTFILE_PATH`
    ```shell
    export SSL_CERTFILE_PATH=/path/to/cert.pem
    litellm
    ```

### --ciphers {#--ciphers}
  - **預設：** `None`
  - **類型：** `str`
  - SSL 設定要使用的密碼套件。僅與 `--run_hypercorn` 一起使用。
  - **用法：** 
     ```shell
     litellm --run_hypercorn --ssl_keyfile_path /path/to/key.pem --ssl_certfile_path /path/to/cert.pem --ciphers "ECDHE+AESGCM"
     ```

## 模型設定 {#model-configuration}

### --model 或 -m {#--model-or--m}
  - **預設：** `None`
  - 要傳遞給 LiteLLM 的模型名稱。
  - **用法：** 
     ```shell
     litellm --model {{openai_small}}
     ```

### --alias {#--alias}
  - **預設：** `None`
  - 模型的別名，方便人類閱讀參照。可用來將 litellm 模型名稱（例如 "huggingface/codellama/CodeLlama-7b-Instruct-hf"）改成更容易理解的名稱（"codellama"）。
  - **用法：** 
     ```shell
     litellm --alias my-gpt-model
     ```

### --api_base {#--api_base}
  - **預設：** `None`
  - LiteLLM 應呼叫的模型 API base。
  - **用法：** 
     ```shell
     litellm --model huggingface/tinyllama --api_base https://k58ory32yinf1ly0.us-east-1.aws.endpoints.huggingface.cloud
     ```

### --api_version {#--api_version}
  - **預設：** `litellm.AZURE_DEFAULT_API_VERSION`（目前為 `2025-02-01-preview`）
  - 針對 Azure 服務，請指定 API 版本。
  - **用法：** 
     ```shell
     litellm --model azure/gpt-deployment --api_version 2023-08-01 --api_base https://<your api base>"
     ```

### --headers {#--headers}
  - **預設：** `None`
  - API 呼叫的標頭（JSON 字串）。
  - **用法：** 
     ```shell
     litellm --model my-model --headers '{"Authorization": "Bearer token"}'
     ```

### --add_key {#--add_key}
  - **預設：** `None`
  - 將鍵新增至模型設定。
  - **用法：** 
     ```shell
     litellm --add_key my-api-key
     ```

### --save {#--save}
  - **類型：** `bool`（旗標）
  - 儲存模型專屬設定。
  - **用法：** 
     ```shell
     litellm --model {{openai_small}} --save
     ```

## 模型參數 {#model-parameters}

### --temperature {#--temperature}
  - **預設值：** `None`
  - **類型：** `float`
  - 為模型設定溫度。
  - **用法：** 
     ```shell
     litellm --temperature 0.7
     ```

### --max_tokens {#--max_tokens}
  - **預設值：** `None`
  - **類型：** `int`
  - 為模型輸出設定最大 token 數。
  - **用法：** 
     ```shell
     litellm --max_tokens 50
     ```

### --request_timeout {#--request_timeout}
  - **預設值：** `None`
  - **類型：** `int`
  - 設定 completion 請求的逾時秒數。
  - **用法：** 
     ```shell
     litellm --request_timeout 300
     ```

### --max_budget {#--max_budget}
  - **預設值：** `None`
  - **類型：** `float`
  - 設定 API 請求的最高預算。適用於 OpenAI、TogetherAI、Anthropic 等代管模型。
  - **用法：** 
     ```shell
     litellm --max_budget 100.0
     ```

### --drop_params {#--drop_params}
  - **類型：** `bool`（旗標）
  - 捨棄任何未對應的參數。
  - **用法：** 
     ```shell
     litellm --drop_params
     ```

### --add_function_to_prompt {#--add_function_to_prompt}
  - **類型：** `bool`（旗標）
  - 如果傳入了函式但不受支援，則將其作為提示的一部分傳遞。
  - **用法：** 
     ```shell
     litellm --add_function_to_prompt
     ```

## 資料庫設定 {#database-configuration}

### --iam_token_db_auth {#--iam_token_db_auth}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 使用短效 IAM token 來向 Amazon RDS 或 Amazon Aurora 上的 PostgreSQL 驗證，而不是使用儲存的密碼。
  - LiteLLM 會使用 boto3 產生 token，並在其過期前重新整理。
  - 此選項僅支援 AWS。若為 Azure Database for PostgreSQL，請改用 [`--azure_postgresql_auth`](#--azure_postgresql_auth)。若為 Google Cloud SQL，請搭配 `--auto-iam-authn` 執行 Cloud SQL Auth Proxy，然後設定 `DATABASE_URL` 以使用本機 proxy 連線。請勿為 Cloud SQL 啟用此旗標。
  - **必要環境變數：**
     - `DATABASE_HOST` - RDS 資料庫主機
     - `DATABASE_PORT` - 資料庫埠號
     - `DATABASE_USER` - 資料庫使用者
     - `DATABASE_NAME` - 資料庫名稱
     - `DATABASE_SCHEMA`（選用）- 資料庫結構描述
  - **用法：** 
     ```shell
     litellm --iam_token_db_auth
     ```
   - **用法 - 設定環境變數：** `IAM_TOKEN_DB_AUTH`
     ```shell
     export IAM_TOKEN_DB_AUTH=True
     export DATABASE_HOST=mydb.us-east-1.rds.amazonaws.com
     export DATABASE_PORT=5432
     export DATABASE_USER=mydbuser
     export DATABASE_NAME=mydb
     litellm
     ```

#### Amazon ECS 設定 {#amazon-ecs-setup}

對於在 Amazon ECS 上執行的 LiteLLM：

1. 在 Amazon RDS 或 Aurora PostgreSQL 執行個體上啟用 IAM 資料庫驗證。
2. 將 PostgreSQL 使用者設定為可使用 IAM 驗證。
3. 授予 ECS 任務角色以該使用者身分連線至資料庫的權限。
4. 在 ECS 任務定義中設定 `IAM_TOKEN_DB_AUTH=True` 與必要的 `DATABASE_*` 變數。

LiteLLM 會使用任務角色的 AWS 憑證來產生並重新整理資料庫 token。不需要靜態資料庫密碼。

LiteLLM 啟動時會從任務環境讀取這些設定。若要變更旗標或連線參數，請部署新的任務定義或重新啟動 proxy 任務。token 重新整理不需要重新啟動。

### --azure_postgresql_auth {#--azure_postgresql_auth}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 使用短效 Microsoft Entra ID 存取 token 來向 Azure Database for PostgreSQL Flexible Server 驗證，而不是使用儲存的密碼。
  - LiteLLM 透過 Azure Identity 程式庫請求 `https://ossrdbms-aad.database.windows.net/.default` 範圍的 token，並在其過期前重新整理。
  - 此選項僅支援 Azure，且不能與 `--iam_token_db_auth` 一起使用。當兩者都啟用時，proxy 會在啟動時結束。
  - **必要環境變數：**
     - `DATABASE_HOST` - 伺服器主機，例如 `myserver.postgres.database.azure.com`
     - `DATABASE_USER` - 作為 PostgreSQL 角色存在的 Microsoft Entra 主體，例如受控身分名稱或使用者主體名稱
     - `DATABASE_NAME` - 資料庫名稱
     - `DATABASE_PORT`（選用）- 資料庫埠號，預設為 `5432`
     - `DATABASE_SCHEMA`（選用）- 資料庫結構描述
   - **用法：**
     ```shell
     litellm --azure_postgresql_auth
     ```
   - **用法 - 設定環境變數：** `AZURE_POSTGRESQL_AUTH`
     ```shell
     export AZURE_POSTGRESQL_AUTH=True
     export DATABASE_HOST=myserver.postgres.database.azure.com
     export DATABASE_USER=litellm-proxy
     export DATABASE_NAME=litellm
     litellm
     ```

#### 選擇 Azure 身分識別 {#choosing-the-azure-identity}

LiteLLM 會從環境讀取憑證，因此一個旗標即可涵蓋所有代管模式。

| 身分 | 如何選取 |
| --- | --- |
| 使用者指派的受控身分 | 將 `AZURE_CLIENT_ID` 設為該身分的用戶端 ID。 |
| 系統指派的受控身分 | 若主機已附加，則無需額外設定。 |
| AKS 上的工作負載身分 | 讓 workload identity webhook 將 `AZURE_CLIENT_ID`、`AZURE_TENANT_ID`、`AZURE_AUTHORITY_HOST` 和 `AZURE_FEDERATED_TOKEN_FILE` 注入到 pod 中。 |
| 服務主體 | 設定 `AZURE_CLIENT_ID`、`AZURE_TENANT_ID` 和 `AZURE_CLIENT_SECRET`。 |
| 本機開發 | 執行 `az login`，LiteLLM 便會使用該工作階段。 |

#### 設定 DATABASE_USER {#setting-database_user}

將主體放入 `DATABASE_USER`，並完全依照 PostgreSQL 所識別的方式輸入，包括任何 `@`。像 `litellm@contoso.onmicrosoft.com` 這樣的使用者主體名稱會原樣輸入，LiteLLM 會在組裝連線 URL 時對其進行百分比編碼。已經完成百分比編碼的值，例如 `litellm%40contoso.onmicrosoft.com`，會原封不動地傳遞，因此從 RDS IAM 驗證延續過來的部署仍可正常運作。

#### Azure Kubernetes Service 設定 {#azure-kubernetes-service-setup}

對於在 AKS 上搭配工作負載身分執行的 LiteLLM：

1. 在 Azure Database for PostgreSQL Flexible Server 上啟用 Microsoft Entra 驗證。
2. 為工作負載身分建立 PostgreSQL 角色，方式可以是將其新增為 Microsoft Entra 管理員，或由既有管理員執行 `pgaadauth_create_principal`。
3. 授予該角色 LiteLLM 在資料庫上所需的權限。
4. 在 LiteLLM 服務帳戶上加上該身分的用戶端 ID 註解，並為 pod 加上工作負載身分標籤。
5. 在部署上設定 `AZURE_POSTGRESQL_AUTH=True` 與必要的 `DATABASE_*` 變數。

LiteLLM 會使用 pod 的聯邦 token 來請求並重新整理資料庫 token。不需要靜態資料庫密碼，因此伺服器可以維持停用密碼驗證。

LiteLLM 啟動時會從環境讀取這些設定。若要變更旗標或連線參數，請重新啟動 proxy。token 重新整理不需要重新啟動。

#### 使用 Helm chart 部署 {#deploying-with-the-helm-chart}

此 chart 會針對每個資料庫端點開啟該旗標。設定 `database.writer.useAzureEntraAuth` 會產生 `AZURE_POSTGRESQL_AUTH=true`，並省略 `DATABASE_PASSWORD`，因此寫入端的 Secret 中不需要密碼。使用者名稱仍來自 `passwordSecret.usernameKey`。

```yaml
database:
  writer:
    host: myserver.postgres.database.azure.com
    dbname: litellm
    useAzureEntraAuth: true
    passwordSecret:
      name: litellm-writer-secret
      usernameKey: username
```

讀取複本會在 `database.reader` 下使用相同的鍵，而它也要求寫入端同樣使用 Entra 驗證，因為 proxy 只會讀取一個全域切換。若在同一端點上同時設定 `useIAMAuth` 與 `useAzureEntraAuth`，render 會失敗並顯示一則訊息，列出這兩者。

### --use_prisma_db_push {#--use_prisma_db_push}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 使用 `prisma db push` 取代 `prisma migrate` 來進行資料庫結構描述更新。當您想快速同步資料庫結構描述而不建立 migration 檔案時，這很有用。
  - **用法：** 
     ```shell
     litellm --use_prisma_db_push
     ```

### --check_migrations_against_existing_data {#--check_migrations_against_existing_data}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 對 `DATABASE_URL` 乾跑此版本待處理的遷移：實際的 SQL 會在單一交易中執行並回滾，因此 PostgreSQL 會回報會導致升級失敗的資料列或綱要，然後結束。結束代碼 0 會列出每項遷移及其耗時，2 會印出 PostgreSQL 的錯誤。它會持有與升級時相同的鎖定，因此請在離峰時段執行。需要 `DATABASE_URL`。請參閱[資料庫遷移](./database_migrations.md#dry-run-the-migrations-before-the-upgrade)。
  - **用法：**
     ```shell
     litellm --check_migrations_against_existing_data
     ```

## 疑難排解 {#debugging}

### --debug {#--debug}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 啟用輸入的除錯模式。
  - **用法：** 
     ```shell
     litellm --debug
     ```
  - **用法 - 設定環境變數：** `DEBUG`
    ```shell
    export DEBUG=True
    litellm
    ```

### --detailed_debug {#--detailed_debug}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 啟用詳細除錯模式以檢視詳細的除錯記錄。
  - **用法：** 
     ```shell
     litellm --detailed_debug
     ```
  - **用法 - 設定環境變數：** `DETAILED_DEBUG`
    ```shell
    export DETAILED_DEBUG=True
    litellm
    ```

### --local {#--local}
  - **預設值：** `False`
  - **類型：** `bool`（旗標）
  - 在 `127.0.0.1`（預設 port `4000`）以零設定、無資料庫的本機 coding agent 模式啟動 proxy。從環境變數探索提供者 API 金鑰，以及 `127.0.0.1:11434/api/tags` 處本機已 pull 的 Ollama 模型，產生一份參照 `os.environ/<KEY>` 的暫時 `0600` 設定，除非傳入 `--config`，否則忽略繼承的資料庫／設定環境變數，並拒絕非 loopback 的 `--host` 值，除非已設定 `LITELLM_MASTER_KEY`。與 `lite <agent> --local` 及 `lite up --local` 搭配。請參閱[本機快速開始](./local_quick_start.md)。
  - 搭配 `--model`（以及模型需要時的 `--api_base`），proxy 會為每個請求提供該模型，無論用戶端傳送什麼模型名稱。即使探索未找到任何供應商金鑰或 Ollama 模型，它也會啟動 <SinceVersion v="1.118.0" />。
  - **用法：** 
     ```shell
     litellm --local
     ```

## 測試與健康檢查 {#testing--health-checks}

### --test {#--test}
  - **類型：** `bool`（旗標）
  - 向已在 `http://<--host>:<--port>` 執行的 proxy 傳送測試請求（預設為 `http://0.0.0.0:4000`，或環境變數中設定的 `HOST` 與 `PORT`），因此請傳入您的 proxy 正在監聽的相同 `--port`。
  - 自 <SinceVersion v="1.113.0" /> 起以此方式運作，首見於 `v1.113.0-dev.1` 預先發行版。從 v1.61.17 起直到該版本之前（包含 1.108 LTS 線），`litellm --test` 會以 `ValueError: Invalid test value` 停止。
  - 僅當 `--host` 為本機（即 `localhost`、如 `127.0.0.1` 的 loopback 位址，或 `0.0.0.0`）時才傳送 `Authorization: Bearer $LITELLM_MASTER_KEY`。其他任何 host 都會收到 placeholder 金鑰，因此設有 master key 的 proxy 會回傳 401，就像未設定 `LITELLM_MASTER_KEY` 時一樣。
  - 若未指定 `--model`，它會呼叫 `GET /v1/models?return_wildcard_routes=true`，並挑選 proxy 以名稱列出的第一個模型（在任何 wildcard 路由之前），跳過以 chat 或 responses 以外模式列出的模型（例如 embedding），並優先挑選在 LiteLLM 模型成本對應表中尚未超過棄用日期的模型。若 proxy 完全沒有以名稱列出 chat 模型（例如只有 wildcard 的設定，如 `model_name: openai/*`），它會直接以 `lists no chat model by name, pass one with --model` 結束。使用 `--model <name>` 時，它會跳過該呼叫，直接使用您傳入的模型。名稱包含 `ollama` 且未指定 `--api_base` 時，也會先在背景啟動 `ollama serve`。
  - 接著它會向該模型傳送 chat completion（`POST /chat/completions`）、串流 chat completion（相同路由並帶 `stream: true`）與 text completion（`POST /completions`），並印出每個回應。
  - **用法：** 
     ```shell
     export LITELLM_MASTER_KEY=sk-your-key
     litellm --test --port 4000
     ```
  - **僅 wildcard proxy 的用法：**
     ```shell
     export LITELLM_MASTER_KEY=sk-your-key
     litellm --test --port 4000 --model openai/{{openai_small}}
     ```

### --test_async {#--test_async}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - 為了向後相容而保留的 no-op 旗標。CLI 會直接忽略它，因此 `litellm --test_async` 會像單純的 `litellm` 一樣啟動 proxy。
  - **用法：** 
     ```shell
     litellm --test_async
     ```

### --num_requests {#--num_requests}
  - **預設：** `10`
  - **類型：** `int`
  - 為了向後相容而保留的 no-op 選項。CLI 會直接忽略它。
  - **用法：** 
     ```shell
     litellm --test_async --num_requests 100
     ```

### --health {#--health}
  - **類型：** `bool`（旗標）
  - 對已在 `http://<--host>:<--port>` 執行的 proxy 呼叫 `GET /health`，預設值與金鑰規則與 `--test` 相同，並印出 JSON 回應，其中包含 `healthy_endpoints`、`unhealthy_endpoints`、`healthy_count` 與 `unhealthy_count`。它回報的是執行中 proxy 所提供的模型，完全不讀取 config.yaml。該檢查何時會對每個模型發出真實請求，請參閱[來自 API 的模型健康狀態](./health.md#model-health-from-the-api)。
  - 自 <SinceVersion v="1.113.0" /> 起傳送金鑰（首見於 `v1.113.0-dev.1` 預先發行版）。較早的發行版（包含 1.108 LTS 線）不傳送金鑰，因此設有 master key 的 proxy 會回應 401。
  - 在 v1.113.0 與之後版本，若 `openai` 套件為 3.x（即全新 `pip install` 或 `uv tool install` 會取得的版本），`litellm --health` 會在傳送任何內容之前以 `TypeError: 'Timeout' object cannot be interpreted as an integer` 當機。Docker 映像不受影響。替代做法是在相同環境中執行 `pip install 'openai<3'`，或若是 `uv tool install`，以 `uv tool install --force 'litellm[proxy]==X.Y.Z' --with 'openai<3'` 重新安裝相同版本，其中 `X.Y.Z` 是 `litellm --version` 印出的版本。
  - **用法：** 
     ```shell
     export LITELLM_MASTER_KEY=sk-your-key
     litellm --health --port 4000
     ```

## 其他選項 {#other-options}

### --version {#--version}
  - **短格式：** `-v`
  - **類型：** `bool`（旗標）
  - 列印 LiteLLM 版本並結束。
  - **用法：** 
     ```shell
     litellm --version
     ```

### --use_queue {#--use_queue}
  - **預設：** `False`
  - **類型：** `bool`（旗標）
  - 使用 celery workers 處理非同步端點。
  - **用法：** 
     ```shell
     litellm --use_queue
     ```
