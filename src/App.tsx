import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import {
  Activity,
  Ambulance,
  AudioLines,
  Bell,
  Building2,
  Check,
  Droplets,
  FileText,
  Home,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  MessageSquareText,
  Mic,
  Syringe,
  Users,
  X,
} from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  auth,
  FirestoreStartupCheck,
  logOutFirebase,
  signInWithGoogle,
  testConnection,
} from "./firebase";
import {
  loadUserFirestoreSummary,
  runFirestoreRoundTripTest,
  saveAppointmentToFirestore,
  saveMedicineToFirestore,
  seedDemoRecordsOnce,
  toggleMedicineInFirestore,
} from "./services/firestoreSync";
import {
  ActivityItem,
  AppLanguage,
  Appointment,
  AshaWorker,
  BloodGroup,
  ChatMessage,
  Facility,
  MaternalTask,
  MedicineReminder,
  NavSection,
  NotificationItem,
  UserRole,
  VaccinationRecord,
} from "./types/healthcare";
import {
  INITIAL_ACTIVITIES,
  INITIAL_APPOINTMENTS,
  INITIAL_ASHA_WORKERS,
  INITIAL_BLOOD_BANKS,
  INITIAL_FACILITIES,
  INITIAL_MATERNAL_TASKS,
  INITIAL_MEDICINES,
  INITIAL_NOTIFICATIONS,
  INITIAL_VACCINATIONS,
  WELCOME_CHAT_MESSAGES,
} from "./data/seedData";
import { TRANSLATIONS } from "./data/translations";
import { RedPulseLogo } from "./components/RedPulseLogo";
import { DashboardHome } from "./components/DashboardHome";
import { HealthcareChatbot } from "./components/HealthcareChatbot";
import { LiveVoiceAssistant } from "./components/LiveVoiceAssistant";
import {
  AgentEventView,
  BackendHealthStatus,
  DiagnosticsSnapshot,
  LiveAiVerification,
  LiveBackendStatus,
  LiveDbVerification,
  PendingConfirmationView,
  ProactiveAlertView,
} from "./types/liveVoice";
import {
  AppointmentsPhcView,
  AshaMaternalView,
  BloodBanksView,
  EmergencyView,
  VaccinationsMedicinesView,
} from "./components/ModuleViews";

const MedicalDocumentView = lazy(() =>
  import("./components/MedicalDocumentView").then((m) => ({ default: m.MedicalDocumentView }))
);
const AgentActivityCentre = lazy(() =>
  import("./components/AgentActivityCentre").then((m) => ({ default: m.AgentActivityCentre }))
);

