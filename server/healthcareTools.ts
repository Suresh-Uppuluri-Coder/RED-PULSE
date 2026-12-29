import { FunctionDeclaration, Type } from "@google/genai";
import {
  AgentExecutionEvent,
  createPendingConfirmation,
  getDemoDb,
  mutateDemoDb,
  PendingConfirmation,
  recordAgentEvent,
} from "./demoStore.ts";

// Shared tool schema format used by BOTH Gemini Live API (`gemini-4-live`) and Streaming Text Chat (`gemini-3.5-flash-lite`)
const TOOL_SPECS = [
  {
    name: "find_phc_or_hospital",
    agentName: "PHC Coordination Agent",
    description:
      "Search Andhra Pradesh PHCs, CHCs, and District Hospitals by district or service.",
    parameters: {
      type: "object",
      properties: {
        district: { type: "string", description: "District name (Guntur, Vijayawada, Visakhapatnam, Tirupati)." },
        service: { type: "string", description: "Optional service like maternal, pediatrics, snakebite, fever." },
      },
    },
  },
  {
    name: "search_blood_banks",
    agentName: "Emergency Blood Agent",
    description:
      "Search blood banks for available units by blood group and district. ALWAYS call before stating blood availability.",
    parameters: {
      type: "object",
      properties: {
        bloodGroup: { type: "string", description: "Blood group such as O+, O-, A+, A-, B+, B-, AB+, AB-." },
        district: { type: "string", description: "Optional district name." },
      },
    },
  },
  {
    name: "prepare_blood_request",
    agentName: "Emergency Blood Agent",
    description:
      "Prepare a blood unit request that requires explicit human confirmation before submission. Call this after verifying availability when the user wants to request blood.",
    parameters: {
      type: "object",
      properties: {
        bankName: { type: "string", description: "Blood bank name from search_blood_banks." },
        bloodGroup: { type: "string", description: "Blood group, e.g., O+ or O-." },
        units: { type: "number", description: "Number of units requested (1-6)." },
        patientName: { type: "string", description: "Patient name or ward." },
        urgency: { type: "string", enum: ["routine", "urgent", "emergency"], description: "Urgency level." },
      },
      required: ["bankName", "bloodGroup", "units", "patientName"],
    },
  },
  {
    name: "get_maternal_records",
    agentName: "Maternal Healthcare Agent",
    description:
      "Retrieve maternal healthcare records and detect overdue antenatal checkups.",
    parameters: {
      type: "object",
      properties: {
        motherName: { type: "string", description: "Optional mother name to filter." },
      },
    },
  },
  {
    name: "get_vaccination_records",
    agentName: "Infant & Child Agent",
    description:
      "Retrieve child vaccination records to detect missed or upcoming UIP immunizations.",
    parameters: {
      type: "object",
      properties: {
        childName: { type: "string", description: "Optional child name to filter." },
      },
    },
  },
  {
    name: "prepare_asha_followup",
    agentName: "ASHA Coordination Agent",
    description:
      "Prepare an ASHA worker home-visit follow-up task (for missed vaccination, overdue maternal checkup, or medicine follow-up). Requires human confirmation before creating.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Short task description." },
        household: { type: "string", description: "Patient/child/mother name and village." },
        village: { type: "string", description: "Village name." },
        category: { type: "string", enum: ["Maternal", "Vaccination", "Medicine", "Senior Care"] },
        priority: { type: "string", enum: ["High", "Medium", "Routine"] },
      },
      required: ["title", "household", "category"],
    },
  },
  {
    name: "get_asha_tasks",
    agentName: "ASHA Coordination Agent",
    description: "Retrieve pending and active ASHA worker household follow-up tasks.",
    parameters: {
      type: "object",
      properties: {
        village: { type: "string", description: "Optional village name." },
      },
    },
  },
  {
    name: "get_medicine_schedule",
    agentName: "Medicine Management Agent",
    description: "Retrieve current doctor-prescribed medicine reminders, missed doses, and low refill alerts.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "log_medicine_intake",
    agentName: "Medicine Management Agent",
    description: "Record that the patient took a scheduled medicine today.",
    parameters: {
      type: "object",
      properties: {
        medicineName: { type: "string", description: "Name of the medicine taken." },
      },
      required: ["medicineName"],
    },
  },
  {
    name: "get_emergency_assistance",
    agentName: "Emergency Response Agent",
    description:
      "Return Andhra Pradesh emergency helplines (108, 104, 102, 112) and urgent first-aid instructions. Call immediately for red flags (chest pain, snakebite, breathing difficulty, bleeding, unconsciousness).",
    parameters: {
      type: "object",
      properties: {
        emergencyType: { type: "string", description: "Type of emergency." },
      },
    },
  },
] as const;

