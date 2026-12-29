import React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Loader2,
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  Sparkles,
  X,
} from "lucide-react";
import { AppLanguage, NavSection } from "../types/healthcare";
import {
  AgentEventView,
  BackendHealthStatus,
  DiagnosticsSnapshot,
  LiveAiVerification,
  LiveBackendStatus,
  LiveDbVerification,
  PendingConfirmationView,
  ProactiveAlertView,
} from "../types/liveVoice";
import { FirestoreStartupCheck } from "../firebase";

interface AgentActivityCentreProps {
  language: AppLanguage;
  agentEvents: AgentEventView[];
  pendingConfirmations: PendingConfirmationView[];
  proactiveAlerts: ProactiveAlertView[];
  backendStatus: LiveBackendStatus | null;
  backendHealth: BackendHealthStatus | null;
  firestoreStartup: FirestoreStartupCheck | null;
  authUserEmail: string | null;
  authUserName: string | null;
  aiVerification: LiveAiVerification | null;
  dbVerification: LiveDbVerification | null;
  aiTesting: boolean;
  dbTesting: boolean;
  seedingDemo: boolean;
  firestoreDocCount: number;
  diagnostics: DiagnosticsSnapshot;
  onLaunchDemo: (scenario: "blood" | "vaccine" | "prescription") => void;
  onConfirmAction: (id: string) => Promise<void>;
  onCancelAction: (id: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onTestLiveAi: () => Promise<void>;
  onTestFirestore: () => Promise<void>;
  onSeedFirestoreDemo: () => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onRefresh: () => void;
}

export const AgentActivityCentre: React.FC<AgentActivityCentreProps> = ({
  language,
  agentEvents,
  pendingConfirmations,
  proactiveAlerts,
  backendStatus,
  backendHealth,
  firestoreStartup,
  authUserEmail,
  authUserName,
  aiVerification,
  dbVerification,
  aiTesting,
  dbTesting,
  seedingDemo,
  firestoreDocCount,
  diagnostics,
  onLaunchDemo,
  onConfirmAction,
  onCancelAction,
  onResetDemo,
  onTestLiveAi,
  onTestFirestore,
  onSeedFirestoreDemo,
  onSignInGoogle,
  onSignOutGoogle,
  onNavigate,
  onRefresh,
}) => {
  const openConfirmations = pendingConfirmations.filter((c) => c.status === "pending");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-crimson-600">
            Integrated Node.js Runtime · Firebase Firestore
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1 tracking-tight">
            {language === "te" ? "ఏజెంట్ యాక్టివిటీ సెంటర్" : "Agent Activity Centre"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Live execution timeline, proactive alerts, pending confirmations, and developer latency diagnostics.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] px-3.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-navy-900 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void onResetDemo()}
            className="min-h-[40px] px-3.5 rounded-lg border border-slate-200 hover:border-crimson-300 hover:bg-crimson-50 text-xs font-semibold text-slate-700 hover:text-crimson-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Live Infrastructure Connectivity Strip (Actual Verified Statuses Only) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Node.js Backend */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                <Server className="w-4 h-4 text-navy-900" />
                Node.js Backend
              </span>
              <span className={`text-xs font-semibold ${backendHealth?.ok ? "text-emerald-700" : "text-crimson-700"}`}>
                {backendHealth ? (backendHealth.ok ? "Connected" : "Offline") : "Checking..."}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-2 tabular-nums leading-relaxed">
              {backendHealth?.ok
                ? `Node ${backendHealth.nodeVersion || ""} · Uptime ${backendHealth.uptimeSec ?? 0}s · ${backendHealth.store?.facilitiesCount ?? 0} PHCs, ${backendHealth.store?.bloodBanksCount ?? 0} blood banks`
                : backendHealth?.error || "Waiting for /api/health response."}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[34px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-navy-900 inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Recheck Health
          </button>
        </div>

        {/* Firebase Firestore Database */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                <Database className="w-4 h-4 text-navy-900" />
                Firebase Firestore
              </span>
              <span
                className={`text-xs font-semibold ${
                  dbVerification?.ok
                    ? "text-emerald-700"
                    : firestoreStartup?.reachable
                      ? "text-emerald-700"
                      : "text-amber-700"
                }`}
              >
                {dbVerification?.ok
                  ? "R/W Verified"
                  : firestoreStartup === null
                    ? "Checking..."
                    : firestoreStartup.reachable
                      ? authUserEmail
                        ? "Reachable"
                        : "Sign in to sync"
                      : "Unreachable"}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-2 tabular-nums leading-relaxed">
              {authUserEmail ? (
                <>
                  Signed in as <strong>{authUserName || authUserEmail}</strong> · {firestoreDocCount} synced doc(s)
                  {dbVerification && (
                    <> · {dbVerification.ok ? `Probe ${dbVerification.latencyMs}ms (${dbVerification.checkedAt})` : `Error: ${dbVerification.error}`}</>
                  )}
                </>
              ) : (
                <>
                  {firestoreStartup?.reachable ? `Endpoint reachable (${firestoreStartup.latencyMs}ms). ` : ""}
                  Sign in with Google to seed demo records and verify Firestore read/write.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!authUserEmail ? (
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="min-h-[34px] px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Google Sign-In
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={dbTesting}
                  onClick={() => void onTestFirestore()}
                  className="min-h-[34px] px-3 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {dbTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
                  Verify R/W
                </button>
                <button
                  type="button"
                  disabled={seedingDemo}
                  onClick={() => void onSeedFirestoreDemo()}
                  className="min-h-[34px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-navy-900 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {seedingDemo && <Loader2 className="w-3 h-3 animate-spin" />}
                  Seed Demo
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOutGoogle()}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Gemini AI Live Connectivity */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900">
                <Sparkles className="w-4 h-4 text-crimson-600" />
                Gemini AI API
              </span>
              <span
                className={`text-xs font-semibold ${
                  aiVerification
                    ? aiVerification.ok
                      ? "text-emerald-700"
                      : "text-crimson-700"
                    : backendStatus?.geminiConfigured
                      ? "text-emerald-700"
                      : "text-crimson-700"
                }`}
              >
                {aiVerification
                  ? aiVerification.ok
                    ? "Verified Live"
                    : "Error"
                  : backendStatus?.geminiConfigured
                    ? "Key Configured"
                    : "Key Missing"}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-2 tabular-nums leading-relaxed">
              {aiVerification ? (
                aiVerification.ok
                  ? `${aiVerification.model} responded "${aiVerification.reply}" in ${aiVerification.latencyMs}ms.`
                  : aiVerification.error
              ) : (
                `Server-side key active for ${backendStatus?.textModel || "gemini-3.5-flash-lite"}. Run live ping to confirm.`
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={aiTesting}
            onClick={() => void onTestLiveAi()}
            className="min-h-[34px] px-3 rounded-lg bg-crimson-600 hover:bg-crimson-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            {aiTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Test Live AI
          </button>
        </div>
      </section>

      {/* 3 Reliable Hackathon Demo Scenarios */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            id: "blood" as const,
            title: "Scenario 1 · Telugu O+ Blood",
            desc: "Citizen requests O+ blood in Telugu → blood bank search → human confirmation → demo request persisted.",
          },
          {
            id: "vaccine" as const,
            title: "Scenario 2 · Missed Vaccination",
            desc: "Mother asks about child vaccination → missed dose detected → ASHA follow-up task confirmation.",
          },
          {
            id: "prescription" as const,
            title: "Scenario 3 · Prescription OCR",
            desc: "Upload sample prescription → Gemini OCR extracts doses & uncertainty flags → confirmed medicine reminders.",
          },
        ].map((s) => (
          <div key={s.id} className="bg-navy-900 text-white rounded-xl p-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display font-semibold text-[15px]">{s.title}</h2>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{s.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchDemo(s.id)}
              className="mt-4 min-h-[38px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer self-start"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Run Scenario
            </button>
          </div>
        ))}
      </section>

      {/* Pending Human Confirmations */}
      {openConfirmations.length > 0 && (
        <section className="bg-crimson-50 border border-crimson-200 rounded-xl p-5 space-y-3">
          <h2 className="font-display font-semibold text-[15px] text-crimson-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Pending Human Confirmations ({openConfirmations.length})</span>
          </h2>
          <div className="space-y-2.5">
            {openConfirmations.map((c) => (
              <div
                key={c.id}
                className="bg-white border border-crimson-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">{c.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {c.agentName} · {c.summary}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onCancelAction(c.id)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void onConfirmAction(c.id)}
                    className="min-h-[36px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve (Demo)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Agent Execution Timeline */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="font-display font-semibold text-[16px] text-navy-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-crimson-600" />
              <span>Real Execution Timeline ({agentEvents.length})</span>
            </h2>
            <span className="text-xs text-slate-500">Demo events labelled</span>
          </div>

          {agentEvents.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No orchestrator tool executions recorded yet. Run a demo scenario or ask a question via text or live voice.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 mt-2">
              {agentEvents.map((ev) => (
                <li key={ev.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-900">
                        {ev.agentName} · <span className="font-normal text-slate-600">{ev.toolName}</span>
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        “{ev.userRequest}”
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0 whitespace-nowrap">
                      {ev.timestamp} · {ev.durationMs}ms · {ev.dataSource === "firestore" ? "Firestore" : "DEMO"}
                    </span>
                  </div>

                  {/* Horizontal step timeline */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                    {ev.timeline.map((step, i) => (
                      <span
                        key={i}
                        className={`inline-flex items-center gap-1 ${
                          step.state === "done"
                            ? "text-emerald-700 font-medium"
                            : step.state === "failed"
                              ? "text-crimson-700 font-medium"
                              : "text-amber-700"
                        }`}
                      >
                        {step.state === "done" ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {step.step}
                      </span>
                    ))}
                  </div>

                  <p className="text-xs text-slate-700">
                    <strong>Outcome:</strong> {ev.resultSummary} ·{" "}
                    <span className="text-slate-500">{ev.followUpStatus}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right Column: Proactive Alerts + Developer Diagnostics */}
        <div className="lg:col-span-5 space-y-6">
          {/* Proactive Healthcare Monitoring */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display font-semibold text-[16px] text-navy-900 pb-3 border-b border-slate-100">
              Proactive Healthcare Alerts ({proactiveAlerts.length})
            </h2>
            {proactiveAlerts.length === 0 ? (
              <p className="py-6 text-xs text-slate-500">All recorded checkups and tasks are up to date.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {proactiveAlerts.map((al) => (
                  <li key={al.id} className="py-3.5 flex items-start justify-between gap-3">
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          al.severity === "high" ? "text-crimson-700" : "text-navy-900"
                        }`}
                      >
                        {al.title}
                      </p>
                      <p className="text-[11.5px] text-slate-600 mt-0.5">{al.detail}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{al.agent} · Demo record</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(al.routeToSection)}
                      className="text-xs font-semibold text-navy-900 hover:text-crimson-600 inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <span>{al.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Developer Diagnostics Panel (Real Measured Telemetry Only) */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display font-semibold text-[16px] text-navy-900 pb-3 border-b border-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-navy-900" />
              <span>Developer Diagnostics</span>
            </h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs tabular-nums">
              <div>
                <dt className="text-slate-500">Text API Status</dt>
                <dd className={`font-semibold mt-0.5 ${backendStatus?.geminiConfigured ? "text-emerald-700" : "text-crimson-700"}`}>
                  {backendStatus ? (backendStatus.geminiConfigured ? "Configured" : "Key Missing") : "Checking"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Live API Status</dt>
                <dd className={`font-semibold mt-0.5 ${backendStatus?.geminiConfigured ? "text-emerald-700" : "text-crimson-700"}`}>
                  {backendStatus ? (backendStatus.geminiConfigured ? "Ready (v1beta)" : "Key Missing") : "Checking"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Text Model</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {backendStatus?.textModel || "gemini-3.5-flash-lite"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Live Model</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {backendStatus?.liveModel || "gemini-4-live"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Text TTFT</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {diagnostics.textTtftMs !== null ? `${diagnostics.textTtftMs} ms` : "Not measured yet"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Voice TTFA</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {diagnostics.voiceTtfaMs !== null ? `${diagnostics.voiceTtfaMs} ms` : "Not measured yet"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Last Tool Duration</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  {diagnostics.lastToolDurationMs !== null ? `${diagnostics.lastToolDurationMs} ms` : "Not measured yet"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Audio Engine</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">{diagnostics.audioEngine}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Microphone</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">{diagnostics.micStatus}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Failed Requests</dt>
                <dd className={`font-semibold mt-0.5 ${diagnostics.failedRequests > 0 ? "text-crimson-700" : "text-navy-900"}`}>
                  {diagnostics.failedRequests}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Backend & Database</dt>
                <dd className="font-semibold text-navy-900 mt-0.5">
                  Node.js {backendHealth?.ok ? "Connected" : "Checking"} · Firestore{" "}
                  {dbVerification?.ok
                    ? "Verified R/W"
                    : firestoreStartup?.reachable
                      ? "Reachable"
                      : "Pending"}
                </dd>
              </div>
            </dl>

            {diagnostics.recentErrors.length > 0 && (
              <div className="mt-4 pt-3 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-crimson-700 mb-1">Recent Errors (sanitized)</p>
                <ul className="space-y-1 text-[11px] text-slate-600">
                  {diagnostics.recentErrors.slice(0, 3).map((err, i) => (
                    <li key={i} className="truncate">{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
