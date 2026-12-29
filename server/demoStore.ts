import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_FILE = path.resolve(__dirname, ".demo-state.json");

export interface DemoFacility {
  id: string;
  name: string;
  type: "PHC" | "CHC" | "District Hospital";
  district: string;
  mandal: string;
  opTimings: string;
  doctorsAvailable: number;
  phone: string;
  services: string[];
}

export interface DemoBloodBank {
  id: string;
  name: string;
  district: string;
  mandal: string;
  phone: string;
  lastUpdated: string;
  units: Record<string, number>;
}

export interface DemoBloodRequest {
  id: string;
  bankId: string;
  bankName: string;
  district: string;
  bloodGroup: string;
  units: number;
  patientName: string;
  urgency: "routine" | "urgent" | "emergency";
  status: "Pending Verification" | "Confirmed (Demo)" | "Dispatched (Demo)";
  createdAt: string;
  isDemo: true;
}

export interface DemoMaternalRecord {
  id: string;
  motherName: string;
  village: string;
  mandal: string;
  trimester: string;
  lastCheckup: string;
  nextDueDate: string;
  status: "Overdue" | "Upcoming" | "Completed";
  assignedAsha: string;
  assignedAshaPhone: string;
  notes: string;
  isDemo: true;
}

export interface DemoVaccination {
  id: string;
  childName: string;
  ageMonths: number;
  vaccineName: string;
  dueDate: string;
  location: string;
  status: "Missed" | "Due Soon" | "Scheduled" | "Completed";
  assignedAsha: string;
  isDemo: true;
}

export interface DemoAshaTask {
  id: string;
  title: string;
  household: string;
  village: string;
  assignedTo: string;
  priority: "High" | "Medium" | "Routine";
  category: "Maternal" | "Vaccination" | "Medicine" | "Senior Care";
  status: "Pending" | "In Progress" | "Completed";
  dueDate: string;
  createdAt: string;
  sourceAgent: string;
  isDemo: true;
}

export interface DemoMedicine {
  id: string;
  name: string;
  dosage: string;
  schedule: string;
  timeLabel: string;
  remainingDays: number;
  takenToday: boolean;
  missedToday: boolean;
  prescribedBy: string;
  verifiedByHuman: boolean;
  isDemo: true;
}

export interface AgentExecutionEvent {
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
  timeline: Array<{
    step: string;
    state: "done" | "pending" | "failed";
  }>;
}

