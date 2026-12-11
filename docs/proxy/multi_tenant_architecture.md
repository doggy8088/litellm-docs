---
title: 身分與租戶
description: LiteLLM 中的組織、團隊、專案、內部使用者、團隊成員、虛擬金鑰、服務帳號與客戶是什麼，以及它們如何相關。
keywords: [multi-tenant, multi-tenancy, tenancy, identities, organizations, teams, team members, internal users, virtual keys, service accounts, customers, end users, user management hierarchy]
---

# 身分與租戶 {#identities-and-tenancy}

{/* keep-version-note */}

一個 LiteLLM proxy 可以服務您公司內的多個租戶，例如事業單位、團隊與環境，並將它們的模型存取、支出與管理彼此分開。本頁定義每個請求背後的身分以及它們如何相關，proxy 管理員可以透過[角色](#roles)委派管理它們。

## 身分 {#identities}

```mermaid
flowchart TB
  accTitle: LiteLLM 身分及其關係
  accDescr: 組織包含團隊，團隊可以包含專案。內部使用者以團隊成員身分加入團隊。金鑰屬於內部使用者、團隊或兩者。服務帳號金鑰屬於團隊且沒有使用者。請求以一個憑證驗證，也可以指名客戶，客戶永遠不是內部使用者。
  ORG["組織 (Enterprise)"] -->|包含| TEAM["團隊"]
  TEAM -->|包含| PROJ["專案 (Enterprise)"]
  USER["內部使用者"] -->|以此身分加入| MEMBER["團隊成員"]
  MEMBER -->|屬於| TEAM
  USER -->|擁有| PKEY["個人金鑰"]
  MEMBER -->|擁有| TKEY["團隊金鑰"]
  TEAM -->|擁有| SAKEY["服務帳號金鑰"]
  PKEY & TKEY & SAKEY -->|驗證| REQ["請求"]
  REQ -.->|指名| CUST["客戶 (end user)"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

| 身分 | 是什麼 | 用於 |
| --- | --- | --- |
| 組織 (Enterprise) | 一組團隊，具有自己的模型清單、預算與組織管理員。 | 由組織管理員管理其團隊的事業單位或區域。 |
| 團隊 | 一組共用模型、金鑰與預算的內部使用者。 | 專案、部門或環境。 |
| 專案 (Enterprise) | 一個團隊的一部分，具有自己的模型與預算。其金鑰也是該團隊的金鑰。 | 一個團隊內分開的使用案例。請參閱[專案管理](./project_management.md)。 |
| 內部使用者 | 具有 LiteLLM 帳號的人，例如以 SSO 登入的員工。具有一個 proxy 角色與選用的個人預算，可以屬於多個團隊。 | 任何使用 Admin UI、從程式設計工具登入或擁有金鑰的人。 |
| 團隊成員 | 內部使用者在一個團隊中的成員身分，具有團隊角色 `admin` 或 `user` 與選用的成員預算。 | 在團隊內限制或委派給一個人。 |
| 虛擬金鑰 | 具有自己的模型與限制的 API 憑證，由內部使用者、團隊或兩者擁有。其支出記錄在金鑰以及其擁有者與團隊上。 | 應用程式與指令碼。個人金鑰適合一位開發人員，成員的團隊金鑰在團隊內保持個人責任。請參閱[虛擬金鑰](./virtual_keys.md)與 [JWT 金鑰對應](./jwt_key_mapping.md)。 |
| 服務帳號 | 沒有擁有使用者的團隊金鑰，以 `/key/service-account/generate` 建立。 | 必須在人員離開時繼續執行的生產工作負載。請參閱[服務帳號](#service-accounts)。 |
| 客戶 (end user) | 您的應用程式服務的人，在每個請求上指名。具有自己的支出與預算，永遠不驗證。 | 追蹤並限制您產品每位客戶的支出。請參閱[客戶與內部使用者](#customers-vs-internal-users)。 |

團隊、內部使用者、虛擬金鑰、服務帳號與客戶在開源版中運作。組織與專案需要 Enterprise 授權，因此在開源版中團隊是頂層租戶，指派團隊角色 `admin` 也需要該授權。

每個請求以一個憑證驗證，虛擬金鑰或內部使用者的工作階段或 JWT，該憑證決定請求以哪個內部使用者與團隊執行，儘管 JWT 用戶端可以以 `x-litellm-team-id` 標頭挑選其團隊之一。當您在組織中建立或更新團隊時，LiteLLM 會拒絕高於組織的團隊 `max_budget` 以及組織未列出的任何團隊模型。它將每個團隊與組織個別比較，因此組織的上限不必涵蓋其團隊上限的總和。

刪除內部使用者會刪除他們擁有的每把金鑰，從團隊移除成員會刪除他們在該團隊中的金鑰，這些金鑰隨後會出現在[已刪除的金鑰](./deleted_keys_teams.md)中。服務帳號金鑰在兩者之後都存續。

## 服務帳號 {#service-accounts}

服務帳號是沒有擁有使用者的團隊金鑰。`/key/service-account/generate` 無論請求傳送什麼都將 `user_id` 設定為 null，因此金鑰永遠不會承擔某人的角色、個人預算或生命週期。設定請參閱[服務帳號](./service_accounts.md)。

服務帳號無法持有管理員角色。金鑰從擁有它的使用者取得其 proxy 角色，因此沒有擁有者的金鑰永遠不會以 proxy 管理員身分行事，LiteLLM 將服務帳號在其自己團隊中的團隊角色固定為 `user`。它僅在團隊的[成員權限](./access_control.md#team-member-permissions)允許成員這樣做時，才能建立或更新該團隊的金鑰，永遠不能為另一個團隊這樣做。

對於管理員自動化，為工具建立具有其所需 proxy 角色的內部使用者，例如用於全 proxy 變更的 `proxy_admin` 或用於唯讀工作的 `proxy_admin_viewer`。若要將其限制在一個組織或團隊，透過 `/organization/member_add` 以 `org_admin` 角色加入該使用者，或透過 `/team/member_add` 以團隊角色 `admin` 加入，兩者都需要 Enterprise。然後給工具一把具有該 `user_id` 的金鑰。將此使用者與任何人的帳號分開，因為刪除使用者會刪除其金鑰。master key 也有效，但它帶有每個權限且無法限定範圍。

## 客戶與內部使用者 {#customers-vs-internal-users}

客戶，也稱為 end user，是您的應用程式服務的人，內部使用者是具有 LiteLLM 帳號的人。您的應用程式以 [Customer Management 標頭](./customers.md#track-customer-spend)或[舊版 end-user 欄位](./legacy_end_users.md#1-make-llm-api-call-w-customer-id)在每個請求上指名客戶。

`user` 請求參數指名客戶，永遠不是內部使用者。個人與團隊成員預算僅對照憑證的使用者檢查，即使具有 `internal_user` 角色的 `user_header_mappings` 項目將支出記到其標頭指名的使用者。此請求以 `$ALICE_KEY` 的擁有者執行，並將 `bob` 記錄為其客戶：

```bash
curl "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "Hi"}], "user": "bob"}'
```

LiteLLM 對照適用於 Alice 金鑰的每個上限檢查請求，也對照 `bob` 的客戶預算檢查。如果內部使用者也名為 `bob`，請求仍不會以該使用者執行，該使用者的個人預算不適用。

## 角色 {#roles}

每位內部使用者具有一個 proxy 角色，例如 `proxy_admin`、`proxy_admin_viewer` 或 `internal_user`。組織成員身分可以為該組織加入 `org_admin`，每個團隊成員身分具有團隊角色 `admin` 或 `user`。proxy 管理員建立組織與團隊，組織管理員管理其組織中的團隊，團隊管理員管理其團隊的成員與金鑰。每個角色可以做什麼請參閱[以角色為基礎的存取控制](./access_control.md)。[稽核記錄](./audit_logs.md)記錄管理員變更。

## 存取與預算 {#access-and-budgets}

[LLM 存取](./access_management/llm.md)、[MCP 存取](./access_management/mcp.md)與[代理程式存取](./access_management/agents.md)設定每個身分可以呼叫什麼。[存取群組](./access_groups.md)一次將模型、MCP 伺服器與代理程式授予許多團隊或金鑰，[存取繼承](./access_management/inheritance.md)說明金鑰的存取如何與其團隊及擁有者的存取結合。[佈建身分](./identity_provisioning.md)從您的身分提供者建立使用者、團隊與成員身分。[預算優先順序](./access_management/inheritance.md#budgets)顯示哪些預算適用於每種請求，[預算](./budgets.md)列出每個範圍。

## 常見模式 {#common-patterns}

**部門。** 給每個部門一個組織，內部每個群組一個團隊。在開源版中，每個群組使用一個團隊，沒有部門層級上限或組織管理員。

**環境。** 將 production、staging 與 development 放入分開的團隊，讓每個環境具有自己的模型、預算與速率限制，development 流量無法花費 production 的預算。在服務帳號上執行 production 工作負載。

**配額層級。** 每個層級建立一個團隊，例如每月 $120、$240 與 $1,000，並設定每個團隊的 `team_member_budget`。從身分提供者群組將人員對應到層級，如[為沒有 SCIM 的 SSO 使用者設定每月配額](./identity_provisioning.md#set-monthly-allowances-for-sso-users-without-scim)所示。
