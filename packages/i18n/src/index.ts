export type LocaleCode = "en" | "hi" | "mr";

export interface Dictionary {
  appTagline: string;
  dashboard: string;
  admissions: string;
  students: string;
  academics: string;
  attendance: string;
  exams: string;
  fees: string;
  hrPayroll: string;
  library: string;
  transport: string;
  events: string;
  exitTc: string;
  notices: string;
  reports: string;
  schoolCodeLabel: string;
  onlineStatus: string;
  demoMode: string;
  welcomeBack: string;
  submitInquiry: string;
}

export const dictionaries: Record<LocaleCode, Dictionary> = {
  en: {
    appTagline: "Unified K–12 School Lifecycle Platform",
    dashboard: "Dashboard",
    admissions: "Admissions",
    students: "Students (SIS)",
    academics: "Academics & Timetable",
    attendance: "Attendance",
    exams: "Exams & Report Cards",
    fees: "Fees & Finance",
    hrPayroll: "HR & Payroll",
    library: "Library",
    transport: "Transport",
    events: "Events & Activities",
    exitTc: "No-Dues & TC",
    notices: "Circulars & Notices",
    reports: "Reports & Audit",
    schoolCodeLabel: "School Code",
    onlineStatus: "API Connected",
    demoMode: "Preview Data (API Offline)",
    welcomeBack: "Welcome back",
    submitInquiry: "Submit Admission Inquiry",
  },
  hi: {
    appTagline: "एकीकृत K–12 विद्यालय जीवनचक्र मंच",
    dashboard: "डैशबोर्ड",
    admissions: "प्रवेश (एडमिशन)",
    students: "विद्यार्थी (SIS)",
    academics: "शिक्षा एवं समय-सारिणी",
    attendance: "उपस्थिति",
    exams: "परीक्षा एवं रिपोर्ट कार्ड",
    fees: "शुल्क एवं वित्त",
    hrPayroll: "मानव संसाधन एवं वेतन",
    library: "पुस्तकालय",
    transport: "परिवहन",
    events: "कार्यक्रम एवं गतिविधियाँ",
    exitTc: "अनापत्ति एवं टी.सी.",
    notices: "परिपत्र एवं सूचनाएँ",
    reports: "रिपोर्ट एवं ऑडिट",
    schoolCodeLabel: "विद्यालय कोड",
    onlineStatus: "API कनेक्टेड",
    demoMode: "प्रीव्यू डेटा (API ऑफ़लाइन)",
    welcomeBack: "पुनः स्वागत है",
    submitInquiry: "प्रवेश पूछताछ जमा करें",
  },
  mr: {
    appTagline: "एकात्मिक K–12 शाळा जीवनचक्र व्यासपीठ",
    dashboard: "डॅशबोर्ड",
    admissions: "प्रवेश",
    students: "विद्यार्थी (SIS)",
    academics: "अभ्यासक्रम व वेळापत्रक",
    attendance: "उपस्थिती",
    exams: "परीक्षा व प्रगतीपत्रक",
    fees: "शुल्क व वित्त",
    hrPayroll: "मानव संसाधन व वेतन",
    library: "ग्रंथालय",
    transport: "वाहतूक",
    events: "कार्यक्रम व उपक्रम",
    exitTc: "ना-हरकत व टी.सी.",
    notices: "परिपत्रके व सूचना",
    reports: "अहवाल व ऑडिट",
    schoolCodeLabel: "शाळा कोड",
    onlineStatus: "API जोडलेले",
    demoMode: "प्रिव्ह्यू डेटा (API ऑफलाइन)",
    welcomeBack: "पुन्हा स्वागत आहे",
    submitInquiry: "प्रवेश चौकशी सादर करा",
  },
};

export function getDictionary(locale: LocaleCode): Dictionary {
  return dictionaries[locale] ?? dictionaries.en;
}
