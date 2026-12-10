---
slug: okta-agent-identity
title: "LiteLLM 中的 Okta Agent Identity"
subtitle: "讓每個 AI 代理程式擁有自己的 Okta 身分、自己的權限，以及清楚的稽核軌跡。"
date: 2026-12-09T09:00:00
authors:
  - shrey
description: "在 LiteLLM 中讓每個 AI 代理程式擁有自己的 Okta 應用程式，強制執行代理程式層級的模型與 MCP 權限，並將委派呼叫追溯至使用者。"
image: ./okta-identity-cover.png
image_alt: "一群未識別的代理程式通過 Okta 與 LiteLLM Identity Gateway 後，成為各具特色、已驗證、具範圍限制且可稽核的代理程式身分。"
tags: [agents, identity, okta, mcp]
hide_table_of_contents: true
---

import AgentIdentityHero from './AgentIdentityHero';
import {TwoModesDiagram, SubagentChainDiagram, McpIsolationDiagram, DemoVideo} from './diagrams';

export const Hero = AgentIdentityHero;

企業使用 SSO 來知道員工是誰。現在 AI 代理程式正在這些公司中不斷增加，並在內部工作流程中承擔實際工作。隨著代理程式成為團隊運作的核心，它們也需要自己的身分。

在 LiteLLM Enterprise v1.114.0 中，我們推出原生的 [Okta Agent Identity](/docs/proxy/agent_identity/overview) 整合。每個代理程式都會取得自己的 Okta 應用程式，將 Okta 存取權杖傳送至 LiteLLM，並在其自己的模型與 MCP 權限下執行。

{/* truncate */}

## 為什麼靜態 API 金鑰會失效 {#why-static-api-keys-break-down}

大多數團隊一開始會給代理程式一把共用的 API 金鑰。這對一個原型可行，但當數十個代理程式在 production 中執行時就會失效。每個呼叫看起來都是同一個匿名認證：您無法限定每個代理程式可存取哪些模型或工具、無法將呼叫追溯至觸發它的員工，也無法在不輪替每個共用該金鑰的服務的情況下，關閉一個行為異常的代理程式。

Okta Agent Identity 以繫結至每個代理程式的短期 Okta 權杖取代靜態金鑰。每個代理程式在 LiteLLM 中都有自己的 Okta 應用程式、自己的模型與 MCP 權限，以及在您的支出記錄中的自己的身分。當員工觸發代理程式時，權杖會同時攜帶兩種身分。當您在 LiteLLM 中停用代理程式時，其存取權會在下一個請求時停止，無需輪替任何金鑰。

## 自主代理程式與委派代理程式 {#autonomous-vs-delegated-agents}

自主代理程式在無人參與的情況下執行。它們從 Okta 取得權杖並將其傳送至 LiteLLM。LiteLLM 會檢查代理程式的權限並記錄該代理程式。

委派代理程式代表已登入的使用者行事。它們與 Okta 交換使用者的權杖，換取同時指名兩者的權杖。LiteLLM 會檢查使用者的團隊是否可以使用該代理程式、強制執行代理程式的權限，並同時記錄代理程式與使用者。

<TwoModesDiagram />

您不需要 LiteLLM virtual key，而且 LiteLLM 絕不會看到代理程式的 Okta 用戶端密鑰。代理程式在 `Authorization` 標頭中傳送其 Okta 存取權杖：

