import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import {
  AppLanguage,
  ChatLanguageMode,
  ChatMessage,
  NavSection,
  UserRole,
} from "../types/healthcare";
import { PendingConfirmationView } from "../types/liveVoice";

interface StreamedToolCard {
  agentName: string;
  toolName: string;
  title: string;
  summary: string;
  routeToSection: NavSection;
  source: "demo_store" | "nodejs_runtime" | "firestore";
  durationMs: number;
  confirmation?: PendingConfirmationView;
}

interface EnhancedMessage extends ChatMessage {
  streaming?: boolean;
  error?: boolean;
  failedPrompt?: string;
  tools?: StreamedToolCard[];
  metrics?: { ttftMs: number; toolMs: number; totalMs: number };
}

interface HealthcareChatbotProps {
  language: AppLanguage;
  userRole: UserRole;
  district: string;
  pendingMeds: string[];
  messages: ChatMessage[];
  onMessagesChange: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onNavigateAction: (section: NavSection) => void;
  onLogAiActivity: (summary: string) => void;
  onClearChat: () => void;
  onConfirmAction: (id: string) => Promise<void>;
  onCancelAction: (id: string) => Promise<void>;
  onMetricsUpdate?: (patch: {
    textTtftMs?: number;
    textTotalMs?: number;
    lastToolDurationMs?: number;
    error?: string;
  }) => void;
  onStateChanged?: () => void;
  queuedPrompt?: string | null;
  onConsumeQueuedPrompt?: () => void;
}

const DEMO_SCENARIOS = [
  {
    id: "blood",
    label: "Demo 1 · Telugu O+ Blood",
    text: "గుంటూరులో O పాజిటివ్ రక్తం ఎక్కడ అందుబాటులో ఉంది? అత్యవసరంగా 1 యూనిట్ కావాలి.",
  },
  {
    id: "vaccine",
    label: "Demo 2 · Missed Vaccination",
    text: "My child Ananya missed her vaccination. Please check her record and arrange an ASHA follow-up.",
  },
  {
    id: "tenglish",
    label: "Tenglish · Maternal Checkup",
    text: "Bhavani Devi maternal checkup overdue unda? ASHA akka visit details cheppandi.",
  },
];

const REQUEST_TIMEOUT_MS = 45000;

