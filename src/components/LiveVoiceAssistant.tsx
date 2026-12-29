import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Hand,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  AppLanguage,
  ChatLanguageMode,
  NavSection,
  UserRole,
} from "../types/healthcare";
import { LiveVoiceName } from "../types/liveVoice";
import { useLiveVoiceSession } from "../hooks/useLiveVoiceSession";

interface LiveVoiceAssistantProps {
  language: AppLanguage;
  userRole: UserRole;
  district: string;
  onNavigateSection: (section: NavSection) => void;
  onOpenTextChat: () => void;
  onLogActivity: (summary: string) => void;
  onConfirmAction: (id: string) => Promise<void>;
  onCancelAction: (id: string) => Promise<void>;
  onMetricsUpdate?: (patch: {
    voiceTtfaMs?: number;
    lastToolDurationMs?: number;
    audioEngine?: "audioworklet" | "scriptprocessor" | "browser_fallback" | "idle";
    micStatus?: "unknown" | "granted" | "denied" | "unavailable";
    playbackStatus?: "idle" | "playing" | "blocked";
    error?: string;
  }) => void;
  onStateChanged?: () => void;
}

const VOICE_OPTIONS: Array<{ id: LiveVoiceName; label: string }> = [
  { id: "Kore", label: "Kore" },
  { id: "Zephyr", label: "Zephyr" },
  { id: "Puck", label: "Puck" },
  { id: "Charon", label: "Charon" },
];

const BAR_WEIGHTS = [0.35, 0.55, 0.78, 0.95, 1.0, 0.85, 0.92, 0.68, 0.5, 0.74, 0.9, 0.62, 0.42];

