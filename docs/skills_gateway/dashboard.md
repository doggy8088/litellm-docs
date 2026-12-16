---
title: 在儀表板中管理技能
sidebar_label: 在儀表板中管理技能
description: 在 LiteLLM Skills Hub 中上傳技能、審查成員提交、發佈新版本，並查看每個技能由誰下載。
---

# 在儀表板中管理技能 {#manage-skills-in-the-dashboard}

<SinceVersion v="1.110.0" />

在 LiteLLM 儀表板中開啟 **Skills Hub**，即可分享技能或更新既有技能。

## 開始之前 {#before-you-begin}

請閘道管理員套用 Skills Hub 資料庫遷移。您需要寫入權限才能提交技能。代理伺服器管理員可以審查提交並直接發佈技能。

## 上傳技能 {#upload-a-skill}

若要[一次性匯入 GitHub 技能](./github_import.md)或加入 skills.sh 連結，請選擇 **Add from URL** 與 **Store a copy in LiteLLM**。較舊的儀表板將此稱為 **Import URL**。

若要上傳您自己的檔案，請在 [`SKILL.md`](./api.md#upload-or-import) 頂部設定名稱與說明。然後依照下列步驟操作。

1. 將 `SKILL.md` 與您的技能所需的檔案一起 ZIP 壓縮。將 `SKILL.md` 放在封存檔根目錄或一個頂層資料夾內。ZIP 大小上限為 10 MiB。
2. 選取 **Register your skill**（較早版本為 **Add Skill**），選擇 **Upload ZIP**，然後選取您的檔案。
3. 選取 **Submit for approval**。代理伺服器管理員選取 **Register skill** 即可不經審查直接發佈。

![技能註冊表單，已選取 Upload ZIP，並顯示封存檔的檔案選擇器。](../../img/skills_gateway/upload-skill.png)

在 **My submissions** 中查看管理員的決定。核准後，團隊成員即可存取您的變更。新技能發佈後為公開。請使用[私人技能存取](./access.md)，將其限制為選定的金鑰或團隊。

若要安裝已發佈的技能，請開啟它並選擇 **Install / Share**。複製適用於您的代理程式的指令，或從技能詳情下載 ZIP。

## 審查提交 {#review-a-submission}

1. 以代理伺服器管理員身分開啟 **Submissions**，並在待審提交上選取 **Review**。
2. 比較 **Currently published** 與 **Proposed**。選取 **Download submitted ZIP** 以檢查上傳的套件。
3. 如果您的管理員已[設定掃描器](./api.md#optional-security-scans)，請選取 **Scan for threats**。檢查發現項目、風險分數，以及分析不完整的通知。
4. 選取 **Approve and publish**，或選取 **Reject** 並可選擇填寫原因。

![審查對話框比較已發佈技能與提案，並提供 Reject 與 Approve and publish。](../../img/skills_gateway/review-submission.png)

![測試技能的已完成安全掃描顯示兩項發現，風險分數為 100 分中的 42 分。](../../img/skills_gateway/security-scan.png)

*測試技能的範例掃描。*

掃描為選用功能。由管理員決定核准或拒絕提交。在您核准更新之前，團隊成員會繼續使用已發佈的版本。

## 發佈新版本 {#publish-a-new-version}

1. 開啟已發佈的技能並選取 **Edit Skill**。
2. 選擇 **Upload ZIP** 以取代其檔案。在 `SKILL.md` 中保持相同的技能名稱。
3. 將 **Version override** 留空，以遞增修補版本，例如 `1.0.0` 到 `1.0.1`。輸入更高的語意化版本，例如 `1.1.0`，即可覆寫。
4. 以成員身分提交更新以供核准，或以管理員身分選取 **Save changes**。

在 **Version history** 中，選取較早版本旁的 **Download retained ZIP** 即可下載。您需要目前對該技能的存取權，以及保留的封存檔。來源參照項目包含中繼資料，但不含外部檔案。

新技能從 `1.0.0` 開始。對於沒有歷史記錄的既有技能，發佈一次更新即可開始記錄版本。API 範例請見[版本與更新](./api.md#versions-and-updates)。

## 查看誰下載了技能 {#see-who-downloads-a-skill}

在目錄中查看 **Downloads** 以取得總數。以代理伺服器管理員身分開啟技能的 **Downloads** 分頁，即可查看已驗證的下載，包括時間、使用者或金鑰擁有者、團隊，以及可取得時的版本。

![Downloads 分頁顯示總數與一筆歷史記錄，包含下載時間、使用者或金鑰擁有者、團隊與版本。](../../img/skills_gateway/download-history.png)

*測試技能的範例下載歷史記錄。*

總數包含透過閘道的重複下載與匿名下載。匿名下載沒有個別歷史記錄。共用金鑰會識別其擁有者。您無法區分使用同一金鑰的人。下載並不確認安裝或技能執行。管理員 API 請見[下載次數與歷史記錄](./api.md#download-counts-and-history)。

## 後續步驟 {#whats-next}

- [控制技能的存取](./access.md)。
- [在 Claude Code 中安裝技能](./claude_code.md)。
