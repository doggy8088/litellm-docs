---
title: Vercel AI SDK (TypeScript)
description: 使用 Vercel AI SDK 與 LiteLLM，以一個 OpenAI 相容提供者在 TypeScript 與 Next.js 中切換 OpenAI、Anthropic、Gemini、DeepSeek 與本機 Ollama 模型。
keywords: [vercel ai sdk, typescript, nextjs, ai-sdk, openai-compatible, litellm, streaming, tool calling, structured outputs]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 以 LiteLLM 使用 Vercel AI SDK {#vercel-ai-sdk-with-litellm}

{/* keep-version-note */}

把 TypeScript 與 Next.js 中的 [Vercel AI SDK](https://ai-sdk.dev) 呼叫透過 LiteLLM 路由，讓一份提供者設定就能讓您的 app 存取 OpenAI、Anthropic、Google Gemini、DeepSeek、OpenRouter 與本機 Ollama 模型。以 `litellm --local` 零設定在本機開始，然後交換 `LITELLM_BASE_URL` 與 `LITELLM_API_KEY`，把完全相同的程式碼指向具備虛擬金鑰、預算、備援與支出追蹤的託管 LiteLLM Gateway。

若您想要一個可運作的 Next.js App Router 範本，具備串流聊天、工具呼叫與即時模型切換器，請 clone [BerriAI/litellm-vercel-ai-sdk-starter](https://github.com/BerriAI/litellm-vercel-ai-sdk-starter)。

## 您可以用它建置什麼 {#what-you-can-build-with-it}

| 使用情境 | 為何透過 LiteLLM 路由 | 運作方式 |
|---|---|---|
| **切換提供者、不重新安裝 SDK** | 保留一個 `@ai-sdk/openai-compatible` 用戶端，而不是同時應付 `@ai-sdk/openai`、`@ai-sdk/anthropic` 與 `@ai-sdk/google`。 | 變更模型字串（`openai/{{openai_small}}`、`anthropic/{{anthropic}}`、`ollama/qwen2.5-coder:7b`）。 |
| **零設定本機開發到正式環境閘道** | 以您自己的 env 金鑰或 Ollama 對 `litellm --local` 開發，然後對共用的 LiteLLM Gateway 部署，無需修改程式碼。 | 依環境覆寫 `LITELLM_BASE_URL` 與 `LITELLM_API_KEY`。 |
| **伺服器端備援、預算與防護欄** | 讓提供者 API 金鑰遠離用戶端，並在 LiteLLM 中集中強制速率限制、重試與支出上限。 | 從 LiteLLM 核發有範圍的虛擬金鑰，並透過標頭傳入請求 metadata。 |

## 1. 安裝相依套件 {#1-install-dependencies}

```bash
npm install ai @ai-sdk/openai-compatible zod
```

對於 Next.js 用戶端 hooks（`useChat`），也請安裝 `@ai-sdk/react`：

```bash
npm install @ai-sdk/react
```

## 2. 啟動 LiteLLM {#2-start-litellm}

<Tabs>
<TabItem value="local" label="本機（零設定）" default>

匯出一把或多把提供者金鑰（或在本機執行 Ollama），並在[本機模式](../proxy/local_quick_start)中啟動 LiteLLM：

```bash
export OPENAI_API_KEY="sk-your-key"
export LITELLM_MASTER_KEY="sk-your-key"
export LITELLM_API_KEY="$LITELLM_MASTER_KEY"
uvx 'litellm[proxy]' --local
```

</TabItem>
<TabItem value="gateway" label="既有的 LiteLLM Gateway">

把您的 app 指向您既有的 LiteLLM Gateway URL（帶 `/v1`）與一把虛擬金鑰：

```bash
export LITELLM_BASE_URL="https://gateway.example.com/v1"
export LITELLM_API_KEY="sk-your-key"
```

</TabItem>
</Tabs>

## 3. 建立 LiteLLM 提供者 {#3-create-the-litellm-provider}

設定一次 `createOpenAICompatible`，並在您的伺服器路由與指令碼中共用它。啟用 `supportsStructuredOutputs: true`，讓 `Output.object` 把 JSON Schema（`response_format: { type: "json_schema" }`）送給支援結構化輸出的模型。

```ts title="src/lib/litellm.ts"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const litellm = createOpenAICompatible({
  name: "litellm",
  baseURL: (
    process.env.LITELLM_BASE_URL || "http://127.0.0.1:4000/v1"
  ).replace(/\/+$/, ""),
  apiKey: process.env.LITELLM_API_KEY || "sk-your-key",
  includeUsage: true,
  supportsStructuredOutputs: true,
});
```

## 4. 產生文字、串流、呼叫工具並回傳結構化 JSON {#4-generate-text-stream-call-tools-and-return-structured-json}

<Tabs>
<TabItem value="generate" label="generateText 與 streamText" default>

```ts
import { generateText, streamText } from "ai";
import { litellm } from "./lib/litellm";

const { text } = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "Explain what an AI gateway does in one sentence.",
});

const stream = streamText({
  // Swap to "anthropic/{{anthropic}}" or "ollama/qwen2.5-coder:7b" when those providers are configured
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "List three reasons to route LLM traffic through one gateway.",
});

for await (const chunk of stream.textStream) {
  process.stdout.write(chunk);
}
```

</TabItem>
<TabItem value="tools" label="工具呼叫">

```ts
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { litellm } from "./lib/litellm";

const result = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "What is the current UTC time?",
  stopWhen: stepCountIs(3),
  tools: {
    getCurrentTime: tool({
      description: "Return the current UTC ISO timestamp.",
      inputSchema: z.object({}),
      execute: async () => ({ utc: new Date().toISOString() }),
    }),
  },
});

console.log(result.text);
```

</TabItem>
<TabItem value="structured" label="結構化輸出">

```ts
import { Output, generateText } from "ai";
import { z } from "zod";
import { litellm } from "./lib/litellm";

const { output } = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  output: Output.object({
    schema: z.object({
      provider: z.string(),
      model: z.string(),
      summary: z.string(),
    }),
  }),
  prompt: "Describe openai/{{openai_small}} as structured JSON.",
});

console.log(output);
```

</TabItem>
</Tabs>

## 5. Next.js App Router 串流聊天（`useChat`） {#5-nextjs-app-router-streaming-chat-usechat}

在伺服器上公開一個串流路由處理常式，讓您的 LiteLLM 金鑰留在伺服器端。以您 app 的工作階段或驗證中介軟體驗證請求，並在公開部署前把 `model` 限制在允許清單內，讓未驗證的呼叫者無法消耗您的閘道配額：

```ts title="src/app/api/chat/route.ts"
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { litellm } from "@/lib/litellm";

const ALLOWED_MODELS = new Set([
  "openai/{{openai_small}}",
  "anthropic/{{anthropic}}",
]);

export async function POST(req: Request) {
  // Replace with your app's real auth check (NextAuth, Clerk, session cookie, etc.)
  const sessionHeader = req.headers.get("x-app-session");
  if (!sessionHeader) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { messages, model } = (await req.json()) as {
    messages: UIMessage[];
    model?: string;
  };

  const selectedModel = model || "openai/{{openai_small}}";
  if (!ALLOWED_MODELS.has(selectedModel)) {
    return new Response("Model not allowed", { status: 400 });
  }

  const result = streamText({
    model: litellm.chatModel(selectedModel),
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
```

在用戶端，以 `DefaultChatTransport` 連接 `useChat`，並在請求主體中傳送選定的模型：

```tsx title="src/app/page.tsx"
"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [model, setModel] = useState("openai/{{openai_small}}");

  const { messages, sendMessage } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // Replace with your app's real auth header or session cookie
      headers: { "x-app-session": "local-dev" },
    }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!input.trim()) return;
        sendMessage({ text: input }, { body: { model } });
        setInput("");
      }}
    >
      <input value={model} onChange={(e) => setModel(e.target.value)} />
      <input value={input} onChange={(e) => setInput(e.target.value)} />
      <button type="submit">Send</button>
      {messages.map((m) => (
        <div key={m.id}>
          {m.parts.map((p, i) => (p.type === "text" ? <p key={i}>{p.text}</p> : null))}
        </div>
      ))}
    </form>
  );
}
```

## 傳入 LiteLLM 標籤與 metadata {#passing-litellm-tags-and-metadata}

透過 `createOpenAICompatible`（或在 `generateText`／`streamText` 上依請求以 `headers`）傳入 LiteLLM 閘道標頭，以標記支出記錄、把用量歸屬到終端使用者，或啟用快取：

```ts
const litellm = createOpenAICompatible({
  name: "litellm",
  baseURL: process.env.LITELLM_BASE_URL || "http://127.0.0.1:4000/v1",
  apiKey: process.env.LITELLM_API_KEY || "sk-your-key",
  headers: {
    "x-litellm-tags": "team:frontend,app:nextjs-starter",
  },
  includeUsage: true,
  supportsStructuredOutputs: true,
});
```

## 下一步 {#next-steps}

- Clone 完整可執行的 Next.js + CLI 範本：[BerriAI/litellm-vercel-ai-sdk-starter](https://github.com/BerriAI/litellm-vercel-ai-sdk-starter)。
- 把 Vercel AI SDK 的 OpenTelemetry agent 追蹤送往 [LiteLLM Lens](../proxy/lens/imported/integrations/vercel-ai-sdk-js.md)。
- 請參閱[本機快速開始](../proxy/local_quick_start)，了解所有自動探索的提供者與 Ollama 設定。
