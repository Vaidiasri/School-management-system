import React, { useEffect, useMemo, useState } from "react";
import type { SchoolTheme } from "@sms/contracts";
import { createSmsClient } from "@sms/api-client";
import { getDictionary, type LocaleCode } from "@sms/i18n";
import { PortalShell, SectionCard, StatCard, StatusBadge } from "@sms/ui";

const FALLBACK_THEMES: Record<string, SchoolTheme> = {
  ALPHA01: {
    schoolCode: "ALPHA01",
    schoolName: "Green Valley Public School",
    franchiseName: "Apex Education Franchise",
    board: "CBSE",
    primaryHex: "#1D4ED8",
    accentHex: "#0F766E",
    supportedLocales: ["en", "hi", "mr"],
  },
  BETA02: {
    schoolCode: "BETA02",
    schoolName: "Horizon International Academy",
    franchiseName: "Apex Education Franchise",
    board: "ICSE",
    primaryHex: "#7C3AED",
    accentHex: "#DB2777",
    supportedLocales: ["en", "hi", "mr"],
  },
};

export default function App() {
  const [schoolCode, setSchoolCode] = useState("ALPHA01");
  const [locale, setLocale] = useState<LocaleCode>("en");
  const [activeNav, setActiveNav] = useState("dashboard");
  const [theme, setTheme] = useState<SchoolTheme>(FALLBACK_THEMES.ALPHA01);
  const [apiOnline, setApiOnline] = useState(false);

  const client = useMemo(
    () => createSmsClient({ baseUrl: import.meta.env.VITE_API_URL ?? "http://localhost:4000" }),
    []
  );

  useEffect(() => {
    setTheme(FALLBACK_THEMES[schoolCode] ?? FALLBACK_THEMES.ALPHA01);
    client
      .getPublicSchoolTheme(schoolCode)
      .then((res) => {
        if (res.data) {
          setTheme(res.data);
          setApiOnline(true);
        }
      })
      .catch(() => setApiOnline(false));
  }, [client, schoolCode]);

  const dict = getDictionary(locale);

  const navItems = [
    { id: "dashboard", label: dict.dashboard, icon: "🎓" },
    { id: "timetable", label: dict.academics, icon: "🗓️" },
    { id: "homework", label: "Homework", icon: "📝", badge: "2" },
    { id: "exams", label: dict.exams, icon: "🏆" },
    { id: "library", label: dict.library, icon: "📖" },
    { id: "events", label: dict.events, icon: "🎉" },
    { id: "certificates", label: "Certificates", icon: "📜" },
    { id: "notices", label: dict.notices, icon: "📢" },
  ];

  return (
    <PortalShell
      portalTitle="Student Learning Desk"
      portalBadge="STUDENT PORTAL · :3004"
      theme={theme}
      locale={locale}
      onLocaleChange={setLocale}
      schoolCode={schoolCode}
      onSchoolCodeChange={setSchoolCode}
      apiOnline={apiOnline}
      navItems={navItems}
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      userName="Aarav Deshmukh"
      userRole="Grade 9-A · Blue House"
    >
      <div className="sms-grid-4">
        <StatCard label="Attendance" value="95.2%" hint="Keep above 75% board norm" accent="#15803d" />
        <StatCard label="Pending Homework" value="2" hint="Next due: Tomorrow 08:00 AM" accent="#b45309" />
        <StatCard label="House Points" value="140" hint="Blue House · #1 Rank" accent={theme.primaryHex} />
        <StatCard label="Library Books" value="1" hint="Due back 08 Jan 2027" />
      </div>

      <div className="sms-grid-2">
        <SectionCard title="Upcoming Homework & Assignments" subtitle="Published by class teachers">
          <div className="sms-list">
            <div className="sms-list-row">
              <div><strong>Mathematics — Algebra Worksheet #4</strong><div className="sms-card-sub">Due: 31 Dec 2026</div></div>
              <StatusBadge label="Pending" tone="warning" />
            </div>
            <div className="sms-list-row">
              <div><strong>Science — Optics Lab Notes</strong><div className="sms-card-sub">Due: 03 Jan 2027</div></div>
              <StatusBadge label="Pending" tone="info" />
            </div>
            <div className="sms-list-row">
              <div><strong>English — Essay Draft</strong><div className="sms-card-sub">Graded: 18 / 20</div></div>
              <StatusBadge label="Submitted" tone="success" />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Achievements & Certificates" subtitle="Auto-generated PDFs from Events & Clubs">
          <div className="sms-list">
            <div className="sms-list-row">
              <div><strong>Inter-House Science Quiz — 1st Prize</strong><div className="sms-card-sub">CERT/26-27/00412</div></div>
              <StatusBadge label="PDF Ready" tone="success" />
            </div>
            <div className="sms-list-row">
              <div><strong>Half-Yearly Report Card</strong><div className="sms-card-sub">91.4% · Grade A1</div></div>
              <StatusBadge label="Published" tone="info" />
            </div>
          </div>
        </SectionCard>
      </div>
    </PortalShell>
  );
}
