export type Role = "user" | "assistant";

export interface ChatMessageData {
  role: Role;
  content: string;
  agentUsed?: AgentName;
  steps?: ChatStep[];
  isError?: boolean;
}

export type AgentName =
  | "orchestrator"
  | "websearch"
  | "code"
  | "weathernews"
  | "memory";

export interface ChatStep {
  agent: string;
  summary: string;
}

export interface ChatRequestBody {
  message: string;
  history: { role: Role; content: string }[];
}

export interface ChatResponseBody {
  reply: string;
  agentUsed?: AgentName;
  steps?: ChatStep[];
}

export interface ErrorResponseBody {
  error: string;
}

export interface HealthResponseBody {
  status: string;
}
