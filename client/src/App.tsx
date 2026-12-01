import { useEffect, useRef, useState } from "react";
import ArcReactor from "./components/ArcReactor";
import ChatMessage from "./components/ChatMessage";
import MicButton from "./components/MicButton";
import { apiUrl, getApiBaseUrl, setApiBaseUrl } from "./config";
import type {
  ChatMessageData,
  ChatRequestBody,
  ChatResponseBody,
  ErrorResponseBody,
  HealthResponseBody,
} from "./types";

const MUTE_STORAGE_KEY = "jarvis.muted";

type HealthStatus = "checking" | "connected" | "disconnected";

function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // speech synthesis unavailable or blocked; fail silently
  }
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessageData[]>([
    {
      role: "assistant",
      content:
        "Online. Systems nominal. How can I assist you, sir or ma'am?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("checking");
  const [isMuted, setIsMuted] = useState<boolean>(loadMutedPreference);
  const [showSettings, setShowSettings] = useState(false);
  const [apiBase, setApiBase] = useState<string>(getApiBaseUrl);
  const [serverUrlInput, setServerUrlInput] = useState<string>(apiBase);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function checkHealth() {
      setHealthStatus("checking");
      try {
        const res = await fetch(apiUrl("/api/health"));
        if (!res.ok) throw new Error("unhealthy");
        const data: HealthResponseBody = await res.json();
        if (!cancelled) {
          setHealthStatus(data.status === "ok" ? "connected" : "disconnected");
        }
      } catch {
        if (!cancelled) setHealthStatus("disconnected");
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [apiBase]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(isMuted));
    } catch {
      // localStorage unavailable; ignore
    }
  }, [isMuted]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const userMessage: ChatMessageData = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const body: ChatRequestBody = { message: trimmed, history };
      const res = await fetch(apiUrl("/api/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        const errBody = data as ErrorResponseBody;
        throw new Error(errBody.error || `Request failed (${res.status})`);
      }

      const chatRes = data as ChatResponseBody;
      const reply: ChatMessageData = {
        role: "assistant",
        content: chatRes.reply,
        agentUsed: chatRes.agentUsed,
        steps: chatRes.steps,
      };
      setMessages((prev) => [...prev, reply]);
      if (!isMuted) speak(chatRes.reply);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Connection error: ${message}`,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__title">
          <ArcReactor active={isLoading} size={40} />
          <h1>J.A.R.V.I.S.</h1>
        </div>
        <div className="app__header-right">
          <button
            type="button"
            className="icon-toggle"
            onClick={() => {
              setServerUrlInput(apiBase);
              setShowSettings((s) => !s);
            }}
            aria-pressed={showSettings}
            title="Jarvis server settings"
          >
            ⚙
          </button>
          <button
            type="button"
            className="icon-toggle"
            onClick={() => setIsMuted((m) => !m)}
            aria-pressed={isMuted}
            title={isMuted ? "Unmute voice replies" : "Mute voice replies"}
          >
            {isMuted ? "🔇" : "🔊"}
          </button>
          <div className={`health health--${healthStatus}`}>
            <span className="health__dot" />
            {healthStatus === "checking" && "Connecting..."}
            {healthStatus === "connected" && "Online"}
            {healthStatus === "disconnected" && "Offline"}
          </div>
        </div>
      </header>

      {showSettings && (
        <form
          className="settings-panel"
          onSubmit={(e) => {
            e.preventDefault();
            setApiBaseUrl(serverUrlInput);
            setApiBase(serverUrlInput.trim().replace(/\/+$/, ""));
            setShowSettings(false);
          }}
        >
          <label htmlFor="server-url">Jarvis server URL</label>
          <div className="settings-panel__row">
            <input
              id="server-url"
              type="text"
              placeholder="Leave blank to use this page's own server"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
            />
            <button type="submit">Save</button>
          </div>
          <p className="settings-panel__hint">
            Only needed on the mobile/desktop app when Jarvis's server runs on
            a different machine, e.g. http://192.168.1.10:8787
          </p>
        </form>
      )}

      <main className="chat">
        <div className="chat__messages">
          {messages.map((msg, i) => (
            <ChatMessage key={i} message={msg} />
          ))}
          {isLoading && (
            <div className="msg-row msg-row--jarvis">
              <div className="msg-bubble msg-bubble--jarvis msg-bubble--thinking">
                <div className="msg-bubble__label">J.A.R.V.I.S.</div>
                <div className="thinking-indicator">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form className="composer" onSubmit={handleSubmit}>
          <MicButton
            disabled={isLoading}
            onTranscript={setInput}
            onListeningChange={setIsListening}
            onAutoSend={() => {
              setInput((current) => {
                if (current.trim()) sendMessage(current);
                return current;
              });
            }}
          />
          <input
            ref={inputRef}
            type="text"
            className="composer__input"
            placeholder={isListening ? "Listening..." : "Message Jarvis..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            aria-label="Message Jarvis"
          />
          <button
            type="submit"
            className="composer__send"
            disabled={isLoading || !input.trim()}
          >
            Send
          </button>
        </form>
      </main>
    </div>
  );
}