// For Gemini Live API (`liveAi.live.connect`)
export const HEALTHCARE_TOOL_DECLARATIONS: FunctionDeclaration[] = TOOL_SPECS.map((spec) => {
  const props: Record<string, { type: Type; description?: string; enum?: string[] }> = {};
  const rawProps = (spec.parameters.properties || {}) as Record<
    string,
    { type: string; description?: string; enum?: string[] }
  >;
  for (const [k, v] of Object.entries(rawProps)) {
    props[k] = {
      type: v.type === "number" ? Type.NUMBER : Type.STRING,
      ...(v.description ? { description: v.description } : {}),
      ...(v.enum ? { enum: v.enum } : {}),
    };
  }
  return {
    name: spec.name,
    description: spec.description,
    parameters: {
      type: Type.OBJECT,
      properties: props,
      ...("required" in spec.parameters && spec.parameters.required
        ? { required: [...spec.parameters.required] }
        : {}),
    },
  };
});

// For Gemini Interactions API (`ai.interactions.create`) streaming text orchestrator
export const INTERACTIONS_ORCHESTRATOR_TOOLS = TOOL_SPECS.map((spec) => ({
  type: "function" as const,
  name: spec.name,
  description: spec.description,
  parameters: spec.parameters,
}));

export interface ExecutedToolResult {
  response: Record<string, unknown>;
  agentName: string;
  title: string;
  summary: string;
  routeToSection: "appointments" | "blood_banks" | "asha" | "vaccinations" | "emergency" | "documents";
  source: "demo_store" | "nodejs_runtime" | "firestore";
  durationMs: number;
  confirmation?: PendingConfirmation;
  event: AgentExecutionEvent;
}

function getAgentName(toolName: string): string {
  return TOOL_SPECS.find((s) => s.name === toolName)?.agentName || "Master Orchestrator";
}

function normalizeDistrict(input?: string): string {
  if (!input) return "";
  const lower = input.toLowerCase();
  if (lower.includes("vijayawada") || lower.includes("ntr")) return "ntr";
  if (lower.includes("vizag") || lower.includes("visakha")) return "visakhapatnam";
  return lower.trim();
}

function normalizeBloodGroup(input?: string): string {
  if (!input) return "";
  return input
    .toUpperCase()
    .replace(/POSITIVE/g, "+")
    .replace(/NEGATIVE/g, "-")
    .replace(/POS/g, "+")
    .replace(/NEG/g, "-")
    .replace(/\s+/g, "");
}

