# Jarvis API Contract

Base URL (dev): `http://localhost:8787`

## POST /api/chat

Request body:
```json
{
  "message": "string, the user's new message",
  "history": [
    { "role": "user", "content": "string" },
    { "role": "assistant", "content": "string" }
  ]
}
```
`history` is optional (defaults to `[]`) and holds prior turns, oldest first, excluding the new `message`.

Response body (200):
```json
{
  "reply": "string, Jarvis's final natural-language reply",
  "agentUsed": "orchestrator" | "websearch" | "code" | "weathernews" | "memory",
  "steps": [
    { "agent": "websearch", "summary": "short string describing what this sub-agent did" }
  ]
}
```
`steps` is optional and may be empty if the orchestrator answered directly with no sub-agent delegation.

Error response (4xx/5xx):
```json
{ "error": "human-readable message" }
```

## GET /api/health

Response (200):
```json
{ "status": "ok" }
```

## Notes for the frontend
- All requests are same-origin-friendly JSON over `fetch`; no auth header required in dev.
- The client should render `reply` as Jarvis's spoken/displayed response, and may optionally surface `agentUsed`/`steps` as a small "thinking" trace in the UI.
- Streaming is NOT part of this contract; `/api/chat` returns the full reply in one response.