export const LiveVoiceAssistant: React.FC<LiveVoiceAssistantProps> = ({
  language,
  userRole,
  district,
  onNavigateSection,
  onOpenTextChat,
  onLogActivity,
  onConfirmAction,
  onCancelAction,
  onMetricsUpdate,
  onStateChanged,
}) => {
  const [chatLang, setChatLang] = useState<ChatLanguageMode>("auto");
  const [selectedVoice, setSelectedVoice] = useState<LiveVoiceName>("Kore");
  const [fallbackInput, setFallbackInput] = useState("");
  const [sendingText, setSendingText] = useState(false);
  const [browserFallbackActive, setBrowserFallbackActive] = useState(false);
  const [browserFallbackNote, setBrowserFallbackNote] = useState<string | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);

  const {
    state,
    isMuted,
    errorMessage,
    transcript,
    toolEvents,
    pendingConfirmations,
    userLevel,
    aiLevel,
    voiceTtfaMs,
    audioEngine,
    backendStatus,
    statusError,
    startConversation,
    endConversation,
    toggleMute,
    interruptAi,
    updateSessionLanguage,
    sendTextFallback,
    resolveConfirmationLocally,
    clearTranscript,
    refreshStatus,
  } = useLiveVoiceSession({
    language: chatLang,
    voice: selectedVoice,
    district,
    userRole,
    onLogActivity,
    onMetricsUpdate,
    onToolRoute: () => onStateChanged?.(),
  });

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, toolEvents]);

  const isActive =
    state === "connecting" ||
    state === "reconnecting" ||
    state === "listening" ||
    state === "thinking" ||
    state === "speaking";

  const activeLevel =
    state === "speaking" ? aiLevel : state === "listening" && !isMuted ? userLevel : 0;

  const orbScale = 1 + activeLevel * 0.22;
  const ringScale = 1.15 + activeLevel * 0.34;

  const handleLanguageChange = (next: ChatLanguageMode) => {
    setChatLang(next);
    updateSessionLanguage(next);
  };

  const stopBrowserFallback = () => {
    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setBrowserFallbackActive(false);
    setBrowserFallbackNote(null);
  };

  useEffect(() => {
    return () => {
      stopBrowserFallback();
    };
  }, []);

  const handleStartNativeVoice = () => {
    stopBrowserFallback();
    void startConversation();
  };

  const handleBrowserSpeechFallback = () => {
    if (browserFallbackActive) {
      stopBrowserFallback();
      return;
    }
    if (isActive) endConversation();

    const SpeechRecCtor =
      (window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((e: { error?: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((e: { error?: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
      }).SpeechRecognition ||
      (window as unknown as {
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          maxAlternatives: number;
          onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
          onerror: ((e: { error?: string }) => void) | null;
          onend: (() => void) | null;
          start: () => void;
          stop: () => void;
          abort: () => void;
        };
      }).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setBrowserFallbackNote(
        "Browser Speech Recognition is unavailable in this browser. Please use the text fallback input on the right."
      );
      return;
    }

    const rec = new SpeechRecCtor();
    rec.lang = chatLang === "te" ? "te-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;
    setBrowserFallbackActive(true);
    setBrowserFallbackNote("Browser Speech Fallback active (non-native). Listening once...");
    onMetricsUpdate?.({ audioEngine: "browser_fallback" });

    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      setBrowserFallbackActive(false);
      recognitionRef.current = null;
      if (!spoken) {
        setBrowserFallbackNote("No speech detected in browser fallback. Try again or type.");
        return;
      }
      setBrowserFallbackNote("Sending browser transcript through text fallback...");
      void (async () => {
        try {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: spoken,
              language: chatLang,
              context: { district, userRole },
            }),
          });
          const data = (await res.json()) as { reply?: string; error?: string };
          if (!res.ok || !data.reply) {
            throw new Error(data.error || "Fallback response failed.");
          }
          setBrowserFallbackNote(null);
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(data.reply);
            utter.lang = /[\u0C00-\u0C7F]/.test(data.reply) ? "te-IN" : "en-IN";
            window.speechSynthesis.speak(utter);
          }
          onLogActivity(`Browser fallback: ${spoken.slice(0, 42)}`);
        } catch (err) {
          setBrowserFallbackNote(
            err instanceof Error ? err.message : "Browser speech fallback failed."
          );
        }
      })();
    };

    rec.onerror = (event) => {
      setBrowserFallbackActive(false);
      recognitionRef.current = null;
      setBrowserFallbackNote(
        `Browser Speech Fallback error: ${event.error || "unavailable"}. Use text fallback instead.`
      );
    };

    rec.onend = () => {
      setBrowserFallbackActive(false);
      recognitionRef.current = null;
    };

    try {
      rec.start();
    } catch {
      setBrowserFallbackActive(false);
      recognitionRef.current = null;
      setBrowserFallbackNote("Could not start browser speech recognition.");
    }
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fallbackInput.trim() || sendingText) return;
    setSendingText(true);
    const ok = await sendTextFallback(fallbackInput);
    if (ok) setFallbackInput("");
    setSendingText(false);
  };

  const statusMeta = (() => {
    if (state === "reconnecting") {
      return {
        label: language === "te" ? "మళ్లీ కనెక్ట్ అవుతోంది..." : "Reconnecting...",
        hint: "Restoring two-way Gemini Live audio connection",
      };
    }
    if (state === "connecting") {
      return {
        label: language === "te" ? "కనెక్ట్ అవుతోంది..." : "Connecting...",
        hint:
          language === "te"
            ? "సురక్షిత లైవ్ వాయిస్ సెషన్ ప్రారంభమవుతోంది"
            : "Opening secure two-way audio stream",
      };
    }
    if (state === "listening") {
      return isMuted
        ? {
            label: language === "te" ? "మైక్ మ్యూట్‌లో ఉంది" : "Microphone muted",
            hint:
              language === "te"
                ? "మాట్లాడటానికి మ్యూట్ ఆఫ్ చేయండి"
                : "Tap Unmute to continue speaking",
          }
        : {
            label: language === "te" ? "వింటున్నాను..." : "Listening",
            hint:
              language === "te"
                ? "సహజంగా మాట్లాడండి — బటన్ నొక్కనవసరం లేదు"
                : "Speak naturally — automatic speech detection is active",
          };
    }
    if (state === "thinking") {
      return {
        label: language === "te" ? "ఆలోచిస్తున్నాను..." : "Thinking",
        hint:
          language === "te"
            ? "ఆరోగ్య సమాచారం సిద్ధం చేస్తున్నాను"
            : "Coordinating response and checking modules",
      };
    }
    if (state === "speaking") {
      return {
        label: language === "te" ? "మాట్లాడుతున్నాను..." : "Speaking",
        hint:
          language === "te"
            ? "మధ్యలో ఆపడానికి మాట్లాడండి లేదా Interrupt నొక్కండి"
            : "Speak anytime or tap Interrupt to take the floor",
      };
    }
    if (state === "error") {
      return {
        label: language === "te" ? "కనెక్షన్ లోపం" : "Connection error",
        hint:
          language === "te"
            ? "దిగువ వివరాలను చూడండి లేదా టెక్స్ట్ ఉపయోగించండి"
            : "Review the message below or continue with text",
      };
    }
    if (state === "ended") {
      return {
        label: language === "te" ? "సంభాషణ ముగిసింది" : "Conversation ended",
        hint:
          language === "te"
            ? "మళ్లీ మాట్లాడటానికి Start నొక్కండి"
            : "Tap Start voice conversation whenever you are ready",
      };
    }
    return {
      label: language === "te" ? "సిద్ధంగా ఉంది" : "Ready to talk",
      hint:
        language === "te"
          ? "తెలుగు, English లేదా Tenglish లో సహజంగా మాట్లాడండి"
          : "Two-way voice support in Telugu, English, and Tenglish",
    };
  })();

  const langOptions: Array<{ id: ChatLanguageMode; label: string }> = [
    { id: "auto", label: language === "te" ? "ఆటో" : "Auto" },
    { id: "te", label: "తెలుగు" },
    { id: "en", label: "English" },
    { id: "tenglish", label: "Tenglish" },
  ];

  const isGeminiMissing = backendStatus && !backendStatus.geminiConfigured;

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 tracking-tight">
            {language === "te" ? "లైవ్ వాయిస్ సహాయకుడు" : "Live Voice Assistant"}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {language === "te"
              ? "ఒకేసారి బటన్ నొక్కి నిరంతరంగా సహజమైన వాయిస్ సంభాషణ చేయండి."
              : "Continuous two-way voice conversation powered by Gemini Live API."}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTextChat}
          className="min-h-[42px] px-4 rounded-xl bg-white border border-slate-200 hover:border-navy-900/30 text-navy-900 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer self-start whitespace-nowrap"
        >
          <MessageSquareText className="w-4 h-4 text-slate-500" />
          <span>{language === "te" ? "టెక్స్ట్ చాట్ తెరువు" : "Standard Text & Voice Chat"}</span>
        </button>
      </div>

      {/* Main Split Stage + Transcript */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Acoustic Voice Stage (Deep Navy) */}
        <section className="xl:col-span-7 bg-navy-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[540px] relative overflow-hidden">
          {/* Subtle ambient radial gradient */}
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background:
                state === "speaking"
                  ? "radial-gradient(circle at 50% 44%, rgba(198, 40, 58, 0.28), transparent 62%)"
                  : state === "listening" && !isMuted
                    ? "radial-gradient(circle at 50% 44%, rgba(255, 255, 255, 0.14), transparent 60%)"
                    : "radial-gradient(circle at 50% 44%, rgba(30, 58, 95, 0.5), transparent 65%)",
            }}
            aria-hidden="true"
          />

          {/* Stage Top Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg">
              {langOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguageChange(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    chatLang === opt.id
                      ? "bg-white text-navy-900 shadow-sm"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-slate-300" aria-hidden="true" />
              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value as LiveVoiceName)}
                disabled={isActive}
                aria-label="Assistant voice"
                className="min-h-[34px] px-3 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white outline-none cursor-pointer disabled:opacity-60"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id} className="text-navy-900">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Animated Voice Orb & Real-Time Waveform */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-8 text-center">
            <div className="relative w-56 h-56 flex items-center justify-center">
              {/* Outer reactive halo */}
              <div
                className={`absolute inset-0 rounded-full border transition-transform duration-100 ${
                  state === "speaking"
                    ? "border-crimson-200/45 bg-crimson-600/15"
                    : state === "listening" && !isMuted
                      ? "border-white/30 bg-white/5"
                      : state === "thinking"
                        ? "border-amber-200/40 bg-amber-400/10"
                        : "border-white/15 bg-white/0"
                }`}
                style={{ transform: `scale(${ringScale})` }}
                aria-hidden="true"
              />

              {/* Mid contour ring */}
              <div
                className={`absolute inset-5 rounded-full border transition-transform duration-100 ${
                  state === "speaking"
                    ? "border-crimson-200/60"
                    : state === "listening" && !isMuted
                      ? "border-white/40"
                      : "border-white/15"
                }`}
                style={{ transform: `scale(${1 + activeLevel * 0.16})` }}
                aria-hidden="true"
              />

              {/* Core Voice Orb */}
              <div
                className={`relative w-36 h-36 rounded-full flex items-center justify-center shadow-2xl transition-all duration-150 ${
                  state === "speaking"
                    ? "bg-gradient-to-br from-crimson-600 via-[#d93649] to-crimson-800"
                    : state === "thinking"
                      ? "bg-gradient-to-br from-navy-700 via-[#284f7f] to-navy-800"
                      : state === "listening" && !isMuted
                        ? "bg-gradient-to-br from-[#1f4570] via-crimson-600/85 to-navy-800"
                        : state === "error"
                          ? "bg-gradient-to-br from-slate-700 to-navy-950 border border-crimson-200/50"
                          : "bg-gradient-to-br from-navy-700 to-navy-950 border border-white/15"
                }`}
                style={{ transform: `scale(${orbScale})` }}
              >
                {state === "connecting" || state === "thinking" ? (
                  <Loader2 className="w-10 h-10 text-white animate-spin" />
                ) : isMuted && state === "listening" ? (
                  <MicOff className="w-10 h-10 text-slate-200" />
                ) : state === "error" ? (
                  <AlertCircle className="w-10 h-10 text-crimson-200" />
                ) : (
                  <svg
                    width="54"
                    height="54"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 12.5H7.2L9.4 6.5L13.1 17.5L15.7 10.5L17.4 12.5H21"
                      stroke="white"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={isActive ? "ecg-animate" : ""}
                    />
                  </svg>
                )}
              </div>
            </div>

            {/* Live Waveform Bars (driven by real PCM RMS amplitude) */}
            <div
              className="flex items-center justify-center gap-1.5 h-10 mt-2"
              aria-hidden="true"
            >
              {BAR_WEIGHTS.map((weight, idx) => {
                const heightPx =
                  activeLevel > 0.015
                    ? Math.max(6, Math.round(activeLevel * 38 * weight + 6))
                    : 6;
                return (
                  <span
                    key={idx}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      state === "speaking"
                        ? "bg-crimson-200"
                        : state === "listening" && !isMuted
                          ? "bg-white"
                          : "bg-white/25"
                    }`}
                    style={{ height: `${heightPx}px` }}
                  />
                );
              })}
            </div>

            {/* State Heading & Hint */}
            <div className="mt-4 space-y-1">
              <p className="font-display font-semibold text-xl text-white">
                {statusMeta.label}
              </p>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                {statusMeta.hint}
              </p>
            </div>
          </div>

          {/* Honest Credential / Error Notice */}
          {(isGeminiMissing || errorMessage || statusError) && (
            <div className="relative z-10 mb-5 rounded-xl bg-crimson-800/45 border border-crimson-200/35 px-4 py-3 text-xs text-crimson-50 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-crimson-200" />
                <div>
                  {errorMessage ? (
                    <p>{errorMessage}</p>
                  ) : isGeminiMissing ? (
                    <p>
                      Backend credential required: add <strong>GEMINI_API_KEY</strong> in{" "}
                      <strong>Settings &gt; Secrets</strong> to enable live two-way voice streaming
                      through the integrated Node.js backend.
                    </p>
                  ) : (
                    <p>{statusError}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void refreshStatus()}
                className="text-white hover:text-crimson-200 shrink-0 cursor-pointer p-1"
                aria-label="Refresh backend status"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Primary Call Controls */}
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-3">
            {browserFallbackNote && (
              <p className="w-full text-center text-xs text-amber-200 mb-1">
                {browserFallbackNote}
              </p>
            )}
            {!isActive ? (
              <>
                <button
                  type="button"
                  onClick={handleStartNativeVoice}
                  className="min-h-[54px] px-7 rounded-xl bg-crimson-600 hover:bg-crimson-700 active:scale-[0.99] text-white font-semibold text-[15px] inline-flex items-center gap-2.5 transition-all cursor-pointer shadow-lg whitespace-nowrap"
                >
                  <Mic className="w-5 h-5" />
                  <span>
                    {language === "te" ? "వాయిస్ సంభాషణ ప్రారంభించండి" : "Start voice conversation"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleBrowserSpeechFallback}
                  className={`min-h-[54px] px-5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    browserFallbackActive
                      ? "bg-amber-400 text-navy-900 border-amber-300"
                      : "bg-white/10 hover:bg-white/15 text-slate-200 border-white/25"
                  }`}
                >
                  {browserFallbackActive ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Fallback</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4" />
                      <span>Browser Speech Fallback</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`min-h-[52px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap border ${
                    isMuted
                      ? "bg-white text-navy-900 border-white"
                      : "bg-white/12 hover:bg-white/20 text-white border-white/25"
                  }`}
                >
                  {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>
                    {isMuted
                      ? language === "te"
                        ? "అన్‌మ్యూట్"
                        : "Unmute"
                      : language === "te"
                        ? "మ్యూట్"
                        : "Mute mic"}
                  </span>
                </button>

                {state === "speaking" && (
                  <button
                    type="button"
                    onClick={interruptAi}
                    className="min-h-[52px] px-5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Hand className="w-4 h-4" />
                    <span>{language === "te" ? "ఆపు (Interrupt)" : "Interrupt"}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={endConversation}
                  className="min-h-[52px] px-6 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>{language === "te" ? "ముగించు" : "End conversation"}</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Live Transcript & Module Routing Panel */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[540px] max-h-[680px] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-[16px] text-navy-900">
                {language === "te" ? "లైవ్ సంభాషణ ట్రాన్స్‌క్రిప్ట్" : "Live conversation transcript"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === "te"
                  ? "మాట్లాడిన ప్రతి విషయం మరియు మాడ్యూల్ రౌటింగ్ ఇక్కడ కనిపిస్తుంది."
                  : "Real-time speech log and healthcare module routing"}
              </p>
            </div>
            {(transcript.length > 0 || toolEvents.length > 0) && (
              <button
                type="button"
                onClick={clearTranscript}
                className="p-2 rounded-lg text-slate-400 hover:text-crimson-600 hover:bg-crimson-50 transition-colors cursor-pointer"
                aria-label="Clear transcript"
                title="Clear transcript"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#f9fafb]">
            {transcript.length === 0 && toolEvents.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                <Mic className="w-8 h-8 text-slate-300 mb-3" />
                <p className="text-sm font-medium text-navy-900">
                  {language === "te"
                    ? "మీ మొదటి ప్రశ్నతో ప్రారంభించండి"
                    : "No conversation yet"}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 max-w-xs leading-relaxed">
                  {language === "te"
                    ? "PHC వివరాలు, రక్త నిల్వలు, టీకాలు, ఆశా కార్యకర్త లేదా 108 సహాయం గురించి అడగండి."
                    : "Try saying: \"Guntur lo O negative blood ekkada undi?\" or \"Find a PHC near Mangalagiri\"."}
                </p>
              </div>
            )}

            {pendingConfirmations
              .filter((c) => c.status === "pending")
              .map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-crimson-50 border border-crimson-200 px-4 py-3 space-y-2"
                >
                  <p className="text-xs font-semibold text-crimson-800">{c.title}</p>
                  <p className="text-[11.5px] text-slate-700">{c.summary}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        void onCancelAction(c.id).then(() => {
                          resolveConfirmationLocally(c.id, "cancelled");
                          onStateChanged?.();
                        });
                      }}
                      className="min-h-[32px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onConfirmAction(c.id).then(() => {
                          resolveConfirmationLocally(c.id, "confirmed");
                          onStateChanged?.();
                        });
                      }}
                      className="min-h-[32px] px-3.5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Confirm & Execute (Demo)
                    </button>
                  </div>
                </div>
              ))}

            {toolEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl bg-navy-50 border border-slate-200 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy-900 truncate">
                    {ev.agentName ? `${ev.agentName} · ` : ""}{ev.title}
                  </p>
                  <p className="text-[11.5px] text-slate-600 mt-0.5 truncate tabular-nums">
                    {ev.summary} · {ev.durationMs ? `${ev.durationMs}ms · ` : ""}
                    <span>
                      {ev.source === "firestore" ? "Firestore" : "DEMO"}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection(ev.routeToSection)}
                  className="min-h-[34px] px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>{language === "te" ? "తెరువు" : "Open"}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}

            {transcript.map((item) => {
              const isUser = item.role === "user";
              return (
                <div
                  key={item.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                      isUser
                        ? "bg-navy-900 text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-navy-900 rounded-bl-sm"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{item.text}</p>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 px-1 tabular-nums">
                    {isUser ? (language === "te" ? "మీరు" : "You") : "RED PULSE AI"} ·{" "}
                    {item.timestamp}
                    {item.interrupted
                      ? language === "te"
                        ? " · మధ్యలో ఆపారు"
                        : " · Interrupted"
                      : ""}
                  </p>
                </div>
              );
            })}

            <div ref={transcriptEndRef} />
          </div>

          {/* Text-Based Fallback Input */}
          <form
            onSubmit={(e) => void handleSendText(e)}
            className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={fallbackInput}
              onChange={(e) => setFallbackInput(e.target.value)}
              placeholder={
                isActive
                  ? language === "te"
                    ? "లేదా ఇక్కడ టైప్ చేయండి..."
                    : "Or type inside this live session..."
                  : language === "te"
                    ? "మైక్ లేకపోతే ఇక్కడ టైప్ చేయండి..."
                    : "Type a message (text fallback)..."
              }
              disabled={sendingText}
              className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 focus:bg-white focus:border-navy-900 text-sm text-navy-900 outline-none"
            />
            <button
              type="submit"
              disabled={!fallbackInput.trim() || sendingText}
              className="min-h-[42px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {sendingText ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{language === "te" ? "పంపు" : "Send"}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Transparent Integration Metadata Strip (Zero Fake Telemetry) */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span>
            Model:{" "}
            <strong className="text-navy-900">
              {backendStatus?.liveModel || "gemini-4-live"}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Audio: <strong className="text-navy-900">{audioEngine === "idle" ? "AudioWorklet 16k→24k PCM" : `${audioEngine} (16k→24k)`}</strong>
          </span>
          {voiceTtfaMs !== null && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                TTFA: <strong className="text-emerald-700">{voiceTtfaMs} ms</strong>
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Gemini Live:{" "}
            <strong
              className={
                backendStatus?.geminiConfigured ? "text-emerald-700" : "text-crimson-700"
              }
            >
              {backendStatus
                ? backendStatus.geminiConfigured
                  ? "Server key configured"
                  : "GEMINI_API_KEY required"
                : "Checking..."}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Backend:{" "}
            <strong className="text-navy-900">
              {backendStatus?.firestoreConfigured
                ? "Node.js + Firestore"
                : "Integrated Node.js"}
            </strong>
          </span>
        </div>

        <p className="text-slate-500">
          {language === "te"
            ? "అత్యవసర పరిస్థితుల్లో ఎల్లప్పుడూ 108 కు కాల్ చేయండి."
            : "Always call 108 directly for life-threatening emergencies."}
        </p>
      </div>
    </div>
  );
};