export async function executeHealthcareTool(
  toolName: string,
  args: Record<string, unknown>,
  options: { channel?: "text" | "voice" | "document" | "workflow"; userRequest?: string } = {}
): Promise<ExecutedToolResult> {
  const startedAt = Date.now();
  const channel = options.channel || "text";
  const userRequest = (options.userRequest || toolName).slice(0, 140);
  const agentName = getAgentName(toolName);

  const db = getDemoDb();
  let response: Record<string, unknown> = {};
  let title = "Healthcare Coordination";
  let summary = "";
  let routeToSection: ExecutedToolResult["routeToSection"] = "appointments";
  let confirmation: PendingConfirmation | undefined;

  switch (toolName) {
    case "find_phc_or_hospital": {
      const dist = normalizeDistrict(String(args.district || ""));
      const svc = String(args.service || "").toLowerCase().trim();
      let list = db.facilities;
      if (dist) list = list.filter((f) => f.district.toLowerCase().includes(dist));
      if (svc) {
        const sMatches = list.filter((f) => f.services.some((s) => s.toLowerCase().includes(svc)));
        if (sMatches.length > 0) list = sMatches;
      }
      if (list.length === 0) list = db.facilities.slice(0, 3);
      response = { demo: true, facilities: list.slice(0, 4) };
      title = "PHCs & Hospitals";
      summary = `Found ${list.slice(0, 4).length} centre(s) (Demo records)`;
      routeToSection = "appointments";
      break;
    }

    case "search_blood_banks": {
      const dist = normalizeDistrict(String(args.district || ""));
      const rawGroup = normalizeBloodGroup(String(args.bloodGroup || ""));
      const groupKey = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].includes(rawGroup)
        ? rawGroup
        : "";
      let banks = db.bloodBanks;
      if (dist) {
        const matches = banks.filter((b) => b.district.toLowerCase().includes(dist));
        if (matches.length > 0) banks = matches;
      }
      const formatted = banks.map((b) => ({
        id: b.id,
        name: b.name,
        district: b.district,
        phone: b.phone,
        lastUpdated: b.lastUpdated,
        availableUnits: groupKey ? { [groupKey]: b.units[groupKey] ?? 0 } : b.units,
      }));
      response = {
        demo: true,
        notice: "Fictional demo blood bank records for workflow testing.",
        requestedGroup: groupKey || "all",
        bloodBanks: formatted,
      };
      title = groupKey ? `Blood Banks · ${groupKey}` : "Blood Bank Search";
      summary = `Checked ${formatted.length} demo blood bank(s)${groupKey ? ` for ${groupKey}` : ""}`;
      routeToSection = "blood_banks";
      break;
    }

    case "prepare_blood_request": {
      const bloodGroup = normalizeBloodGroup(String(args.bloodGroup || "O+")) || "O+";
      const bankName = String(args.bankName || db.bloodBanks[0].name);
      const units = Math.max(1, Math.min(6, Number(args.units || 1)));
      const patientName = String(args.patientName || "Citizen Request (Demo)");
      const urgency =
        args.urgency === "emergency" || args.urgency === "urgent" ? args.urgency : "urgent";

      confirmation = createPendingConfirmation({
        actionType: "create_blood_request",
        agentName,
        title: `Confirm ${bloodGroup} Blood Request (${units} unit${units > 1 ? "s" : ""})`,
        summary: `${bankName} · Patient: ${patientName} · Urgency: ${urgency}`,
        details: { bankName, bloodGroup, units, patientName, urgency },
      });
      response = {
        demo: true,
        status: "awaiting_confirmation",
        confirmationId: confirmation.id,
        message: "Prepared demo blood request. Ask the user to confirm before submitting.",
        details: confirmation.details,
      };
      title = "Confirmation Required: Blood Request";
      summary = `Awaiting user confirmation for ${units} unit(s) of ${bloodGroup} at ${bankName}`;
      routeToSection = "blood_banks";
      break;
    }

    case "get_maternal_records": {
      const name = String(args.motherName || "").toLowerCase().trim();
      const records = name
        ? db.maternalRecords.filter((r) => r.motherName.toLowerCase().includes(name))
        : db.maternalRecords;
      const overdue = records.filter((r) => r.status === "Overdue");
      response = { demo: true, records, overdueCount: overdue.length };
      title = "Maternal Records";
      summary = `${records.length} record(s) · ${overdue.length} overdue checkup(s)`;
      routeToSection = "asha";
      break;
    }

    case "get_vaccination_records": {
      const child = String(args.childName || "").toLowerCase().trim();
      const records = child
        ? db.vaccinations.filter((v) => v.childName.toLowerCase().includes(child))
        : db.vaccinations;
      const missed = records.filter((v) => v.status === "Missed");
      response = { demo: true, records, missedCount: missed.length };
      title = "Vaccination Records";
      summary = `${records.length} record(s) · ${missed.length} missed dose(s)`;
      routeToSection = "vaccinations";
      break;
    }

    case "prepare_asha_followup": {
      const taskTitle = String(args.title || "ASHA follow-up visit");
      const household = String(args.household || "Assigned household");
      const village = String(args.village || "Atmakur");
      const category =
        args.category === "Maternal" ||
        args.category === "Vaccination" ||
        args.category === "Medicine" ||
        args.category === "Senior Care"
          ? args.category
          : "Vaccination";
      const priority =
        args.priority === "High" || args.priority === "Medium" ? args.priority : "High";

      confirmation = createPendingConfirmation({
        actionType: category === "Vaccination" ? "create_vaccination_followup" : "create_asha_followup",
        agentName,
        title: `Confirm ASHA Follow-Up: ${category}`,
        summary: `${taskTitle} · ${household} (${village})`,
        details: { title: taskTitle, household, village, category, priority, assignedTo: "Lakshmi Devi" },
      });
      response = {
        demo: true,
        status: "awaiting_confirmation",
        confirmationId: confirmation.id,
        message: "Prepared ASHA follow-up task. Ask the user to confirm before creating it.",
        details: confirmation.details,
      };
      title = "Confirmation Required: ASHA Follow-Up";
      summary = `Awaiting confirmation to assign ${category} task in ${village}`;
      routeToSection = "asha";
      break;
    }

    case "get_asha_tasks": {
      const village = String(args.village || "").toLowerCase().trim();
      const tasks = village
        ? db.ashaTasks.filter((t) => t.village.toLowerCase().includes(village))
        : db.ashaTasks;
      response = { demo: true, tasks };
      title = "ASHA Household Tasks";
      summary = `${tasks.filter((t) => t.status !== "Completed").length} pending follow-up(s)`;
      routeToSection = "asha";
      break;
    }

    case "get_medicine_schedule": {
      const lowStock = db.medicines.filter((m) => m.remainingDays <= 7);
      const missed = db.medicines.filter((m) => m.missedToday);
      response = { demo: true, medicines: db.medicines, lowStockCount: lowStock.length, missedCount: missed.length };
      title = "Medicine Schedule";
      summary = `${db.medicines.length} medicine(s) · ${lowStock.length} low refill`;
      routeToSection = "vaccinations";
      break;
    }

    case "log_medicine_intake": {
      const target = String(args.medicineName || "").toLowerCase().trim();
      let updatedName = "";
      mutateDemoDb((draft) => {
        const match = draft.medicines.find((m) => m.name.toLowerCase().includes(target));
        if (match) {
          match.takenToday = true;
          match.missedToday = false;
          updatedName = match.name;
        }
      });
      response = updatedName
        ? { demo: true, recorded: true, medicineName: updatedName }
        : { demo: true, recorded: false, error: "Medicine not found in current schedule." };
      title = "Medicine Intake Log";
      summary = updatedName ? `Recorded ${updatedName} as taken today` : "No matching medicine found";
      routeToSection = "vaccinations";
      break;
    }

    case "get_emergency_assistance": {
      const type = String(args.emergencyType || "medical emergency");
      response = {
        emergencyType: type,
        ambulance: "108",
        healthAdvice: "104",
        jananiExpress: "102",
        unifiedEmergency: "112",
        immediateAction: "Call 108 immediately for chest pain, snakebite, bleeding, breathing trouble, or unconsciousness.",
      };
      title = "Emergency 108 Guidance";
      summary = `Provided 108/104 guidance for ${type}`;
      routeToSection = "emergency";
      break;
    }

    default:
      response = { error: `Unknown tool: ${toolName}` };
      title = "Orchestrator Error";
      summary = `Unknown tool ${toolName}`;
  }

  const durationMs = Date.now() - startedAt;
  const event = recordAgentEvent({
    userRequest,
    channel,
    agentName,
    toolName,
    dataSource: "demo_store",
    status: confirmation ? "awaiting_confirmation" : "completed",
    durationMs,
    confirmationRequired: Boolean(confirmation),
    resultSummary: summary,
    followUpStatus: confirmation ? "Waiting for user confirmation" : "Verified in demo store",
    isDemo: true,
    timeline: confirmation
      ? [
          { step: "Request received", state: "done" },
          { step: "Intent identified", state: "done" },
          { step: "Tool selected", state: "done" },
          { step: "Records retrieved", state: "done" },
          { step: "Confirmation requested", state: "pending" },
          { step: "Action executed", state: "pending" },
          { step: "Result verified", state: "pending" },
        ]
      : [
          { step: "Request received", state: "done" },
          { step: "Intent identified", state: "done" },
          { step: "Tool selected", state: "done" },
          { step: "Records retrieved", state: "done" },
          { step: "Action executed", state: "done" },
          { step: "Result verified", state: "done" },
        ],
  });

  return {
    response,
    agentName,
    title,
    summary,
    routeToSection,
    source: "demo_store",
    durationMs,
    confirmation,
    event,
  };
}

