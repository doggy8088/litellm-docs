---
title: 存取管理
sidebar_label: 總覽
description: 讓團隊與應用程式取得在 LiteLLM 中所需的資源。
---

# 存取管理 {#access-management}

{/* keep-version-note */}

控制在 LiteLLM 中對模型、MCP 伺服器與代理程式的存取。

- [LLM 存取](./llm.md)
- [MCP 存取](./mcp.md)
- [代理程式存取](./agents.md)

## 使用者、團隊與虛擬金鑰 {#users-teams-and-virtual-keys}

在 LiteLLM 中建立使用者與團隊，或[從您的身分提供者（IdP）同步](../identity_provisioning.md)。

[虛擬金鑰](../virtual_keys.md)是使用者或團隊底下的次要身分，具有自己的權限、預算與速率限制。以其靜態 API 憑證進行身分驗證，或[將 JWT 聲明對應至虛擬金鑰](../jwt_key_mapping.md)。

[服務帳號金鑰](../service_accounts.md)是團隊擁有的虛擬金鑰，供應用程式存取。

## 存取群組 {#access-groups}

[存取群組](../access_groups.md)定義團隊或虛擬金鑰可以使用哪些模型、MCP 伺服器與代理程式。將同一個群組指派給多個團隊或金鑰。

```mermaid
flowchart LR
  accTitle: 存取群組授予資源存取權
  accDescr: 將存取群組指派給團隊或虛擬金鑰，以授予其模型、MCP 伺服器與代理程式的存取權。
  A["存取群組"] -->|指派給| B["團隊或<br/>虛擬金鑰"]
  B -->|可以使用| C["模型 · MCP · 代理程式"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

若要在您的 IdP 中管理成員，請[以 SCIM 同步使用者與群組](../../tutorials/scim_litellm.md)，再將存取群組指派給產生的 LiteLLM 團隊。

## 角色 {#roles}

[角色與團隊成員權限](../access_control.md)定義使用者在 LiteLLM 中可以檢視與管理的內容，例如檢視使用情況、建立金鑰或編輯團隊設定。[稽核記錄](../audit_logs.md)會記錄管理變更。

```mermaid
flowchart LR
  accTitle: 使用者角色定義管理權限
  accDescr: 將角色指派給使用者，以定義其在 LiteLLM 中可以檢視與管理的內容。
  A["使用者角色"] -->|指派給| B["使用者"]
  B -->|允許的操作| C["檢視與管理<br/>LiteLLM"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```
