import React, { useState } from "react";
import {
  Ambulance,
  Calendar,
  Check,
  Clock,
  Copy,
  Droplets,
  MapPin,
  Phone,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  Syringe,
  Trash2,
} from "lucide-react";
import {
  AppLanguage,
  Appointment,
  AshaWorker,
  BloodBank,
  BloodGroup,
  Facility,
  MaternalTask,
  MedicineReminder,
  VaccinationRecord,
} from "../types/healthcare";
import { AP_DISTRICTS, FIRST_AID_GUIDES, MEDIA_ASSETS } from "../data/seedData";
import { TRANSLATIONS } from "../data/translations";

/* ──────────────────────────────────────────────
   1. PHCs, Hospitals & Appointments View
   ────────────────────────────────────────────── */
interface AppointmentsPhcViewProps {
  language: AppLanguage;
  facilities: Facility[];
  appointments: Appointment[];
  onBookFacility: (facility: Facility) => void;
  onCancelAppointment: (id: string) => void;
}

export const AppointmentsPhcView: React.FC<AppointmentsPhcViewProps> = ({
  language,
  facilities,
  appointments,
  onBookFacility,
  onCancelAppointment,
}) => {
  const t = TRANSLATIONS[language];
  const [selectedDistrict, setSelectedDistrict] = useState("All Districts");
  const [selectedType, setSelectedType] = useState<"All" | "PHC" | "CHC" | "District Hospital">("All");
  const [query, setQuery] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  const filtered = facilities.filter((f) => {
    const matchDistrict = selectedDistrict === "All Districts" || f.district === selectedDistrict;
    const matchType = selectedType === "All" || f.type === selectedType;
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      f.name.toLowerCase().includes(q) ||
      f.nameTe.toLowerCase().includes(q) ||
      f.mandal.toLowerCase().includes(q) ||
      f.services.some((s) => s.toLowerCase().includes(q));
    return matchDistrict && matchType && matchQuery;
  });

  const activeAppointments = appointments.filter((a) => a.status !== "Cancelled");

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-crimson-600">
            {language === "te" ? "ఆంధ్రప్రదేశ్ ప్రభుత్వ ఆరోగ్య నెట్‌వర్క్" : "Andhra Pradesh Public Health Network"}
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1.5 tracking-tight">
            {language === "te" ? "PHCలు, CHCలు & జిల్లా ఆసుపత్రులు" : "PHCs, CHCs & District Hospitals"}
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-xl leading-relaxed">
            {language === "te"
              ? "మీ దగ్గరలోని ప్రాథమిక ఆరోగ్య కేంద్రంలో డాక్టర్ సమయాలు, సేవలు తనిఖీ చేసి వెంటనే అపాయింట్‌మెంట్ బుక్ చేయండి."
              : "Check outpatient timings, doctors on duty, and book your visit directly at nearby centres across Andhra Pradesh."}
          </p>
        </div>
        <div className="lg:col-span-5 relative min-h-[180px] bg-navy-900">
          {!imgFailed && (
            <img
              src={MEDIA_ASSETS.phcInterior}
              alt="Clean Primary Health Centre consultation room"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={language === "te" ? "PHC, మండలం లేదా సేవ వెతకండి..." : "Search PHC, mandal, or service..."}
            className="w-full min-h-[42px] pl-10 pr-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 focus:bg-white focus:border-navy-900 outline-none"
          />
        </div>

        <select
          value={selectedDistrict}
          onChange={(e) => setSelectedDistrict(e.target.value)}
          aria-label="Filter by district"
          className="min-h-[42px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 focus:bg-white focus:border-navy-900 outline-none cursor-pointer"
        >
          {AP_DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(["All", "PHC", "CHC", "District Hospital"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                selectedType === type
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-slate-600 hover:text-navy-900"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((fac) => (
          <div
            key={fac.id}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 tabular-nums">
                    {fac.type} · {fac.district} · {fac.distanceKm} km
                  </p>
                  <h3 className="font-display font-semibold text-[17px] text-navy-900 mt-1">
                    {language === "te" ? fac.nameTe : fac.name}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0 tabular-nums">
                  {fac.doctorsAvailable} {language === "te" ? "డాక్టర్లు" : "doctors"}
                </span>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <p className="flex items-center gap-2 tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{fac.opTimings}</span>
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{fac.mandal}, {fac.district}</span>
                </p>
                <p className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{fac.phone}</span>
                </p>
              </div>

              <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                {(language === "te" ? fac.servicesTe : fac.services).join(" · ")}
              </p>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onBookFacility(fac)}
                className="flex-1 min-h-[42px] px-4 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.common.bookAppointment}
              </button>
              <a
                href={`tel:${fac.phone.replace(/[^0-9]/g, "")}`}
                className="min-h-[42px] px-4 rounded-lg border border-slate-200 hover:bg-navy-50 text-navy-900 text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4" />
                <span>{t.common.callNow}</span>
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Booked Appointments Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display font-semibold text-[17px] text-navy-900 pb-3 border-b border-slate-100">
          {t.dashboard.appointmentsTitle} ({activeAppointments.length})
        </h2>
        {activeAppointments.length === 0 ? (
          <p className="text-sm text-slate-500 py-6">{t.dashboard.emptyAppointments}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activeAppointments.map((apt) => (
              <li
                key={apt.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-semibold text-sm text-navy-900">{apt.facilityName}</p>
                  <p className="text-xs text-slate-600 mt-1 tabular-nums">
                    {apt.patientName} · {apt.department} · {apt.doctorName} · {apt.date} at {apt.time}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCancelAppointment(apt.id)}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-crimson-50 hover:text-crimson-700 text-xs font-medium text-slate-600 cursor-pointer shrink-0"
                >
                  {t.common.cancel}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────
   2. Blood Banks View
   ────────────────────────────────────────────── */
interface BloodBanksViewProps {
  language: AppLanguage;
  bloodBanks: BloodBank[];
  onRequestBlood: (bankName: string, group: BloodGroup, units: number, patient: string) => void;
}

const BLOOD_GROUPS: BloodGroup[] = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export const BloodBanksView: React.FC<BloodBanksViewProps> = ({
  language,
  bloodBanks,
  onRequestBlood,
}) => {
  const [district, setDistrict] = useState("All Districts");
  const [groupFilter, setGroupFilter] = useState<BloodGroup | "All">("All");
  const [requestTarget, setRequestTarget] = useState<BloodBank | null>(null);
  const [reqGroup, setReqGroup] = useState<BloodGroup>("O-");
  const [reqUnits, setReqUnits] = useState(1);
  const [reqPatient, setReqPatient] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  const filtered = bloodBanks.filter((b) => district === "All Districts" || b.district === district);

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTarget || !reqPatient.trim()) return;
    onRequestBlood(requestTarget.name, reqGroup, reqUnits, reqPatient.trim());
    setRequestTarget(null);
    setReqPatient("");
    setReqUnits(1);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-crimson-600">
            {language === "te" ? "24 గంటల రక్త నిధి సమన్వయం" : "24-Hour Blood Coordination Network"}
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1.5 tracking-tight">
            {language === "te" ? "ఆంధ్రప్రదేశ్ బ్లడ్ బ్యాంకుల నిల్వలు" : "District Blood Bank Availability"}
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-xl leading-relaxed">
            {language === "te"
              ? "ప్రతి జిల్లా బ్లడ్ బ్యాంక్‌లో అందుబాటులో ఉన్న యూనిట్లను తనిఖీ చేసి అత్యవసర అభ్యర్థన నమోదు చేయండి."
              : "Check live reported stock counts across district hospitals and Red Cross blood centres before traveling."}
          </p>
        </div>
        <div className="lg:col-span-5 relative min-h-[180px] bg-navy-900">
          {!imgFailed && (
            <img
              src={MEDIA_ASSETS.bloodBankLab}
              alt="Clinical blood storage facility"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGroupFilter("All")}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              groupFilter === "All"
                ? "bg-navy-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {language === "te" ? "అన్ని గ్రూపులు" : "All Groups"}
          </button>
          {BLOOD_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                groupFilter === g
                  ? "bg-crimson-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <select
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="min-h-[40px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 cursor-pointer"
          aria-label="Filter blood banks by district"
        >
          {AP_DISTRICTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Blood Bank Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3.5 px-5">{language === "te" ? "బ్లడ్ బ్యాంక్" : "Blood Centre"}</th>
                {BLOOD_GROUPS.map((g) => (
                  <th
                    key={g}
                    className={`py-3.5 px-2.5 text-center tabular-nums ${
                      groupFilter === g ? "text-crimson-600 bg-crimson-50/70" : ""
                    }`}
                  >
                    {g}
                  </th>
                ))}
                <th className="py-3.5 px-5 text-right">{language === "te" ? "చర్య" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((bank) => (
                <tr key={bank.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-4 px-5">
                    <p className="font-semibold text-navy-900">
                      {language === "te" ? bank.nameTe : bank.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {bank.district} · {bank.phone} · {bank.lastUpdated}
                    </p>
                  </td>
                  {BLOOD_GROUPS.map((g) => {
                    const count = bank.units[g];
                    const tone =
                      count === 0
                        ? "text-crimson-700 font-bold"
                        : count <= 2
                          ? "text-amber-700 font-semibold"
                          : "text-navy-900 font-medium";
                    return (
                      <td
                        key={g}
                        className={`py-4 px-2.5 text-center tabular-nums ${
                          groupFilter === g ? "bg-crimson-50/50" : ""
                        }`}
                      >
                        <span className={tone}>{count}</span>
                        {count === 0 && (
                          <span className="block text-[10px] text-crimson-700">None</span>
                        )}
                        {count > 0 && count <= 2 && (
                          <span className="block text-[10px] text-amber-700">Low</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-4 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setRequestTarget(bank);
                        if (groupFilter !== "All") setReqGroup(groupFilter);
                      }}
                      className="min-h-[36px] px-3.5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {language === "te" ? "రక్తం అడుగు" : "Request"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Request Drawer Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-crimson-50 text-crimson-600 flex items-center justify-center shrink-0">
                <Droplets className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-navy-900">
                  {language === "te" ? "రక్త యూనిట్ అభ్యర్థన" : "Request Blood Units"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{requestTarget.name}</p>
              </div>
            </div>

            <form onSubmit={handleSubmitRequest} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-navy-900">
                  {language === "te" ? "బ్లడ్ గ్రూప్" : "Blood Group"}
                  <select
                    value={reqGroup}
                    onChange={(e) => setReqGroup(e.target.value as BloodGroup)}
                    className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                  >
                    {BLOOD_GROUPS.map((g) => (
                      <option key={g} value={g}>
                        {g} ({requestTarget.units[g]} available)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-navy-900">
                  {language === "te" ? "యూనిట్లు" : "Units Needed"}
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={reqUnits}
                    onChange={(e) => setReqUnits(Number(e.target.value))}
                    className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm tabular-nums"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-navy-900">
                {language === "te" ? "రోగి పేరు / ఆసుపత్రి" : "Patient Name / Ward"}
                <input
                  type="text"
                  required
                  value={reqPatient}
                  onChange={(e) => setReqPatient(e.target.value)}
                  placeholder="e.g., Ramesh Kumar · Trauma Ward"
                  className="mt-1 w-full min-h-[42px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm"
                />
              </label>

              <p className="text-xs text-slate-500">
                {language === "te"
                  ? `వెంటనే నిర్ధారణ కోసం నేరుగా ${requestTarget.phone} కు కాల్ చేయండి.`
                  : `Also call ${requestTarget.phone} directly for immediate cross-match confirmation.`}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRequestTarget(null)}
                  className="min-h-[42px] px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  {language === "te" ? "రద్దు" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {language === "te" ? "అభ్యర్థన పంపు" : "Log Blood Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

/* ──────────────────────────────────────────────
   3. ASHA Workers & Maternal Care View
   ────────────────────────────────────────────── */
interface AshaMaternalViewProps {
  language: AppLanguage;
  workers: AshaWorker[];
  maternalTasks: MaternalTask[];
  onToggleTask: (id: string) => void;
  onRequestHomeVisit: (worker: AshaWorker) => void;
}

export const AshaMaternalView: React.FC<AshaMaternalViewProps> = ({
  language,
  workers,
  maternalTasks,
  onToggleTask,
  onRequestHomeVisit,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-crimson-600">
            {language === "te" ? "గ్రామ ఆరోగ్య అనుసంధానం" : "Village-Level Care Coordination"}
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 mt-1.5 tracking-tight">
            {language === "te" ? "ఆశా కార్యకర్త & మాతృ సంరక్షణ" : "ASHA Workers & Maternal Care"}
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-xl leading-relaxed">
            {language === "te"
              ? "గర్భిణీ పరీక్షలు, నవజాత శిశువు బరువు, బీపీ/షుగర్ ఫాలో-అప్ కోసం మీ గ్రామ ఆశా కార్యకర్తను సులభంగా సంప్రదించండి."
              : "Connect directly with assigned village ASHA workers for home visits, antenatal checks, newborn care, and senior follow-ups."}
          </p>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px] bg-navy-900">
          {!imgFailed && (
            <img
              src={MEDIA_ASSETS.ashaPortrait}
              alt="ASHA community health worker in Andhra Pradesh"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          )}
        </div>
      </div>

      {/* ASHA Worker Directory */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {workers.map((worker) => (
          <div
            key={worker.id}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <p className="text-xs font-medium text-slate-500">
                {worker.village} · {worker.mandal}
              </p>
              <h3 className="font-display font-semibold text-lg text-navy-900 mt-1">
                {language === "te" ? worker.nameTe : worker.name}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {language === "te" ? worker.specialtyTe : worker.specialty}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600 tabular-nums">
                <p>
                  {language === "te" ? "సందర్శన సమయాలు: " : "Hours: "}
                  <span className="text-navy-900 font-medium">
                    {language === "te" ? worker.visitDaysTe : worker.visitDays}
                  </span>
                </p>
                <p>
                  {language === "te" ? "భాషలు: " : "Languages: "}
                  {worker.languages}
                </p>
                <p>
                  {language === "te" ? "కుటుంబాలు: " : "Assigned families: "}
                  {worker.assignedFamilies}
                </p>
                <p className="font-medium text-navy-900">{worker.phone}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRequestHomeVisit(worker)}
                className="flex-1 min-h-[42px] px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {language === "te" ? "గృహ సందర్శన అభ్యర్థన" : "Request Visit"}
              </button>
              <a
                href={`tel:${worker.phone.replace(/[^0-9]/g, "")}`}
                className="min-h-[42px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-navy-900 text-xs font-medium inline-flex items-center justify-center"
                aria-label={`Call ${worker.name}`}
              >
                <PhoneCall className="w-4 h-4" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Maternal Care Checklist */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display font-semibold text-[17px] text-navy-900 pb-3 border-b border-slate-100">
          {language === "te" ? "మాతృ & గర్భిణీ సంరక్షణ చెక్‌లిస్ట్" : "Antenatal & Maternal Care Checklist"}
        </h2>
        <ul className="divide-y divide-slate-100">
          {maternalTasks.map((task) => (
            <li
              key={task.id}
              className="py-3.5 flex items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                className="flex items-center gap-3 text-left cursor-pointer group flex-1"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    task.completed
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "border-slate-300 group-hover:border-navy-900"
                  }`}
                >
                  {task.completed && <Check className="w-3.5 h-3.5" />}
                </span>
                <div>
                  <p
                    className={`text-sm font-medium ${
                      task.completed ? "text-slate-400 line-through" : "text-navy-900"
                    }`}
                  >
                    {language === "te" ? task.labelTe : task.label}
                  </p>
                  <p className="text-xs text-slate-500">{task.trimester}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────
   4. Vaccinations & Medicine Reminders View
   ────────────────────────────────────────────── */
interface VaccinationsMedicinesViewProps {
  language: AppLanguage;
  vaccinations: VaccinationRecord[];
  medicines: MedicineReminder[];
  onCompleteVaccination: (id: string) => void;
  onToggleMedicine: (id: string) => void;
  onAddMedicine: (med: Omit<MedicineReminder, "id" | "takenToday">) => void;
  onDeleteMedicine: (id: string) => void;
}

export const VaccinationsMedicinesView: React.FC<VaccinationsMedicinesViewProps> = ({
  language,
  vaccinations,
  medicines,
  onCompleteVaccination,
  onToggleMedicine,
  onAddMedicine,
  onDeleteMedicine,
}) => {
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("1 tablet");
  const [schedule, setSchedule] = useState<MedicineReminder["schedule"]>("Morning");
  const [timeLabel, setTimeLabel] = useState("08:00 AM");
  const [remainingDays, setRemainingDays] = useState(14);
  const [showAddForm, setShowAddForm] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddMedicine({
      name: name.trim(),
      dosage: dosage.trim() || "1 tablet",
      schedule,
      timeLabel,
      beforeFood: false,
      remainingDays: Math.max(1, remainingDays),
      prescribedBy: "Self / PHC Prescription",
    });
    setName("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-navy-900 tracking-tight">
            {language === "te" ? "టీకాలు & మందుల రిమైండర్లు" : "Vaccinations & Medicine Reminders"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {language === "te"
              ? "పిల్లలు, పెద్దల టీకాల తేదీలు మరియు రోజువారీ మందుల షెడ్యూల్ నిర్వహించండి."
              : "Manage UIP immunization schedules and daily prescription adherence in one place."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="min-h-[44px] px-4 rounded-xl bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer self-start whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{language === "te" ? "కొత్త మందు జోడించు" : "Add Medicine"}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <label className="text-xs font-semibold text-navy-900 lg:col-span-2">
            {language === "te" ? "మందు పేరు" : "Medicine Name"}
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Paracetamol 500 mg"
              className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
            />
          </label>
          <label className="text-xs font-semibold text-navy-900">
            {language === "te" ? "సమయం" : "Schedule"}
            <select
              value={schedule}
              onChange={(e) => {
                const s = e.target.value as MedicineReminder["schedule"];
                setSchedule(s);
                setTimeLabel(
                  s === "Morning"
                    ? "08:00 AM"
                    : s === "Afternoon"
                      ? "01:30 PM"
                      : s === "Night"
                        ? "09:00 PM"
                        : "08:30 AM / 08:30 PM"
                );
              }}
              className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
            >
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Night">Night</option>
              <option value="Morning & Night">Morning & Night</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-navy-900">
            {language === "te" ? "మోతాదు / రోజులు" : "Supply (days)"}
            <input
              type="number"
              min={1}
              max={180}
              value={remainingDays}
              onChange={(e) => setRemainingDays(Number(e.target.value))}
              className="mt-1 w-full min-h-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-sm tabular-nums"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 min-h-[42px] px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold cursor-pointer"
            >
              {language === "te" ? "సేవ్" : "Save"}
            </button>
          </div>
          <input type="hidden" value={dosage} onChange={(e) => setDosage(e.target.value)} />
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Medicines List */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display font-semibold text-[17px] text-navy-900 pb-3 border-b border-slate-100">
            {language === "te" ? "రోజువారీ మందులు" : "Daily Medicine Schedule"}
          </h2>
          <ul className="divide-y divide-slate-100">
            {medicines.map((med) => (
              <li key={med.id} className="py-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className={`font-semibold text-[15px] ${
                      med.takenToday ? "text-slate-400 line-through" : "text-navy-900"
                    }`}
                  >
                    {med.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-1 tabular-nums">
                    {med.dosage} · {med.schedule} ({med.timeLabel})
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {med.prescribedBy} ·{" "}
                    <span className={med.remainingDays <= 7 ? "text-crimson-600 font-medium" : ""}>
                      {med.remainingDays} days left
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleMedicine(med.id)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      med.takenToday
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-navy-50 text-navy-900 border border-slate-200 hover:bg-navy-900 hover:text-white"
                    }`}
                  >
                    {med.takenToday ? (language === "te" ? "తీసుకున్నారు" : "Taken") : language === "te" ? "వేసుకున్నాను" : "Mark taken"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMedicine(med.id)}
                    aria-label={`Remove ${med.name}`}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 text-slate-400 hover:text-crimson-600 hover:bg-crimson-50 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Vaccinations List */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display font-semibold text-[17px] text-navy-900 pb-3 border-b border-slate-100 flex items-center gap-2">
            <Syringe className="w-4 h-4 text-navy-900" />
            <span>{language === "te" ? "టీకాల షెడ్యూల్ (UIP)" : "Immunization Tracker (UIP)"}</span>
          </h2>
          <ul className="divide-y divide-slate-100">
            {vaccinations.map((vac) => {
              const done = vac.status === "Completed";
              return (
                <li key={vac.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p
                      className={`font-semibold text-[15px] ${
                        done ? "text-slate-400 line-through" : "text-navy-900"
                      }`}
                    >
                      {language === "te" ? vac.vaccineNameTe : vac.vaccineName}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      {vac.beneficiary} · {vac.dueDate} · {vac.doseLabel}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      <span>{vac.location}</span>
                    </p>
                  </div>
                  {!done ? (
                    <button
                      type="button"
                      onClick={() => onCompleteVaccination(vac.id)}
                      className="min-h-[38px] px-3.5 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-xs font-semibold text-navy-900 hover:text-emerald-800 cursor-pointer shrink-0"
                    >
                      {language === "te" ? "పూర్తయింది" : "Mark done"}
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      {language === "te" ? "పూర్తయింది" : "Completed"}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};

/* ──────────────────────────────────────────────
   5. Emergency Assistance View
   ────────────────────────────────────────────── */
interface EmergencyViewProps {
  language: AppLanguage;
  district: string;
  onLogEmergencyAlert: (number: string) => void;
}

export const EmergencyView: React.FC<EmergencyViewProps> = ({
  language,
  district,
  onLogEmergencyAlert,
}) => {
  const [village, setVillage] = useState("Atmakur, Mangalagiri");
  const [copied, setCopied] = useState(false);

  const helplines = [
    {
      number: "108",
      title: language === "te" ? "అత్యవసర అంబులెన్స్" : "Emergency Ambulance",
      desc:
        language === "te"
          ? "ప్రమాదాలు, ఛాతీ నొప్పి, పాముకాటు, తీవ్ర జ్వరం (24 గంటల ఉచిత సేవ)"
          : "Accidents, chest pain, snakebite, severe trauma (free 24x7 AP service)",
      primary: true,
    },
    {
      number: "104",
      title: language === "te" ? "ఆరోగ్య సలహా హెల్ప్‌లైన్" : "Medical Advice Helpline",
      desc:
        language === "te"
          ? "తెలుగులో డాక్టర్ల సలహా, మందుల వివరాలు & మానసిక ఆరోగ్య సహాయం"
          : "Free tele-consultation with doctors in Telugu and health information",
      primary: false,
    },
    {
      number: "102",
      title: language === "te" ? "జననీ ఎక్స్‌ప్రెస్" : "Janani Express (Maternal)",
      desc:
        language === "te"
          ? "గర్భిణీ స్త్రీలకు & నవజాత శిశువులకు ఉచిత ఆసుపత్రి రవాణా"
          : "Free transport for pregnant mothers and newborn care visits",
      primary: false,
    },
    {
      number: "112",
      title: language === "te" ? "జాతీయ అత్యవసర నంబర్" : "National Emergency",
      desc:
        language === "te"
          ? "పోలీసు, అగ్నిమాపక మరియు వైద్య అత్యవసర సమన్వయం"
          : "Unified police, fire, and medical dispatch support",
      primary: false,
    },
  ];

  const smsTemplate =
    language === "te"
      ? `అత్యవసర వైద్య సహాయం కావాలి. గ్రామం: ${village}, జిల్లా: ${district}. దయచేసి 108 అంబులెన్స్ లేదా ఆశా కార్యకర్తను పంపండి.`
      : `URGENT medical assistance needed. Location: ${village}, ${district} District, Andhra Pradesh. Please coordinate 108 ambulance or ASHA support.`;

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(smsTemplate);
      setCopied(true);
      onLogEmergencyAlert("SMS Alert Copied");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-crimson-600 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-crimson-100 mb-2">
            <ShieldAlert className="w-4 h-4" />
            <span>{language === "te" ? "24 గంటల తక్షణ సహాయం" : "Immediate 24x7 Dispatch · Andhra Pradesh"}</span>
          </div>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
            {language === "te" ? "అత్యవసర సహాయం — 108" : "Emergency Assistance"}
          </h1>
          <p className="text-sm sm:text-base text-crimson-50 mt-2 leading-relaxed">
            {language === "te"
              ? "ఛాతీ నొప్పి, శ్వాస ఇబ్బంది, పాముకాటు, తీవ్ర రక్తస్రావం లేదా ప్రమాదం జరిగినప్పుడు ఒక్క క్షణం కూడా ఆలస్యం చేయకండి."
              : "Do not delay for chest pain, trouble breathing, snakebite, heavy bleeding, unconsciousness, or labour pain."}
          </p>
        </div>

        <a
          href="tel:108"
          onClick={() => onLogEmergencyAlert("108")}
          className="min-h-[60px] px-8 rounded-xl bg-white text-crimson-700 hover:bg-crimson-50 font-display font-extrabold text-xl inline-flex items-center justify-center gap-3 shadow-md shrink-0 whitespace-nowrap tabular-nums"
        >
          <Ambulance className="w-6 h-6" />
          <span>{language === "te" ? "108 కు కాల్ చేయండి" : "Call 108 Now"}</span>
        </a>
      </div>

      {/* Helpline Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {helplines.map((line) => (
          <div
            key={line.number}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <div>
              <p className="font-display font-extrabold text-3xl text-navy-900 tabular-nums">
                {line.number}
              </p>
              <h2 className="font-semibold text-[15px] text-navy-900 mt-1">{line.title}</h2>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{line.desc}</p>
            </div>
            <a
              href={`tel:${line.number}`}
              onClick={() => onLogEmergencyAlert(line.number)}
              className={`mt-5 min-h-[42px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                line.primary
                  ? "bg-crimson-600 hover:bg-crimson-700 text-white"
                  : "bg-navy-900 hover:bg-navy-800 text-white"
              }`}
            >
              <PhoneCall className="w-4 h-4" />
              <span className="tabular-nums">
                {language === "te" ? `${line.number} కాల్` : `Call ${line.number}`}
              </span>
            </a>
          </div>
        ))}
      </div>

      {/* Family / ASHA Alert Message Builder */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display font-semibold text-[17px] text-navy-900">
          {language === "te"
            ? "కుటుంబం / ఆశా కార్యకర్తకు తక్షణ సందేశం"
            : "Quick Emergency Message for Family or ASHA Worker"}
        </h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-navy-900">
              {language === "te" ? "గ్రామం / ల్యాండ్‌మార్క్" : "Village / Landmark"}
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="mt-1 w-full min-h-[42px] px-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm"
              />
            </label>
          </div>
          <div className="md:col-span-8 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-navy-900">
              {smsTemplate}
            </div>
            <button
              type="button"
              onClick={() => void copyMessage()}
              className="min-h-[44px] px-5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? (language === "te" ? "కాపీ అయింది" : "Copied") : language === "te" ? "కాపీ చేయి" : "Copy message"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bilingual Rural First-Aid Guides */}
      <div className="space-y-4">
        <h2 className="font-display font-semibold text-xl text-navy-900">
          {language === "te" ? "ప్రథమ చికిత్స మార్గదర్శకాలు" : "Step-by-Step First Aid Guides"}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FIRST_AID_GUIDES.map((guide) => (
            <div key={guide.id} className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="font-display font-semibold text-[16px] text-navy-900">
                {language === "te" ? guide.titleTe : guide.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {language === "te" ? guide.summaryTe : guide.summary}
              </p>
              <ol className="mt-3.5 space-y-2 text-[13.5px] text-navy-900 list-decimal list-inside">
                {(language === "te" ? guide.stepsTe : guide.steps).map((step, i) => (
                  <li key={i} className="leading-snug">
                    {step}
                  </li>
                ))}
              </ol>
              <p className="mt-4 pt-3 border-t border-slate-100 text-xs font-semibold text-crimson-700">
                {language === "te" ? guide.call108NoteTe : guide.call108Note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
