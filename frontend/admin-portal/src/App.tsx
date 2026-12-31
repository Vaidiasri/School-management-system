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

  // Silent refresh check on initial mount (restores session via HttpOnly cookie)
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
    let active = true;
    setTheme(FALLBACK_THEMES[schoolCode] ?? FALLBACK_THEMES.ALPHA01);
    client
      .getPublicSchoolTheme(schoolCode)
      .then((res) => {
        if (!active || !res.data) return;
        setTheme(res.data);
        setApiOnline(true);
      })
      .catch(() => {
        if (active) setApiOnline(false);
      });
    return () => {
      active = false;
    };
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
        portalTitle="Admin & Franchise HQ Portal"
        schoolCode={schoolCode}
        onSchoolCodeChange={setSchoolCode}
        defaultEmail={`admin@${schoolCode.toLowerCase()}.school.in`}
        primaryHex={theme.primaryHex}
        onSubmit={handleLogin}
        onSkipDemo={() => setAuthMode("preview")}
      />
    );
  }

  const dict = getDictionary(locale);
  const isBeta = schoolCode === "BETA02";

  const navItems = [
    { id: "dashboard", label: dict.dashboard, icon: "📊" },
    { id: "admissions", label: dict.admissions, icon: "📝", badge: "18" },
    { id: "students", label: dict.students, icon: "🎓" },
    { id: "academics", label: dict.academics, icon: "📚" },
    { id: "attendance", label: dict.attendance, icon: "✅" },
    { id: "exams", label: dict.exams, icon: "🏆" },
    { id: "fees", label: dict.fees, icon: "💳" },
    { id: "hr", label: dict.hrPayroll, icon: "👥" },
    { id: "library", label: dict.library, icon: "📖" },
    { id: "transport", label: dict.transport, icon: "🚌" },
    { id: "events", label: dict.events, icon: "🎉" },
    { id: "tc", label: dict.exitTc, icon: "📜", badge: "7" },
    { id: "reports", label: dict.reports, icon: "📈" },
  ];

  return (
    <PortalShell
      portalTitle={`${dict.dashboard} — Admin & Franchise HQ`}
      portalBadge="ADMIN PORTAL · :3001"
      theme={theme}
      locale={locale}
      onLocaleChange={setLocale}
      schoolCode={schoolCode}
      onSchoolCodeChange={setSchoolCode}
      apiOnline={apiOnline}
      navItems={navItems}
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      userName={authUser?.fullName ?? "Rajesh Kulkarni"}
      userRole={authUser?.role ?? "Preview · Franchise HQ"}
      onLogout={handleLogout}
      logoutLabel={authMode === "authenticated" ? "Sign Out" : "Sign In"}
    >
      <div className="sms-grid-4">
        <StatCard
          label="Active Students"
          value={isBeta ? "1,840" : "2,145"}
          hint={`Isolated DB: ${isBeta ? "sms_school_beta" : "sms_school_alpha"}`}
          accent={theme.primaryHex}
        />
        <StatCard
          label="Attendance Today"
          value={isBeta ? "96.4%" : "94.8%"}
          hint="8:00 AM batch sync complete"
          accent="#15803d"
        />
        <StatCard
          label="Fees Collected (Dec)"
          value={isBeta ? "₹ 42.6L" : "₹ 38.2L"}
          hint="Razorpay + Counter reconciled"
        />
        <StatCard
          label="Pending No-Dues / TC"
          value={isBeta ? "4" : "7"}
          hint="Multi-department clearances active"
          accent="#b45309"
        />
      </div>

      <div className="sms-grid-2">
        <SectionCard
          title="Franchise DB-per-School Registry"
          subtitle="Rolled-up HQ visibility across isolated school databases"
        >
          <div className="sms-table-wrap">
            <table className="sms-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>School</th>
                  <th>Board</th>
                  <th>DB Tier</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>ALPHA01</strong></td>
                  <td>Green Valley Public School</td>
                  <td>CBSE</td>
                  <td>LOGICAL_SHARED</td>
                  <td><StatusBadge label="ACTIVE" tone="success" /></td>
                </tr>
                <tr>
                  <td><strong>BETA02</strong></td>
                  <td>Horizon International Academy</td>
                  <td>ICSE</td>
                  <td>ENTERPRISE_DEDICATED</td>
                  <td><StatusBadge label="ACTIVE" tone="success" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Exit Lifecycle & No-Dues Queue"
          subtitle="Fees, Library, Transport, Lab & Principal clearance before TC"
        >
          <div className="sms-list">
            <div className="sms-list-row">
              <div>
                <strong>Kabir Verma · Grade 10-A</strong>
                <div className="sms-card-sub">Inter-Branch Transfer → BETA02</div>
              </div>
              <StatusBadge label="4/5 Cleared" tone="info" />
            </div>
            <div className="sms-list-row">
              <div>
                <strong>Meera Nair · Grade 12-Sci</strong>
                <div className="sms-card-sub">Schooling Completion TC</div>
              </div>
              <StatusBadge label="Ready to Issue" tone="success" />
            </div>
            <div className="sms-list-row">
              <div>
                <strong>Riya Sharma · Grade 7-B</strong>
                <div className="sms-card-sub">Pending Library Fine (₹ 120)</div>
              </div>
              <StatusBadge label="Fees Hold" tone="warning" />
            </div>
          </div>
        </SectionCard>
      </div>
    </PortalShell>
  );
}
