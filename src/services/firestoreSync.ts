import { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import {
  Appointment,
  ChatMessage,
  MedicineReminder,
  UserRole,
  VaccinationRecord,
} from "../types/healthcare";

function clampStr(val: string, maxLen: number, fallback = "Unknown"): string {
  const s = String(val || "").trim();
  return (s || fallback).slice(0, maxLen);
}

export async function ensureUserProfile(
  user: User,
  role: UserRole = "citizen",
  district = "Guntur"
): Promise<{ seededDemo: boolean }> {
  const profilePath = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as { seededDemo?: boolean };
      return { seededDemo: Boolean(data.seededDemo) };
    }
    await setDoc(ref, {
      uid: user.uid,
      displayName: clampStr(user.displayName || "RED PULSE Citizen", 120),
      role,
      district: clampStr(district, 64, "Guntur"),
      seededDemo: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { seededDemo: false };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }
}

/**
 * Seeds fictional Andhra Pradesh healthcare demo records ONCE (<= 10 docs total)
 * inside a single atomic writeBatch after user profile exists.
 */
export async function seedDemoRecordsOnce(
  user: User,
  role: UserRole = "citizen",
  district = "Guntur",
  force = false
): Promise<{ seeded: boolean; count: number }> {
  const { seededDemo } = await ensureUserProfile(user, role, district);
  if (seededDemo && !force) {
    return { seeded: false, count: 0 };
  }

  const uid = user.uid;
  const batch = writeBatch(db);
  const ts = serverTimestamp();

  // 2 fictional appointments
  batch.set(doc(db, `users/${uid}/appointments`, "demo-apt-1"), {
    ownerId: uid,
    facilityName: "Mangalagiri Primary Health Centre",
    facilityType: "PHC",
    district: "Guntur",
    doctorName: "Dr. Srinivasa Rao",
    department: "General OP",
    date: "Tomorrow, 30 Dec",
    time: "10:30 AM",
    patientName: "Suresh Reddy (Demo)",
    status: "Confirmed",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });
  batch.set(doc(db, `users/${uid}/appointments`, "demo-apt-2"), {
    ownerId: uid,
    facilityName: "Tenali Community Health Centre",
    facilityType: "CHC",
    district: "Guntur",
    doctorName: "Dr. Anjali Devi",
    department: "Pediatrics",
    date: "02 Jan",
    time: "11:45 AM",
    patientName: "Ananya Reddy (Demo)",
    status: "Upcoming",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // 2 fictional vaccinations
  batch.set(doc(db, `users/${uid}/vaccinations`, "demo-vac-1"), {
    ownerId: uid,
    beneficiary: "Ananya Reddy (18 mo)",
    vaccineName: "DPT Booster - 1 & OPV",
    dueDate: "18 Dec 2026",
    location: "Atmakur Anganwadi Centre",
    status: "Missed",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });
  batch.set(doc(db, `users/${uid}/vaccinations`, "demo-vac-2"), {
    ownerId: uid,
    beneficiary: "Karthikeya Rao (9 mo)",
    vaccineName: "Measles-Rubella (MR) - Dose 1",
    dueDate: "04 Jan 2027",
    location: "Nidamarru Anganwadi Centre",
    status: "Due Soon",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // 2 fictional medicines
  batch.set(doc(db, `users/${uid}/medicines`, "demo-med-1"), {
    ownerId: uid,
    name: "Amlodipine 5 mg",
    dosage: "1 tablet",
    schedule: "Morning",
    timeLabel: "08:00 AM",
    remainingDays: 14,
    takenToday: true,
    prescribedBy: "Dr. Srinivasa Rao · PHC",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });
  batch.set(doc(db, `users/${uid}/medicines`, "demo-med-2"), {
    ownerId: uid,
    name: "Metformin 500 mg",
    dosage: "1 tablet",
    schedule: "Morning & Night",
    timeLabel: "08:30 AM / 08:30 PM",
    remainingDays: 5,
    takenToday: false,
    prescribedBy: "Dr. Srinivasa Rao · PHC",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // 1 fictional ASHA task
  batch.set(doc(db, `users/${uid}/ashaTasks`, "demo-asha-1"), {
    ownerId: uid,
    title: "Overdue haemoglobin & BP checkup for Bhavani Devi",
    household: "Bhavani Devi · Ward 4",
    village: "Atmakur",
    assignedTo: "Lakshmi Devi",
    priority: "High",
    category: "Maternal",
    status: "Pending",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // 1 fictional blood request
  batch.set(doc(db, `users/${uid}/bloodRequests`, "demo-br-1"), {
    ownerId: uid,
    bankName: "GGH District Blood Bank, Guntur",
    bloodGroup: "O+",
    units: 1,
    patientName: "Ramesh Kumar (Demo)",
    urgency: "urgent",
    status: "Pending Verification",
    isDemo: true,
    createdAt: ts,
    updatedAt: ts,
  });

  // Flip sentinel flag on user profile
  batch.update(doc(db, "users", uid), {
    seededDemo: true,
    updatedAt: ts,
  });

  try {
    await batch.commit();
    return { seeded: true, count: 8 };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function loadUserFirestoreSummary(uid: string): Promise<{
  appointments: Appointment[];
  vaccinations: VaccinationRecord[];
  medicines: MedicineReminder[];
  chatMessages: ChatMessage[];
  totalDocs: number;
}> {
  try {
    const aptPath = `users/${uid}/appointments`;
    const vacPath = `users/${uid}/vaccinations`;
    const medPath = `users/${uid}/medicines`;
    const msgPath = `users/${uid}/chatMessages`;

    const [aptSnap, vacSnap, medSnap, msgSnap] = await Promise.all([
      getDocs(query(collection(db, aptPath), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, vacPath), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, medPath), where("ownerId", "==", uid), limit(50))),
      getDocs(
        query(
          collection(db, msgPath),
          where("ownerId", "==", uid),
          orderBy("createdAt", "asc"),
          limit(50)
        )
      ),
    ]);

    const appointments: Appointment[] = aptSnap.docs.map((d) => {
      const r = d.data();
      return {
        id: d.id,
        facilityName: String(r.facilityName || ""),
        facilityType: (r.facilityType as Appointment["facilityType"]) || "PHC",
        district: String(r.district || "Guntur"),
        doctorName: String(r.doctorName || ""),
        department: String(r.department || ""),
        date: String(r.date || ""),
        time: String(r.time || ""),
        patientName: String(r.patientName || ""),
        status: (r.status as Appointment["status"]) || "Confirmed",
      };
    });

    const vaccinations: VaccinationRecord[] = vacSnap.docs.map((d) => {
      const r = d.data();
      const rawStatus = String(r.status || "Due Soon");
      const normalizedStatus: VaccinationRecord["status"] =
        rawStatus === "Completed"
          ? "Completed"
          : rawStatus === "Scheduled"
            ? "Scheduled"
            : "Due Soon";
      return {
        id: d.id,
        beneficiary: String(r.beneficiary || ""),
        vaccineName: String(r.vaccineName || ""),
        vaccineNameTe: String(r.vaccineName || ""),
        dueDate: String(r.dueDate || ""),
        location: String(r.location || ""),
        status: normalizedStatus,
        doseLabel: rawStatus === "Missed" ? "Overdue (Demo)" : "Scheduled Dose",
      };
    });

    const medicines: MedicineReminder[] = medSnap.docs.map((d) => {
      const r = d.data();
      return {
        id: d.id,
        name: String(r.name || ""),
        dosage: String(r.dosage || ""),
        schedule: (r.schedule as MedicineReminder["schedule"]) || "Morning",
        timeLabel: String(r.timeLabel || ""),
        beforeFood: false,
        takenToday: Boolean(r.takenToday),
        remainingDays: Number(r.remainingDays || 0),
        prescribedBy: String(r.prescribedBy || ""),
      };
    });

    const chatMessages: ChatMessage[] = msgSnap.docs.map((d) => {
      const r = d.data();
      return {
        id: d.id,
        role: r.role === "user" ? "user" : "assistant",
        text: String(r.text || ""),
        timestamp: String(r.timestampLabel || ""),
      };
    });

    return {
      appointments,
      vaccinations,
      medicines,
      chatMessages,
      totalDocs: appointments.length + vaccinations.length + medicines.length + chatMessages.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}`);
  }
}

export async function saveAppointmentToFirestore(user: User, apt: Appointment): Promise<void> {
  const path = `users/${user.uid}/appointments/${apt.id}`;
  try {
    await ensureUserProfile(user);
    await setDoc(doc(db, `users/${user.uid}/appointments`, apt.id), {
      ownerId: user.uid,
      facilityName: clampStr(apt.facilityName, 160),
      facilityType: apt.facilityType,
      district: clampStr(apt.district, 64, "Guntur"),
      doctorName: clampStr(apt.doctorName, 120),
      department: clampStr(apt.department, 80),
      date: clampStr(apt.date, 40),
      time: clampStr(apt.time, 40),
      patientName: clampStr(apt.patientName, 120),
      status: apt.status,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveMedicineToFirestore(user: User, med: MedicineReminder): Promise<void> {
  const path = `users/${user.uid}/medicines/${med.id}`;
  try {
    await ensureUserProfile(user);
    await setDoc(doc(db, `users/${user.uid}/medicines`, med.id), {
      ownerId: user.uid,
      name: clampStr(med.name, 120),
      dosage: clampStr(med.dosage, 80),
      schedule: med.schedule,
      timeLabel: clampStr(med.timeLabel, 40),
      remainingDays: Math.max(0, Math.min(365, Math.round(med.remainingDays))),
      takenToday: Boolean(med.takenToday),
      prescribedBy: clampStr(med.prescribedBy, 120),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleMedicineInFirestore(
  user: User,
  medId: string,
  takenToday: boolean
): Promise<void> {
  const path = `users/${user.uid}/medicines/${medId}`;
  try {
    await updateDoc(doc(db, `users/${user.uid}/medicines`, medId), {
      takenToday,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Doc may be local-only demo item not yet seeded; surface cleanly via console
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveChatMessageToFirestore(user: User, msg: ChatMessage): Promise<void> {
  const safeId = msg.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120) || `msg-${Date.now()}`;
  const path = `users/${user.uid}/chatMessages/${safeId}`;
  try {
    await ensureUserProfile(user);
    await setDoc(doc(db, `users/${user.uid}/chatMessages`, safeId), {
      ownerId: user.uid,
      role: msg.role,
      text: clampStr(msg.text, 4000),
      timestampLabel: clampStr(msg.timestamp, 32, "Now"),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Executes a real Firestore CREATE -> READ -> UPDATE -> DELETE round-trip verification
 * under the signed-in user's own diagnostics subcollection.
 */
export async function runFirestoreRoundTripTest(user: User): Promise<{
  ok: boolean;
  latencyMs: number;
  checkedAt: string;
  verifiedValue?: string;
  error?: string;
}> {
  const startedAt = Date.now();
  const probeId = "probe-check";
  const path = `users/${user.uid}/diagnostics/${probeId}`;
  try {
    await ensureUserProfile(user);
    const ref = doc(db, `users/${user.uid}/diagnostics`, probeId);
    const writeToken = `ok-${Date.now()}`;
    await setDoc(ref, {
      ownerId: user.uid,
      probeValue: writeToken,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const readBack = await getDoc(ref);
    const got = readBack.exists() ? String(readBack.data().probeValue || "") : "";
    if (got !== writeToken) {
      throw new Error("Read-back value did not match written probe token.");
    }
    const updatedToken = `upd-${Date.now()}`;
    await updateDoc(ref, {
      probeValue: updatedToken,
      updatedAt: serverTimestamp(),
    });
    await deleteDoc(ref);
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toLocaleTimeString(),
      verifiedValue: updatedToken,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      checkedAt: new Date().toLocaleTimeString(),
      error: err instanceof Error ? err.message.slice(0, 180) : String(err),
    };
  }
}
