import React, { useEffect, useMemo, useState } from "react";
import type { AuthUser, SchoolTheme } from "@sms/contracts";
import { createSmsClient } from "@sms/api-client";
import { getDictionary, type LocaleCode } from "@sms/i18n";
import { LoginPanel, PortalShell, SectionCard, StatCard, StatusBadge } from "@sms/ui";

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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"checking" | "login" | "authenticated" | "preview">("checking");

  const client = useMemo(
    () =>
      createSmsClient({
        baseUrl: import.meta.env.VITE_API_URL ?? "http://localhost:4000",
        onSessionExpired: () => {
          setAuthUser(null);
          setAuthMode("login");
        },
      }),
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const ok = await client.refresh();
        if (ok) {
          const meRes = await client.me();
          if (!active) return;
          if (meRes.data) {
            setAuthUser(meRes.data.user);
            setSchoolCode(meRes.data.schoolCode);
            setAuthMode("authenticated");
            return;
          }
        }
      } catch {
        // Fall through to LoginPanel
      }
      if (active) setAuthMode("login");
    })();
    return () => {
      active = false;
    };
  }, [client]);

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

  async function handleLogin(creds: { schoolCode: string; email: string; password: string }) {
    const res = await client.login(creds);
    if (res.data) {
      setAuthUser(res.data.user);
      setSchoolCode(res.data.schoolCode);
      setAuthMode("authenticated");
      setApiOnline(true);
    }
  }

  async function handleLogout() {
    if (authMode === "authenticated") {
      try {
        await client.logout();
      } catch {
        // Ignore network errors while clearing client session
      }
    }
    setAuthUser(null);
    setAuthMode("login");
  }

  if (authMode === "checking") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 14 }}>
        Checking secure session...
      </div>
    );
  }

  if (authMode === "login") {
    return (
      <LoginPanel
        portalTitle="Student Portal"
        schoolCode={schoolCode}
        onSchoolCodeChange={setSchoolCode}
        defaultEmail={`student@${schoolCode.toLowerCase()}.school.in`}
        primaryHex={theme.primaryHex}
        onSubmit={handleLogin}
        onSkipDemo={() => setAuthMode("preview")}
      />
    );
  }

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
      userName={authUser?.fullName ?? "Aarav Deshmukh"}
      userRole={authUser?.role ?? "Preview · Student"}
      onLogout={handleLogout}
      logoutLabel={authMode === "authenticated" ? "Sign Out" : "Sign In"}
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
