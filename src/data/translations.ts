import { AppLanguage } from "../types/healthcare";

export const TRANSLATIONS: Record<
  AppLanguage,
  {
    nav: {
      dashboard: string;
      live_voice: string;
      chatbot: string;
      appointments: string;
      blood_banks: string;
      asha: string;
      vaccinations: string;
      documents: string;
      agent_centre: string;
      emergency: string;
    };
    brand: {
      tagline: string;
      regionNote: string;
    };
    hero: {
      kicker: string;
      heading: string;
      subheading: string;
      talkCta: string;
      emergencyCta: string;
    };
    common: {
      notifications: string;
      markAllRead: string;
      noNotifications: string;
      viewAll: string;
      bookAppointment: string;
      cancel: string;
      save: string;
      close: string;
      search: string;
      district: string;
      allDistricts: string;
      markTaken: string;
      taken: string;
      markDone: string;
      completed: string;
      callNow: string;
      requestSent: string;
    };
    modules: {
      sectionTitle: string;
      sectionSub: string;
      phcTitle: string;
      phcDesc: string;
      bloodTitle: string;
      bloodDesc: string;
      ashaTitle: string;
      ashaDesc: string;
      vacTitle: string;
      vacDesc: string;
      medTitle: string;
      medDesc: string;
      emgTitle: string;
      emgDesc: string;
    };
    dashboard: {
      appointmentsTitle: string;
      appointmentsSub: string;
      vaccinationsTitle: string;
      vaccinationsSub: string;
      medicinesTitle: string;
      medicinesSub: string;
      activitiesTitle: string;
      activitiesSub: string;
      emptyAppointments: string;
      roleLabel: string;
    };
    roles: {
      citizen: string;
      asha: string;
      coordinator: string;
    };
  }