```bash keep-model-ids
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

## 範圍化權限 {#scoped-permissions}

代理程式絕不會繼承呼叫者的權限。在每個委派呼叫上，LiteLLM 會檢查兩件事：

1. 這個人可以使用這個代理程式嗎？LiteLLM 會驗證使用者的團隊是否有權存取該代理程式。
2. 這個代理程式可以呼叫這個模型或 MCP 工具嗎？LiteLLM 會檢查代理程式自己允許的模型與 MCP 工具。

如果管理員使用一個權限狹窄的支援助理，LiteLLM 會檢查管理員的團隊是否可以使用該助理，然後忽略管理員的額外權限。即使提示詞注入欺騙了助理，它也只能存取您給予助理的模型與工具。

每個請求都會驗證 Okta 權杖的簽章、發行者、對象、必要範圍與有效的代理程式繫結。如果任何檢查失敗，或 LiteLLM 無法連線至其政策存放區，請求會以封閉方式失敗。

## 子代理程式 {#subagents}

如果子代理程式重用助理的權杖，LiteLLM 就無法區分它們。權限與記錄都會仍指向助理。

相反地，子代理程式使用自己的認證與 Okta 交換父權杖。Okta 會核發一個新權杖，其中攜帶原始使用者以及完整的委派鏈，子代理程式在最外層，助理與聊天應用程式在下層。

<SubagentChainDiagram />

LiteLLM 會驗證子代理程式的身分、強制執行子代理程式自己的權限，並記錄最多五跳的完整呼叫鏈。設定詳細資訊請參閱[多代理程式委派設定](/docs/proxy/agent_identity/subagents_and_mcp#delegate-work-to-subagents-with-okta-act-chains-okta-only)。

## MCP 認證隔離 {#mcp-credential-isolation}

您不會希望代理程式的權杖能用於您的下游工具，因為那樣 LiteLLM 就不再能強制執行代理程式可呼叫的內容。

代理程式的 Okta 權杖會止於 LiteLLM。您的 MCP 伺服器絕不會看到它。您為每個 MCP 伺服器選擇驗證模型，而 LiteLLM 會換入該伺服器預期的認證：

<McpIsolationDiagram />

- **每位使用者的 OAuth：** 每位使用者連線 Linear 一次。當代理程式代表他們呼叫 Linear 時，LiteLLM 會傳送該使用者的 Linear 權杖，因此 Linear 會強制執行其工作區權限。
- **Okta Cross App Access（ID-JAG）：** 對於信任 Okta 的內部服務，LiteLLM 會與 Okta 交換使用者的身分，換取特定服務的權杖。由於您的 Okta 管理員已核准該連線，使用者絕不會看到同意畫面。
- **機器對機器：** 對於沒有使用者上下文的共用內部服務，LiteLLM 會以自己的 Okta 應用程式進行驗證。

完整的 `config.yaml` 範例請參閱[將代理程式連線至 MCP 伺服器](/docs/proxy/agent_identity/subagents_and_mcp#connect-agents-to-mcp-servers)。

## 停用與解除繫結代理程式 {#disabling-and-unbinding-agents}

在 Okta 中停用應用程式會阻止 Okta 核發新權杖，而已核發的權杖在到期前仍有效。

若要立即切斷代理程式，請在 LiteLLM 中停用它。LiteLLM 會在每個請求上檢查代理程式的即時狀態，因此下一個呼叫即使帶有未到期的權杖也會被封鎖。

當您解除繫結或輪替代理程式的 Okta 應用程式時，LiteLLM 會永久淘汰舊身分。舊權杖仍會被封鎖，且無法備援至標準使用者存取權。完整的停用、解除繫結與 ID-JAG 行為請參閱[封鎖受管理代理程式的新呼叫](/docs/proxy/agent_identity/best_practices#block-new-calls-from-a-managed-agent)。

## 端對端示範 {#end-to-end-demo}

以下是一段 4:40 的錄影，針對一個即時的 Okta 組織，其中有兩個代理程式（`assistant-agent` 與 `research-subagent`）、一個使用 Okta Cross App Access 的內部支出服務，以及使用每位使用者 OAuth 的 Linear MCP。

<DemoVideo />

一位已登入的使用者問了兩個問題。助理處理支出問題，然後將 Linear 問題交給研究子代理程式。以下是支出記錄中的內容：

| 時間 | 呼叫 | 代理程式 | 使用者 | 委派鏈 |
| :--- | :--- | :--- | :--- | :--- |
| 20:49:50 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:49:51 | `spend_service/my_agent_usage` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:51:03 | `gpt-5.4-mini` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:06 | `linear_peruser/list_issues` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:08 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |

## 快速開始 {#getting-started}

將您的自訂 Okta 授權伺服器加入 `config.yaml`：

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://acme.okta.com/oauth2/aus1example"
        audience: "api://litellm"
        agent_identity_provider: okta
        okta_org: acme
        user_id_jwt_field: uid
```

然後為每個代理程式建立一個 Okta 應用程式，在 LiteLLM Admin UI 的 **Agents -> Add New Agent -> Agent Identity (Okta)** 下繫結它（或透過 API），並將該代理程式授予應使用它的團隊。繫結後，代理程式會將其 Okta 權杖直接傳送至 LiteLLM，而每個模型與 MCP 呼叫都會在 **Logs** 下顯示代理程式、使用者與委派鏈。

完整的逐步操作說明，請參閱 [Okta Agent Identity 設定指南](/docs/proxy/agent_identity/okta_setup)、[子代理程式與 MCP](/docs/proxy/agent_identity/subagents_and_mcp)、[最佳實務與疑難排解](/docs/proxy/agent_identity/best_practices)，以及 [Cross App Access 設定](/docs/proxy/id_jag/overview)。
