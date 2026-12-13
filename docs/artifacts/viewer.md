---
description: 選擇讀者可以開啟哪些 HTTPS 連結、載入哪些圖片，以及 HTML artifact 可以呼叫哪些 API。
---

# 允許外部連結、圖片與資料 {#allow-external-links-images-and-data}

<SinceVersion v="1.115.0" />

預設情況下，artifacts 可以顯示嵌入的圖片並執行內嵌 JavaScript。外部連結、遠端圖片與即時資料為關閉狀態。proxy 管理員可以為閘道分別允許每一項。

這些權限在已登入讀者開啟非公開 artifact 時適用。公開頁面與藝廊預覽永遠不會取得這些權限，即使檢視者已登入也一樣。

## 選擇目的地 {#choose-destinations}

在儀表板中開啟 **Artifacts** 並選取 **Artifact settings**。選擇一個設定、每行輸入一個目的地，然後選取 **Save changes**。每個清單最多接受 100 個項目。

| 設定 | 要輸入的內容 | 讀者看到的內容 |
|---|---|---|
| **External links** | 選擇 **Specific domains** 並輸入主機，例如 `docs.example.com`。 | 讀者在新索引標籤開啟之前先確認目的地。 |
| **External images** | 選擇 **Specific domains** 並輸入主機，例如 `images.example.com`。 | 讀者開啟頁面時圖片自動載入。 |
| **External data** | 選擇 **Specific HTTPS origins** 並輸入來源，例如 `https://api.example.com`。 | HTML 指令碼可以自動向該 API 送出請求。 |

對於連結與圖片，`*.example.com` 符合子網域。另行加入 `example.com` 以包含網域本身。只有連結提供 **Any HTTPS destination**。指向同一頁面區段的連結與內嵌 JavaScript 控制項無需外部連結權限即可運作。

對於資料，請包含配置與任何非標準連接埠。省略路徑、萬用字元與憑證。一個來源允許對該來源的**每一個路徑**送出請求。只允許受信任的 API。LiteLLM 不提供任何憑證，而且 API 必須允許跨來源請求（CORS），指令碼才能讀取回應。

## 在設定中管理目的地 {#manage-destinations-in-configuration}

若要在 `config.yaml` 中管理一個設定，請將其清單直接加入 `general_settings.artifact_settings` 之下，然後重新啟動閘道。將這些範例目的地替換為您信任的目的地。

```yaml
general_settings:
  artifact_settings:
    allowed_link_domains: ["docs.example.com"]
    allowed_image_domains: ["images.example.com", "*.images.example.com"]
    allowed_data_origins: ["https://api.example.com"]
```

已設定的清單會顯示為 **Managed by config**。空清單（`[]`）會關閉該權限。省略欄位可讓管理員在儀表板中管理它。僅對於連結，`["*"]` 允許任何 HTTPS 目的地。如果已儲存的儀表板清單無效，LiteLLM 會將該清單視為空，並保留其他有效的設定。

若要檢查設定，請開啟一個帶有指向允許網域連結的私人 artifact。選取連結，並確認 **Open external link?** 顯示預期的目的地。選擇 **Open link** 繼續。

## 頁面如何顯示 {#how-pages-are-shown}

Markdown 支援大綱、表格、清單與程式碼區塊。它將嵌入的 HTML 顯示為文字。被封鎖的連結顯示為文字，被封鎖的圖片顯示其替代文字。

儀表板在將 HTML 載入沙箱框架之前檢查存取權。請保持 CSS 與 JavaScript 內嵌。頁面無法讀取儀表板的 cookie 或儲存空間、導覽儀表板、提交表單或開啟彈出視窗。

沙箱不保證瀏覽器不會建立外部連線。WebRTC 等瀏覽器功能仍可聯絡其他網站。在與頁面互動之前，請檢查是誰發佈了它。永遠不要在 artifact 中輸入密碼或 API 金鑰。
