---
title: 各 AI 工具限額
description: 為程式設計工具設定團隊與成員支出限額、對照各限額檢查支出，並開啟 Usage 查看更多細節。
---

<SinceVersion v="1.113.0" />

為團隊使用的每個程式設計工具設定獨立的美元限額。團隊限額彙集計入該團隊的所有請求支出，包括以無成員的團隊金鑰提出的請求。成員限額則限制一個人使用同一工具的支出。兩者都設定時，LiteLLM 會在接受請求前同時檢查兩者。

成員達到 Claude Code 限額時，LiteLLM 會封鎖該成員在該團隊的新 Claude Code 請求。團隊達到共用 Claude Code 限額時，LiteLLM 會封鎖該團隊所有人的新 Claude Code 請求。只要請求通過自身的限額與其他代理限額，Cursor 仍可繼續使用。

LiteLLM 會從請求的 `User-Agent` 標頭識別 Claude Code、Cursor、GitHub Copilot、Codex、OpenCode、Antigravity 與 Gemini CLI 等工具。LiteLLM 記錄某個其他用戶端產品的支出後，您也可以為它設定限額。

## 在儀表板設定限額 {#set-a-limit-in-the-dashboard}

開啟 **Teams** 並選取一個團隊。要設定共用限額，請開啟 **Overview**，在 **Budget Status** 中找到 **Per AI tool limits**。

![團隊總覽畫面，顯示 Budget Status 內的 Per AI tool limits，包含共用 Claude Code 限額與預設每位成員限額](/img/ai-tool-budgets-team.png)

要設定個人限額，請開啟 **Members**，點選該成員在 **AI tools** 欄位的儲存格。您也可以使用該列的編輯動作。兩者都會開啟 **Edit Member**，其中 **Per AI tool limits** 位於整體成員預算與重設週期下方。

![Edit Member 畫面，顯示整體預算與重設週期下方的 Per AI tool limits，其中 Cursor 已達限額](/img/ai-tool-budgets-dialog.png)

成員尚未設定限額時，請在 **AI tools** 欄位選取 **Set limits** 以開啟 **Edit Member**。團隊或成員沒有任何限額時，**Add limit** 會開啟可設定的工具清單。

在工具旁邊選擇 **Set limit**，輸入金額（美元），再選取該限額旁邊的 **Save**。工具若無支出或限額，請展開 **Tools with no spend or limit** 尋找它。

要變更或移除限額，請選擇 **Edit limit**。清除共用金額並儲存，即可移除團隊限額。限額為 `0` 時會封鎖該工具的請求。

在 **Budget Status** 中，使用 **Default per member (USD)** 為沒有覆寫值的每位成員設定個人限額。在 **Edit Member** 中，查看工具旁邊的 **Team default** 或 **Member override**。清除成員覆寫值並儲存，即可恢復團隊預設值。共用團隊限額仍然適用。

選擇每日、每週或每月 **Reset period**，以統計目前週期內的支出。請查看工具列以確認下一次重設日期。將週期保留為 **Never** 即可使用累計支出。團隊重設週期適用於共用限額；成員可以設定自己的週期。

## 監控支出 {#monitor-spend}

在 **Members** 中，掃視 **AI tools** 欄位查看工具標誌與支出。琥珀色圓點表示工具接近限額，紅色圓點表示工具已達或超過限額。點選儲存格即可查看該成員的所有工具與限額。

![Members 表格，顯示工具標誌、支出，以及 AI tools 欄位中 Cursor 旁邊的紅色圓點](/img/ai-tool-budgets-members.png)

使用 **Edit Member** 中的 **Per AI tool limits** 查看成員支出，或使用 **Budget Status** 中的同一區段查看整個團隊的支出。例如，**$0.18 of $0.16** 表示該工具已超過限額。80% 時會顯示 **Near limit**，100% 或以上則顯示 **At limit**。金額讀到小數點後兩位；`<$0.01` 表示低於一美分的非零金額。LiteLLM 不會把較早的成員支出回填到團隊工具總計中。

在工具列上選擇 **View usage** 可開啟該工具的 Usage，或選擇 **View usage for all AI tools** 一次查看所有工具。Usage 會沿用連結相同的團隊與成員範圍。選取 **Clear filters** 即可回到未篩選的 Usage。Usage 涵蓋您選取的日期；**Per AI tool limits** 顯示計入各限額的支出。

啟用[預算警示](./alerting)後，LiteLLM 會在 80% 與達到限額時發出警示。每個門檻會針對每個工具、範圍與週期各警示一次。直接衝破限額的費用會觸發限額警示。

## 透過 API 設定或讀取限額 {#set-or-read-a-limit-through-the-api}

使用代理管理金鑰，或具備團隊或組織管理權限的憑證。兩個範圍都支援 GET 與 PUT。團隊請使用 `/team/TEAM_ID/ai_tool_budgets`，成員請使用 `/team/TEAM_ID/member/USER_ID/ai_tool_budgets`。請將 `TEAM_ID` 與 `USER_ID` 換成團隊與成員的 ID。

將 `LITELLM_URL` 設為您的代理 URL，`LITELLM_API_KEY` 設為您的金鑰。以下範例會列出團隊的工具預算，並將共用 Claude Code 限額設為 $25。

```bash
endpoint="${LITELLM_URL}/team/TEAM_ID/ai_tool_budgets"

curl -sS "$endpoint" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

curl -sS -X PUT "$endpoint" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"tool_id":"claude-code","max_budget":25,"default_member_max_budget":10,"budget_duration":"7d"}'
```

兩次呼叫都會回傳該範圍已記錄的資料列，包括 `tool_id`、`spend`、`max_budget`、`budget_duration` 與 `budget_reset_at`。成員資料列會在 `limit_source` 中標示 `team_default` 或 `override`。若要設定已觀察到的自訂用戶端，請複製它的 `tool_id`，例如 `user-agent:customclient`。傳送 `"max_budget": null` 可移除共用限額或成員覆寫值，傳送 `"default_member_max_budget": null` 可移除團隊預設值，傳送 `"budget_duration": null` 可恢復使用累計支出。

## 了解限額的涵蓋範圍 {#know-what-the-limit-covers}

用戶端自行提供 `User-Agent`，因此可能遭到偽造。請把工具預算視為針對您所管理用戶端的成本控管，而非用戶端身分的證明。

工具重設與團隊整體預算各自獨立。週期追蹤從您設定週期時開始；LiteLLM 不會把較早的費用回填到該週期。LiteLLM 會在接受請求前檢查已記錄的支出，並在事後記錄費用。低於限額獲准的請求仍可能使支出超出限額，而在支出更新寫入期間，儀表板可能短暫落後於實際執行狀況。