const STORAGE_KEYS = {
  language: "redpulse_lang_v1",
  role: "redpulse_role_v1",
  appointments: "redpulse_apts_v1",
  vaccinations: "redpulse_vacs_v1",
  medicines: "redpulse_meds_v1",
  maternal: "redpulse_maternal_v1",
  activities: "redpulse_activities_v1",
  notifications: "redpulse_notifications_v1",
  chat: "redpulse_chat_v1",
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [language, setLanguage] = useState<AppLanguage>(() =>
    loadStored<AppLanguage>(STORAGE_KEYS.language, "en")
  );
  const [userRole, setUserRole] = useState<UserRole>(() =>
    loadStored<UserRole>(STORAGE_KEYS.role, "citizen")
  );
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    loadStored(STORAGE_KEYS.appointments, INITIAL_APPOINTMENTS)
  );
  const [vaccinations, setVaccinations] = useState<VaccinationRecord[]>(() =>
    loadStored(STORAGE_KEYS.vaccinations, INITIAL_VACCINATIONS)
  );
  const [medicines, setMedicines] = useState<MedicineReminder[]>(() =>
    loadStored(STORAGE_KEYS.medicines, INITIAL_MEDICINES)
  );
  const [maternalTasks, setMaternalTasks] = useState<MaternalTask[]>(() =>
    loadStored(STORAGE_KEYS.maternal, INITIAL_MATERNAL_TASKS)
  );
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    loadStored(STORAGE_KEYS.activities, INITIAL_ACTIVITIES)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadStored(STORAGE_KEYS.notifications, INITIAL_NOTIFICATIONS)
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadStored(STORAGE_KEYS.chat, WELCOME_CHAT_MESSAGES)
  );

  // Appointment Booking Modal State
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingFacility, setBookingFacility] = useState<Facility>(INITIAL_FACILITIES[0]);
  const [bookingPatient, setBookingPatient] = useState("Suresh Reddy");
  const [bookingDepartment, setBookingDepartment] = useState("General OP");
  const [bookingDate, setBookingDate] = useState("Tomorrow, 30 Dec");
  const [bookingTime, setBookingTime] = useState("10:30 AM");

  // Toast Feedback
  const [toast, setToast] = useState<string | null>(null);

  // Server-backed Integrated Node.js & Firestore State
  const [agentEvents, setAgentEvents] = useState<AgentEventView[]>([]);
  const [pendingConfirmations, setPendingConfirmations] = useState<PendingConfirmationView[]>([]);
  const [proactiveAlerts, setProactiveAlerts] = useState<ProactiveAlertView[]>([]);
  const [backendStatus, setBackendStatus] = useState<LiveBackendStatus | null>(null);
  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
  const [firestoreStartup, setFirestoreStartup] = useState<FirestoreStartupCheck | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreDocCount, setFirestoreDocCount] = useState(0);
  const [aiVerification, setAiVerification] = useState<LiveAiVerification | null>(null);
  const [dbVerification, setDbVerification] = useState<LiveDbVerification | null>(null);
  const [aiTesting, setAiTesting] = useState(false);
  const [dbTesting, setDbTesting] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);
  const [queuedDemoPrompt, setQueuedDemoPrompt] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsSnapshot>({
    textTtftMs: null,
    textTotalMs: null,
    voiceTtfaMs: null,
    lastToolDurationMs: null,
    failedRequests: 0,
    recentErrors: [],
    audioEngine: "idle",
    micStatus: "unknown",
    playbackStatus: "idle",
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const syncServerState = useCallback(async () => {
    try {
      const healthStart = Date.now();
      const [stateRes, statusRes, healthRes] = await Promise.all([
        fetch("/api/state"),
        fetch("/api/live/status"),
        fetch("/api/health"),
      ]);
      if (stateRes.ok) {
        const data = (await stateRes.json()) as {
          agentEvents?: AgentEventView[];
          pendingConfirmations?: PendingConfirmationView[];
          proactiveAlerts?: ProactiveAlertView[];
          medicines?: Array<{
            id: string;
            name: string;
            dosage: string;
            schedule: string;
            timeLabel: string;
            remainingDays: number;
            takenToday: boolean;
            prescribedBy: string;
          }>;
        };
        if (Array.isArray(data.agentEvents)) setAgentEvents(data.agentEvents);
        if (Array.isArray(data.pendingConfirmations)) {
          setPendingConfirmations(data.pendingConfirmations);
        }
        if (Array.isArray(data.proactiveAlerts)) setProactiveAlerts(data.proactiveAlerts);
        if (Array.isArray(data.medicines) && data.medicines.length > 0) {
          setMedicines(
            data.medicines.map((m) => ({
              id: m.id,
              name: m.name,
              dosage: m.dosage,
              schedule: (m.schedule === "Afternoon" ||
              m.schedule === "Night" ||
              m.schedule === "Morning & Night"
                ? m.schedule
                : "Morning") as MedicineReminder["schedule"],
              timeLabel: m.timeLabel,
              beforeFood: false,
              takenToday: m.takenToday,
              remainingDays: m.remainingDays,
              prescribedBy: m.prescribedBy,
            }))
          );
        }
      }
      if (statusRes.ok) {
        const statusData = (await statusRes.json()) as LiveBackendStatus;
        setBackendStatus(statusData);
      }
      if (healthRes.ok) {
        const healthData = (await healthRes.json()) as BackendHealthStatus;
        setBackendHealth({ ...healthData, latencyMs: Date.now() - healthStart });
      } else {
        setBackendHealth({ ok: false, runtime: "nodejs", error: `HTTP ${healthRes.status}` });
      }
    } catch {
      setBackendHealth({ ok: false, runtime: "nodejs", error: "Could not reach Node.js backend." });
    }
  }, []);

  useEffect(() => {
    void syncServerState();
    void testConnection().then(setFirestoreStartup);
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, [syncServerState]);

  useEffect(() => {
    if (!authReady || !authUser) {
      setFirestoreDocCount(0);
      return;
    }
    void (async () => {
      try {
        const summary = await loadUserFirestoreSummary(authUser.uid);
        setFirestoreDocCount(summary.totalDocs);
        if (summary.appointments.length > 0) setAppointments(summary.appointments);
        if (summary.vaccinations.length > 0) setVaccinations(summary.vaccinations);
        if (summary.medicines.length > 0) setMedicines(summary.medicines);
      } catch {
        // Parent profile may not be seeded yet until explicit Seed Demo or Verify R/W
      }
    })();
  }, [authReady, authUser]);

  const handleSignInGoogle = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast("Signed in with Google. Firestore sync ready.");
    } catch (err) {
      showToast(err instanceof Error ? err.message.slice(0, 80) : "Google sign-in cancelled.");
    }
  }, []);

  const handleSignOutGoogle = useCallback(async () => {
    await logOutFirebase();
    setDbVerification(null);
    showToast("Signed out.");
  }, []);

  const handleTestLiveAi = useCallback(async () => {
    setAiTesting(true);
    try {
      const res = await fetch("/api/health/ai");
      const data = (await res.json()) as LiveAiVerification;
      setAiVerification(data);
      showToast(data.ok ? `Gemini live verified (${data.latencyMs}ms)` : data.error || "AI check failed.");
    } catch {
      setAiVerification({
        ok: false,
        model: backendStatus?.textModel || "gemini-3.5-flash-lite",
        latencyMs: 0,
        error: "Could not reach /api/health/ai",
      });
    } finally {
      setAiTesting(false);
    }
  }, [backendStatus?.textModel]);

  const handleTestFirestore = useCallback(async () => {
    if (!authUser) {
      showToast("Sign in with Google first to verify Firestore read/write.");
      return;
    }
    setDbTesting(true);
    try {
      const result = await runFirestoreRoundTripTest(authUser);
      setDbVerification(result);
      showToast(
        result.ok
          ? `Firestore read/write verified (${result.latencyMs}ms)`
          : result.error || "Firestore check failed."
      );
    } finally {
      setDbTesting(false);
    }
  }, [authUser]);

  const handleSeedFirestoreDemo = useCallback(async () => {
    if (!authUser) {
      showToast("Sign in with Google first to seed Firestore demo records.");
      return;
    }
    setSeedingDemo(true);
    try {
      const res = await seedDemoRecordsOnce(authUser, userRole, "Guntur", true);
      const summary = await loadUserFirestoreSummary(authUser.uid);
      setFirestoreDocCount(summary.totalDocs);
      if (summary.appointments.length > 0) setAppointments(summary.appointments);
      if (summary.vaccinations.length > 0) setVaccinations(summary.vaccinations);
      if (summary.medicines.length > 0) setMedicines(summary.medicines);
      showToast(`Seeded ${res.count} fictional demo records into Firestore.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message.slice(0, 80) : "Seeding failed.");
    } finally {
      setSeedingDemo(false);
    }
  }, [authUser, userRole]);

  const handleMetricsUpdate = useCallback(
    (patch: {
      textTtftMs?: number;
      textTotalMs?: number;
      voiceTtfaMs?: number;
      lastToolDurationMs?: number;
      audioEngine?: DiagnosticsSnapshot["audioEngine"];
      micStatus?: DiagnosticsSnapshot["micStatus"];
      playbackStatus?: DiagnosticsSnapshot["playbackStatus"];
      error?: string;
    }) => {
      setDiagnostics((prev) => ({
        ...prev,
        ...(patch.textTtftMs !== undefined ? { textTtftMs: patch.textTtftMs } : {}),
        ...(patch.textTotalMs !== undefined ? { textTotalMs: patch.textTotalMs } : {}),
        ...(patch.voiceTtfaMs !== undefined ? { voiceTtfaMs: patch.voiceTtfaMs } : {}),
        ...(patch.lastToolDurationMs !== undefined
          ? { lastToolDurationMs: patch.lastToolDurationMs }
          : {}),
        ...(patch.audioEngine ? { audioEngine: patch.audioEngine } : {}),
        ...(patch.micStatus ? { micStatus: patch.micStatus } : {}),
        ...(patch.playbackStatus ? { playbackStatus: patch.playbackStatus } : {}),
        ...(patch.error
          ? {
              failedRequests: prev.failedRequests + 1,
              recentErrors: [patch.error, ...prev.recentErrors].slice(0, 6),
            }
          : {}),
      }));
    },
    []
  );

  const handleConfirmAction = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/confirmations/${encodeURIComponent(id)}/confirm`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not confirm action.");
        return;
      }
      showToast(data.message || "Action confirmed (Demo).");
      await syncServerState();
    },
    [syncServerState]
  );

  const handleCancelAction = useCallback(
    async (id: string) => {
      await fetch(`/api/confirmations/${encodeURIComponent(id)}/cancel`, {
        method: "POST",
      });
      showToast("Action cancelled.");
      await syncServerState();
    },
    [syncServerState]
  );

  const handleResetDemo = useCallback(async () => {
    const res = await fetch("/api/demo/reset", { method: "POST" });
    if (res.ok) {
      await syncServerState();
      showToast("Demo data reset to initial scenario state.");
    }
  }, [syncServerState]);

  const handleLaunchDemoScenario = (scenario: "blood" | "vaccine" | "prescription") => {
    if (scenario === "prescription") {
      handleNavigate("documents");
      return;
    }
    const prompt =
      scenario === "blood"
        ? "గుంటూరులో O పాజిటివ్ రక్తం ఎక్కడ అందుబాటులో ఉంది? అత్యవసరంగా 1 యూనిట్ కావాలి."
        : "My child Ananya missed her vaccination. Please check her record and prepare an ASHA follow-up.";
    setQueuedDemoPrompt(prompt);
    handleNavigate("chatbot");
  };

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.language, JSON.stringify(language));
  }, [language]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.role, JSON.stringify(userRole));
  }, [userRole]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(appointments));
  }, [appointments]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.vaccinations, JSON.stringify(vaccinations));
  }, [vaccinations]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.medicines, JSON.stringify(medicines));
  }, [medicines]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.maternal, JSON.stringify(maternalTasks));
  }, [maternalTasks]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities));
  }, [activities]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(notifications));
  }, [notifications]);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.chat, JSON.stringify(chatMessages));
  }, [chatMessages]);

  const t = TRANSLATIONS[language];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const pushActivity = (
    title: string,
    titleTe: string,
    meta: string,
    category: ActivityItem["category"]
  ) => {
    const newItem: ActivityItem = {
      id: `act-${Date.now()}`,
      title,
      titleTe,
      meta,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      category,
    };
    setActivities((prev) => [newItem, ...prev].slice(0, 15));
  };

  const pushNotification = (
    title: string,
    titleTe: string,
    body: string,
    bodyTe: string,
    priority: NotificationItem["priority"] = "routine",
    targetSection?: NavSection
  ) => {
    const newNotif: NotificationItem = {
      id: `not-${Date.now()}`,
      title,
      titleTe,
      body,
      bodyTe,
      time: "Just now",
      read: false,
      priority,
      targetSection,
    };
    setNotifications((prev) => [newNotif, ...prev].slice(0, 12));
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setSidebarOpen(false);
    setNotifOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenBookModal = (facility?: Facility) => {
    setBookingFacility(facility || INITIAL_FACILITIES[0]);
    setBookingDepartment(facility?.services[0] || "General OP");
    setBookingModalOpen(true);
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const newApt: Appointment = {
      id: `apt-${Date.now()}`,
      facilityName: bookingFacility.name,
      facilityType: bookingFacility.type,
      district: bookingFacility.district,
      doctorName: bookingFacility.type === "PHC" ? "Duty Medical Officer" : "Specialist On Duty",
      department: bookingDepartment,
      date: bookingDate,
      time: bookingTime,
      patientName: bookingPatient.trim() || "Patient",
      status: "Confirmed",
    };
    setAppointments((prev) => [newApt, ...prev]);
    if (authUser) {
      void saveAppointmentToFirestore(authUser, newApt).catch(() => {});
    }
    pushActivity(
      `Booked visit at ${bookingFacility.name}`,
      `${bookingFacility.nameTe}లో దర్శనం బుక్ అయింది`,
      `${bookingDate} · ${bookingTime}`,
      "appointment"
    );
    pushNotification(
      "Appointment confirmed",
      "అపాయింట్‌మెంట్ నిర్ధారణ అయింది",
      `${bookingFacility.name} on ${bookingDate} at ${bookingTime}.`,
      `${bookingFacility.nameTe} — ${bookingDate}, ${bookingTime}.`,
      "routine",
      "appointments"
    );
    setBookingModalOpen(false);
    showToast(
      language === "te"
        ? "అపాయింట్‌మెంట్ నిర్ధారణ అయింది"
        : `Confirmed visit at ${bookingFacility.name}`
    );
  };

  const handleCancelAppointment = (id: string) => {
    setAppointments((prev) =>
      prev.map((apt) => (apt.id === id ? { ...apt, status: "Cancelled" } : apt))
    );
    showToast(language === "te" ? "అపాయింట్‌మెంట్ రద్దు చేయబడింది" : "Appointment cancelled");
  };

  const handleToggleMedicine = (id: string) => {
    setMedicines((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const nextTaken = !m.takenToday;
        if (authUser) {
          void toggleMedicineInFirestore(authUser, id, nextTaken).catch(() => {});
        }
        if (nextTaken) {
          pushActivity(
            `Marked ${m.name} taken`,
            `${m.name} తీసుకున్నట్లు నమోదు`,
            `${m.schedule} · ${m.timeLabel}`,
            "medicine"
          );
        }
        return { ...m, takenToday: nextTaken };
      })
    );
  };

  const handleAddMedicine = (med: Omit<MedicineReminder, "id" | "takenToday">) => {
    const item: MedicineReminder = {
      ...med,
      id: `med-${Date.now()}`,
      takenToday: false,
    };
    setMedicines((prev) => [item, ...prev]);
    if (authUser) {
      void saveMedicineToFirestore(authUser, item).catch(() => {});
    }
    pushActivity(
      `Added medicine reminder: ${med.name}`,
      `కొత్త మందు రిమైండర్: ${med.name}`,
      `${med.schedule} · ${med.remainingDays} days`,
      "medicine"
    );
    showToast(language === "te" ? "మందు రిమైండర్ జోడించబడింది" : `Added ${med.name}`);
  };

  const handleDeleteMedicine = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
    showToast(language === "te" ? "రిమైండర్ తొలగించబడింది" : "Reminder removed");
  };

  const handleCompleteVaccination = (id: string) => {
    setVaccinations((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        pushActivity(
          `Completed vaccination: ${v.vaccineName}`,
          `టీకా పూర్తయింది: ${v.vaccineNameTe}`,
          v.beneficiary,
          "vaccination"
        );
        return { ...v, status: "Completed" };
      })
    );
    showToast(language === "te" ? "టీకా పూర్తయినట్లు నమోదైంది" : "Vaccination marked completed");
  };

  const handleRequestBlood = (
    bankName: string,
    group: BloodGroup,
    units: number,
    patient: string
  ) => {
    pushActivity(
      `Requested ${units} unit(s) of ${group}`,
      `${group} రక్తం (${units} యూనిట్లు) అభ్యర్థన`,
      `${bankName} · ${patient}`,
      "blood"
    );
    pushNotification(
      `Blood request logged: ${group}`,
      `రక్త అభ్యర్థన నమోదైంది: ${group}`,
      `${units} unit(s) requested from ${bankName} for ${patient}.`,
      `${bankName} వద్ద ${patient} కోసం ${units} యూనిట్ ${group} అభ్యర్థించబడింది.`,
      "attention",
      "blood_banks"
    );
    showToast(
      language === "te"
        ? "రక్త అభ్యర్థన నమోదైంది. నేరుగా కాల్ చేయండి."
        : `Blood request logged for ${group} at ${bankName}`
    );
  };

  const handleRequestAshaVisit = (worker: AshaWorker) => {
    pushActivity(
      `Requested home visit from ASHA ${worker.name}`,
      `${worker.nameTe} (ఆశా) గృహ సందర్శన అభ్యర్థన`,
      `${worker.village}, ${worker.mandal}`,
      "asha"
    );
    pushNotification(
      "ASHA home visit requested",
      "ఆశా గృహ సందర్శన అభ్యర్థన",
      `${worker.name} (${worker.village}) will confirm by phone.`,
      `${worker.nameTe} (${worker.village}) ఫోన్ ద్వారా సమయం నిర్ధారిస్తారు.`,
      "routine",
      "asha"
    );
    showToast(
      language === "te"
        ? `${worker.nameTe} కు అభ్యర్థన పంపబడింది`
        : `Visit requested from ${worker.name}`
    );
  };

  const handleToggleMaternalTask = (id: string) => {
    setMaternalTasks((prev) =>
      prev.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task))
    );
  };

  const handleLogEmergencyAlert = (number: string) => {
    pushActivity(
      `Emergency action triggered: ${number}`,
      `అత్యవసర చర్య: ${number}`,
      "Guntur District",
      "emergency"
    );
  };

  const handleLogAiActivity = (summary: string) => {
    pushActivity(
      `Consulted RED PULSE AI`,
      `RED PULSE AI తో సంభాషణ`,
      summary,
      "ai"
    );
  };

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    highlight?: boolean;
  }> = [
    { id: "dashboard", label: t.nav.dashboard, icon: Home },
    { id: "live_voice", label: t.nav.live_voice, icon: AudioLines, highlight: true },
    { id: "chatbot", label: t.nav.chatbot, icon: MessageSquareText },
    { id: "agent_centre", label: t.nav.agent_centre, icon: Activity },
    { id: "documents", label: t.nav.documents, icon: FileText },
    { id: "appointments", label: t.nav.appointments, icon: Building2 },
    { id: "blood_banks", label: t.nav.blood_banks, icon: Droplets },
    { id: "asha", label: t.nav.asha, icon: Users },
    { id: "vaccinations", label: t.nav.vaccinations, icon: Syringe },
    { id: "emergency", label: t.nav.emergency, icon: Ambulance },
  ];

  const currentNavLabel =
    navItems.find((item) => item.id === activeSection)?.label || t.nav.dashboard;

  return (
    <div className="min-h-screen bg-[#f6f8fa] text-navy-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Persistent Desktop Sidebar / Slide-over Mobile Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] bg-navy-900 text-white flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand */}
          <div className="h-[68px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate("dashboard")}
              className="cursor-pointer focus-visible:outline-white"
            >
              <RedPulseLogo variant="light" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-3.5 space-y-1 overflow-y-auto flex-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? item.id === "emergency"
                        ? "bg-crimson-600 text-white"
                        : "bg-white/14 text-white"
                      : item.id === "emergency"
                        ? "text-crimson-200 hover:bg-crimson-600/20 hover:text-white"
                        : "text-slate-300 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive && item.highlight ? "text-crimson-200" : ""
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Role Switcher & Region Footer */}
        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <label className="block text-[11px] font-medium text-slate-300">
            {t.dashboard.roleLabel}
            <select
              value={userRole}
              onChange={(e) => setUserRole(e.target.value as UserRole)}
              className="mt-1.5 w-full min-h-[38px] px-3 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white cursor-pointer outline-none"
            >
              <option value="citizen" className="text-navy-900">
                {t.roles.citizen}
              </option>
              <option value="asha" className="text-navy-900">
                {t.roles.asha}
              </option>
              <option value="coordinator" className="text-navy-900">
                {t.roles.coordinator}
              </option>
            </select>
          </label>
          <div className="pt-1 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-white truncate">
                {authUser?.displayName || "Suresh Reddy"}
              </p>
              <p className="text-slate-400 mt-0.5 truncate">
                {authUser ? "Firestore synced · Guntur" : "Mangalagiri · Guntur, AP"}
              </p>
            </div>
            {authUser ? (
              <button
                type="button"
                onClick={() => void handleSignOutGoogle()}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignInGoogle()}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                title="Sign in with Google for Firestore sync"
                aria-label="Sign in with Google"
              >
                <LogIn className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Single-Row Top Header */}
        <header className="sticky top-0 z-30 h-[68px] bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 flex items-center justify-center text-navy-900 cursor-pointer shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display font-semibold text-[17px] text-navy-900 truncate">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Telugu / English Language Switcher */}
            <div
              className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
              role="group"
              aria-label="Language selector"
            >
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`min-h-[34px] px-2.5 sm:px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === "en"
                    ? "bg-white text-navy-900 shadow-sm"
                    : "text-slate-600 hover:text-navy-900"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage("te")}
                className={`min-h-[34px] px-2.5 sm:px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  language === "te"
                    ? "bg-white text-navy-900 shadow-sm"
                    : "text-slate-600 hover:text-navy-900"
                }`}
              >
                తెలుగు
              </button>
            </div>

            {/* Notification Centre Trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={t.common.notifications}
                className="relative min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-navy-900 cursor-pointer transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-crimson-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-[320px] sm:w-[360px] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                      <h2 className="font-display font-semibold text-sm text-navy-900">
                        {t.common.notifications}
                      </h2>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 cursor-pointer"
                        >
                          {t.common.markAllRead}
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">
                        {t.common.noNotifications}
                      </p>
                    ) : (
                      <ul className="max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifications((prev) =>
                                  prev.map((item) =>
                                    item.id === n.id ? { ...item, read: true } : item
                                  )
                                );
                                if (n.targetSection) {
                                  handleNavigate(n.targetSection);
                                }
                              }}
                              className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer ${
                                !n.read ? "bg-crimson-50/40" : ""
                              }`}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <p className="text-xs font-semibold text-navy-900">
                                  {language === "te" ? n.titleTe : n.title}
                                </p>
                                <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                                  {n.time}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                {language === "te" ? n.bodyTe : n.body}
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Primary CTA: Talk to RED PULSE AI (opens Live Voice Assistant) */}
            <button
              type="button"
              onClick={() => handleNavigate("live_voice")}
              className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>{t.hero.talkCta}</span>
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeSection === "dashboard" && (
            <DashboardHome
              language={language}
              appointments={appointments}
              vaccinations={vaccinations}
              medicines={medicines}
              activities={activities}
              onNavigate={handleNavigate}
              onOpenChat={() => handleNavigate("live_voice")}
              onToggleMedicine={handleToggleMedicine}
              onCompleteVaccination={handleCompleteVaccination}
              onOpenBookModal={() => handleOpenBookModal()}
              onCancelAppointment={handleCancelAppointment}
            />
          )}

          {activeSection === "live_voice" && (
            <LiveVoiceAssistant
              language={language}
              userRole={userRole}
              district="Guntur"
              onNavigateSection={handleNavigate}
              onOpenTextChat={() => handleNavigate("chatbot")}
              onLogActivity={handleLogAiActivity}
              onConfirmAction={handleConfirmAction}
              onCancelAction={handleCancelAction}
              onMetricsUpdate={handleMetricsUpdate}
              onStateChanged={() => void syncServerState()}
            />
          )}

          {activeSection === "chatbot" && (
            <HealthcareChatbot
              language={language}
              userRole={userRole}
              district="Guntur"
              pendingMeds={medicines.filter((m) => !m.takenToday).map((m) => m.name)}
              messages={chatMessages}
              onMessagesChange={setChatMessages}
              onNavigateAction={handleNavigate}
              onLogAiActivity={handleLogAiActivity}
              onClearChat={() => setChatMessages(WELCOME_CHAT_MESSAGES)}
              onConfirmAction={handleConfirmAction}
              onCancelAction={handleCancelAction}
              onMetricsUpdate={handleMetricsUpdate}
              onStateChanged={() => void syncServerState()}
              queuedPrompt={queuedDemoPrompt}
              onConsumeQueuedPrompt={() => setQueuedDemoPrompt(null)}
            />
          )}

          {activeSection === "documents" && (
            <Suspense
              fallback={
                <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-crimson-600" />
                  Loading document agent...
                </div>
              }
            >
              <MedicalDocumentView
                language={language}
                onConfirmAction={handleConfirmAction}
                onCancelAction={handleCancelAction}
                onStateChanged={() => void syncServerState()}
              />
            </Suspense>
          )}

          {activeSection === "agent_centre" && (
            <Suspense
              fallback={
                <div className="py-20 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-crimson-600" />
                  Loading activity centre...
                </div>
              }
            >
              <AgentActivityCentre
                language={language}
                agentEvents={agentEvents}
                pendingConfirmations={pendingConfirmations}
                proactiveAlerts={proactiveAlerts}
                backendStatus={backendStatus}
                backendHealth={backendHealth}
                firestoreStartup={firestoreStartup}
                authUserEmail={authUser?.email ?? null}
                authUserName={authUser?.displayName ?? null}
                aiVerification={aiVerification}
                dbVerification={dbVerification}
                aiTesting={aiTesting}
                dbTesting={dbTesting}
                seedingDemo={seedingDemo}
                firestoreDocCount={firestoreDocCount}
                diagnostics={diagnostics}
                onLaunchDemo={handleLaunchDemoScenario}
                onConfirmAction={handleConfirmAction}
                onCancelAction={handleCancelAction}
                onResetDemo={handleResetDemo}
                onTestLiveAi={handleTestLiveAi}
                onTestFirestore={handleTestFirestore}
                onSeedFirestoreDemo={handleSeedFirestoreDemo}
                onSignInGoogle={handleSignInGoogle}
                onSignOutGoogle={handleSignOutGoogle}
                onNavigate={handleNavigate}
                onRefresh={() => void syncServerState()}
              />
            </Suspense>
          )}

          {activeSection === "appointments" && (
            <AppointmentsPhcView
              language={language}
              facilities={INITIAL_FACILITIES}
              appointments={appointments}
              onBookFacility={(fac) => handleOpenBookModal(fac)}
              onCancelAppointment={handleCancelAppointment}
            />
          )}

          {activeSection === "blood_banks" && (
            <BloodBanksView
              language={language}
              bloodBanks={INITIAL_BLOOD_BANKS}
              onRequestBlood={handleRequestBlood}
            />
          )}

          {activeSection === "asha" && (
            <AshaMaternalView
              language={language}
              workers={INITIAL_ASHA_WORKERS}
              maternalTasks={maternalTasks}
              onToggleTask={handleToggleMaternalTask}
              onRequestHomeVisit={handleRequestAshaVisit}
            />
          )}

          {activeSection === "vaccinations" && (
            <VaccinationsMedicinesView
              language={language}
              vaccinations={vaccinations}
              medicines={medicines}
              onCompleteVaccination={handleCompleteVaccination}
              onToggleMedicine={handleToggleMedicine}
              onAddMedicine={handleAddMedicine}
              onDeleteMedicine={handleDeleteMedicine}
            />
          )}

          {activeSection === "emergency" && (
            <EmergencyView
              language={language}
              district="Guntur"
              onLogEmergencyAlert={handleLogEmergencyAlert}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p className="font-medium text-navy-900">
              RED PULSE AI · <span className="font-normal text-slate-500">{t.brand.tagline}</span>
            </p>
            <p>{t.brand.regionNote} · 108 Emergency · 104 Health Advice</p>
          </div>
        </footer>
      </div>

      {/* Book Appointment Modal */}
      {bookingModalOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-navy-900">
                  {t.common.bookAppointment}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{bookingFacility.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="p-1 text-slate-400 hover:text-navy-900 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="mt-5 space-y-4">
              <label className="block text-xs font-semibold text-navy-900">
                {language === "te" ? "ఆరోగ్య కేంద్రం" : "Health Centre"}
                <select
                  value={bookingFacility.id}
                  onChange={(e) => {
                    const found = INITIAL_FACILITIES.find((f) => f.id === e.target.value);
                    if (found) {
                      setBookingFacility(found);
                      setBookingDepartment(found.services[0]);
                    }
                  }}
                  className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                >
                  {INITIAL_FACILITIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.district})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-navy-900">
                {language === "te" ? "రోగి పేరు" : "Patient Name"}
                <input
                  type="text"
                  required
                  value={bookingPatient}
                  onChange={(e) => setBookingPatient(e.target.value)}
                  className="mt-1 w-full min-h-[42px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                />
              </label>

              <label className="block text-xs font-semibold text-navy-900">
                {language === "te" ? "విభాగం" : "Department / Service"}
                <select
                  value={bookingDepartment}
                  onChange={(e) => setBookingDepartment(e.target.value)}
                  className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                >
                  {bookingFacility.services.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-navy-900">
                  {language === "te" ? "తేదీ" : "Preferred Date"}
                  <select
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                  >
                    <option value="Today, 29 Dec">Today, 29 Dec</option>
                    <option value="Tomorrow, 30 Dec">Tomorrow, 30 Dec</option>
                    <option value="31 Dec">31 Dec</option>
                    <option value="02 Jan">02 Jan</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold text-navy-900">
                  {language === "te" ? "సమయం" : "Time Slot"}
                  <select
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                  >
                    <option value="09:30 AM">09:30 AM</option>
                    <option value="10:30 AM">10:30 AM</option>
                    <option value="11:45 AM">11:45 AM</option>
                    <option value="02:30 PM">02:30 PM</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingModalOpen(false)}
                  className="min-h-[42px] px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-navy-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
