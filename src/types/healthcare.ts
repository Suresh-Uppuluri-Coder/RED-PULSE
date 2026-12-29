export type AppLanguage = "en" | "te";
export type ChatLanguageMode = "auto" | "en" | "te" | "tenglish";
export type UserRole = "citizen" | "asha" | "coordinator";

export type NavSection =
  | "dashboard"
  | "live_voice"
  | "chatbot"
  | "appointments"
  | "blood_banks"
  | "asha"
  | "vaccinations"
  | "documents"
  | "agent_centre"
  | "emergency";

export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "O+" | "O-" | "AB+" | "AB-";

export interface Appointment {
  id: string;
  facilityName: string;
  facilityType: "PHC" | "CHC" | "District Hospital";
  district: string;
  doctorName: string;
  department: string;
  date: string;
  time: string;
  patientName: string;
  status: "Confirmed" | "Checked In" | "Cancelled";
  notes?: string;
}

export interface Facility {
  id: string;
  name: string;
  nameTe: string;
  type: "PHC" | "CHC" | "District Hospital";
  district: string;
  mandal: string;
  distanceKm: number;
  opTimings: string;
  doctorsAvailable: number;
  phone: string;
  services: string[];
  servicesTe: string[];
}

export interface BloodBank {
  id: string;
  name: string;
  nameTe: string;
  district: string;
  mandal: string;
  phone: string;
  hours: string;
  units: Record<BloodGroup, number>;
  lastUpdated: string;
}

export interface AshaWorker {
  id: string;
  name: string;
  nameTe: string;
  village: string;
  mandal: string;
  district: string;
  phone: string;
  languages: string;
  assignedFamilies: number;
  visitDays: string;
  visitDaysTe: string;
  specialty: string;
  specialtyTe: string;
}

export interface VaccinationRecord {
  id: string;
  vaccineName: string;
  vaccineNameTe: string;
  beneficiary: string;
  dueDate: string;
  location: string;
  status: "Due Soon" | "Scheduled" | "Completed";
  doseLabel: string;
}

export interface MedicineReminder {
  id: string;
  name: string;
  dosage: string;
  schedule: "Morning" | "Afternoon" | "Night" | "Morning & Night";
  timeLabel: string;
  beforeFood: boolean;
  takenToday: boolean;
  remainingDays: number;
  prescribedBy: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  titleTe: string;
  meta: string;
  timestamp: string;
  category: "appointment" | "medicine" | "vaccination" | "blood" | "asha" | "ai" | "emergency";
}

export interface NotificationItem {
  id: string;
  title: string;
  titleTe: string;
  body: string;
  bodyTe: string;
  time: string;
  read: boolean;
  priority: "routine" | "attention" | "urgent";
  targetSection?: NavSection;
}

export interface ChatAction {
  id: "appointments" | "blood_banks" | "asha" | "vaccinations" | "medicines" | "emergency";
  label: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
  detectedLanguage?: "en" | "te" | "tenglish";
  urgency?: "routine" | "attention" | "emergency";
  suggestedActions?: ChatAction[];
}

export interface FirstAidGuide {
  id: string;
  title: string;
  titleTe: string;
  summary: string;
  summaryTe: string;
  steps: string[];
  stepsTe: string[];
  call108Note: string;
  call108NoteTe: string;
}

export interface MaternalTask {
  id: string;
  label: string;
  labelTe: string;
  trimester: string;
  completed: boolean;
}
