import React, { useState } from "react";
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  Clock,
  Droplets,
  Mic,
  PhoneCall,
  Pill,
  Syringe,
  Users,
} from "lucide-react";
import {
  ActivityItem,
  AppLanguage,
  Appointment,
  MedicineReminder,
  NavSection,
  VaccinationRecord,
} from "../types/healthcare";
import { MEDIA_ASSETS } from "../data/seedData";
import { TRANSLATIONS } from "../data/translations";

interface DashboardHomeProps {
  language: AppLanguage;
  appointments: Appointment[];
  vaccinations: VaccinationRecord[];
  medicines: MedicineReminder[];
  activities: ActivityItem[];
  onNavigate: (section: NavSection) => void;
  onOpenChat: () => void;
  onToggleMedicine: (id: string) => void;
  onCompleteVaccination: (id: string) => void;
  onOpenBookModal: () => void;
  onCancelAppointment: (id: string) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  language,
  appointments,
  vaccinations,
  medicines,
  activities,
  onNavigate,
  onOpenChat,
  onToggleMedicine,
  onCompleteVaccination,
  onOpenBookModal,
  onCancelAppointment,
}) => {
  const t = TRANSLATIONS[language];
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeAppointments = appointments.filter((a) => a.status !== "Cancelled");
  const pendingVaccines = vaccinations.filter((v) => v.status !== "Completed");
  const remainingMeds = medicines.filter((m) => !m.takenToday).length;

  const moduleCards: Array<{
    id: NavSection;
    title: string;
    description: string;
    icon: React.FC<{ className?: string }>;
    meta: string;
    accent?: boolean;
  }> = [
    {
      id: "appointments",
      title: t.modules.phcTitle,
      description: t.modules.phcDesc,
      icon: Building2,
      meta: language === "en" ? `${activeAppointments.length} booked · 8 AP centres` : `${activeAppointments.length} బుక్ అయ్యాయి · 8 కేంద్రాలు`,
    },
    {
      id: "blood_banks",
      title: t.modules.bloodTitle,
      description: t.modules.bloodDesc,
      icon: Droplets,
      meta: language === "en" ? "6 district banks · 24h access" : "6 జిల్లా బ్యాంకులు · 24 గం. సేవ",
      accent: true,
    },
    {
      id: "asha",
      title: t.modules.ashaTitle,
      description: t.modules.ashaDesc,
      icon: Users,
      meta: language === "en" ? "3 active workers · Home visits" : "3 ఆశా కార్యకర్తలు · గృహ సందర్శన",
    },
    {
      id: "vaccinations",
      title: t.modules.vacTitle,
      description: t.modules.vacDesc,
      icon: Syringe,
      meta: language === "en" ? `${pendingVaccines.length} upcoming · UIP schedule` : `${pendingVaccines.length} రాబోయేవి · UIP`,
    },
    {
      id: "vaccinations",
      title: t.modules.medTitle,
      description: t.modules.medDesc,
      icon: Pill,
      meta: language === "en" ? `${remainingMeds} due today · Daily log` : `${remainingMeds} ఈరోజు పెండింగ్`,
    },
    {
      id: "emergency",
      title: t.modules.emgTitle,
      description: t.modules.emgDesc,
      icon: Ambulance,
      meta: language === "en" ? "108 Ambulance · 104 Advice" : "108 అంబులెన్స్ · 104 సలహా",
      accent: true,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero Coordination Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-navy-900 text-white min-h-[270px] flex items-stretch">
        {!heroImgFailed && (
          <img
            src={MEDIA_ASSETS.heroPhc}
            alt="Modern Primary Health Centre in Andhra Pradesh"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/88 to-navy-900/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:p-10 w-full max-w-2xl">
          <div className="space-y-3">
            <p className="text-[13px] font-medium text-slate-200 tracking-wide">
              {t.hero.kicker}
            </p>
            <h1 className="font-display font-bold text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] tracking-tight text-white text-balance">
              {t.hero.heading}
            </h1>
            <p className="text-[15px] sm:text-base text-slate-200 leading-relaxed max-w-xl">
              {t.hero.subheading}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-7">
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-xl bg-crimson-600 hover:bg-crimson-700 active:scale-[0.99] text-white font-semibold text-[15px] transition-all cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Mic className="w-5 h-5 shrink-0" />
              <span>{t.hero.talkCta}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("emergency")}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-medium text-[15px] border border-white/25 transition-colors cursor-pointer whitespace-nowrap backdrop-blur-[2px]"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>{t.hero.emergencyCta}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Six Interactive Healthcare Module Cards */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2
              id="modules-heading"
              className="font-display text-xl font-semibold text-navy-900 tracking-tight"
            >
              {t.modules.sectionTitle}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{t.modules.sectionSub}</p>
          </div>
          <p className="text-xs font-medium text-slate-500">
            {t.brand.tagline}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {moduleCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <button
                key={`${card.id}-${index}`}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-left bg-white border border-slate-200 hover:border-navy-900/30 rounded-xl p-5 transition-all duration-150 cursor-pointer flex flex-col justify-between min-h-[164px] hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        card.accent
                          ? "bg-crimson-50 text-crimson-600 group-hover:bg-crimson-600 group-hover:text-white"
                          : "bg-navy-50 text-navy-900 group-hover:bg-navy-900 group-hover:text-white"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-navy-900 group-hover:translate-x-0.5 transition-all mt-1" />
                  </div>

                  <h3 className="font-display font-semibold text-[16px] text-navy-900 mt-4 leading-snug">
                    {card.title}
                  </h3>
                  <p className="text-[13.5px] text-slate-600 leading-relaxed mt-1.5">
                    {card.description}
                  </p>
                </div>

                <p className="text-xs font-medium text-slate-500 mt-4 pt-3 border-t border-slate-100 tabular-nums">
                  {card.meta}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Two-Column Healthcare Coordination Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Appointments & Vaccinations */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upcoming Appointments */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display font-semibold text-[17px] text-navy-900">
                  {t.dashboard.appointmentsTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.dashboard.appointmentsSub}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenBookModal}
                className="min-h-[38px] px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.common.bookAppointment}
              </button>
            </div>

            {activeAppointments.length === 0 ? (
              <div className="py-10 text-center">
                <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
                <p className="text-sm text-slate-600">{t.dashboard.emptyAppointments}</p>
                <button
                  type="button"
                  onClick={onOpenBookModal}
                  className="mt-4 px-4 py-2 rounded-lg bg-crimson-600 hover:bg-crimson-700 text-white text-sm font-medium cursor-pointer"
                >
                  {t.common.bookAppointment}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {activeAppointments.map((apt) => (
                  <li
                    key={apt.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[15px] text-navy-900 truncate">
                        {apt.facilityName}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 tabular-nums">
                        {apt.doctorName} · {apt.department} · {apt.patientName}
                      </p>
                      <p className="text-xs font-medium text-navy-700 mt-1 tabular-nums flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {apt.date} · {apt.time}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-emerald-700">{apt.status}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCancelAppointment(apt.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-crimson-200 hover:bg-crimson-50 text-slate-600 hover:text-crimson-700 text-xs font-medium transition-colors cursor-pointer"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Vaccination Reminders */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display font-semibold text-[17px] text-navy-900">
                  {t.dashboard.vaccinationsTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.dashboard.vaccinationsSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("vaccinations")}
                className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 cursor-pointer whitespace-nowrap"
              >
                {t.common.viewAll}
              </button>
            </div>

            <ul className="divide-y divide-slate-100">
              {vaccinations.map((vac) => {
                const isDone = vac.status === "Completed";
                return (
                  <li
                    key={vac.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p
                        className={`font-semibold text-[14.5px] ${
                          isDone ? "text-slate-400 line-through" : "text-navy-900"
                        }`}
                      >
                        {language === "te" ? vac.vaccineNameTe : vac.vaccineName}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 tabular-nums">
                        {vac.beneficiary} · {vac.dueDate} ·{" "}
                        <span
                          className={
                            vac.status === "Due Soon"
                              ? "text-amber-700 font-medium"
                              : vac.status === "Completed"
                                ? "text-emerald-700 font-medium"
                                : "text-slate-600"
                          }
                        >
                          {vac.status}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{vac.location}</p>
                    </div>

                    {!isDone ? (
                      <button
                        type="button"
                        onClick={() => onCompleteVaccination(vac.id)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-navy-900 hover:text-emerald-800 text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {t.common.markDone}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        {t.common.completed}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Right Column: Medicine Reminders & Recent Activities */}
        <div className="lg:col-span-5 space-y-6">
          {/* Medicine Reminders */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display font-semibold text-[17px] text-navy-900">
                  {t.dashboard.medicinesTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.dashboard.medicinesSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("vaccinations")}
                className="text-xs font-semibold text-crimson-600 hover:text-crimson-700 cursor-pointer whitespace-nowrap"
              >
                {t.common.viewAll}
              </button>
            </div>

            <ul className="divide-y divide-slate-100">
              {medicines.map((med) => (
                <li
                  key={med.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p
                      className={`font-semibold text-[14.5px] truncate ${
                        med.takenToday ? "text-slate-400 line-through" : "text-navy-900"
                      }`}
                    >
                      {med.name}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      {med.dosage} · {med.timeLabel}
                    </p>
                    <p
                      className={`text-xs mt-0.5 tabular-nums ${
                        med.remainingDays <= 7 ? "text-crimson-600 font-medium" : "text-slate-500"
                      }`}
                    >
                      {med.remainingDays <= 7
                        ? language === "te"
                          ? `${med.remainingDays} రోజులు మాత్రమే మిగిలి ఉన్నాయి`
                          : `Refill soon · ${med.remainingDays} days left`
                        : `${med.remainingDays} days supply`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleMedicine(med.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 ${
                      med.takenToday
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                        : "bg-navy-50 text-navy-900 border border-slate-200 hover:bg-navy-900 hover:text-white"
                    }`}
                  >
                    {med.takenToday && <Check className="w-3.5 h-3.5" />}
                    <span>{med.takenToday ? t.common.taken : t.common.markTaken}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Recent Activities */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display font-semibold text-[17px] text-navy-900">
                  {t.dashboard.activitiesTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.dashboard.activitiesSub}
                </p>
              </div>
              <Activity className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <ul className="divide-y divide-slate-100">
              {activities.slice(0, 5).map((item) => (
                <li key={item.id} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[13.5px] font-medium text-navy-900 leading-snug">
                      {language === "te" ? item.titleTe : item.title}
                    </p>
                    <span className="text-[11.5px] text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">{item.meta}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
