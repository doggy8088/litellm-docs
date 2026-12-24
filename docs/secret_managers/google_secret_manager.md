# Google Secret Manager {#google-secret-manager}

<EnterpriseFeature />

支援 [Google Secret Manager](https://cloud.google.com/security/products/secret-manager)

1. 將 Google Secret Manager 詳細資料儲存在您的環境中

```shell 
GOOGLE_SECRET_MANAGER_PROJECT_ID="your-project-id-on-gcp" # example: adroit-crow-413218
```

選用參數

```shell
export GOOGLE_SECRET_MANAGER_REFRESH_INTERVAL = ""            # (int) defaults to 86400
export GOOGLE_SECRET_MANAGER_ALWAYS_READ_SECRET_MANAGER = ""  # (str) set to "true" if you want to always read from google secret manager without using in memory caching. NOT RECOMMENDED in PROD
```

2. 新增至 proxy config.yaml 
```yaml
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_base: https://exampleopenaiendpoint-production.up.railway.app/
      api_key: os.environ/OPENAI_API_KEY # this will be read from Google Secret Manager

general_settings:
  key_management_system: "google_secret_manager"
```

您現在可以透過啟動您的 proxy 來測試這一點： 
```bash
litellm --config /path/to/config.yaml
```

[快速測試 Proxy](/docs/proxy/quick_start#using-litellm-proxy---curl-request-openai-package-langchain)

## 儲存虛擬金鑰 {#store-virtual-keys}

<SinceVersion v="1.115.0" />

若要將新的 LiteLLM 虛擬金鑰儲存在 Google Secret Manager 中，請在 proxy 的金鑰管理設定中啟用 `store_virtual_keys`。請授予 proxy 的 Google 身分在已設定專案中建立密鑰、新增版本與刪除受管理密鑰的權限。

```yaml
general_settings:
  key_management_system: google_secret_manager
  key_management_settings:
    store_virtual_keys: true
```

LiteLLM 會在產生虛擬金鑰時建立密鑰、在輪替金鑰時新增版本，並在刪除金鑰時刪除密鑰。Google Secret Manager 使用扁平 ID。LiteLLM 會將不支援的字元替換為連字號，並視需要修剪前綴，以符合 ID 長度上限。它會在每個受管理的虛擬金鑰密鑰 ID 後加上一個連字號，以及原始名稱 SHA-256 雜湊的前 16 個十六進位字元，即使名稱只包含支援的字元也一樣。
