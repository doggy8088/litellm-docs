---
title: 評估
description: 註冊代理程式端點、對已儲存的資料集執行評估，並在變更模型或部署新版本時比較結果。
slug: /proxy/lens/evals
---

# 評估 {#evals}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

評估會對固定的資料集執行您的代理程式。請使用相同的案例，比較兩種模型設定，或在發布前捕捉迴歸。Lens 服務可以直接呼叫您的代理程式 HTTP 端點。您也可以[在您的專案或 CI 中執行代理程式](#create-an-eval)

## 針對代理程式端點執行評估 {#run-an-eval-against-an-agent-endpoint}

請先準備已儲存的[資料集](./datasets.md)，以及 Lens 服務可以連線的已部署代理程式。請從[已連接的 LiteLLM 儀表板](./deployment/litellm.md)開啟 Lens，或直接開啟其 URL。請以 Lens 管理員身分登入，並在 **Settings > Models & analysis** 下提供分析模型。LLM 評判會使用它。僅當 **Settings > Background analysis > Run analysis for** 設為 **Agent development only** 或 **Both experiences** 時，評估才會執行。請參閱[背景分析](./index.md#background-analysis)

如果 **Evals** 沒有 **Register agent endpoint** 按鈕，請確認您是以管理員身分處於可寫入的工作區，且您的 Lens 服務包含[端點註冊](https://github.com/BerriAI/lens/pull/258)。該功能是在 Lens 0.8.0 之後加入的

### 註冊端點 {#register-the-endpoint}

請開啟 **Evals**，然後點選 **Register agent endpoint**。請貼上代理程式接收請求的完整 URL，包括路徑，例如 `https://agent.example.com/invoke`。請為它取一個在評估選擇器中認得出的名稱，例如 **Baseline support**

如果您有 OpenAPI 3 或 Swagger 2 檔案，請選擇 **Import OpenAPI or Swagger file** 來填寫表單。請選取 JSON 或 YAML 檔案，如果檔案中有多個 POST 操作，請選擇其中一個。Lens 會在您的瀏覽器中讀取檔案，並建議 URL、名稱，以及請求與回應欄位。如果檔案使用相對位址，請輸入完整的部署 URL。請在 **Advanced configuration** 下檢閱任何不明確的欄位

Lens 會傳送一個 JSON POST，將問題放在 `input` 中，並附上 `request_id`。它會從 HTTP 200 JSON 回應中的 `output` 讀取答案。如果您的代理程式使用這些欄位，請保持 **Advanced configuration** 關閉

若要使用自訂 JSON 格式，請開啟 **Advanced configuration**。例如，如果代理程式接受 `{"ticket":{"question":"Where is my refund?"}}`，並回傳 `{"reply":{"text":"Your refund was issued"}}`，請將 **Input field in request** 設為 `/ticket/question`，並將 **Output field in response** 設為 `/reply/text`。如果代理程式只接受 ticket，請清除 **Include request_id in the JSON body**

<div style={{maxWidth: 512, margin: '1rem auto'}}>

![匯入支援 API 檔案後註冊代理程式端點，顯示巢狀請求與回應欄位，以及退款問題範例](./assets/eval-register-endpoint.png)

</div>

請點選 **Test and register**。Lens 會呼叫端點一次，並顯示 **Sample question** 與 **Agent reply**。請確認回覆包含您希望 Lens 評分的文字

<details>
<summary>私密端點、驗證，以及回傳工作 ID 的 API</summary>

Lens 伺服器需要能夠連線到端點。對於私密端點或需要 Bearer authentication 的端點，請在註冊前要求您的 Lens 操作員在 Lens 服務上設定 `LENS_AGENT_ENDPOINTS`。請使用確切的 URL，並以環境變數名稱參照 token

```dotenv
LENS_AGENT_ENDPOINTS='[{"url":"https://agent.example.com/invoke","bearer_token_env":"SUPPORT_AGENT_TOKEN"}]'
```

請透過部署的 secret 設定提供 `SUPPORT_AGENT_TOKEN`。對於不需要 token 的私密端點，請省略 `bearer_token_env`

註冊流程預期 POST 回應中包含已完成的答案。對於回傳工作 ID 的 API，請選擇 **New eval > Advanced setup > HTTP API**，設定其輪詢路徑與完成狀態，然後使用 **Run from CLI**

檔案匯入會讀取具有 HTTP 200 JSON 回應的 JSON POST 操作。請將參照的結構描述打包進同一個檔案。對於除了問題與請求 ID 之外還需要固定欄位的請求，請使用 **Advanced setup** 輸入請求 JSON 範本

</details>

### 執行資料集 {#run-the-dataset}

在 **Endpoint registered** 頁面，請點選 **New eval**。請選取 **Dataset** 與 **Agent**，確認修訂版本與案例數量，然後點選 **Run eval**。Lens 會為每個案例傳送一個問題，並開啟該次執行。評判會根據案例的預期答案，為每個回覆評分

<div style={{maxWidth: 512, margin: '1rem auto'}}>

![使用 Refund tickets 資料集、Baseline support 代理程式，以及修訂版本 1 的兩個案例建立新評估](./assets/eval-select-dataset-agent.png)

</div>

### 比較模型或部署 {#compare-a-model-or-deployment}

請先執行您目前的部署。請以第二個名稱（例如 **Candidate support**）註冊提供另一個模型或版本的端點。請開啟已儲存的評估，選取該部署，然後點選 **Invoke agent endpoint**。兩次執行使用相同的資料集修訂版本。每個端點呼叫的模型是在代理程式中設定的

請開啟失敗的案例，查看改變的回覆。在此範例中，基準通過了兩個退款案例。候選項目通過其中一個。在另一個案例中，預期答案表示退款已經發放，但它卻說 42 美元的退款仍在處理中

![Candidate support 執行出現一處迴歸，所選代理程式回覆表示退款仍在處理中](./assets/eval-endpoint-regression.png)

即使代理程式沒有傳送任何追蹤，Lens 也會為 HTTP 回覆評分。如果代理程式已經將追蹤匯出至此 Lens 工作區，請在頂層 `trace_id` 欄位中回傳其 OpenTelemetry trace ID，以將案例連結到記錄的執行

## 建立評估 {#create-an-eval}

對於在您的專案或 CI 中執行的評估，您需要一個[資料集](./datasets.md)、建立評估的權限，以及可以在自己的環境中執行的代理程式。LLM 評判還需要在 **Settings > Models & analysis** 中設定模型。確定性評分器不需要評判

請開啟 **Evals > New eval**。如果您看到資料集與端點選擇器，請選擇 **Advanced setup**。請為評估命名、選擇資料集與代理程式，然後選取 **Scorers** 與 **Pass criteria**。選擇 **Create eval**。評估每次執行時都會使用資料集的最新修訂版本

儲存定義並不會執行您的代理程式。**No runs yet** 畫面會為此評估提供一個 Python 測試，以及 CI 用的 **Connect GitHub** 選項

## 在您的專案中執行 {#run-it-in-your-project}

在代理程式專案中安裝 [Lens SDK](https://github.com/BerriAI/lens/tree/main/src/sdk#install)。目前的 Python 測試 API 是原始碼預覽版，因此請使用相符的原始碼建置，不要假設較舊的 wheel 已包含它。您的環境還需要代理程式的相依性、模型憑證與工具存取權

將 `LENS_BASE_URL` 設為該環境可連線的 Lens 或已連接閘道來源。將 `LENS_API_KEY` 設為可以讀取資料集並寫入評估執行的憑證。請將兩者都保存在您的環境或 secret 管理工具中

在已儲存的評估中開啟 **Python test: tests/test_lens_eval.py**，並將它複製到專案中的相同路徑。將範例代理程式的匯入與呼叫換成您真正的進入點。記錄其實際輸出與 trace ID，然後在專案目錄中執行：

```sh
python -m pytest tests/test_lens_eval.py -v
```

回到 Lens 中的評估。執行應會出現，並附有判定，以及每個案例與每次試驗的結果。若要使用 CI，請使用 **Connect GitHub** 來準備存放庫的測試 workflow 與憑證

## 讀取失敗的執行 {#read-a-failed-run}

開啟一次執行，再開啟失敗的案例。比較其輸入、實際輸出、預期回應與評分器結果。如果已連結追蹤，請開啟它以檢查代理程式的步驟

![評估執行，顯示其判定、案例結果，以及所選案例的記錄對話](/img/lens/evals-demo.png)

*Lens UI 預覽中的示範資料*

相容的基準可讓 Lens 顯示哪些案例改善或退步。請對相同的資料集修訂版本與評分規則執行基準與候選項目。缺少基準並不代表測量到的改善

如果沒有出現任何執行，請檢查測試的 Lens 位址、憑證與已儲存的評估名稱。如果以追蹤為依據的評分器找不到證據，請檢查追蹤是否記錄了評估的代理程式名稱、版本與 `deployment.environment=eval`。相關需求請參閱 [SDK 測試指南](https://github.com/BerriAI/lens/tree/main/src/sdk#python-agent-tests)
