import React from "react";
import type { SchoolTheme } from "@sms/contracts";
import { getDictionary, type LocaleCode } from "@sms/i18n";

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  badge?: string;
}

export interface PortalShellProps {
  portalTitle: string;
  portalBadge: string;
  theme: SchoolTheme;
  locale: LocaleCode;
  onLocaleChange: (locale: LocaleCode) => void;
  schoolCode: string;
  onSchoolCodeChange: (code: string) => void;
  apiOnline: boolean;
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  userName: string;
  userRole: string;
  onLogout?: () => void;
  logoutLabel?: string;
  children: React.ReactNode;
}

export function PortalShell({
  portalTitle,
  portalBadge,
  theme,
  locale,
  onLocaleChange,
  schoolCode,
  onSchoolCodeChange,
  apiOnline,
  navItems,
  activeNavId,
  onSelectNav,
  userName,
  userRole,
  onLogout,
  logoutLabel = "Sign Out",
  children,
}: PortalShellProps) {
  const dict = getDictionary(locale);

  return (
    <div
      style={
        {
          "--brand-primary": theme.primaryHex,
          "--brand-accent": theme.accentHex,
        } as React.CSSProperties
      }
      className="sms-root"
    >
      <aside className="sms-sidebar">
        <div className="sms-brand">
          <div
            className="sms-brand-mark"
            style={{ background: "var(--brand-primary)" }}
          >
            {theme.schoolName.slice(0, 2).toUpperCase()}
          </div>
          <div className="sms-brand-text">
            <div className="sms-brand-name">{theme.schoolName}</div>
            <div className="sms-brand-sub">{theme.franchiseName}</div>
          </div>
        </div>

        <div className="sms-portal-pill">
          <span>{portalBadge}</span>
          <span className="sms-board-tag">{theme.board}</span>
        </div>

        <nav className="sms-nav">
          {navItems.map((item) => {
            const active = item.id === activeNavId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                className={`sms-nav-item ${active ? "is-active" : ""}`}
                style={
                  active
                    ? {
                        background: "var(--brand-primary)",
                        color: "#ffffff",
                      }
                    : undefined
                }
              >
                <span className="sms-nav-icon">{item.icon}</span>
                <span className="sms-nav-label">{item.label}</span>
                {item.badge ? (
                  <span className="sms-nav-badge">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="sms-sidebar-footer">
          <div className="sms-user-avatar" style={{ background: "var(--brand-accent)" }}>
            {userName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="sms-user-name">{userName}</div>
            <div className="sms-user-role">{userRole}</div>
          </div>
        </div>
      </aside>

      <div className="sms-main">
        <header className="sms-topbar">
          <div>
            <h1 className="sms-page-title">{portalTitle}</h1>
            <p className="sms-page-sub">{dict.appTagline}</p>
          </div>

          <div className="sms-topbar-actions">
            <label className="sms-code-switcher">
              <span>{dict.schoolCodeLabel}</span>
              <select
                value={schoolCode}
                onChange={(e) => onSchoolCodeChange(e.target.value)}
              >
                <option value="ALPHA01">ALPHA01 — Green Valley (CBSE)</option>
                <option value="BETA02">BETA02 — Horizon Academy (ICSE)</option>
              </select>
            </label>

            <select
              aria-label="Language"
              className="sms-select"
              value={locale}
              onChange={(e) => onLocaleChange(e.target.value as LocaleCode)}
            >
              <option value="en">EN</option>
              <option value="hi">हिं</option>
              <option value="mr">मरा</option>
            </select>

            <span className={`sms-status-pill ${apiOnline ? "is-online" : "is-demo"}`}>
              <span className="sms-status-dot" />
              {apiOnline ? dict.onlineStatus : dict.demoMode}
            </span>

            {onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="sms-btn sms-btn-outline"
                style={{ padding: "6px 12px", fontSize: 12 }}
              >
                {logoutLabel}
              </button>
            ) : null}
          </div>
        </header>

        <main className="sms-content">{children}</main>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: string;
}) {
  return (
    <div className="sms-card sms-stat-card">
      <div className="sms-stat-label">{label}</div>
      <div className="sms-stat-value" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      <div className="sms-stat-hint">{hint}</div>
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="sms-card">
      <div className="sms-card-head">
        <div>
          <h2 className="sms-card-title">{title}</h2>
          {subtitle ? <p className="sms-card-sub">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "warning" | "info" | "danger" | "neutral";
}) {
  return <span className={`sms-badge sms-badge-${tone}`}>{label}</span>;
}

export interface LoginPanelProps {
  portalTitle: string;
  schoolCode: string;
  onSchoolCodeChange: (code: string) => void;
  defaultEmail?: string;
  primaryHex?: string;
  onSubmit: (creds: { schoolCode: string; email: string; password: string }) => Promise<void>;
  onSkipDemo?: () => void;
}

export function LoginPanel({
  portalTitle,
  schoolCode,
  onSchoolCodeChange,
  defaultEmail = "",
  primaryHex = "#1D4ED8",
  onSubmit,
  onSkipDemo,
}: LoginPanelProps) {
  const [email, setEmail] = React.useState(defaultEmail);
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await onSubmit({ schoolCode, email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f4f6fb", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <form
        onSubmit={handleSubmit}
        className="sms-card"
        style={{ width: "100%", maxWidth: 420, borderTop: `5px solid ${primaryHex}`, display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div>
          <StatusBadge label="SECURE LOGIN · ROTATING JWT" tone="info" />
          <h1 style={{ margin: "10px 0 4px", fontSize: 22 }}>{portalTitle}</h1>
          <p className="sms-card-sub">Short-lived Access JWT (15m) + HttpOnly Rotating Refresh Cookie</p>
        </div>

        <div className="sms-field">
          <label>School Code</label>
          <select value={schoolCode} onChange={(e) => onSchoolCodeChange(e.target.value)}>
            <option value="ALPHA01">ALPHA01 — Green Valley (CBSE)</option>
            <option value="BETA02">BETA02 — Horizon Academy (ICSE)</option>
          </select>
        </div>

        <div className="sms-field">
          <label>Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@alpha01.school.in" />
        </div>

        <div className="sms-field">
          <label>Password</label>
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password@123" />
        </div>

        {error ? (
          <div style={{ padding: 10, borderRadius: 8, background: "#fee2e2", color: "#991b1b", fontSize: 12, fontWeight: 600 }}>
            {error}
          </div>
        ) : null}

        <button type="submit" disabled={loading} className="sms-btn" style={{ background: primaryHex, padding: "11px 16px" }}>
          {loading ? "Signing in..." : "Sign In"}
        </button>

        {onSkipDemo ? (
          <button type="button" onClick={onSkipDemo} className="sms-btn sms-btn-outline">
            Continue in Preview Mode
          </button>
        ) : null}
      </form>
    </div>
  );
}

export const portalBaseStyles = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; font-family: Inter, "Segoe UI", "Noto Sans Devanagari", system-ui, sans-serif; background: #f4f6fb; color: #0f172a; }
  .sms-root { display: flex; min-height: 100vh; --brand-primary: #1d4ed8; --brand-accent: #0f766e; }
  .sms-sidebar { width: 268px; background: #0f172a; color: #e2e8f0; display: flex; flex-direction: column; padding: 20px 14px; flex-shrink: 0; }
  .sms-brand { display: flex; align-items: center; gap: 12px; padding: 4px 6px 14px; }
  .sms-brand-mark { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-weight: 800; color: #fff; font-size: 14px; letter-spacing: 0.04em; }
  .sms-brand-name { font-weight: 700; font-size: 14px; color: #f8fafc; line-height: 1.25; }
  .sms-brand-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
  .sms-portal-pill { display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 7px 10px; font-size: 11px; font-weight: 600; margin-bottom: 16px; color: #cbd5e1; }
  .sms-board-tag { background: rgba(255,255,255,0.12); color: #f8fafc; padding: 2px 6px; border-radius: 4px; font-size: 10px; }
  .sms-nav { display: flex; flex-direction: column; gap: 4px; flex: 1; overflow-y: auto; }
  .sms-nav-item { display: flex; align-items: center; gap: 10px; width: 100%; border: none; background: transparent; color: #cbd5e1; padding: 10px 12px; border-radius: 8px; cursor: pointer; text-align: left; font-size: 13px; font-weight: 500; transition: background 0.15s ease; }
  .sms-nav-item:hover { background: rgba(255,255,255,0.08); color: #ffffff; }
  .sms-nav-item.is-active { font-weight: 600; }
  .sms-nav-icon { font-size: 15px; width: 20px; text-align: center; }
  .sms-nav-label { flex: 1; }
  .sms-nav-badge { background: rgba(255,255,255,0.18); padding: 2px 6px; border-radius: 999px; font-size: 10px; }
  .sms-sidebar-footer { display: flex; align-items: center; gap: 10px; border-top: 1px solid rgba(255,255,255,0.1); padding: 14px 6px 2px; margin-top: 12px; }
  .sms-user-avatar { width: 34px; height: 34px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-weight: 700; color: #fff; font-size: 13px; }
  .sms-user-name { font-size: 13px; font-weight: 600; color: #f8fafc; }
  .sms-user-role { font-size: 11px; color: #94a3b8; }
  .sms-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .sms-topbar { background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 16px 28px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
  .sms-page-title { margin: 0; font-size: 20px; font-weight: 700; color: #0f172a; }
  .sms-page-sub { margin: 2px 0 0; font-size: 12px; color: #64748b; }
  .sms-topbar-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .sms-code-switcher { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #475569; font-weight: 600; }
  .sms-code-switcher select, .sms-select { border: 1px solid #cbd5e1; background: #fff; border-radius: 8px; padding: 7px 10px; font-size: 12px; color: #0f172a; font-weight: 500; }
  .sms-status-pill { display: inline-flex; align-items: center; gap: 6px; border-radius: 999px; padding: 6px 12px; font-size: 11px; font-weight: 600; }
  .sms-status-pill.is-online { background: #dcfce7; color: #166534; }
  .sms-status-pill.is-demo { background: #fef3c7; color: #92400e; }
  .sms-status-dot { width: 7px; height: 7px; border-radius: 999px; background: currentColor; }
  .sms-content { padding: 24px 28px 40px; display: flex; flex-direction: column; gap: 20px; }
  .sms-grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; }
  .sms-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; }
  .sms-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04); }
  .sms-stat-label { font-size: 12px; color: #64748b; font-weight: 600; }
  .sms-stat-value { font-size: 28px; font-weight: 800; color: #0f172a; margin: 8px 0 4px; letter-spacing: -0.02em; }
  .sms-stat-hint { font-size: 12px; color: #475569; }
  .sms-card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
  .sms-card-title { margin: 0; font-size: 15px; font-weight: 700; color: #0f172a; }
  .sms-card-sub { margin: 2px 0 0; font-size: 12px; color: #64748b; }
  .sms-table-wrap { overflow-x: auto; }
  .sms-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .sms-table th { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; }
  .sms-table td { padding: 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b; }
  .sms-table tr:last-child td { border-bottom: none; }
  .sms-badge { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .sms-badge-success { background: #dcfce7; color: #166534; }
  .sms-badge-warning { background: #fef3c7; color: #92400e; }
  .sms-badge-info { background: #dbeafe; color: #1e40af; }
  .sms-badge-danger { background: #fee2e2; color: #991b1b; }
  .sms-badge-neutral { background: #f1f5f9; color: #334155; }
  .sms-btn { border: none; border-radius: 8px; padding: 9px 14px; font-size: 13px; font-weight: 600; cursor: pointer; background: var(--brand-primary, #1d4ed8); color: #fff; }
  .sms-btn-outline { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .sms-list { display: flex; flex-direction: column; gap: 10px; }
  .sms-list-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc; }
  .sms-field { display: flex; flex-direction: column; gap: 5px; }
  .sms-field label { font-size: 12px; font-weight: 600; color: #334155; }
  .sms-field input, .sms-field select, .sms-field textarea { border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; font-size: 13px; font-family: inherit; }
  .sms-field input:focus, .sms-field select:focus, .sms-field textarea:focus { outline: 2px solid rgba(29, 78, 216, 0.25); border-color: var(--brand-primary, #1d4ed8); }
  @media (max-width: 900px) {
    .sms-root { flex-direction: column; }
    .sms-sidebar { width: 100%; }
  }
`;
