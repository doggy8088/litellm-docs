---
title: Agent Identity（代理程式身分）
sidebar_label: 總覽
description: 在 LiteLLM 中為每個 AI 代理程式賦予各自的 Okta 或 Microsoft Entra 身分，強制執行代理程式範圍的模型與 MCP 權限，並稽核委派呼叫。
---

# Agent Identity（代理程式身分） {#agent-identity}

<SinceVersion v="1.105.0" />

當閘道呼叫者需要自己的身分提供者憑證，以及模型與工具權限時，請使用 Agent Identity。代理程式使用 Okta 或 Microsoft Entra 的短期權杖進行驗證，不再共用 LiteLLM Virtual Key。

<EnterpriseFeature feature="Agent Identity">需要 PostgreSQL 資料庫與 JWT 驗證（`general_settings.enable_jwt_auth: true`）。Microsoft Entra 支援已於 v1.105.0（以及 v1.108.28 LTS）推出；Okta 支援已於 v1.114.0 推出。</EnterpriseFeature> {/* keep-version-note */}

## 運作方式 {#how-it-works}

1. **在 Okta 或 Microsoft Entra 中為代理程式建立應用程式。**
2. **在 LiteLLM 中註冊該應用程式**，並選擇代理程式可以呼叫的模型與 MCP 工具。
3. 代理程式呼叫 LiteLLM 時，**在 `Authorization: Bearer` 標頭中傳送 Okta 或 Entra 權杖**。您不需要 LiteLLM Virtual Key。

## 代理程式的兩種執行方式 {#two-ways-agents-run}

- **自主執行（無人參與）：** 背景工作或管線從 Okta 或 Microsoft Entra 取得自己的權杖並呼叫 LiteLLM。LiteLLM 會驗證權杖、強制執行代理程式的權限，並記錄 `metadata.actor_agent_id`。
- **委派執行（代表已登入的員工）：** 聊天助理代表員工行事。權杖同時識別代理程式與員工。LiteLLM 會驗證權杖、檢查員工是否可以叫用該代理程式、套用代理程式的權限，並同時記錄 `metadata.actor_agent_id` 與 `metadata.verified_human_user_id`。

## 代理程式權限的運作方式 {#how-agent-permissions-work}

在每次委派呼叫時，LiteLLM 會依序執行三項檢查：

1. **權杖驗證：** LiteLLM 驗證 Okta 或 Entra 簽章、發行者、對象、有效綁定、執行模式，以及必要的範圍或角色。
2. **呼叫者存取權：** LiteLLM 檢查已驗證的員工是否獲准叫用該代理程式，無論是直接授予使用者，還是透過其團隊（`object_permission.agents`）。
3. **模型與 MCP 授權：** 受管理模型呼叫會檢查代理程式的 `object_permission` 允許清單，以及適用的存取群組與呼叫者限制。委派的 MCP 工具呼叫要求代理程式與已驗證的員工都具備該工具的存取權。

與權限範圍較窄的助理對話的管理員，絕不會以其管理員權限擴大代理程式本身的允許清單。

![LiteLLM 中 Agent Identity 權限的運作方式：LiteLLM 先驗證 Okta 或 Entra 權杖，接著檢查呼叫者存取權（使用者或團隊授權），並強制執行代理程式的模型與 MCP 權限（委派呼叫時與使用者的 MCP 授權取交集），最後在 Spend Logs 中記錄兩個 ID。](./permissions-model.svg)

## 選擇您的設定指南 {#choose-your-setup-guide}

請從您的身分提供者對應的指南開始。每份指南都會逐步說明身分提供者主控台、`config.yaml`、代理程式註冊，以及如何確認 `200` 完成回應、更新後的身分時間戳記與 Spend Log ID。

| 提供者或主題 | 可用版本 | 您將設定的內容 | 指南 |
| --- | --- | --- | --- |
| Microsoft Entra | v1.105.0（v1.108.28 LTS） | Entra API 應用程式（v2 權杖）、代理程式應用程式、`service_principal_id`、Microsoft SSO、`config.yaml` 與測試呼叫 | [Microsoft Entra 設定](./entra_setup.md) |
| Okta | v1.114.0 | Okta 自訂授權伺服器、代理程式應用程式、`config.yaml`、註冊與測試呼叫 | [Okta 設定](./okta_setup.md) |
| 子代理程式與 MCP | Entra 每位使用者 MCP OAuth v1.105.0+；Okta 鏈／ID-JAG v1.114.0+ | 多代理程式鏈（Okta `act` 權杖）、MCP 伺服器憑證模式，以及傳入的 Okta ID-JAG | [子代理程式與 MCP](./subagents_and_mcp.md) |
| 正式環境與錯誤 | Microsoft Entra v1.105.0+；Okta v1.114.0+ | 安全性檢查清單、封鎖受管理代理程式的新呼叫、常見陷阱與確切的錯誤修正方式 | [最佳做法與疑難排解](./best_practices.md) |

## 追蹤代理程式支出 {#track-agent-spend}

對於以 Okta Agent Identity 驗證的模型請求，請在 Customer Management 中[追蹤客戶支出](./spend_tracking_customers.md)，或從委派的 Okta 權杖[追蹤員工支出](./spend_tracking_internal_users.md)。委派請求可以同時記錄客戶與已驗證的員工。
