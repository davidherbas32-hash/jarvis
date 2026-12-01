import type { ChatMessageData } from "../types";

interface ChatMessageProps {
  message: ChatMessageData;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`msg-row ${isUser ? "msg-row--user" : "msg-row--jarvis"}`}>
      <div
        className={`msg-bubble ${
          isUser ? "msg-bubble--user" : "msg-bubble--jarvis"
        } ${message.isError ? "msg-bubble--error" : ""}`}
      >
        <div className="msg-bubble__label">
          {isUser ? "YOU" : "J.A.R.V.I.S."}
        </div>
        <div className="msg-bubble__content">{message.content}</div>
        {!isUser && message.agentUsed && (
          <div className="msg-trace">
            via {message.agentUsed}
            {message.steps && message.steps.length > 0 && (
              <span className="msg-trace__steps">
                {" "}
                ({message.steps.map((s) => s.agent).join(", ")})
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
