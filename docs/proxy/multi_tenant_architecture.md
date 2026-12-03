---
title: 身分與租戶
description: 了解 LiteLLM 請求以哪個身分執行，以及組織、團隊、使用者、金鑰、服務帳戶與客戶如何彼此搭配。
keywords: [多租戶, 多租戶架構, 租戶, 身分, 組織, 團隊, 團隊成員, 內部使用者, 虛擬金鑰, 服務帳戶, 客戶, 終端使用者, 使用者管理階層]
---

# 身分與租戶 {#identities-and-tenancy}

一個 LiteLLM proxy 可以為您公司內的多個租戶提供服務，例如業務單位、團隊與環境，同時讓他們的模型存取、支出與管理保持分離。每個請求都以一個憑證執行，而該憑證決定了請求可以存取哪些模型、哪些預算可以封鎖它，以及支出會記到哪裡。

本頁定義每個身分及其巢狀關係。如需了解每種請求適用的預算，請參閱[預算優先順序](./access_management/inheritance.md#budgets)。如需設定預算，請參閱[預算](./budgets.md)。

## 身分 {#identities}

```mermaid
flowchart TB
  accTitle: LiteLLM 身分及其巢狀關係
  accDescr: 一個組織包含多個團隊。內部使用者以團隊成員的身分加入團隊。金鑰屬於內部使用者、團隊或兩者。服務帳戶金鑰屬於團隊，沒有使用者擁有者。請求也可以指名客戶，客戶是外部身分，絕不是內部使用者。
  ORG["組織<br/>(企業版)"] -->|包含| TEAM["團隊"]
  USER["內部使用者<br/>(proxy 角色)"] -->|以此身分加入| MEMBER["團隊成員<br/>(團隊角色 admin 或 user)"]
  MEMBER -->|隸屬於| TEAM
  USER -->|擁有| PKEY["個人金鑰<br/>使用者，無團隊"]
  MEMBER -->|擁有| TKEY["團隊金鑰<br/>使用者與團隊"]
  TEAM -->|擁有| SAKEY["服務帳戶金鑰<br/>團隊，無使用者"]
  PKEY & TKEY & SAKEY -->|驗證| REQ["LLM 請求"]
  REQ -.->|"透過 user 欄位或客戶標頭指名"| CUST["客戶或終端使用者<br/>(外部)"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

| 身分 | 是什麼 | 適用時機 |
| --- | --- | --- |
| 組織 | 團隊的企業版父層級，擁有自己的模型清單、彙總預算與 org 管理員。 | 將某個業務單位或租戶的團隊歸在一起，並委派其管理權。 |
| 團隊 | 一群共用模型、權限與彙總預算的內部使用者。團隊也是一個預算層級：其預設的每位成員額度 `team_member_budget` 會限制團隊內的每位成員。 | 適用於請求共用政策的專案或業務單位，或是獲得相同額度的一群人。 |
| 專案 | 團隊的企業版子分區。金鑰可以屬於某個專案，而專案有自己的模型與預算。 | 在一個團隊內區分不同的使用情境。請參閱[專案管理](./project_management.md)。 |
| 內部使用者 | 擁有 LiteLLM 帳戶的人，例如以 SSO 登入的員工。擁有一個 proxy 角色與可選的個人預算。 | 任何使用 Admin UI 或擁有金鑰的人。 |
| 團隊成員 | 內部使用者在某個團隊中的成員身分，團隊角色為 `admin` 或 `user`，並有可選的成員預算。 | 在團隊彙總上限仍然適用的情況下，限制某人在團隊內的支出。請參閱[團隊成員預算](./team_member_budgets.md)。 |
| 虛擬金鑰 | 擁有自己的存取權與可選限制的憑證，範圍限於內部使用者、團隊或兩者。您也可以[將 JWT 宣告對應到金鑰](./jwt_key_mapping.md)。 | 直接向 proxy 驗證的 API 用戶端。請參閱[虛擬金鑰](./virtual_keys.md)。 |
| 服務帳戶 | 沒有使用者擁有者的團隊自有虛擬金鑰。 | 人員離職後仍須持續運作的正式環境工作負載。請參閱[服務帳戶](#service-accounts)。 |
| 客戶或終端使用者 | 您應用程式所服務的人或帳戶，於每次請求中指名。會增加支出歸屬與自己的預算，且絕不會驗證任何人身分。 | 依您產品的每位客戶追蹤並限制支出。請參閱[客戶](#customers)。 |
| Proxy 管理員 | 內部使用者身上的平台級 `proxy_admin` 角色。主金鑰也具備 proxy 管理員身分。 | 管理整個 proxy。 |

團隊、內部使用者、虛擬金鑰與服務帳戶皆可在開源版中使用。組織與專案需要企業版授權，因此在開源版中，團隊就是最高層級的租戶邊界。

一個組織包含多個團隊，而一個團隊可以包含多個專案。金鑰屬於內部使用者、團隊或兩者，也可以直接指名某個專案或組織。當組織設有 `max_budget` 時，LiteLLM 會拒絕高於該值的團隊 `max_budget`；當組織設有模型清單時，LiteLLM 會要求團隊的模型必須來自該清單。每個團隊都是單獨與組織比較，因此各團隊的預算加總可以超過組織的預算。請求時，LiteLLM 會依據組織的總支出檢查組織的上限，同時檢查團隊與金鑰各自的上限。

## 服務帳戶 {#service-accounts}

服務帳戶是沒有使用者擁有者的團隊金鑰，可透過 `/key/service-account/generate` 或從 Admin UI 建立。LiteLLM 會清除傳送到該端點的任何 `user_id`，因此金鑰絕不會承接某人的角色、個人預算或生命週期。刪除內部使用者會刪除所有 `user_id` 為該使用者的金鑰，因此服務帳戶上的工作負載在其建立者離職後仍會繼續運作。如需設定方式，請參閱[服務帳戶](./service_accounts.md)。

服務帳戶不能擔任管理員角色。金鑰的 proxy 角色（例如 `proxy_admin`）來自擁有它的內部使用者，而服務帳戶沒有擁有者可繼承角色。在自己的團隊中，LiteLLM 會將服務帳戶視為具有 `user` 團隊角色的成員。它只能為自己的團隊呼叫 `/key/generate` 與 `/key/update`，而且只有在團隊的[團隊成員權限](./access_control.md#team-member-permissions)允許成員這麼做時才可以。由於它沒有使用者，其請求絕不會觸及個人上限或團隊成員上限。如需了解適用的上限，請參閱[預算優先順序](./access_management/inheritance.md#budgets)。

如需進行管理員自動化，請為該工具建立具備所需角色的內部使用者，並以該 `user_id` 產生金鑰。金鑰會以擁有者的角色行事：`proxy_admin` 可進行 proxy 層級的變更，`proxy_admin_viewer` 僅可唯讀存取，org admin 可管理一個組織，團隊 `admin` 可管理一個團隊。主金鑰也可以使用，但它擁有所有權限，而且您無法限定其範圍。

## 客戶與終端使用者 {#customers}

客戶（也稱為終端使用者）是您的應用程式所服務的對象。LiteLLM 會從請求中讀取客戶 ID：`x-litellm-customer-id` 或 `x-litellm-end-user-id` 標頭、您在 `general_settings.user_header_mappings` 中對應到 `customer` 角色的標頭，或是請求主體中的欄位，例如 OpenAI 的 `user` 欄位或 `metadata.user_id`。

這些欄位都不會選定內部使用者。適用上限的內部使用者一律來自憑證，也就是金鑰的擁有者，或 JWT 或 SSO 工作階段中的使用者。在以下請求中，LiteLLM 會將 Alice 驗證為 `$ALICE_KEY` 的擁有者，並將 `bob` 記錄為客戶：

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hi"}],
    "user": "bob"
  }'
```

Alice 的上限與沒有該欄位時完全相同，支出記錄也會將她記為使用者。`bob` 會被查為客戶，因此 `bob` 的客戶預算也可以封鎖此請求。即使也有名為 `bob` 的內部使用者，此請求仍然不會以該使用者身分執行，其個人預算也不適用。

對於新的整合，請使用[客戶管理](./customers.md)，它會將客戶追蹤為各自的組織、團隊與成員。這些客戶記錄與 LiteLLM 內部的組織、團隊與使用者是分開的。`user` 欄位、客戶 ID 標頭與 `/customer/*` API 請參閱[舊版終端使用者追蹤](./legacy_end_users.md)。

## 角色與委派 {#roles-and-delegation}

管理權限遵循相同的階層。Proxy 角色存在於內部使用者身上：`proxy_admin`、`proxy_admin_viewer`、`internal_user` 與 `internal_user_viewer`。使用者透過組織成員身分在每個組織中擔任 `org_admin`，而團隊成員身分則帶有 `admin` 或 `user` 的團隊角色。Proxy 管理員建立組織並指派 org 管理員，org 管理員管理其組織內的團隊與使用者，團隊管理員則管理自己團隊的成員與金鑰，以及 proxy 管理員允許團隊管理員編輯的團隊設定。如需完整的角色矩陣，請參閱[以角色為基礎的存取控制](./access_control.md)；如需了解使用者如何管理自己的金鑰，請參閱[內部使用者自助服務](./self_serve.md)。[稽核記錄](./audit_logs.md)會記錄管理變更。

## 模型、MCP 伺服器與代理程式的存取 {#access-to-models-mcp-servers-and-agents}

團隊與金鑰也帶有模型、MCP 伺服器與代理程式的存取權。[存取群組](./access_groups.md)會將這些資源打包，讓您可以一次授予多個團隊或金鑰。如需了解金鑰的存取權如何與其團隊的存取權結合，請參閱[存取繼承](./access_management/inheritance.md)，各資源的頁面則有 [LLM](./access_management/llm.md)、[MCP](./access_management/mcp.md) 與[代理程式](./access_management/agents.md)存取頁面。如需從您的身分提供者建立使用者與團隊，請參閱[布建使用者、團隊與金鑰](./identity_provisioning.md)。

## 常見租戶模式 {#common-tenancy-patterns}

以下說明這些身分如何對應到一家公司。這些只是示意，並非設定指南。

**部門。**為每個部門建立一個組織，組織內每個群組各建立一個團隊。組織的上限會限制部門的總支出，每個團隊的上限則限制該團隊。在開源版中，每個群組使用一個團隊，並接受沒有部門層級上限或 org 管理員的事實。

**環境。**將正式環境、預備環境與開發環境放在不同的團隊。每個團隊都有自己的模型、上限與速率限制，因此開發流量無法花用正式環境的預算。正式環境工作負載使用服務帳戶執行，開發人員則使用成員金鑰。

**額度層級。**如需為不同群組的人提供不同的每月額度，請為每個層級建立一個團隊，並設定每個團隊的 `team_member_budget`。如[分層 SSO 預算](./identity_provisioning.md#tiered-sso-budgets)所示，請從您的身分提供者將人員對應到某個層級。
