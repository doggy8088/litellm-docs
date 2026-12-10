---
slug: lens-prompt-management
title: "LiteLLM Lens 中的 Prompt Management"
date: 2026-12-09T09:00:00
authors:
  - ishaan
description: "在 Lens 中儲存提示詞與模型設定，然後提升或復原您的應用程式所使用的版本。"
image: /img/blog/lens-prompt-management/hero.png
tags: [lens, prompt-management]
hide_table_of_contents: true
---

在連線了 LiteLLM Gateway 的情況下，Lens 中的 Prompt Management 讓您可以將提示詞與模型設定一併儲存，然後提升或復原您的應用程式所使用的版本，無需重新部署應用程式。您的應用程式需要在執行階段解析並使用這些設定。

Prompt Management 尚未在 LiteLLM 或 Lens 的任何版本中發佈。若要試用此預覽，請使用以 [LiteLLM PR #57389](https://github.com/BerriAI/litellm/pull/57389) 建置的 LiteLLM Gateway 與 Python SDK，並搭配以 [Lens PR #352](https://github.com/BerriAI/lens/pull/352) 建置的 Lens。

{/* truncate */}

![Lens 中的 Prompt Management。編輯器在助理的變更前後對照旁，顯示 system 提示詞與模型設定。](/img/blog/lens-prompt-management/hero.png)

## 從提示詞或追蹤記錄開始 {#start-with-a-prompt-or-a-trace}

在 **Developer** 檢視中開啟 Lens，並在 **Prompt Management** 中建立具名提示詞。選擇一個閘道模型、設定其執行階段參數，並宣告範本使用的變數。您可以從頭開始。如果您連結了已追蹤的代理程式，可以從最近的執行中匯入擷取到的 system 提示詞。

## 編輯、檢閱與提升 {#edit-review-and-promote}

直接變更結構化欄位，或請草稿助理重寫範本並調整設定。助理會顯示草稿中變更了什麼，而不會儲存或提升它。儲存一個版本、檢閱與 staging 或 production 的差異，並在確認部署前輸入原因。如果啟用了核准，請向另一位符合資格的 proxy 管理員要求核准。若要復原，請將環境標籤移至較早的版本。Lens 會記錄誰移動了標籤、何時移動，以及在哪些版本之間移動。

## 從 Python 使用目前啟用的版本 {#use-the-active-version-from-python}

LiteLLM SDK 預設解析 production 版本，並在呈現前驗證變數。在您的應用程式開始請求或代理程式執行時呼叫它，以便擷取標籤變更。

```python
import litellm

config = litellm.get_agent_config(name="card-status")
system_prompt = config.prompt("system").render(customer_name="Sam", card_tier="gold")
```

在 LangGraph 或 Claude Agent SDK 中使用已解析的模型與呈現後的提示詞。對於 LiteLLM completion，請使用 `config.completion_kwargs("system", customer_name="Sam", card_tier="gold")` 以包含已儲存的 completion 設定。在設定了 Lens 追蹤的情況下，設定 ID 與版本可讓您查看模型呼叫使用了哪個修訂版。

請遵循 [Prompt Management 指南](/docs/proxy/lens/prompt-management)連線您的閘道、建立提示詞，並試用 staging 與復原。
