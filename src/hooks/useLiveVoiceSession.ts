import { useCallback, useEffect, useRef, useState } from "react";
import { ChatLanguageMode, NavSection, UserRole } from "../types/healthcare";
import {
  LiveBackendStatus,
  LiveServerEvent,
  LiveSessionState,
  LiveToolEvent,
  LiveTranscriptItem,
  LiveVoiceName,
  PendingConfirmationView,
} from "../types/liveVoice";

interface UseLiveVoiceOptions {
  language: ChatLanguageMode;
  voice: LiveVoiceName;
  district: string;
  userRole: UserRole;
  onToolRoute?: (event: LiveToolEvent) => void;
  onLogActivity?: (summary: string) => void;
  onMetricsUpdate?: (patch: {
    voiceTtfaMs?: number;
    lastToolDurationMs?: number;
    audioEngine?: "audioworklet" | "scriptprocessor" | "browser_fallback" | "idle";
    micStatus?: "unknown" | "granted" | "denied" | "unavailable";
    playbackStatus?: "idle" | "playing" | "blocked";
    error?: string;
  }) => void;
}

// Inline AudioWorklet processor that runs off the main thread and downsamples any hardware rate to 16kHz PCM16
const WORKLET_CODE = `
class Pcm16CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.inRate = sampleRate;
    this.ratio = this.inRate / this.targetRate;
    this.buffer = [];
    this.chunkSize = 1024;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    if (this.ratio <= 1.01) {
      for (let i = 0; i < channel.length; i++) this.buffer.push(channel[i]);
    } else {
      for (let i = 0; i < channel.length; i += this.ratio) {
        const idx = Math.floor(i);
        if (idx < channel.length) this.buffer.push(channel[idx]);
      }
    }
    while (this.buffer.length >= this.chunkSize) {
      const slice = this.buffer.splice(0, this.chunkSize);
      const pcm = new Int16Array(slice.length);
      let sumSq = 0;
      for (let i = 0; i < slice.length; i++) {
        const s = Math.max(-1, Math.min(1, slice[i]));
        sumSq += s * s;
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      const rms = Math.min(1, Math.sqrt(sumSq / slice.length) * 3.8);
      this.port.postMessage({ pcm: pcm.buffer, rms }, [pcm.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm16-capture-processor', Pcm16CaptureProcessor);
`;

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function downsampleTo16kPcm16(input: Float32Array, inRate: number): { base64: string; rms: number } {
  const targetRate = 16000;
  const ratio = inRate > targetRate ? inRate / targetRate : 1;
  const outLen = Math.floor(input.length / ratio);
  const pcm = new Int16Array(outLen);
  let sumSq = 0;
  for (let i = 0; i < outLen; i++) {
    const s = Math.max(-1, Math.min(1, input[Math.floor(i * ratio)] || 0));
    sumSq += s * s;
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return {
    base64: arrayBufferToBase64(pcm.buffer),
    rms: Math.min(1, Math.sqrt(sumSq / Math.max(1, outLen)) * 3.8),
  };
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const samples = bytes.length >> 1;
  const out = new Float32Array(samples);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

function computeRms(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.min(1, Math.sqrt(sum / samples.length) * 3.2);
}

function formatNow(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const MAX_RECONNECT_ATTEMPTS = 2;
const INITIAL_BUFFER_LEAD_SEC = 0.065; // Adaptive 65ms lead prevents crackle on jittery networks
const BARGE_IN_RMS_THRESHOLD = 0.14; // Prevents AI speaker echo from causing false self-interrupts

export function useLiveVoiceSession({
  language,
  voice,
  district,
  userRole,
  onToolRoute,
  onLogActivity,
  onMetricsUpdate,
}: UseLiveVoiceOptions) {
  const [state, setState] = useState<LiveSessionState>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<LiveTranscriptItem[]>([]);
  const [toolEvents, setToolEvents] = useState<LiveToolEvent[]>([]);
  const [pendingConfirmations, setPendingConfirmations] = useState<PendingConfirmationView[]>([]);
  const [userLevel, setUserLevel] = useState(0);
  const [aiLevel, setAiLevel] = useState(0);
  const [voiceTtfaMs, setVoiceTtfaMs] = useState<number | null>(null);
  const [audioEngine, setAudioEngine] = useState<"audioworklet" | "scriptprocessor" | "browser_fallback" | "idle">("idle");
  const [backendStatus, setBackendStatus] = useState<LiveBackendStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const scriptNodeRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletUrlRef = useRef<string | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);

  const isMutedRef = useRef(false);
  const isActiveRef = useRef(false);
  const userEndedRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const lastTurnStartRef = useRef<number | null>(null);
  const awaitingFirstAudioRef = useRef(false);
  const stateRef = useRef<LiveSessionState>("idle");
  const aiDecayTimerRef = useRef<number | null>(null);

  const onToolRouteRef = useRef(onToolRoute);
  const onLogActivityRef = useRef(onLogActivity);
  const onMetricsUpdateRef = useRef(onMetricsUpdate);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    onToolRouteRef.current = onToolRoute;
    onLogActivityRef.current = onLogActivity;
    onMetricsUpdateRef.current = onMetricsUpdate;
  }, [onToolRoute, onLogActivity, onMetricsUpdate]);

  const fetchBackendStatus = useCallback(async () => {
    try {
      setStatusError(null);
      const res = await fetch("/api/live/status");
      if (!res.ok) throw new Error("Unable to check voice backend status.");
      const data = (await res.json()) as LiveBackendStatus;
      setBackendStatus({
        ...data,
        authMode: "backend_mediated_ws",
      });
    } catch {
      setStatusError("Could not reach the backend voice gateway status endpoint.");
    }
  }, []);

  useEffect(() => {
    void fetchBackendStatus();
  }, [fetchBackendStatus]);

  const stopAllOutputAudio = useCallback(() => {
    // Also cancel any browser speechSynthesis fallback so two audio engines NEVER overlap!
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    for (const node of activeSourcesRef.current) {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {
        // Already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setAiLevel(0);
    onMetricsUpdateRef.current?.({ playbackStatus: "idle" });
  }, []);

  const cleanupResources = useCallback(() => {
    isActiveRef.current = false;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (aiDecayTimerRef.current !== null) {
      window.clearTimeout(aiDecayTimerRef.current);
      aiDecayTimerRef.current = null;
    }
    stopAllOutputAudio();

    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.port.onmessage = null;
        workletNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      workletNodeRef.current = null;
    }
    if (scriptNodeRef.current) {
      try {
        scriptNodeRef.current.onaudioprocess = null;
        scriptNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      scriptNodeRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }
    if (workletUrlRef.current) {
      URL.revokeObjectURL(workletUrlRef.current);
      workletUrlRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => undefined);
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => undefined);
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.onclose = null;
        wsRef.current.onerror = null;
        wsRef.current.onmessage = null;
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setUserLevel(0);
    setAiLevel(0);
    setAudioEngine("idle");
    onMetricsUpdateRef.current?.({ audioEngine: "idle" });
  }, [stopAllOutputAudio]);

  useEffect(() => () => cleanupResources(), [cleanupResources]);

  const appendStreamingTranscript = useCallback((role: "user" | "assistant", chunk: string) => {
    if (!chunk) return;
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && !last.final) {
        const next = [...prev];
        next[next.length - 1] = { ...last, text: last.text + chunk };
        return next;
      }
      return [
        ...prev,
        {
          id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: chunk,
          timestamp: formatNow(),
          final: false,
        },
      ];
    });
  }, []);

  const finalizeTurns = useCallback((interrupted = false) => {
    setTranscript((prev) =>
      prev.map((item, idx) => {
        if (item.final) return item;
        if (interrupted && idx === prev.length - 1 && item.role === "assistant") {
          return { ...item, final: true, interrupted: true };
        }
        return { ...item, final: true };
      })
    );
  }, []);

  const schedulePcmChunk = useCallback((base64Data: string, sampleRate = 24000) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    // Measure actual Time To First Audio (TTFA)
    if (awaitingFirstAudioRef.current && lastTurnStartRef.current !== null) {
      const ttfa = Math.max(0, Date.now() - lastTurnStartRef.current);
      setVoiceTtfaMs(ttfa);
      onMetricsUpdateRef.current?.({ voiceTtfaMs: ttfa });
      awaitingFirstAudioRef.current = false;
    }

    const samples = base64Pcm16ToFloat32(base64Data);
    if (!samples.length) return;

    setAiLevel(computeRms(samples));
    if (stateRef.current !== "speaking") {
      setState("speaking");
    }
    onMetricsUpdateRef.current?.({ playbackStatus: "playing" });

    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    // Adaptive cushion on initial chunk after idle; gapless chain thereafter
    const now = ctx.currentTime;
    const isFreshQueue = activeSourcesRef.current.length === 0 || nextStartTimeRef.current < now;
    const startAt = isFreshQueue ? now + INITIAL_BUFFER_LEAD_SEC : nextStartTimeRef.current;

    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(source);

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((n) => n !== source);
      if (activeSourcesRef.current.length === 0 && isActiveRef.current) {
        if (aiDecayTimerRef.current !== null) window.clearTimeout(aiDecayTimerRef.current);
        aiDecayTimerRef.current = window.setTimeout(() => {
          setAiLevel(0);
          onMetricsUpdateRef.current?.({ playbackStatus: "idle" });
          if (isActiveRef.current && stateRef.current === "speaking") {
            setState("listening");
          }
        }, 120);
      }
    };
  }, []);

  const connectSession = useCallback(
    async (isReconnect = false) => {
      setErrorMessage(null);
      setState(isReconnect ? "reconnecting" : "connecting");

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          onMetricsUpdateRef.current?.({ micStatus: "unavailable" });
          throw new Error("Live microphone streaming is unavailable in this browser. Use Text Fallback below.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        onMetricsUpdateRef.current?.({ micStatus: "granted" });
        streamRef.current = stream;

        // Allow native hardware sample rate — our AudioWorklet resamples accurately to 16kHz!
        const inputCtx = new AudioContext();
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        await inputCtx.resume();
        await outputCtx.resume();
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;

        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const baseWs = `${protocol}//${window.location.host}/api/live/ws`;
        const params = new URLSearchParams({ language, voice, district, role: userRole });
        const ws = new WebSocket(`${baseWs}?${params.toString()}`);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          let msg: LiveServerEvent;
          try {
            msg = JSON.parse(String(event.data)) as LiveServerEvent;
          } catch {
            return;
          }

          switch (msg.type) {
            case "ready":
              isActiveRef.current = true;
              reconnectAttemptRef.current = 0;
              setState("listening");
              onLogActivityRef.current?.(`Connected live voice (${msg.model || "gemini-4-live"})`);
              break;

            case "audio":
              if (msg.data) schedulePcmChunk(msg.data, msg.sampleRate || 24000);
              break;

            case "input_transcript":
              if (msg.text) {
                lastTurnStartRef.current = Date.now();
                awaitingFirstAudioRef.current = true;
                appendStreamingTranscript("user", msg.text);
                if (stateRef.current === "listening") setState("thinking");
              }
              break;

            case "output_transcript":
              if (msg.text) appendStreamingTranscript("assistant", msg.text);
              break;

            case "interrupted":
              stopAllOutputAudio();
              finalizeTurns(true);
              setState("listening");
              break;

            case "turn_complete":
              finalizeTurns(false);
              if (activeSourcesRef.current.length === 0 && isActiveRef.current) {
                setState("listening");
              }
              break;

            case "tool_event": {
              const ev: LiveToolEvent = {
                id: `tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                agentName: msg.agentName,
                toolName: msg.toolName || "tool",
                title: msg.title || "Healthcare Module",
                summary: msg.summary || "Executed",
                routeToSection: (msg.routeToSection || "appointments") as NavSection,
                source: msg.source || "demo_store",
                durationMs: msg.durationMs,
                timestamp: formatNow(),
                confirmation: msg.confirmation,
                payload: msg.payload,
                event: msg.event,
              };
              setToolEvents((prev) => [ev, ...prev].slice(0, 12));
              if (msg.confirmation) {
                setPendingConfirmations((prev) => [msg.confirmation!, ...prev].slice(0, 6));
              }
              if (typeof msg.durationMs === "number") {
                onMetricsUpdateRef.current?.({ lastToolDurationMs: msg.durationMs });
              }
              onToolRouteRef.current?.(ev);
              break;
            }

            case "error": {
              const errText = msg.message || "Real-time voice connection failed.";
              setErrorMessage(errText);
              onMetricsUpdateRef.current?.({ error: errText });
              // Never auto-retry credential/missing-key errors
              if (msg.code === "MISSING_API_KEY") {
                userEndedRef.current = true;
              }
              setState("error");
              cleanupResources();
              break;
            }

            case "session_closed":
              cleanupResources();
              setState((prev) => (prev === "error" ? prev : "ended"));
              break;
          }
        };

        ws.onerror = () => {
          onMetricsUpdateRef.current?.({ error: "Live WebSocket error" });
        };

        ws.onclose = (ev) => {
          const wasActive = isActiveRef.current;
          cleanupResources();
          if (userEndedRef.current) {
            setState("ended");
            return;
          }
          // Bounded automatic reconnect only on unexpected transient drops
          if (wasActive && ev.code !== 1000 && ev.code !== 1011 && reconnectAttemptRef.current < MAX_RECONNECT_ATTEMPTS) {
            reconnectAttemptRef.current += 1;
            setState("reconnecting");
            const delayMs = 900 * reconnectAttemptRef.current;
            reconnectTimerRef.current = window.setTimeout(() => {
              void connectSession(true);
            }, delayMs);
            return;
          }
          if (ev.code !== 1000 && ev.code !== 1005) {
            const msg = ev.reason || `Live voice closed (code ${ev.code}). Check GEMINI_API_KEY in Settings > Secrets.`;
            setErrorMessage(msg);
            onMetricsUpdateRef.current?.({ error: msg });
            setState("error");
          } else {
            setState("ended");
          }
        };

        // Helper to gate outbound mic frames during AI speech so speaker echo never self-triggers
        const handleOutboundPcm = (base64: string, rms: number) => {
          if (isMutedRef.current) {
            setUserLevel(0);
            return;
          }
          const aiSpeaking = activeSourcesRef.current.length > 0;
          if (aiSpeaking && rms < BARGE_IN_RMS_THRESHOLD) {
            setUserLevel(0);
            return;
          }
          setUserLevel(rms);
          if (aiSpeaking && rms >= BARGE_IN_RMS_THRESHOLD) {
            // Instant local barge-in stop for snappy feel before server confirms
            stopAllOutputAudio();
            finalizeTurns(true);
            setState("listening");
          }
          const socket = wsRef.current;
          if (socket && socket.readyState === WebSocket.OPEN && isActiveRef.current) {
            socket.send(JSON.stringify({ type: "audio", data: base64 }));
          }
        };

        const source = inputCtx.createMediaStreamSource(stream);
        sourceNodeRef.current = source;

        // Prefer AudioWorklet off-main-thread pipeline; fallback gracefully to ScriptProcessor
        let usedWorklet = false;
        if (inputCtx.audioWorklet) {
          try {
            const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
            const url = URL.createObjectURL(blob);
            workletUrlRef.current = url;
            await inputCtx.audioWorklet.addModule(url);
            const node = new AudioWorkletNode(inputCtx, "pcm16-capture-processor");
            workletNodeRef.current = node;
            node.port.onmessage = (e: MessageEvent<{ pcm: ArrayBuffer; rms: number }>) => {
              handleOutboundPcm(arrayBufferToBase64(e.data.pcm), e.data.rms);
            };
            source.connect(node);
            usedWorklet = true;
            setAudioEngine("audioworklet");
            onMetricsUpdateRef.current?.({ audioEngine: "audioworklet" });
          } catch {
            usedWorklet = false;
          }
        }

        if (!usedWorklet) {
          const processor = inputCtx.createScriptProcessor(2048, 1, 1);
          scriptNodeRef.current = processor;
          const silentGain = inputCtx.createGain();
          silentGain.gain.value = 0;
          processor.onaudioprocess = (e) => {
            const { base64, rms } = downsampleTo16kPcm16(
              e.inputBuffer.getChannelData(0),
              inputCtx.sampleRate
            );
            handleOutboundPcm(base64, rms);
          };
          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(inputCtx.destination);
          setAudioEngine("scriptprocessor");
          onMetricsUpdateRef.current?.({ audioEngine: "scriptprocessor" });
        }
      } catch (err) {
        cleanupResources();
        const isDenied = err instanceof DOMException && err.name === "NotAllowedError";
        if (isDenied) onMetricsUpdateRef.current?.({ micStatus: "denied" });
        const message = isDenied
          ? "Microphone permission was denied. Allow microphone access or use the Text / Browser Speech fallback."
          : err instanceof Error
            ? err.message
            : "Could not start live voice session.";
        setErrorMessage(message);
        onMetricsUpdateRef.current?.({ error: message });
        setState("error");
      }
    },
    [
      appendStreamingTranscript,
      cleanupResources,
      district,
      finalizeTurns,
      language,
      schedulePcmChunk,
      stopAllOutputAudio,
      userRole,
      voice,
    ]
  );

  const startConversation = useCallback(async () => {
    if (isActiveRef.current) return;
    userEndedRef.current = false;
    reconnectAttemptRef.current = 0;
    setIsMuted(false);
    isMutedRef.current = false;
    await connectSession(false);
  }, [connectSession]);

  const endConversation = useCallback(() => {
    userEndedRef.current = true;
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: "end" }));
      } catch {
        // Ignore
      }
    }
    cleanupResources();
    setState("ended");
  }, [cleanupResources]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((track) => {
          track.enabled = !next;
        });
      }
      if (next) setUserLevel(0);
      return next;
    });
  }, []);

  const interruptAi = useCallback(() => {
    stopAllOutputAudio();
    finalizeTurns(true);
    if (isActiveRef.current) setState("listening");
  }, [finalizeTurns, stopAllOutputAudio]);

  const updateSessionLanguage = useCallback((nextLang: ChatLanguageMode) => {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN && isActiveRef.current) {
      socket.send(JSON.stringify({ type: "language", language: nextLang }));
    }
  }, []);

  const sendTextFallback = useCallback(
    async (text: string): Promise<boolean> => {
      const trimmed = text.trim();
      if (!trimmed) return false;
      setErrorMessage(null);

      // Inside active live session: inject directly into Gemini Live stream!
      const socket = wsRef.current;
      if (socket && socket.readyState === WebSocket.OPEN && isActiveRef.current) {
        finalizeTurns(false);
        lastTurnStartRef.current = Date.now();
        awaitingFirstAudioRef.current = true;
        setTranscript((prev) => [
          ...prev,
          { id: `user-txt-${Date.now()}`, role: "user", text: trimmed, timestamp: formatNow(), final: true },
        ]);
        setState("thinking");
        socket.send(JSON.stringify({ type: "text", text: trimmed }));
        return true;
      }

      // Disconnected fallback: route through fast streaming /api/chat
      setTranscript((prev) => [
        ...prev,
        { id: `user-txt-${Date.now()}`, role: "user", text: trimmed, timestamp: formatNow(), final: true },
      ]);
      setState("thinking");
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed, language, context: { district, userRole } }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Text fallback request failed.");
        setTranscript((prev) => [
          ...prev,
          { id: `ai-txt-${Date.now()}`, role: "assistant", text: data.reply, timestamp: formatNow(), final: true },
        ]);
        setState("idle");
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unable to send text message.";
        setErrorMessage(msg);
        onMetricsUpdateRef.current?.({ error: msg });
        setState("error");
        return false;
      }
    },
    [district, finalizeTurns, language, userRole]
  );

  const resolveConfirmationLocally = useCallback((id: string, status: "confirmed" | "cancelled") => {
    setPendingConfirmations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status } : c))
    );
  }, []);

  const clearTranscript = useCallback(() => {
    setTranscript([]);
    setToolEvents([]);
    setPendingConfirmations([]);
    setErrorMessage(null);
  }, []);

  return {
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
    refreshStatus: fetchBackendStatus,
  };
}
