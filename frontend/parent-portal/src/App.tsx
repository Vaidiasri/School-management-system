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
  const [child, setChild] = useState("Aarav (Grade 6-A)");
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
        portalTitle="Parent Portal"
        schoolCode={schoolCode}
        onSchoolCodeChange={setSchoolCode}
        defaultEmail={`parent@${schoolCode.toLowerCase()}.school.in`}
        primaryHex={theme.primaryHex}
        onSubmit={handleLogin}
        onSkipDemo={() => setAuthMode("preview")}
      />
    );
  }

  const dict = getDictionary(locale);

  const navItems = [
    { id: "dashboard", label: dict.dashboard, icon: "👨‍👩‍👧" },
    { id: "fees", label: dict.fees, icon: "💳", badge: "Due" },
    { id: "attendance", label: dict.attendance, icon: "📅" },
    { id: "exams", label: dict.exams, icon: "📄" },
    { id: "transport", label: dict.transport, icon: "🚌" },
    { id: "library", label: dict.library, icon: "📖" },
    { id: "events", label: dict.events, icon: "🎉" },
    { id: "notices", label: dict.notices, icon: "📢" },
    { id: "tc", label: dict.exitTc, icon: "📜" },
  ];

  return (
    <PortalShell
      portalTitle={`Parent Hub — ${child}`}
      portalBadge="PARENT PORTAL · :3003"
      theme={theme}
      locale={locale}
      onLocaleChange={setLocale}
      schoolCode={schoolCode}
      onSchoolCodeChange={setSchoolCode}
      apiOnline={apiOnline}
      navItems={navItems}
      activeNavId={activeNav}
      onSelectNav={setActiveNav}
      userName={authUser?.fullName ?? "Sneha Deshmukh"}
      userRole={authUser?.role ?? "Preview · Guardian"}
      onLogout={handleLogout}
      logoutLabel={authMode === "authenticated" ? "Sign Out" : "Sign In"}
    >
      <div className="sms-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <strong>Sibling Switcher</strong>
          <div className="sms-card-sub">Switch between enrolled children linked to your account</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["Aarav (Grade 6-A)", "Ananya (Nursery-B)"].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setChild(name)}
              className={`sms-btn ${child === name ? "" : "sms-btn-outline"}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="sms-grid-4">
        <StatCard label="Attendance (YTD)" value="95.2%" hint="1 day absent this month" accent="#15803d" />
        <StatCard label="Q4 Fee Balance" value="₹ 14,500" hint="Due 10 Jan 2027" accent="#b45309" />
        <StatCard label="Report Card PDF" value="Ready" hint="Served via CloudFront CDN" accent={theme.primaryHex} />
        <StatCard label="Bus Route" value="R-07" hint="Pickup 07:32 AM · Stop #4" />
      </div>

      <div className="sms-grid-2">
        <SectionCard title="Fee Invoices & Receipts" subtitle="Online PG payments with instant PDF receipts">
          <div className="sms-table-wrap">
            <table className="sms-table">
              <thead><tr><th>Term</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
              <tbody>
                <tr><td>Term 3 Tuition</td><td>₹ 14,500</td><td><StatusBadge label="PAID" tone="success" /></td><td>RCP/26-27/01422</td></tr>
                <tr><td>Q4 Tuition + Bus</td><td>₹ 14,500</td><td><StatusBadge label="DUE" tone="warning" /></td><td>—</td></tr>
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Recent School Circulars" subtitle="Read receipts synced with class teacher">
          <div className="sms-list">
            <div className="sms-list-row">
              <div><strong>Annual Sports Day Consent</strong><div className="sms-card-sub">Event Date: 18 Jan 2027</div></div>
              <StatusBadge label="Action" tone="warning" />
            </div>
            <div className="sms-list-row">
              <div><strong>Winter Uniform Advisory</strong><div className="sms-card-sub">Effective immediately</div></div>
              <StatusBadge label="Read" tone="success" />
            </div>
          </div>
        </SectionCard>
      </div>
    </PortalShell>
  );
}
