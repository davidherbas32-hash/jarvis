import { GoogleGenAI } from "@google/genai";
import type { Content, FunctionCall, FunctionDeclaration, Part } from "@google/genai";
import { webSearch } from "./agents/webSearch";
import { runCode } from "./agents/code";
import { weatherNews } from "./agents/weatherNews";
import { memoryTool } from "./agents/memory";

// Picked over gemini-3.8-flash after live testing: the bigger flash model
// returned 503 "high demand" on this free-tier key on every attempt, while
// this lite model answered immediately and still supports function calling.
const MODEL = "gemini-3.1-flash-lite";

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

const TOOLS: FunctionDeclaration[] = [
  {
    name: "web_search",
    description:
      "Search the web for a piece of information (facts, definitions, current topics). Returns a brief summary, or an explanation if no result was found. Does not fabricate results.",
    parametersJsonSchema: {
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
    parametersJsonSchema: {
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
    parametersJsonSchema: {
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
    parametersJsonSchema: {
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

async function dispatchTool(call: FunctionCall): Promise<{ summary: string; output: string }> {
  const input = (call.args ?? {}) as Record<string, unknown>;

  switch (call.name) {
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
      return { summary: `Unknown tool "${call.name}".`, output: `Unknown tool: ${call.name}` };
  }
}

export async function runOrchestrator(
  message: string,
  history: ChatHistoryMessage[]
): Promise<OrchestratorResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Set it in server/.env to enable Jarvis."
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  const contents: Content[] = [
    ...history.map(
      (h): Content => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.content }],
      })
    ),
    { role: "user", parts: [{ text: message }] },
  ];

  const steps: OrchestratorStep[] = [];
  let agentUsed: OrchestratorResult["agentUsed"] = "orchestrator";

  for (let i = 0; i < MAX_TOOL_LOOPS; i++) {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations: TOOLS }],
        // Without a cap, this model's extended "thinking" can run for a long
        // time even on simple turns; Jarvis's replies don't need that depth.
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const functionCalls = response.functionCalls ?? [];

    if (functionCalls.length === 0) {
      return { reply: response.text ?? "", agentUsed, steps };
    }

    const modelContent = response.candidates?.[0]?.content;
    contents.push(modelContent ?? { role: "model", parts: functionCalls.map((fc) => ({ functionCall: fc })) });

    const responseParts: Part[] = [];
    for (const call of functionCalls) {
      const mapped = call.name ? TOOL_NAME_TO_AGENT_USED[call.name] : undefined;
      if (mapped) {
        agentUsed = mapped;
      }
      const { summary, output } = await dispatchTool(call);
      steps.push({ agent: mapped ?? call.name ?? "unknown", summary });
      responseParts.push({
        functionResponse: { id: call.id, name: call.name, response: { output } },
      });
    }

    contents.push({ role: "user", parts: responseParts });

    if (i === MAX_TOOL_LOOPS - 1) {
      return {
        reply:
          "I've gathered some information but reached my step limit before finishing my reasoning. Here's what I found so far: " +
          responseParts.map((p) => p.functionResponse?.response?.output).join(" "),
        agentUsed,
        steps,
      };
    }
  }

  return { reply: "I was unable to produce a reply.", agentUsed, steps };
}