export const HealthcareChatbot: React.FC<HealthcareChatbotProps> = ({
  language,
  userRole,
  district,
  messages: initialMessages,
  onMessagesChange,
  onNavigateAction,
  onLogAiActivity,
  onClearChat,
  onConfirmAction,
  onCancelAction,
  onMetricsUpdate,
  onStateChanged,
  queuedPrompt,
  onConsumeQueuedPrompt,
}) => {
  const [chatMode, setChatMode] = useState<ChatLanguageMode>("auto");
  const [localMessages, setLocalMessages] = useState<EnhancedMessage[]>(
    initialMessages.map((m) => ({ ...m }))
  );
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [confirmBusyId, setConfirmBusyId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [localMessages, isStreaming, isTranscribing]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      audioElRef.current?.pause();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Sync back plain messages for localStorage persistence
  useEffect(() => {
    const clean = localMessages
      .filter((m) => !m.streaming && m.text.trim())
      .map(({ id, role, text, timestamp, detectedLanguage, urgency, suggestedActions }) => ({
        id,
        role,
        text,
        timestamp,
        detectedLanguage,
        urgency,
        suggestedActions,
      }));
    onMessagesChange(clean);
  }, [localMessages, onMessagesChange]);

  const stopAudio = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    setSpeakingId(null);
  };

  const playTts = async (msg: EnhancedMessage) => {
    if (speakingId === msg.id) {
      stopAudio();
      return;
    }
    stopAudio();
    setSpeakingId(msg.id);
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: msg.text,
          language: /[\u0C00-\u0C7F]/.test(msg.text) ? "te" : "en",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "TTS failed");
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioElRef.current = audio;
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      await audio.play();
    } catch (err) {
      setSpeakingId(null);
      setErrorBanner(err instanceof Error ? err.message : "Voice playback unavailable.");
    }
  };

  const stopGenerating = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
    setIsStreaming(false);
    setLocalMessages((prev) =>
      prev.map((m) => (m.streaming ? { ...m, streaming: false } : m))
    );
  };

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || inFlightRef.current) return;

    inFlightRef.current = true;
    setErrorBanner(null);
    setInput("");
    setIsStreaming(true);

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsg: EnhancedMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: now,
    };
    const aiId = `ai-${Date.now() + 1}`;
    const placeholderAi: EnhancedMessage = {
      id: aiId,
      role: "assistant",
      text: "",
      timestamp: now,
      streaming: true,
      tools: [],
    };

    const historySnapshot = localMessages
      .filter((m) => !m.error && !m.streaming && m.text.trim())
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setLocalMessages((prev) => [...prev, userMsg, placeholderAi]);

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          language: chatMode,
          history: historySnapshot,
          context: { district, userRole },
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let message = `Request failed (${response.status})`;
        try {
          const errData = (await response.json()) as { error?: string };
          if (errData.error) message = errData.error;
        } catch {
          // Ignore
        }
        throw new Error(message);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let currentEvent = "message";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;

          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(payloadStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (currentEvent === "delta" && typeof payload.text === "string") {
            const chunk = payload.text;
            setLocalMessages((prev) =>
              prev.map((m) => (m.id === aiId ? { ...m, text: m.text + chunk } : m))
            );
          } else if (currentEvent === "tool_event") {
            const card: StreamedToolCard = {
              agentName: String(payload.agentName || "Orchestrator"),
              toolName: String(payload.toolName || "tool"),
              title: String(payload.title || "Action"),
              summary: String(payload.summary || ""),
              routeToSection: (payload.routeToSection as NavSection) || "appointments",
              source:
                payload.source === "firestore"
                  ? "firestore"
                  : payload.source === "nodejs_runtime"
                    ? "nodejs_runtime"
                    : "demo_store",
              durationMs: Number(payload.durationMs || 0),
              confirmation: payload.confirmation as PendingConfirmationView | undefined,
            };
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === aiId ? { ...m, tools: [...(m.tools || []), card] } : m
              )
            );
            onMetricsUpdate?.({ lastToolDurationMs: card.durationMs });
            onStateChanged?.();
          } else if (currentEvent === "done") {
            const ttftMs = Number(payload.ttftMs || 0);
            const toolMs = Number(payload.toolDurationMs || 0);
            const totalMs = Number(payload.totalMs || 0);
            setLocalMessages((prev) =>
              prev.map((m) =>
                m.id === aiId
                  ? { ...m, streaming: false, metrics: { ttftMs, toolMs, totalMs } }
                  : m
              )
            );
            onMetricsUpdate?.({ textTtftMs: ttftMs, textTotalMs: totalMs });
            onLogAiActivity(trimmed.slice(0, 52));
            onStateChanged?.();
          } else if (currentEvent === "error") {
            throw new Error(String(payload.message || "Streaming response failed."));
          }
        }
      }

      setLocalMessages((prev) =>
        prev.map((m) => (m.id === aiId && m.streaming ? { ...m, streaming: false } : m))
      );
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      const message = isAbort
        ? "Generation stopped or timed out."
        : err instanceof Error
          ? err.message
          : "Unable to complete response.";
      setErrorBanner(isAbort ? null : message);
      if (!isAbort) onMetricsUpdate?.({ error: message });

      setLocalMessages((prev) =>
        prev.map((m) =>
          m.id === aiId
            ? {
                ...m,
                streaming: false,
                error: !isAbort,
                failedPrompt: trimmed,
                text: m.text || (isAbort ? "(Stopped)" : message),
              }
            : m
        )
      );
    } finally {
      window.clearTimeout(timeoutId);
      abortRef.current = null;
      inFlightRef.current = false;
      setIsStreaming(false);
    }
  };

  // Run scenario prompt passed from Demo Launcher
  useEffect(() => {
    if (queuedPrompt && !inFlightRef.current) {
      const p = queuedPrompt;
      onConsumeQueuedPrompt?.();
      void sendMessage(p);
    }
  }, [queuedPrompt]);

  const handleConfirmCard = async (msgId: string, confId: string) => {
    setConfirmBusyId(confId);
    try {
      await onConfirmAction(confId);
      setLocalMessages((prev) =>
        prev.map((m) =>
          m.id !== msgId
            ? m
            : {
                ...m,
                tools: (m.tools || []).map((t) =>
                  t.confirmation?.id === confId
                    ? { ...t, confirmation: { ...t.confirmation, status: "confirmed" } }
                    : t
                ),
              }
        )
      );
      onStateChanged?.();
    } finally {
      setConfirmBusyId(null);
    }
  };

  const handleCancelCard = async (msgId: string, confId: string) => {
    setConfirmBusyId(confId);
    try {
      await onCancelAction(confId);
      setLocalMessages((prev) =>
        prev.map((m) =>
          m.id !== msgId
            ? m
            : {
                ...m,
                tools: (m.tools || []).map((t) =>
                  t.confirmation?.id === confId
                    ? { ...t, confirmation: { ...t.confirmation, status: "cancelled" } }
                    : t
                ),
              }
        )
      );
      onStateChanged?.();
    } finally {
      setConfirmBusyId(null);
    }
  };

  const handleRecordClick = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorBanner("Microphone unavailable in this browser. Type your message instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: rec.mimeType || "audio/webm" });
        setIsTranscribing(true);
        try {
          const reader = new FileReader();
          const b64 = await new Promise<string>((resolve, reject) => {
            reader.onloadend = () => {
              const s = typeof reader.result === "string" ? reader.result : "";
              resolve(s.includes(",") ? s.split(",")[1] : s);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64: b64, mimeType: blob.type, language: chatMode }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Transcription failed.");
          if (data.transcript) await sendMessage(data.transcript);
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : "Voice input failed.");
        } finally {
          setIsTranscribing(false);
        }
      };
      rec.start();
      setIsRecording(true);
    } catch {
      setErrorBanner("Microphone permission denied.");
    }
  };

  const langModes: Array<{ id: ChatLanguageMode; label: string }> = [
    { id: "auto", label: language === "te" ? "ఆటో" : "Auto" },
    { id: "te", label: "తెలుగు" },
    { id: "en", label: "English" },
    { id: "tenglish", label: "Tenglish" },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl flex flex-col h-[calc(100vh-140px)] min-h-[580px] max-h-[820px] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-200 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-[16px]">
            {language === "te" ? "RED PULSE AI ఆర్కెస్ట్రేటర్ చాట్" : "RED PULSE AI Streaming Chat"}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {language === "te"
              ? "స్ట్రీమింగ్ సమాధానాలు · టూల్ రౌటింగ్ · మానవ నిర్ధారణ"
              : "Streaming responses · 6 healthcare agents · Confirmation gates"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 p-1 bg-white/10 rounded-lg">
            {langModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setChatMode(mode.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  chatMode === mode.id ? "bg-white text-navy-900" : "text-slate-200 hover:text-white"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              stopGenerating();
              stopAudio();
              setLocalMessages([]);
              onClearChat();
            }}
            className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15 cursor-pointer"
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 bg-[#f9fafb]">
        {localMessages.length === 0 && (
          <div className="text-center py-10 max-w-md mx-auto">
            <p className="font-display font-semibold text-navy-900">
              {language === "te" ? "ఏదైనా ఆరోగ్య సేవ గురించి అడగండి" : "Ask the Healthcare Orchestrator"}
            </p>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              {language === "te"
                ? "తెలుగు, English లేదా Tenglish లో రక్త నిల్వలు, టీకాలు, ఆశా సహాయం లేదా PHC వివరాలు అడగండి."
                : "Type in Telugu, English, or Tenglish. The orchestrator calls the right healthcare agent automatically."}
            </p>
          </div>
        )}

        {localMessages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
              {/* Tool execution & confirmation cards */}
              {!isUser && msg.tools && msg.tools.length > 0 && (
                <div className="w-full max-w-[85%] space-y-2 mb-2">
                  {msg.tools.map((tool, idx) => (
                    <div
                      key={`${tool.toolName}-${idx}`}
                      className="bg-white border border-slate-200 rounded-xl px-4 py-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-navy-900">{tool.agentName}</span>
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span className="text-slate-500">{tool.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                          {tool.durationMs}ms · {tool.source === "firestore" ? "Firestore" : "Demo"}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{tool.summary}</p>

                      {tool.confirmation ? (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-navy-900">
                            {tool.confirmation.status === "confirmed"
                              ? "Confirmed & persisted (Demo)"
                              : tool.confirmation.status === "cancelled"
                                ? "Cancelled"
                                : "Action requires your confirmation:"}
                          </span>

                          {tool.confirmation.status === "pending" && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={confirmBusyId === tool.confirmation.id}
                                onClick={() => void handleCancelCard(msg.id, tool.confirmation!.id)}
                                className="min-h-[34px] px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={confirmBusyId === tool.confirmation.id}
                                onClick={() => void handleConfirmCard(msg.id, tool.confirmation!.id)}
                                className="min-h-[34px] px-3.5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {confirmBusyId === tool.confirmation.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                Confirm & Submit (Demo)
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigateAction(tool.routeToSection)}
                          className="mt-2 inline-flex items-center gap-1 font-semibold text-crimson-600 hover:text-crimson-700 cursor-pointer"
                        >
                          <span>Open module</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-[14.5px] leading-relaxed ${
                  isUser
                    ? "bg-navy-900 text-white rounded-br-sm"
                    : msg.error
                      ? "bg-crimson-50 text-crimson-800 border border-crimson-200 rounded-bl-sm"
                      : "bg-white text-navy-900 border border-slate-200 rounded-bl-sm"
                }`}
              >
                {msg.text ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-crimson-600" />
                    Coordinating response...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-1 px-1 text-[11px] text-slate-400 tabular-nums">
                <span>{msg.timestamp}</span>
                {!isUser && msg.metrics && (
                  <span>
                    TTFT {msg.metrics.ttftMs}ms
                    {msg.metrics.toolMs > 0 ? ` · Tools ${msg.metrics.toolMs}ms` : ""} · Total{" "}
                    {msg.metrics.totalMs}ms
                  </span>
                )}
                {!isUser && msg.text && !msg.error && !msg.streaming && (
                  <button
                    type="button"
                    onClick={() => void playTts(msg)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-crimson-600 cursor-pointer font-medium"
                  >
                    {speakingId === msg.id ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current text-crimson-600" />
                        <span className="text-crimson-600">Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                )}
                {msg.error && msg.failedPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(msg.failedPrompt)}
                    className="inline-flex items-center gap-1 text-crimson-700 font-semibold hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Retry
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <div ref={bottomRef} />
      </div>

      {/* Hackathon Quick Demo Scenario Starters */}
      <div className="px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto">
        {DEMO_SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={isStreaming}
            onClick={() => void sendMessage(s.text)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-navy-50 text-xs font-medium text-navy-900 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {s.label}
          </button>
        ))}
      </div>

      {errorBanner && (
        <div className="px-5 py-2 bg-crimson-50 border-t border-crimson-200 text-xs text-crimson-800 flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-3.5 bg-white border-t border-slate-200 flex items-center gap-2.5"
      >
        <button
          type="button"
          onClick={() => void handleRecordClick()}
          disabled={isStreaming || isTranscribing}
          aria-label="Record voice message"
          className={`min-h-[46px] min-w-[46px] rounded-xl inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
            isRecording
              ? "bg-crimson-600 text-white"
              : "bg-navy-50 hover:bg-navy-900 text-navy-900 hover:text-white border border-slate-200"
          }`}
        >
          {isTranscribing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isRecording ? (
            <Square className="w-4 h-4 fill-current" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            language === "te"
              ? "తెలుగు, English లేదా Tenglish లో అడగండి..."
              : "Ask in Telugu, English, or Tenglish..."
          }
          disabled={isStreaming || isTranscribing || isRecording}
          className="flex-1 min-h-[46px] px-4 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-navy-900 text-[14.5px] text-navy-900 outline-none"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={stopGenerating}
            className="min-h-[46px] px-4 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() || isTranscribing || isRecording}
            className="min-h-[46px] px-5 rounded-xl bg-crimson-600 hover:bg-crimson-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{language === "te" ? "పంపు" : "Send"}</span>
          </button>
        )}
      </form>
    </div>
  );
};