export function executeConfirmedAction(confirmationId: string): {
  ok: boolean;
  message: string;
  confirmation?: PendingConfirmation;
  event?: AgentExecutionEvent;
} {
  const startedAt = Date.now();
  const db = getDemoDb();
  const conf = db.pendingConfirmations.find((c) => c.id === confirmationId);
  if (!conf || conf.status !== "pending") {
    return { ok: false, message: "Confirmation item not found or already processed." };
  }

  let summary = "";
  mutateDemoDb((draft) => {
    conf.status = "confirmed";
    if (conf.actionType === "create_blood_request") {
      const d = conf.details;
      const bank = draft.bloodBanks.find((b) => b.name === String(d.bankName)) || draft.bloodBanks[0];
      draft.bloodRequests.unshift({
        id: `br-${Date.now()}`,
        bankId: bank.id,
        bankName: String(d.bankName || bank.name),
        district: bank.district,
        bloodGroup: String(d.bloodGroup || "O+"),
        units: Number(d.units || 1),
        patientName: String(d.patientName || "Patient"),
        urgency: (d.urgency as "routine" | "urgent" | "emergency") || "urgent",
        status: "Confirmed (Demo)",
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isDemo: true,
      });
      summary = `Demo blood request confirmed: ${d.units} unit(s) ${d.bloodGroup} at ${d.bankName}`;
    } else if (
      conf.actionType === "create_asha_followup" ||
      conf.actionType === "create_vaccination_followup"
    ) {
      const d = conf.details;
      draft.ashaTasks.unshift({
        id: `task-${Date.now()}`,
        title: String(d.title || "ASHA Follow-Up"),
        household: String(d.household || "Assigned household"),
        village: String(d.village || "Atmakur"),
        assignedTo: String(d.assignedTo || "Lakshmi Devi"),
        priority: (d.priority as "High" | "Medium" | "Routine") || "High",
        category: (d.category as "Maternal" | "Vaccination" | "Medicine" | "Senior Care") || "Vaccination",
        status: "Pending",
        dueDate: "Tomorrow",
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        sourceAgent: conf.agentName,
        isDemo: true,
      });
      summary = `Demo ASHA task created for ${d.household} (${d.village})`;
    } else if (conf.actionType === "create_medicine_reminders") {
      const meds = Array.isArray(conf.details.medicines)
        ? (conf.details.medicines as Array<{ name: string; dosage: string; schedule: string; timeLabel?: string }>)
        : [];
      for (const m of meds) {
        draft.medicines.unshift({
          id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: m.name,
          dosage: m.dosage || "As directed by doctor",
          schedule: m.schedule || "Morning",
          timeLabel: m.timeLabel || "08:00 AM",
          remainingDays: 14,
          takenToday: false,
          missedToday: false,
          prescribedBy: "Verified Prescription (Demo)",
          verifiedByHuman: true,
          isDemo: true,
        });
      }
      summary = `Created ${meds.length} verified demo medicine reminder(s)`;
    }
  });

  const evt = recordAgentEvent({
    userRequest: `Confirmed: ${conf.title}`,
    channel: "workflow",
    agentName: conf.agentName,
    toolName: conf.actionType,
    dataSource: "demo_store",
    status: "completed",
    durationMs: Date.now() - startedAt,
    confirmationRequired: true,
    resultSummary: summary,
    followUpStatus: "Persisted in demo store",
    isDemo: true,
    timeline: [
      { step: "Request received", state: "done" },
      { step: "Intent identified", state: "done" },
      { step: "Tool selected", state: "done" },
      { step: "Records retrieved", state: "done" },
      { step: "Confirmation requested", state: "done" },
      { step: "Action executed", state: "done" },
      { step: "Result verified", state: "done" },
    ],
  });

  return { ok: true, message: summary, confirmation: conf, event: evt };
}

