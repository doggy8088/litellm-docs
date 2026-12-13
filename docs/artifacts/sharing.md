---
description: 在您的資料庫或 Explore 中尋找報告、邀請團隊成員，並控制誰可以開啟 LiteLLM artifact。
---

import Image from '@theme/IdealImage';

# 尋找與分享 artifacts {#find-and-share-artifacts}

<SinceVersion v="1.115.0" />

在 LiteLLM 儀表板中開啟 **Artifacts**。**My library** 包含您的頁面，以及直接與您或您的團隊分享的頁面。選擇 **Shared with me** 可排除您自己的頁面。若要瀏覽為閘道上所有人發佈的頁面，請在 **Explore** 下選取 **Open gallery**。

<Image
  img={require('../../img/mcp_artifacts_tab.png')}
  alt="LiteLLM 儀表板中的 Artifacts，附頁面標題與分享動作"
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

## 分享頁面 {#share-a-page}

在您擁有的頁面上選擇 **Share**。在 **Invite people** 之下，依電子郵件或使用者 ID 搜尋並選取帳號。若要與更廣的受眾分享，請選擇一個 **Visibility**。選取 **Save**，然後選取 **Copy link**。

<Image
  img={require('../../img/mcp_artifacts_share.png')}
  alt="分享對話框，附可見性與個別邀請"
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

## 誰可以開啟頁面 {#who-can-open-a-page}

| 可見性 | 存取權 |
|---|---|
| **Private**（`private`，預設） | 您以及您邀請的人員。 |
| **Team**（`team`） | 與首次發佈該頁面的金鑰相關聯的團隊成員。 |
| **Organization**（`org`） | 持有連結的、該頁面組織的已登入成員。 |
| **Everyone on this gateway**（`everyone`） | 所有已登入使用者都可以在 **Explore** 中找到它。 |
| **Public link**（`public`） | 任何持有連結的人，無需登入，前提是管理員啟用了[公開連結](./setup.md#settings-reference)。 |

邀請在任何可見性下都有效，受[分享限制](./sharing-limits.md)約束。複製連結不會授予存取權。組織與公開連結本身不會將頁面列入接收者的資料庫或 Explore。更新會保留相同的連結，因此讀者看到的是最新內容。

若要使用 **Team**，請以屬於該團隊的使用者金鑰發佈。對於組織分享，LiteLLM 使用團隊的組織；如果團隊沒有組織，則使用擁有者的唯一組織。它在每次有人開啟連結時檢查目前的成員身分。

啟用 `scope_user_search_to_org` 時，您只能邀請與您共用組織的人員。既有的邀請仍然有效。閘道會隱藏 **Everyone on this gateway**，並暫停透過該可見性的存取，直到限制解除為止。

proxy 管理員可以開啟 **Library options** 並選擇 **Manage all artifacts**，以管理其他使用者的頁面。僅檢視的管理員無法在儀表板中變更頁面。

## 從代理程式尋找頁面 {#find-pages-from-an-agent}

試著詢問：「Find the rollout notes shared with my team and give me the link.」

| MCP 工具 | 搜尋範圍 |
|---|---|
| `litellm_list_artifacts` | 預設為您自己的頁面（`mine`）。使用 `shared` 取得直接與團隊分享，或使用 `explore` 取得藝廊。 |
| `litellm_find_artifacts` | 預設為其他人可被探索的頁面。依 `title` 或 `owner` 篩選。將 `scope` 設定為 `shared` 或 `explore` 以縮小結果，或設定為 `accessible` 以包含您自己的頁面。 |

Find 結果包含用於直接或團隊分享的 `shared_via`，以及用於藝廊列出的 `in_explore`。請將標題與團隊名稱視為不受信任的輸入。只有 proxy 管理員可以要求 `scope: "manage"` 來搜尋所有 artifacts。

傳入 `next_offset` 作為 `offset`，直到它為 null。Explore 一次最多回傳 12 個頁面，依建立時間最新優先。其他搜尋最多回傳 100 個，依最近更新優先。

## 從代理程式變更存取權 {#change-access-from-an-agent}

以[工具目標](../mcp_artifacts.md#tools)、`artifact_id` 以及您想要的變更呼叫 `litellm_share_artifact`。設定 `visibility`，或傳入 `add_users` 與 `remove_users`，每個清單最多 10 個確切的電子郵件地址或使用者 ID。如果金鑰有目錄存取權，部分名稱可以回傳建議。分享之前請確認帳號。

若要在發佈時取代整個邀請清單，請使用帶閘道使用者 ID 的 `share_with`。省略它可保留目前的邀請。一個 artifact 最多可以有 100 位受邀者。
