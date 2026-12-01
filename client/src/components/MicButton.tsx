import { useEffect, useRef, useState } from "react";
import type {
  SpeechRecognitionConstructorLike,
  SpeechRecognitionEventLike,
  SpeechRecognitionLike,
} from "../speech";

function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

interface MicButtonProps {
  disabled?: boolean;
  onTranscript: (text: string) => void;
  onAutoSend: () => void;
  onListeningChange?: (listening: boolean) => void;
}

export default function MicButton({
  disabled,
  onTranscript,
  onAutoSend,
  onListeningChange,
}: MicButtonProps) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const SpeechRecognitionCtor = getSpeechRecognitionCtor();
  const isSupported = SpeechRecognitionCtor !== null;
  const gotFinalRef = useRef(false);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const startListening = () => {
    if (!SpeechRecognitionCtor || isListening || disabled) return;

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;
    gotFinalRef.current = false;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        transcript += result[0]?.transcript ?? "";
        if (result.isFinal) gotFinalRef.current = true;
      }
      onTranscript(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
      onListeningChange?.(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      onListeningChange?.(false);
      if (gotFinalRef.current) onAutoSend();
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
    onListeningChange?.(true);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
  };

  if (!isSupported) {
    return (
      <button
        type="button"
        className="mic-btn mic-btn--unsupported"
        disabled
        title="Voice input is not supported in this browser"
        aria-label="Voice input is not supported in this browser"
      >
        🎙
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`mic-btn ${isListening ? "mic-btn--listening" : ""}`}
      onClick={isListening ? stopListening : startListening}
      disabled={disabled}
      title={isListening ? "Listening... click to stop" : "Start voice input"}
      aria-pressed={isListening}
      aria-label={isListening ? "Stop voice input" : "Start voice input"}
    >
      {isListening ? "●" : "🎙"}
    </button>
  );
}
