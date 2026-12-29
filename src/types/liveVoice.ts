import { NavSection } from "./healthcare";

export type LiveSessionState =
  | "idle"
  | "connecting"
  | "reconnecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "error"
  | "ended";

export type LiveVoiceName = "Kore" | "Zephyr" | "Puck" | "Charon";

export interface LiveTranscriptItem {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  timestamp: string;
  final: boolean;
  interrupted?: boolean;
}

export interface AgentTimelineStep {
  step: string;
  state: "done" | "pending" | "failed";
}

export interface AgentEventView {
  id: string;
  timestamp: string;
  userRequest: string;
  channel: "text" | "voice" | "document" | "workflow";
  agentName: string;
  toolName: string;
  dataSource: "demo_store" | "nodejs_runtime" | "firestore";
  status: "completed" | "awaiting_confirmation" | "failed";
  durationMs: number;
  confirmationRequired: boolean;
  resultSummary: string;
  followUpStatus: string;
  error?: string;
  isDemo: boolean;
  timeline: AgentTimelineStep[];
}

export interface PendingConfirmationView {
  id: string;
  actionType:
    | "create_blood_request"
    | "create_asha_followup"
    | "create_vaccination_followup"
    | "create_medicine_reminders";
  agentName: string;
  title: string;
  summary: string;
  details: Record<string, unknown>;
  createdAt: string;
  status: "pending" | "confirmed" | "cancelled";
}

export interface LiveToolEvent {
  id: string;
  agentName?: string;
  toolName: string;
  title: string;
  summary: string;
  routeToSection: NavSection;
  source: "demo_store" | "nodejs_runtime" | "firestore";
  durationMs?: number;
  timestamp: string;
  confirmation?: PendingConfirmationView;
  payload?: Record<string, unknown>;
  event?: AgentEventView;
}

export interface ProactiveAlertView {
  id: string;
  severity: "high" | "medium" | "routine";
  agent: string;
  title: string;
  detail: string;
  routeToSection: NavSection;
  actionLabel: string;
  isDemo: true;
}

export interface LiveBackendStatus {
  geminiConfigured: boolean;
  textModel?: string;
  liveModel: string;
  transcribeModel?: string;
  ttsModel?: string;
  websocketPath: string;
  firestoreConfigured: boolean;
  backendMode: "nodejs_integrated";
  protocolVersion: string;
  supportedLanguages: string[];
  audioSpec: {
    inputSampleRate: number;
    outputSampleRate: number;
    encoding: string;
  };
  authMode: "backend_mediated_ws";
}

export interface BackendHealthStatus {
  ok: boolean;
  runtime: string;
  nodeVersion?: string;
  uptimeSec?: number;
  latencyMs?: number;
  store?: {
    status: string;
    facilitiesCount: number;
    bloodBanksCount: number;
    maternalCount: number;
    vaccinationsCount: number;
    ashaTasksCount: number;
    medicinesCount: number;
    bloodRequestsCount: number;
    agentEventsCount: number;
  };
  ai?: {
    configured: boolean;
    textModel: string;
    liveModel: string;
  };
  database?: {
    firestoreProvisioned: boolean;
    projectId: string;
    firestoreDatabaseId: string;
  };
  error?: string;
}

export interface LiveAiVerification {
  ok: boolean;
  model: string;
  latencyMs: number;
  reply?: string;
  error?: string;
  checkedAt?: string;
}

export interface LiveDbVerification {
  ok: boolean;
  latencyMs: number;
  checkedAt: string;
  error?: string;
}

export interface DiagnosticsSnapshot {
  textTtftMs: number | null;
  textTotalMs: number | null;
  voiceTtfaMs: number | null;
  lastToolDurationMs: number | null;
  failedRequests: number;
  recentErrors: string[];
  audioEngine: "audioworklet" | "scriptprocessor" | "browser_fallback" | "idle";
  micStatus: "unknown" | "granted" | "denied" | "unavailable";
  playbackStatus: "idle" | "playing" | "blocked";
}

export interface LiveServerEvent {
  type:
    | "ready"
    | "audio"
    | "input_transcript"
    | "output_transcript"
    | "turn_complete"
    | "interrupted"
    | "tool_event"
    | "error"
    | "session_closed";
  data?: string;
  text?: string;
  sampleRate?: number;
  code?: string;
  message?: string;
  model?: string;
  agentName?: string;
  toolName?: string;
  title?: string;
  summary?: string;
  routeToSection?: NavSection;
  source?: "demo_store" | "nodejs_runtime" | "firestore";
  durationMs?: number;
  confirmation?: PendingConfirmationView;
  payload?: Record<string, unknown>;
  event?: AgentEventView;
  backendMode?: "gemini_live_bridge";
}
