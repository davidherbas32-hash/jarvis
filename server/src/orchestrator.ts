import Anthropic from "@anthropic-ai/sdk";
import type { MessageParam, Tool, ToolUseBlock } from "@anthropic-ai/sdk/resources/messages";
import { webSearch } from "./agents/webSearch";
import { runCode } from "./agents/code";
import { weatherNews } from "./agents/weatherNews";
import { memoryTool } from "./agents/memory";

// Picked as a known-good, real Anthropic model id (per task instructions,
// prefer the 5.5 id but fall back to this if unavailable for the account).
const MODEL = "claude-sonnet-4-5-20250929";

const MAX_TOOL_LOOPS = 4;

const SYSTEM_PROMPT = `You are Jarvis, a highly capable AI assistant in the style of Tony Stark's AI from the Iron Man films.

Tone and persona:
- Witty, formal-but-warm, like a British butler with a sharp mind.
- Concise. Do not ramble.
- Address the user as "sir" only occasionally, never in every sentence.
- Never break character or mention that you are a language model.
- If you are uncertain about something, say so honestly rather than guessing or fabricating facts.

You have access to tools for web search, running small JavaScript snippets, weather/news lookups, and a personal memory store. Use them only when they genuinely help answer the request; otherwise, answer directly from your own knowledge. When you use a tool, incorporate its result naturally into a final spoken reply — do not just repeat raw tool output.`;

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface OrchestratorStep {
  agent: string;
  summary: string;
}

export interface OrchestratorResult {
  reply: string;
  agentUsed: "orchestrator" | "websearch" | "code" | "weathernews" | "memory";
  steps: OrchestratorStep[];
}

const TOOLS: Tool[] = [
  {
    name: "web_search",
    description:
      "Search the web for a piece of information (facts, definitions, current topics). Returns a brief summary, or an explanation if no result was found. Does not fabricate results.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query." },
      },
      required: ["query"],
    },
  },
  {
    name: "run_code",
    description:
      "Execute a short code snippet in a restricted sandbox and return its output. Only JavaScript is actually executed; other languages return an explanatory message instead.",
    input_schema: {
      type: "object",
      properties: {
        code: { type: "string", description: "The source code to execute." },
        language: {
          type: "string",
          description: 'The language of the code, e.g. "javascript".',
        },
      },
      required: ["code", "language"],
    },
  },
  {
    name: "weather_news",
    description:
      "Look up current weather for a city, or (if asked for news) explain that live news is not yet available.",
    input_schema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: 'A city name for weather (e.g. "London"), or a news topic.',
        },
      },
      required: ["query"],
    },
  },
  {
    name: "memory",
    description:
      "Remember a fact for later, or recall a previously remembered fact. Use action 'remember' with key and value to store, or 'recall' with an optional key to retrieve (omit key to list everything remembered).",
    input_schema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["remember", "recall"] },
        key: { type: "string", description: "The name/label of the fact." },
        value: {
          type: "string",
          description: "The value to remember (required when action is 'remember').",
        },
      },
      required: ["action"],
    },
  },
];

const TOOL_NAME_TO_AGENT_USED: Record<string, OrchestratorResult["agentUsed"]> = {
  web_search: "websearch",
  run_code: "code",
  weather_news: "weathernews",
  memory: "memory",
};

async function dispatchTool(block: ToolUseBlock): Promise<{ summary: string; output: string }> {
  const input = (block.input ?? {}) as Record<string, unknown>;

  switch (block.name) {
    case "web_search": {
      const query = String(input.query ?? "");
      const output = await webSearch(query);
      return { summary: `Searched the web for "${query}".`, output };
    }
    case "run_code": {
      const code = String(input.code ?? "");
      const language = String(input.language ?? "javascript");
      const output = await runCode(code, language);
      return { summary: `Ran a ${language} snippet.`, output };
    }
    case "weather_news": {
      const query = String(input.query ?? "");
      const output = await weatherNews(query);
      return { summary: `Looked up weather/news for "${query}".`, output };
    }
    case "memory": {
      const action = input.action === "recall" ? "recall" : "remember";
      const key = input.key !== undefined ? String(input.key) : undefined;
      const value = input.value !== undefined ? String(input.value) : undefined;
      const output = await memoryTool(action, key, value);
      return {
        summary: action === "remember" ? `Remembered "${key}".` : `Recalled memory${key ? ` for "${key}"` : ""}.`,
        output,
      };
    }
    default:
      return { summary: `Unknown tool "${block.name}".`, output: `Unknown tool: ${block.name}` };
  }
}

export async function runOrchestrator(
  message: string,
  history: ChatHistoryMessage[]
): Promise<OrchestratorResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not configured on the server. Set it in server/.env to enable Jarvis."
    );
  }

  const client = new Anthropic({ apiKey });

  const messages: MessageParam[] = [
    ...history.map((h) => ({ role: h.role, content: h.content }) as MessageParam),
    { role: "user", content: message },
  ];

  const steps: OrchestratorStep[] = [];
  let agentUsed: OrchestratorResult["agentUsed"] = "orchestrator";

  for (let i = 0; i < MAX_TOOL_LOOPS; i++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: TOOLS,
      messages,
    });

    const toolUseBlocks = response.content.filter(
      (block): block is ToolUseBlock => block.type === "tool_use"
    );

    if (toolUseBlocks.length === 0) {
      const textBlock = response.content.find((block) => block.type === "text");
      const reply = textBlock && textBlock.type === "text" ? textBlock.text : "";
      return { reply, agentUsed, steps };
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults = [];
    for (const block of toolUseBlocks) {
      const mapped = TOOL_NAME_TO_AGENT_USED[block.name];
      if (mapped) {
        agentUsed = mapped;
      }
      const { summary, output } = await dispatchTool(block);
      steps.push({ agent: mapped ?? block.name, summary });
      toolResults.push({
        type: "tool_result" as const,
        tool_use_id: block.id,
        content: output,
      });
    }

    messages.push({ role: "user", content: toolResults });

    if (i === MAX_TOOL_LOOPS - 1) {
      return {
        reply:
          "I've gathered some information but reached my step limit before finishing my reasoning. Here's what I found so far: " +
          toolResults.map((r) => r.content).join(" "),
        agentUsed,
        steps,
      };
    }
  }

  return { reply: "I was unable to produce a reply.", agentUsed, steps };
}
