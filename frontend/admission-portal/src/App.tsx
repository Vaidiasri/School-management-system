import React, { useMemo, useState } from "react";
import { createSmsClient } from "@sms/api-client";
import { getDictionary, type LocaleCode } from "@sms/i18n";
import { StatusBadge } from "@sms/ui";

export default function App() {
  const [schoolCode, setSchoolCode] = useState("ALPHA01");
  const [locale, setLocale] = useState<LocaleCode>("en");
  const [studentName, setStudentName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("2016-05-12");
  const [applyingForGrade, setApplyingForGrade] = useState("Grade 5");
  const [parentName, setParentName] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dict = getDictionary(locale);
  const client = useMemo(
    () => createSmsClient({ baseUrl: import.meta.env.VITE_API_URL ?? "http://localhost:4000" }),
    []
  );

  const primary = schoolCode === "BETA02" ? "#7C3AED" : "#1D4ED8";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const res = await client.submitAdmissionInquiry(schoolCode, {
        studentName,
        dateOfBirth,
        applyingForGrade,
        academicYear: "2026-27",
        parentName,
        parentEmail,
        parentPhone,
      });
      setResult(`Inquiry submitted! Reference ID: ${res.data?.inquiryId}`);
      setStudentName("");
      setParentName("");
      setParentEmail("");
      setParentPhone("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach API. Start @sms/api on :4000.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f4f6fb", padding: "36px 20px" }}>
      <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          className="sms-card"
          style={{ borderTop: `5px solid ${primary}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
        >
          <div>
            <StatusBadge label="ADMISSION PORTAL · :3005" tone="info" />
            <h1 style={{ margin: "10px 0 4px", fontSize: 24 }}>
              {schoolCode === "BETA02" ? "Horizon International Academy" : "Green Valley Public School"}
            </h1>
            <p className="sms-card-sub">Academic Session 2026–27 · Online Inquiry &amp; Registration</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <select className="sms-select" value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)}>
              <option value="ALPHA01">ALPHA01 (CBSE)</option>
              <option value="BETA02">BETA02 (ICSE)</option>
            </select>
            <select className="sms-select" value={locale} onChange={(e) => setLocale(e.target.value as LocaleCode)}>
              <option value="en">EN</option>
              <option value="hi">हिं</option>
              <option value="mr">मरा</option>
            </select>
          </div>
        </div>

        <form className="sms-card" onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="sms-grid-2">
            <div className="sms-field">
              <label>Student Full Name *</label>
              <input required value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="e.g., Aarav Deshmukh" />
            </div>
            <div className="sms-field">
              <label>Date of Birth *</label>
              <input required type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
            </div>
            <div className="sms-field">
              <label>Applying for Grade *</label>
              <select value={applyingForGrade} onChange={(e) => setApplyingForGrade(e.target.value)}>
                <option>Pre-K / Playgroup</option>
                <option>Nursery</option>
                <option>Grade 1</option>
                <option>Grade 5</option>
                <option>Grade 6</option>
                <option>Grade 9</option>
                <option>Grade 11 (Science)</option>
              </select>
            </div>
            <div className="sms-field">
              <label>Parent / Guardian Name *</label>
              <input required value={parentName} onChange={(e) => setParentName(e.target.value)} placeholder="Full name" />
            </div>
            <div className="sms-field">
              <label>Parent Email *</label>
              <input required type="email" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} placeholder="parent@example.com" />
            </div>
            <div className="sms-field">
              <label>Mobile Number *</label>
              <input required value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="98XXXXXXXX" />
            </div>
          </div>

          {result ? <div style={{ padding: 12, borderRadius: 8, background: "#dcfce7", color: "#166534", fontSize: 13, fontWeight: 600 }}>{result}</div> : null}
          {error ? <div style={{ padding: 12, borderRadius: 8, background: "#fee2e2", color: "#991b1b", fontSize: 13, fontWeight: 600 }}>{error}</div> : null}

          <div>
            <button type="submit" disabled={submitting} className="sms-btn" style={{ background: primary, padding: "11px 22px" }}>
              {submitting ? "Submitting..." : dict.submitInquiry}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
