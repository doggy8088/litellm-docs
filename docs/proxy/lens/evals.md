---
title: 評估
description: 定義可重複的代理程式測試、對已儲存的資料集執行您的程式碼，並在 Lens 中檢查失敗與基準比較。
slug: /proxy/lens/evals
---

# 評估 {#evals}

{/* keep-version-note: This walkthrough covers the Lens UI preview, which ships independently of LiteLLM releases. */}

評估會對固定的資料集執行您的代理程式並為結果評分。請用它在程式碼變更發布前捕捉迴歸。Lens 會儲存案例、評分規則、通過標準與結果；您的專案或 CI 執行器負責執行代理程式

![評估執行，顯示其判定、案例結果，以及所選案例的記錄對話](/img/lens/evals-demo.png)

*Lens UI 預覽中的示範資料*

## 建立評估 {#create-an-eval}

您需要一個[資料集](./datasets.md)、建立評估的權限，以及可以在自己的環境中執行的代理程式。LLM 評判還需要在 **Settings > Models & analysis** 中設定模型。確定性評分器不需要評判

開啟 **Evals > New eval**。為評估命名、選擇代理程式與資料集修訂版本，然後選取 **Scorers** 與 **Pass criteria**。選擇 **Create eval**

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

開啟一次執行，再開啟失敗的案例。比較其輸入、實際輸出、預期回應與評分器結果。開啟連結的追蹤，以檢查代理程式的步驟

相容的基準可讓 Lens 顯示哪些案例改善或退步。請對相同的資料集修訂版本與評分規則執行基準與候選項目。缺少基準並不代表測量到的改善

如果沒有出現任何執行，請檢查測試的 Lens 位址、憑證與已儲存的評估名稱。如果以追蹤為依據的評分器找不到證據，請檢查追蹤是否記錄了評估的代理程式名稱、版本與 `deployment.environment=eval`。相關需求請參閱 [SDK 測試指南](https://github.com/BerriAI/lens/tree/main/src/sdk#python-agent-tests)
