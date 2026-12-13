---
description: 將本機報告連同其截圖、Markdown 文件或單張圖片發佈為私人的 LiteLLM artifact。
---

# 發佈本機檔案 {#publish-local-files}

<SinceVersion v="1.115.0" />

當您已經有一份報告在磁碟上時，請使用 `litellm_publish_files`。您的[已連接代理程式](../mcp_artifacts.md#connect-your-client)需要權限讀取您選取的檔案，並向您的閘道送出 HTTP POST。閘道需要[共用 Redis](#gateway-setup)。

## 發佈附截圖的報告 {#publish-a-report-with-screenshots}

假設 `report.html` 使用 `images/chart.png` 作為一張圖片的來源。在您的程式設計代理程式中開啟該報告的資料夾，並試試這個提示詞。

```text
Use litellm_publish_files to publish
report.html and images/chart.png
as one private LiteLLM artifact.
Call it "Weekly report" and give
me the link.
```

開啟連結，確認圖表有出現。LiteLLM 會將圖片嵌入頁面，因此讀者無需存取您的資料夾即可看到它。請代理程式更新同一個 artifact，以保留連結及其受眾。

您也可以發佈單一 UTF-8 Markdown（`.md`）或 HTML（`.html`、`.htm`）檔案，或一張 PNG、JPEG 或 WebP 圖片。只有 HTML 可以包含額外檔案。請恰好包含本機 `img src` 路徑所參照的圖片。樣式與指令碼請保持內嵌。

## 閘道設定 {#gateway-setup}

如果閘道已經使用共用 Redis 進行協調，請略過此步驟。否則，請 proxy 管理員透過閘道的密鑰管理員設定 `REDIS_URL`，將以下區塊加入每個複本上的 `config.yaml`，然後重新啟動閘道。

```yaml
general_settings:
  coordination_redis:
    url: os.environ/REDIS_URL
```

重新整理用戶端的工具清單。如果閘道限制工具，請同時允許 `litellm_publish_files` 與 `litellm_publish_artifact`。對於代理程式直接撰寫的文件，請[內嵌發佈內容](../mcp_artifacts.md#tools)，無需 Redis。

## 自訂 MCP 用戶端 {#custom-mcp-clients}

請在五分鐘內完成上傳。兩次 MCP 呼叫使用同一個使用者金鑰，並在每次呼叫中包含 `"litellm_tool_target": "litellm_artifacts"`。

1. 以 `files` 陣列呼叫 `litellm_publish_files`。每個檔案送出其相對 `name`、位元組 `size` 與小寫十六進位 `sha256`。將 HTML 檔案放在最前面，後面接其圖片。您可以選擇性地在 `files` 旁傳入 `title`，以及在更新時傳入 `artifact_id`。
2. 將回傳的 `upload_path` 對閘道來源（配置、主機與連接埠）解析。它包含任何閘道路徑前置詞。向同一個閘道 POST `multipart/form-data`，每個檔案一個 `files` 部分，依宣告的順序。不要送出任何憑證，也不要跟隨重新導向。
3. HTTP 200 之後，再次呼叫 `litellm_publish_files`，只帶 `litellm_tool_target` 與回傳的 `upload_id`。此呼叫會發佈頁面並回傳其連結。

每位使用者每五分鐘最多可保留 12 次上傳。一次上傳最多可包含 32 個檔案。合併的輸入與完成的頁面都必須在 3 MiB 以內。嵌入圖片會增加其大小，因此如果完成的頁面太大，請壓縮圖片。
