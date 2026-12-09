# Soniox 即時 WebSocket 直通 {#soniox-realtime-websocket-passthrough}

<SinceVersion v="1.115.0" />

透過一把可呼叫 `soniox-rt` 的 LiteLLM 虛擬金鑰，連線至 `wss://<proxy>/soniox?model=soniox-rt`。送出標準的 Soniox 設定框架（setup frame），其中載明後端模型名稱（例如 `stt-rt-v6`），接著送出音訊與控制框架。LiteLLM 會提供其 Soniox API 金鑰，並轉送逐字稿與終端框架。

```yaml
model_list:
  - model_name: soniox-rt
    litellm_params:
      model: soniox/stt-rt-v6
```

在 proxy 上設定 `SONIOX_API_KEY`。`SONIOX_REALTIME_API_BASE` 設定上游 WebSocket URL（預設為 `wss://stt-rt.soniox.com/transcribe-websocket`）。這些 proxy 設定為所有原生 Soniox 工作階段定義上游憑證與 URL。部署層級的 `api_key` 與 `api_base` 若有提供，必須與這些設定相符。

使用 `?model=` 選取 LiteLLM 模型群組。若您未指定，LiteLLM 會優先選用由未排定淘汰日期的模型所支援的群組。若有多個同樣有效的群組，您必須明確指定群組名稱。設定框架必須載明為該群組選定的後端。

## Proxy 拒絕連線的原因 {#why-the-proxy-refuses-a-connection}

- 該群組必須包含一個符合資格、適用於整個 proxy 的 Soniox 即時部署，且其每秒價格為正數。萬用字元部署與僅供團隊使用的部署會被排除。模型存取權、已封鎖的部署設定、端點限制、路由篩選條件與區域限制仍然適用。群組中符合資格的部署必須在區域、後端模型與價格上一致。
- 此路由不允許部署專屬的並行限制、預算、速率配額或具名憑證。這適用於 `max_parallel_requests`、`max_budget`、`rpm`、`tpm`、`itpm`、`otpm`、`rpd`、`tpd` 與 `litellm_credential_name`。路由器提供者預算與以標籤為基礎的部署路由也會導致拒絕。
- 若有適用的防護欄、內容審核回呼或政策，而原生轉送無法執行，我們就會拒絕。這包括部署層級的防護欄，以及適用於該請求的 `default_on` 防護欄。請查看 proxy 記錄以了解拒絕原因。
- 適用於整個 proxy 的並行請求限制，或舊限制器施加的金鑰並行限制，都會導致拒絕。受支援的虛擬金鑰並行限制會在約 59 分鐘後關閉工作階段。當該時間到達，或虛擬金鑰或 JWT 已過期時，LiteLLM 會以代碼 `4001` 關閉作用中的 socket。

## 支出與設定限制 {#spend-and-setup-limits}

LiteLLM 會就上游串流時間收費（包括閒置時間與 keepalive），並在串流結束時記錄該筆費用。因此，開啟中的串流可能在支出實際記錄之前就超出預算。原生路由不允許在設定中使用自訂上下文、翻譯或代理程式文字，因為 Soniox 會就這些項目另外收費。空的上下文字串會被視為沒有上下文。