> = {
  en: {
    nav: {
      dashboard: "Overview",
      live_voice: "Live Voice AI",
      chatbot: "Text & Voice Chat",
      appointments: "PHCs & Visits",
      blood_banks: "Blood Banks",
      asha: "ASHA & Maternal",
      vaccinations: "Vaccines & Meds",
      documents: "Prescription OCR",
      agent_centre: "Agent Activity",
      emergency: "Emergency 108",
    },
    brand: {
      tagline: "One Voice. One Healthcare Journey.",
      regionNote: "Andhra Pradesh Rural Health Network",
    },
    hero: {
      kicker: "Andhra Pradesh · Telugu, English & Tenglish",
      heading: "Your Healthcare, Connected.",
      subheading:
        "Reach Primary Health Centres, blood banks, ASHA workers, reminders, and emergency guidance through one simple voice assistant.",
      talkCta: "Talk to RED PULSE AI",
      emergencyCta: "Emergency 108",
    },
    common: {
      notifications: "Notifications",
      markAllRead: "Mark all read",
      noNotifications: "You are all caught up.",
      viewAll: "View all",
      bookAppointment: "Book Visit",
      cancel: "Cancel",
      save: "Save",
      close: "Close",
      search: "Search",
      district: "District",
      allDistricts: "All Districts",
      markTaken: "Mark taken",
      taken: "Taken today",
      markDone: "Mark done",
      completed: "Completed",
      callNow: "Call",
      requestSent: "Request logged",
    },
    modules: {
      sectionTitle: "Healthcare services",
      sectionSub: "Select any service to coordinate care for your family or village.",
      phcTitle: "PHCs & Hospitals",
      phcDesc: "Doctor timings, nearby clinics, and quick appointment booking.",
      bloodTitle: "Blood Banks",
      bloodDesc: "Check blood group availability across AP districts and request units.",
      ashaTitle: "ASHA Worker Connect",
      ashaDesc: "Schedule home visits, maternal checkups, and child health follow-up.",
      vacTitle: "Vaccination Reminders",
      vacDesc: "Track child and adult UIP immunization dates and PHC outreach camps.",
      medTitle: "Medicine Reminders",
      medDesc: "Daily dosage tracking, refill alerts, and prescription list.",
      emgTitle: "Emergency Assistance",
      emgDesc: "Direct 108 ambulance access, 104 health helpline, and first-aid steps.",
    },
    dashboard: {
      appointmentsTitle: "Upcoming appointments",
      appointmentsSub: "Confirmed PHC and hospital visits",
      vaccinationsTitle: "Vaccination reminders",
      vaccinationsSub: "Immunization schedule (UIP)",
      medicinesTitle: "Medicine reminders",
      medicinesSub: "Daily schedule & refill alerts",
      activitiesTitle: "Recent activities",
      activitiesSub: "Latest care updates and logs",
      emptyAppointments: "No upcoming visits yet. Book a PHC slot to get started.",
      roleLabel: "View as",
    },
    roles: {
      citizen: "Citizen / Patient",
      asha: "ASHA Worker",
      coordinator: "PHC Coordinator",
    },
  },
  te: {
    nav: {
      dashboard: "ప్రధాన పేజీ",
      live_voice: "లైవ్ వాయిస్ AI",
      chatbot: "టెక్స్ట్ & వాయిస్ చాట్",
      appointments: "PHC & దర్శనాలు",
      blood_banks: "బ్లడ్ బ్యాంకులు",
      asha: "ఆశా & మాతృ సంరక్షణ",
      vaccinations: "టీకాలు & మందులు",
      documents: "ప్రిస్క్రిప్షన్ OCR",
      agent_centre: "ఏజెంట్ యాక్టివిటీ",
      emergency: "అత్యవసర 108",
    },
    brand: {
      tagline: "ఒక స్వరం. ఒక ఆరోగ్య ప్రయాణం.",
      regionNote: "ఆంధ్రప్రదేశ్ గ్రామీణ ఆరోగ్య నెట్‌వర్క్",
    },
    hero: {
      kicker: "ఆంధ్రప్రదేశ్ · తెలుగు, English & Tenglish",
      heading: "మీ ఆరోగ్య సేవ, ఒకే వేదికపై.",
      subheading:
        "ప్రాథమిక ఆరోగ్య కేంద్రాలు, బ్లడ్ బ్యాంకులు, ఆశా కార్యకర్తలు, రిమైండర్లు మరియు అత్యవసర సహాయాన్ని ఒకే వాయిస్ అసిస్టెంట్ ద్వారా పొందండి.",
      talkCta: "RED PULSE AI తో మాట్లాడండి",
      emergencyCta: "అత్యవసర 108",
    },
    common: {
      notifications: "నోటిఫికేషన్లు",
      markAllRead: "అన్నీ చదివినట్లు గుర్తించు",
      noNotifications: "కొత్త నోటిఫికేషన్లు లేవు.",
      viewAll: "అన్నీ చూడండి",
      bookAppointment: "దర్శనం బుక్ చేయండి",
      cancel: "రద్దు చేయి",
      save: "సేవ్ చేయి",
      close: "మూసివేయి",
      search: "వెతకండి",
      district: "జిల్లా",
      allDistricts: "అన్ని జిల్లాలు",
      markTaken: "వేసుకున్నాను",
      taken: "ఈరోజు తీసుకున్నారు",
      markDone: "పూర్తయింది",
      completed: "పూర్తయింది",
      callNow: "కాల్ చేయి",
      requestSent: "అభ్యర్థన నమోదైంది",
    },
    modules: {
      sectionTitle: "ఆరోగ్య సేవలు",
      sectionSub: "మీ కుటుంబం లేదా గ్రామం కోసం ఏ సేవనైనా ఎంచుకోండి.",
      phcTitle: "PHCలు & ఆసుపత్రులు",
      phcDesc: "డాక్టర్ సమయాలు, దగ్గరలోని క్లినిక్‌లు మరియు సులభమైన బుకింగ్.",
      bloodTitle: "బ్లడ్ బ్యాంకులు",
      bloodDesc: "ఆంధ్రప్రదేశ్ జిల్లాల్లో రక్త నిల్వలు తనిఖీ చేసి అభ్యర్థించండి.",
      ashaTitle: "ఆశా కార్యకర్త కనెక్ట్",
      ashaDesc: "గృహ సందర్శనలు, గర్భిణీ పరీక్షలు మరియు శిశు ఆరోగ్య సేవలు.",
      vacTitle: "టీకాల రిమైండర్లు",
      vacDesc: "పిల్లలు మరియు పెద్దల టీకాల తేదీలు & అంగన్‌వాడీ శిబిరాలు.",
      medTitle: "మందుల రిమైండర్లు",
      medDesc: "రోజువారీ మందుల సమయాలు మరియు రీఫిల్ హెచ్చరికలు.",
      emgTitle: "అత్యవసర సహాయం",
      emgDesc: "108 అంబులెన్స్, 104 ఆరోగ్య హెల్ప్‌లైన్ మరియు ప్రథమ చికిత్స.",
    },
    dashboard: {
      appointmentsTitle: "రాబోయే అపాయింట్‌మెంట్లు",
      appointmentsSub: "నిర్ధారణ అయిన PHC మరియు ఆసుపత్రి దర్శనాలు",
      vaccinationsTitle: "టీకాల రిమైండర్లు",
      vaccinationsSub: "టీకాల షెడ్యూల్ (UIP)",
      medicinesTitle: "మందుల రిమైండర్లు",
      medicinesSub: "రోజువారీ షెడ్యూల్ & రీఫిల్ హెచ్చరికలు",
      activitiesTitle: "ఇటీవలి కార్యకలాపాలు",
      activitiesSub: "తాజా ఆరోగ్య అప్‌డేట్లు మరియు లాగ్స్",
      emptyAppointments: "ప్రస్తుతం అపాయింట్‌మెంట్లు లేవు. PHC స్లాట్ బుక్ చేయండి.",
      roleLabel: "పాత్ర ఎంపిక",
    },
    roles: {
      citizen: "పౌరుడు / రోగి",
      asha: "ఆశా కార్యకర్త",
      coordinator: "PHC కోఆర్డినేటర్",
    },
  },
};