export function cancelPendingConfirmation(confirmationId: string): boolean {
  const db = getDemoDb();
  const conf = db.pendingConfirmations.find((c) => c.id === confirmationId);
  if (!conf || conf.status !== "pending") return false;
  mutateDemoDb(() => {
    conf.status = "cancelled";
  });
  return true;
}

export function buildOrchestratorSystemInstruction(
  languagePref: "auto" | "en" | "te" | "tenglish",
  district: string,
  userRole: string
): string {
  const langRule =
    languagePref === "te"
      ? "Reply ONLY in warm, simple, clear Telugu."
      : languagePref === "tenglish"
        ? "Reply in natural, concise Tenglish (Telugu words written in English letters mixed with simple medical terms)."
        : languagePref === "en"
          ? "Reply in clear, simple Indian English."
          : "Match the user's language naturally: Telugu script -> Telugu; Tenglish (Romanized Telugu) -> Tenglish; English -> English.";

  return `You are RED PULSE AI, the central healthcare coordination orchestrator for Andhra Pradesh, India.
Context: District=${district || "Guntur"}, Role=${userRole || "Citizen"}.
Language: ${langRule}

Rules:
- Use 1 to 3 short, direct, natural sentences. No unnecessary greetings, no repeating the user's question, no markdown asterisks or tables.
- Ask at most one clarifying question at a time.
- ALWAYS call the appropriate tool before stating clinic numbers, blood availability, maternal/vaccination dates, ASHA tasks, or medicine schedules.
- For sensitive writes (blood requests, ASHA follow-ups), call prepare_blood_request or prepare_asha_followup so the user receives an explicit confirmation card. Never fabricate blood stock or claim an unconfirmed action is already submitted.
- Clearly note when records are demo records if asked.
- Never diagnose or prescribe medicines/dosages independently.
- For red flags (chest pain, breathing trouble, snakebite, heavy bleeding, unconsciousness, severe pregnancy pain), immediately call get_emergency_assistance and advise calling 108.`;
}
