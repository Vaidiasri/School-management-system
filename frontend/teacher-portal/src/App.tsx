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
        portalTitle="Teacher Portal"
        schoolCode={schoolCode}
        onSchoolCodeChange={setSchoolCode}
        defaultEmail={`teacher@${schoolCode.toLowerCase()}.school.in`}
        primaryHex={theme.primaryHex}
        onSubmit={handleLogin}
        onSkipDemo={() => setAuthMode("preview")}
      />
    );
  }

  const dict = getDictionary(locale);

  const navItems = [
    { id: "dashboard", label: dict.dashboard, icon: "🏠" },
    { id: "attendance", label: dict.attendance, icon: "✅", badge: "8 AM" },
    { id: "timetable", label: dict.academics, icon: "🗓️" },
    { id: "homework", label: "Homework & Plans", icon: "📝" },
    { id: "exams", label: dict.exams, icon: "📊" },
    { id: "events", label: dict.events, icon: "🏅" },
    { id: "payslips", label: "Leaves & Payslips", icon: "💼" },
    { id: "notices", label: dict.notices, icon: "📢" },
  ];

  return (
    <PortalShell
      portalTitle="Teacher Classroom Workspace"
      portalBadge="TEACHER PORTAL · :3002"
      theme={theme}
      locale={locale}
      onLocaleChange={setLocale}
      schoolCode={schoolCode}
      onSchoolCodeChange={setSchoolCode}
      apiOnline={apiOnline}
      navItems={navItems}
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      userName={authUser?.fullName ?? "Priya Mehta"}
      userRole={authUser?.role ?? "Preview · Teacher"}
      onLogout={handleLogout}
      logoutLabel={authMode === "authenticated" ? "Sign Out" : "Sign In"}
    >
      <div className="sms-grid-4">
        <StatCard label="Periods Today" value="6" hint="1 substitution slot assigned" accent={theme.primaryHex} />
        <StatCard label="Attendance Pending" value="1" hint="Grade 9-A marked · 10-B due" accent="#b45309" />
        <StatCard label="Homework Submissions" value="34 / 38" hint="Algebra Worksheet #4" accent="#15803d" />
        <StatCard label="Exam Marks Window" value="Open" hint="Unit Test 2 locks 05 Jan" />
      </div>

      <div className="sms-grid-2">
        <SectionCard title="Today's Class Timetable" subtitle="Conflict-checked schedule with substitutions">
          <div className="sms-list">
            <div className="sms-list-row">
              <div><strong>08:15 – 09:00 · Grade 9-A</strong><div className="sms-card-sub">Mathematics · Room 204</div></div>
              <StatusBadge label="Attendance Marked" tone="success" />
            </div>
            <div className="sms-list-row">
              <div><strong>09:05 – 09:50 · Grade 10-B</strong><div className="sms-card-sub">Trigonometry · Room 302</div></div>
              <StatusBadge label="Upcoming" tone="info" />
            </div>
            <div className="sms-list-row">
              <div><strong>11:20 – 12:05 · Grade 8-C</strong><div className="sms-card-sub">Substitution (Mr. Rao on leave)</div></div>
              <StatusBadge label="Substitution" tone="warning" />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Quick Attendance Snapshot" subtitle="Grade 9-A · Batched upsert API ready">
          <div className="sms-table-wrap">
            <table className="sms-table">
              <thead><tr><th>Roll</th><th>Student</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>01</td><td>Aarav Kulkarni</td><td><StatusBadge label="PRESENT" tone="success" /></td></tr>
                <tr><td>02</td><td>Diya Patel</td><td><StatusBadge label="PRESENT" tone="success" /></td></tr>
                <tr><td>03</td><td>Ishaan Verma</td><td><StatusBadge label="ABSENT" tone="danger" /></td></tr>
                <tr><td>04</td><td>Neha Iyer</td><td><StatusBadge label="LATE" tone="warning" /></td></tr>
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </PortalShell>
  );
}
