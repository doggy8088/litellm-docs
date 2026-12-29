# IP 位址篩選 {#ip-address-filtering}

<EnterpriseFeature />

限制哪些 IP 可以呼叫 proxy 端點。

```yaml
general_settings:
  allowed_ips: ["192.168.1.1"]
```

**預期回應**（如果 IP 未列出）

```bash
{
    "error": {
        "message": "Access forbidden: IP address not allowed.",
        "type": "auth_error",
        "param": "None",
        "code": 403
    }
}
```

## 同一主機上的反向 proxy {#behind-a-reverse-proxy-on-the-same-host}

LiteLLM 啟動時使用的伺服器（uvicorn 與 gunicorn）會從來自 `127.0.0.1` 的連線，以 `X-Forwarded-For` 取得用戶端位址，除非 `FORWARDED_ALLOW_IPS` 環境變數另有指示。同一主機上的反向 proxy 需要這一點才能傳遞真正的用戶端位址，但這也表示任何從該主機連線的人，都能選擇 `allowed_ips` 所看到的位址。

當 proxy 或虛擬金鑰上設定了 `allowed_ips`、`FORWARDED_ALLOW_IPS` 未設定，且 `general_settings.use_x_forwarded_for` 不是 `true` 時，每個 worker 會在第一次以該清單檢查請求時，記錄一則說明此事的警告。若同一主機上的反向 proxy 位於 LiteLLM 之前，請設定 `FORWARDED_ALLOW_IPS=127.0.0.1,::1`，或將它設為空值以不信任任何轉送者。任一值也會讓警告不再出現。

## 在 Admin UI 中管理允許的 IP {#manage-allowed-ips-in-the-admin-ui}

proxy 管理員可以在 **Admin Settings > Security Settings > Allowed IPs** 底下新增與刪除位址。刪除最後一個位址會把 `allowed_ips` 從已儲存的設定中移除，因此每個 IP 位址都能再次存取 proxy，確認對話框會在您刪除前警告此事。手動設定的空清單 `allowed_ips: []` 會阻擋每個位址，包括 Admin UI 與 master key。
