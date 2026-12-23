---
title: 驗證 SPIFFE 工作負載
sidebar_label: SPIFFE 工作負載
description: 讓工作負載使用從 SPIRE 取得的 JWT-SVID 呼叫 LiteLLM，並對應到虛擬金鑰，以取得模型存取權、預算與支出追蹤。
---

# 驗證 SPIFFE 工作負載 {#authenticate-spiffe-workloads}

<SinceVersion v="1.116.0" />

<EnterpriseFeature feature="JWT authentication" />

讓服務與代理程式使用它們既有的 [SPIFFE](https://spiffe.io/docs/latest/spiffe-about/overview/) 身分呼叫 LiteLLM。工作負載會將其短期有效的 JWT-SVID 作為 bearer token 傳送，因此您不需要為它散布或輪替 LiteLLM 金鑰。

## 運作方式 {#how-it-works}

SPIFFE 為每個工作負載提供一個 ID，例如 `spiffe://example.org/agents/research-bot`。[SPIRE](https://spiffe.io/docs/latest/spire-about/) 等發行者會在名為 JWT-SVID 的已簽署 token 中證明該 ID。LiteLLM 透過 [JWT 驗證](./token_auth.md)驗證它，並對設定了 `spiffe_trust_domain` 的發行者套用額外規則。

LiteLLM 會檢查簽章、發行者、對象與到期時間，然後檢查 `sub` 是否為發行者信任網域中的 SPIFFE ID。該 ID 會對應到一把[虛擬金鑰](./virtual_keys.md)，由它提供工作負載的模型、MCP 伺服器、預算與速率限制。

## 前置條件 {#prerequisites}

您需要一個附 PostgreSQL 資料庫的 proxy 與一個名為 `my-model` 的模型，以及一套已註冊您的工作負載的 SPIRE 部署。LiteLLM 必須能夠連到 SPIRE [OIDC Discovery Provider](https://github.com/spiffe/spire/blob/main/support/oidc-discovery-provider/README.md)，它會發佈公開簽署金鑰。

將 SPIRE 伺服器設定中的 `jwt_issuer` 設為 OIDC Discovery Provider 的 URL。未設定 `jwt_issuer` 時，SPIRE 會在 token 中省略 `iss`，而 LiteLLM 會用 `iss` 來選擇信任網域。

```hcl title="server.conf"
server {
  trust_domain = "example.org"
  jwt_issuer   = "https://spire-oidc.example.org"
}
```

## 設定 {#setup}

### 1. 信任 SPIFFE 發行者 {#1-trust-the-spiffe-issuer}

將發行者及其信任網域加入您的 proxy 設定，然後重新啟動 LiteLLM。

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://spire-oidc.example.org"
        jwks_url: "https://spire-oidc.example.org/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "example.org"
```

設定了 `spiffe_trust_domain` 的發行者會以 `sub`（其中存放 SPIFFE ID）查詢虛擬金鑰，並對 ID 沒有對應關係的工作負載回傳 `403`。若要變更任一預設值，請在發行者項目上設定 `virtual_key_claim_field` 或 `unregistered_jwt_client_behavior`。這些發行者不會讀取這兩項設定的全域值。

:::warning 繼續拒絕未對應的工作負載

任何不是 `reject` 的 `unregistered_jwt_client_behavior` 都可能放行沒有對應關係的工作負載。使用 `fallback_team_mapping` 時，除非您[強制執行團隊或角色存取](./access_management/jwt_permissions.md)，否則該工作負載可以呼叫 proxy 上的每個模型。在這些值之下，刪除對應關係並不會撤銷存取權。只有[封鎖虛擬金鑰](./virtual_keys.md)才會。

:::

為 LiteLLM 提供它專屬的對象，不要將它重用於其他服務。收到 JWT-SVID 的服務可以在 token 到期前，將它重播給任何接受相同對象的其他服務。

### 2. 為工作負載建立金鑰 {#2-create-a-key-for-the-workload}

金鑰持有工作負載的權限。工作負載永遠不會看到它。

```bash
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "research-bot", "models": ["my-model"], "max_budget": 50}'
```

### 3. 將 SPIFFE ID 對應到金鑰 {#3-map-the-spiffe-id-to-the-key}

```bash
curl -X POST 'http://localhost:4000/jwt/key/mapping/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "jwt_issuer": "https://spire-oidc.example.org",
    "jwt_claim_name": "sub",
    "jwt_claim_value": "spiffe://example.org/agents/research-bot",
    "key": "<key-from-step-2>"
  }'
```

比對是完全相符且區分大小寫的。沒有萬用字元或路徑前綴對應，因此請註冊每個 SPIFFE ID。請使用對服務或代理程式而言穩定的 ID。每個工作都會變動的 ID 每次都需要新的對應關係。

## 測試驗證 {#test-authentication}

從工作負載擷取一個以 LiteLLM 對象為目標的 JWT-SVID，並將它作為 bearer token 傳送：

```bash
JWT_SVID="$(spire-agent api fetch jwt \
  -audience litellm-proxy \
  -socketPath /tmp/spire-agent/public/api.sock \
  -output json | jq -r '.[0].svids[0].svid')"

curl 'http://localhost:4000/v1/chat/completions' \
  -H "Authorization: Bearer $JWT_SVID" \
  -H 'Content-Type: application/json' \
  -d '{"model": "my-model", "messages": [{"role": "user", "content": "Hello"}]}'
```

同一個 token 也適用於 `/v1/responses`、`/v1/messages`，以及傳送到 `/mcp/` 的 MCP 請求。支出會顯示在對應的金鑰上。

JWT-SVID 是短期有效的。請在目前的 JWT-SVID 到期前，從 Workload API 擷取新的，不要將它存放在環境變數中。

## 信任多個網域 {#trust-more-than-one-domain}

為每個信任網域加入一個 `issuers` 項目。LiteLLM 只會用 token 所屬發行者的金鑰驗證每個 token，因此一個網域無法簽署屬於另一個網域的 ID。

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://spire-oidc.example.org"
        jwks_url: "https://spire-oidc.example.org/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "example.org"
      - issuer: "https://spire-oidc.partner.example"
        jwks_url: "https://spire-oidc.partner.example/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "partner.example"
```

一旦某個項目設定了 `spiffe_trust_domain`，LiteLLM 就會拒絕任何 `sub` 中帶有 SPIFFE ID、但 `iss` 與任何項目都不相符的 token。`issuers` 不是其他 token 的允許清單。沒有 SPIFFE ID 且 `iss` 與任何項目都不相符的 token，會退回使用全域 JWT 設定。當只有這些發行者應該能進行驗證時，請不要設定 `JWT_PUBLIC_KEY_URL` 與 `litellm_jwtauth.public_key_url`。

## LiteLLM 會檢查什麼 {#what-litellm-checks}

這些規則適用於設定了 `spiffe_trust_domain` 的發行者。其他發行者維持正常的 [JWT 規則](./jwt_auth_reference.md#provider-compatibility)。

| token 的部分 | 規則 |
| --- | --- |
| `sub` | 必填。發行者信任網域中的有效 SPIFFE ID，`spiffe://` 與信任網域皆為小寫。子網域不相符。 |
| `aud` | 必填。包含已設定的 `audience`。 |
| `exp` | 必填，且不在過去。 |
| 演算法 | RS256、RS384、RS512、ES256、ES384、PS256、PS384 或 PS512。 |
| `typ` 標頭 | 若有，則為 `JWT` 或 `JOSE`。 |
| 簽署金鑰 | 其 `use` 為 `jwt-svid`、`sig` 或不存在。永遠不會使用 X.509-SVID 金鑰。 |

`spiffe_trust_domain` 是裸的小寫名稱，例如 `example.org`，不含 `spiffe://`。當名稱無效或為 null 時，LiteLLM 不會啟動，這包括 `os.environ/` 參照到未設定的變數。當同一個發行者上的 `disable_audience_validation` 為 `true`，或另一個項目有相同的 `issuer` 時，它也不會啟動。

## 限制 {#limitations}

LiteLLM 只接受 JWT-SVID。它不接受 X.509-SVID，也不從用戶端憑證讀取 SPIFFE ID，也不會使用 Workload API 取得自己的 SVID 來呼叫模型提供者或 MCP 伺服器。若要在您的 ingress 要求用戶端憑證，請參閱[使用 mTLS 的用戶端驗證](./deploy/mtls.md)。

不支援 ES512 與 ML-DSA 簽章。

SPIFFE 發行者會開啟虛擬金鑰對應，這會影響整個 proxy，而不只是 SPIFFE 工作負載。只要有任何發行者設定了 `spiffe_trust_domain`，LiteLLM 就不接受 `POST /token` 的 [ID-JAG](./id_jag/resource_app.md)，MCP 閘道也不會將身分提供者 token 換成 LiteLLM 憑證。它也會拒絕使用 Okta 或 Microsoft Entra token 進行驗證的 [Agent Identity](./agent_identity/overview.md) 代理程式。若要使用那些功能，請在獨立的 proxy 上執行 SPIFFE 驗證。

## 金鑰輪替 {#key-rotation}

LiteLLM 會將發行者的簽署金鑰快取 `public_key_ttl` 秒，預設為 600 秒，且不會為未知的 `kid` 提早擷取它們。SPIRE 會在用新金鑰簽署前先發佈它，因此排定的輪替不會有空窗。若您手動啟用新的授權單位，請在準備與啟用之間至少等待 `public_key_ttl`。

您在 SPIRE 中撤銷的金鑰會一直受信任，直到快取到期為止；若 LiteLLM 無法連到發行者，還會再延長最多 `public_key_stale_ttl`。若要立即停止一個工作負載，請[封鎖其虛擬金鑰](./virtual_keys.md)。在發行者拒絕未對應工作負載（預設值）時，刪除其對應關係也有效。請參閱[金鑰快取](./jwt_auth_reference.md#caching-public-keys)。

## 疑難排解 {#troubleshooting}

| 錯誤 | 應檢查什麼 |
| --- | --- |
| `401` `Issuer (iss) matches no configured SPIFFE issuer` | token 的 `iss` 不存在或與任何發行者項目都不相符。請在 SPIRE 中設定 `jwt_issuer`，並將它與 `issuer` 完全比對，包括任何結尾斜線。 |
| `401` `No matching public key found` | token 是由 LiteLLM 尚未擷取的金鑰簽署的。手動輪替後，請等待 `public_key_ttl`。 |
| `401` `Audience doesn't match` | 使用已設定的 `audience` 請求 token。 |
| `401` `Subject (sub) is not a SPIFFE ID` | 發行者簽署了不是 JWT-SVID 的 token，或 `sub` 中的配置或信任網域有大寫字母。 |
| `401` `Subject (sub) is not in the issuer's SPIFFE trust domain` | 該 ID 屬於另一個信任網域。請檢查 `spiffe_trust_domain` 與簽署 token 的發行者。 |
| `401` `Token Expired` | 擷取新的 JWT-SVID。 |
| `403` `JWT Key Mapping: No registered mapping` | token 有效，但其 SPIFFE ID 沒有對應關係。請將 `jwt_claim_value` 與完整 ID 比對，包括大小寫。 |

## 相關指南 {#related-guides}

請參閱[將身分對應到虛擬金鑰](./jwt_key_mapping.md)以更新或刪除對應關係，並參閱 [JWT 設定參考](./jwt_auth_reference.md)以瞭解每個發行者設定。
