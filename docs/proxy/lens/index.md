---
slug: /proxy/lens
title: LiteLLM Lens
description: 使用 LiteLLM Lens 檢查代理程式執行、從追蹤產生報告，並測試對代理程式的變更。
image: /img/lens/lens_hero_labeled.gif
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# LiteLLM Lens {#litellm-lens}

LiteLLM Lens 會記錄您的代理程式對話、模型呼叫與工具呼叫。請產生報告，以[瞭解開發人員請求緩慢的原因](./reports.mdx#trace-a-slow-developer-request)，或尋找多次執行中的模式。

:::info Beta
Lens 目前為 [Beta](../../development_stages.md#beta)。[加入搶先體驗名單](https://forms.gle/3GC1Ner4vjthGWi18)。
:::

<LensScreenshot src="/img/lens/lens_hero_labeled.gif" alt="代理程式群從 LiteLLM 閘道流入每次執行的一筆追蹤，而 LiteLLM Lens 則將改進回饋回去。" maxWidth="min(90%, 720px)" />

## 開始使用 {#get-started}

如果您的團隊已經在執行 Lens，請[送出您的第一筆追蹤](./first-trace.md)。若要在本機試用 Lens，請先啟動 Docker，然後在一個空資料夾中執行以下指令：

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

開啟 [http://localhost:4318/ui/](http://localhost:4318/ui/)，然後貼上該指令印出的設定權杖。您不需要 LiteLLM 閘道、Kubernetes 或模型提供者金鑰。[獨立快速入門](./deployment/local.md)涵蓋登入與第一筆追蹤。

若要為團隊執行 Lens，請使用[伺服器上的 Docker Compose](./deployment/server.md)或 [Kubernetes](./deployment/kubernetes.md)。若要使用您現有的 LiteLLM 登入與團隊權限，請[將 Lens 連接至您的閘道](./deployment/litellm.md)。

## Lens 如何運作 {#how-lens-works}

請在 Lens 中開啟 **Demo data**，以瀏覽下方顯示的範例執行。

**1. 擷取您代理程式的追蹤**

將追蹤從您的代理程式傳送到 Lens。[開啟一筆追蹤](./traces.md)，即可查看執行的輸入、回應、工具呼叫、延遲與成本。

<LensScreenshot src="/img/lens/traces-list-demo.png" alt="Lens Traces 頁面，顯示支援代理程式的執行，包含輸入、持續時間、成本、發現與使用者意見回饋。" maxWidth="min(90%, 640px)" />

**2. 找出您的代理程式不足之處**

[執行調查](./investigations.md)，以找出您追蹤中重複出現的問題。請檢閱[發現](./findings.md)，其中包含範例、建議的修正方式，以及每個問題發生的頻率。

<LensScreenshot src="/img/lens/findings-demo.png" alt="Lens 發現，顯示重複的訂單查詢、建議轉交支援團隊，以及受影響追蹤的比例。" maxWidth="min(90%, 640px)" />

**3. 將這些執行轉成測試案例**

請將執行儲存到[資料集](./datasets.md)，並加入您預期的回應。匯出資料集，以測試對代理程式提示詞、工具或模型的變更。

<LensScreenshot src="/img/lens/datasets-demo.png" alt="Lens 資料集，包含支援請求、記錄的回覆、預期回應，以及 Export JSONL 按鈕。" maxWidth="min(90%, 640px)" />

## 功能指南 {#feature-guides}

- [產生報告](./reports.mdx)，以回答「這筆請求把時間花在哪裡？」這類問題。
- [設定警示](./alerts.md)，以掌握緩慢的執行或失敗的模型呼叫。
- [執行評估](./evals.md)，以對照已儲存的範例測試對代理程式的變更。