export interface PendingConfirmation {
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

export interface DemoDatabase {
  facilities: DemoFacility[];
  bloodBanks: DemoBloodBank[];
  bloodRequests: DemoBloodRequest[];
  maternalRecords: DemoMaternalRecord[];
  vaccinations: DemoVaccination[];
  ashaTasks: DemoAshaTask[];
  medicines: DemoMedicine[];
  agentEvents: AgentExecutionEvent[];
  pendingConfirmations: PendingConfirmation[];
}

function createInitialDatabase(): DemoDatabase {
  return {
    facilities: [
      {
        id: "phc-mangalagiri",
        name: "Mangalagiri Primary Health Centre",
        type: "PHC",
        district: "Guntur",
        mandal: "Mangalagiri",
        opTimings: "09:00 AM - 04:00 PM",
        doctorsAvailable: 3,
        phone: "08645-232104",
        services: ["General OP", "Maternal Care", "Vaccination", "Lab Tests"],
      },
      {
        id: "chc-tenali",
        name: "Tenali Community Health Centre",
        type: "CHC",
        district: "Guntur",
        mandal: "Tenali",
        opTimings: "24h Emergency · OP 09:00 AM - 05:00 PM",
        doctorsAvailable: 6,
        phone: "08644-224108",
        services: ["Pediatrics", "OB-GYN", "Dental", "X-Ray", "Emergency"],
      },
      {
        id: "dh-guntur",
        name: "Government General Hospital, Guntur",
        type: "District Hospital",
        district: "Guntur",
        mandal: "Guntur Urban",
        opTimings: "24h Emergency · OP 08:30 AM - 02:00 PM",
        doctorsAvailable: 24,
        phone: "0863-2220108",
        services: ["Cardiology", "Dialysis", "Blood Bank", "Trauma Care"],
      },
      {
        id: "phc-kankipadu",
        name: "Kankipadu Primary Health Centre",
        type: "PHC",
        district: "NTR (Vijayawada)",
        mandal: "Kankipadu",
        opTimings: "09:00 AM - 04:00 PM",
        doctorsAvailable: 2,
        phone: "0866-2822104",
        services: ["General OP", "Diabetes Clinic", "Immunization"],
      },
      {
        id: "phc-pendurthi",
        name: "Pendurthi Rural Health Centre",
        type: "PHC",
        district: "Visakhapatnam",
        mandal: "Pendurthi",
        opTimings: "09:00 AM - 04:30 PM",
        doctorsAvailable: 3,
        phone: "0891-2765104",
        services: ["General OP", "Antenatal Care", "Fever Clinic"],
      },
      {
        id: "chc-chandragiri",
        name: "Chandragiri Community Hospital",
        type: "CHC",
        district: "Tirupati",
        mandal: "Chandragiri",
        opTimings: "24h Emergency · OP 09:00 AM - 04:00 PM",
        doctorsAvailable: 5,
        phone: "0877-2278108",
        services: ["Maternal Ward", "General Medicine", "Snakebite Antivenom"],
      },
    ],
    bloodBanks: [
      {
        id: "bb-ggh-guntur",
        name: "GGH District Blood Bank, Guntur",
        district: "Guntur",
        mandal: "Guntur Urban",
        phone: "0863-2220144",
        lastUpdated: "Today, 09:15 AM (Demo)",
        units: { "A+": 18, "A-": 3, "B+": 22, "B-": 2, "O+": 29, "O-": 1, "AB+": 9, "AB-": 2 },
      },
      {
        id: "bb-redcross-vja",
        name: "Indian Red Cross Blood Centre, Vijayawada",
        district: "NTR (Vijayawada)",
        mandal: "Governorpet",
        phone: "0866-2437108",
        lastUpdated: "Today, 08:40 AM (Demo)",
        units: { "A+": 14, "A-": 4, "B+": 19, "B-": 3, "O+": 21, "O-": 4, "AB+": 11, "AB-": 1 },
      },
      {
        id: "bb-kgh-vizag",
        name: "King George Hospital Blood Bank",
        district: "Visakhapatnam",
        mandal: "Maharanipeta",
        phone: "0891-2564891",
        lastUpdated: "Today, 09:05 AM (Demo)",
        units: { "A+": 25, "A-": 5, "B+": 28, "B-": 4, "O+": 34, "O-": 2, "AB+": 13, "AB-": 3 },
      },
      {
        id: "bb-ruia-tirupati",
        name: "SVRR Government Hospital Blood Bank",
        district: "Tirupati",
        mandal: "Tirupati Urban",
        phone: "0877-2287777",
        lastUpdated: "Today, 08:55 AM (Demo)",
        units: { "A+": 12, "A-": 1, "B+": 16, "B-": 2, "O+": 17, "O-": 0, "AB+": 6, "AB-": 1 },
      },
    ],
    bloodRequests: [],
    maternalRecords: [
      {
        id: "mat-rec-1",
        motherName: "Bhavani Devi",
        village: "Atmakur",
        mandal: "Mangalagiri",
        trimester: "Trimester 3 (31 weeks)",
        lastCheckup: "18 Nov 2026",
        nextDueDate: "19 Dec 2026",
        status: "Overdue",
        assignedAsha: "Lakshmi Devi",
        assignedAshaPhone: "98480-41203",
        notes: "Haemoglobin check (was 9.8 g/dL) and BP monitoring pending",
        isDemo: true,
      },
      {
        id: "mat-rec-2",
        motherName: "Kavya Sri",
        village: "Nidamarru",
        mandal: "Mangalagiri",
        trimester: "Trimester 2 (20 weeks)",
        lastCheckup: "10 Dec 2026",
        nextDueDate: "10 Jan 2027",
        status: "Upcoming",
        assignedAsha: "Padmavathi Nair",
        assignedAshaPhone: "98490-77412",
        notes: "Anomaly scan scheduled at Tenali CHC",
        isDemo: true,
      },
    ],
    vaccinations: [
      {
        id: "vac-missed-1",
        childName: "Ananya Reddy",
        ageMonths: 18,
        vaccineName: "DPT Booster – 1 & OPV",
        dueDate: "18 Dec 2026",
        location: "Atmakur Anganwadi · PHC Outreach",
        status: "Missed",
        assignedAsha: "Lakshmi Devi",
        isDemo: true,
      },
      {
        id: "vac-due-2",
        childName: "Karthikeya Rao",
        ageMonths: 9,
        vaccineName: "Measles-Rubella (MR) – Dose 1",
        dueDate: "04 Jan 2027",
        location: "Nidamarru Anganwadi Centre",
        status: "Due Soon",
        assignedAsha: "Padmavathi Nair",
        isDemo: true,
      },
      {
        id: "vac-done-3",
        childName: "Ananya Reddy",
        ageMonths: 12,
        vaccineName: "Vitamin A & JE Dose 1",
        dueDate: "12 Jun 2026",
        location: "Mangalagiri Primary Health Centre",
        status: "Completed",
        assignedAsha: "Lakshmi Devi",
        isDemo: true,
      },
    ],
    ashaTasks: [
      {
        id: "task-1",
        title: "Overdue haemoglobin & BP checkup for Bhavani Devi",
        household: "Bhavani Devi · Ward 4",
        village: "Atmakur",
        assignedTo: "Lakshmi Devi",
        priority: "High",
        category: "Maternal",
        status: "Pending",
        dueDate: "Today",
        createdAt: "08:30 AM",
        sourceAgent: "Maternal Healthcare Agent",
        isDemo: true,
      },
      {
        id: "task-2",
        title: "Confirm Wednesday outreach visit for Ananya Reddy",
        household: "Suresh Reddy · Main Road",
        village: "Atmakur",
        assignedTo: "Lakshmi Devi",
        priority: "High",
        category: "Vaccination",
        status: "Pending",
        dueDate: "Tomorrow",
        createdAt: "09:05 AM",
        sourceAgent: "Infant & Child Agent",
        isDemo: true,
      },
    ],
    medicines: [
      {
        id: "med-1",
        name: "Amlodipine 5 mg",
        dosage: "1 tablet",
        schedule: "Morning",
        timeLabel: "08:00 AM",
        remainingDays: 14,
        takenToday: true,
        missedToday: false,
        prescribedBy: "Dr. Srinivasa Rao · PHC",
        verifiedByHuman: true,
        isDemo: true,
      },
      {
        id: "med-2",
        name: "Metformin 500 mg",
        dosage: "1 tablet",
        schedule: "Morning & Night",
        timeLabel: "08:30 AM / 08:30 PM",
        remainingDays: 5,
        takenToday: false,
        missedToday: true,
        prescribedBy: "Dr. Srinivasa Rao · PHC",
        verifiedByHuman: true,
        isDemo: true,
      },
      {
        id: "med-3",
        name: "Iron & Folic Acid (IFA)",
        dosage: "1 tablet",
        schedule: "Afternoon",
        timeLabel: "01:30 PM",
        remainingDays: 21,
        takenToday: false,
        missedToday: false,
        prescribedBy: "ASHA Lakshmi Devi",
        verifiedByHuman: true,
        isDemo: true,
      },
    ],
    agentEvents: [],
    pendingConfirmations: [],
  };
}

let db: DemoDatabase = loadDatabase();

function loadDatabase(): DemoDatabase {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as DemoDatabase;
      if (parsed && Array.isArray(parsed.bloodBanks)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  return createInitialDatabase();
}

function saveDatabase() {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Ignore read-only filesystem edge cases
  }
}

export function getDemoDb(): DemoDatabase {
  return db;
}

export function resetDemoDb(): DemoDatabase {
  db = createInitialDatabase();
  saveDatabase();
  return db;
}

export function mutateDemoDb(mutator: (draft: DemoDatabase) => void): DemoDatabase {
  mutator(db);
  saveDatabase();
  return db;
}

export function recordAgentEvent(event: Omit<AgentExecutionEvent, "id" | "timestamp">): AgentExecutionEvent {
  const entry: AgentExecutionEvent = {
    ...event,
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  };
  db.agentEvents = [entry, ...db.agentEvents].slice(0, 40);
  saveDatabase();
  return entry;
}

export function createPendingConfirmation(
  item: Omit<PendingConfirmation, "id" | "createdAt" | "status">
): PendingConfirmation {
  const conf: PendingConfirmation = {
    ...item,
    id: `cfm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    status: "pending",
  };
  db.pendingConfirmations = [conf, ...db.pendingConfirmations].slice(0, 20);
  saveDatabase();
  return conf;
}

export function computeProactiveAlerts() {
  const alerts: Array<{
    id: string;
    severity: "high" | "medium" | "routine";
    agent: string;
    title: string;
    detail: string;
    routeToSection: "appointments" | "blood_banks" | "asha" | "vaccinations" | "emergency";
    actionLabel: string;
    isDemo: true;
  }> = [];

  for (const mat of db.maternalRecords) {
    if (mat.status === "Overdue") {
      alerts.push({
        id: `alert-mat-${mat.id}`,
        severity: "high",
        agent: "Maternal Healthcare Agent",
        title: `Overdue antenatal checkup: ${mat.motherName}`,
        detail: `${mat.trimester} · Due ${mat.nextDueDate} · Assigned ASHA: ${mat.assignedAsha}`,
        routeToSection: "asha",
        actionLabel: "Coordinate ASHA",
        isDemo: true,
      });
    }
  }

  for (const vac of db.vaccinations) {
    if (vac.status === "Missed") {
      alerts.push({
        id: `alert-vac-${vac.id}`,
        severity: "high",
        agent: "Infant & Child Agent",
        title: `Missed vaccination: ${vac.vaccineName}`,
        detail: `${vac.childName} (${vac.ageMonths} mo) · Missed ${vac.dueDate} · ${vac.location}`,
        routeToSection: "vaccinations",
        actionLabel: "Schedule follow-up",
        isDemo: true,
      });
    }
  }

  for (const med of db.medicines) {
    if (med.remainingDays <= 7) {
      alerts.push({
        id: `alert-refill-${med.id}`,
        severity: "medium",
        agent: "Medicine Management Agent",
        title: `Refill needed soon: ${med.name}`,
        detail: `${med.remainingDays} days supply left · ${med.prescribedBy}`,
        routeToSection: "vaccinations",
        actionLabel: "Open reminders",
        isDemo: true,
      });
    }
  }

  for (const req of db.bloodRequests) {
    if (req.status === "Pending Verification" || req.status === "Confirmed (Demo)") {
      alerts.push({
        id: `alert-bld-${req.id}`,
        severity: req.urgency === "emergency" ? "high" : "medium",
        agent: "Emergency Blood Agent",
        title: `Active blood request: ${req.bloodGroup} (${req.units} unit${req.units > 1 ? "s" : ""})`,
        detail: `${req.bankName} · ${req.patientName} · ${req.status}`,
        routeToSection: "blood_banks",
        actionLabel: "Track request",
        isDemo: true,
      });
    }
  }

  const pendingTasks = db.ashaTasks.filter((t) => t.status === "Pending");
  if (pendingTasks.length > 0) {
    alerts.push({
      id: "alert-asha-pending",
      severity: "medium",
      agent: "ASHA Coordination Agent",
      title: `${pendingTasks.length} pending village follow-up task${pendingTasks.length > 1 ? "s" : ""}`,
      detail: pendingTasks.map((t) => t.village).filter((v, i, a) => a.indexOf(v) === i).join(", "),
      routeToSection: "asha",
      actionLabel: "Review tasks",
      isDemo: true,
    });
  }

  return alerts;
}
