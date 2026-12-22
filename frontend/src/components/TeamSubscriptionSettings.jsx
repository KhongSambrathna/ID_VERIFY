import { useState } from "react";
import api from "../api/axios";
import { useLanguage } from "../i18n/LanguageContext";
import { PERM_KEYS } from "./CoachPermsCard";

const SUBSCRIPTION_FEATURES = [...PERM_KEYS, "attendance"];

export default function TeamSubscriptionSettings({ team, onSaved }) {
  const { t, language } = useLanguage();
  const km = language === "km";
  const current = team.subscription || {};
  const [amount, setAmount] = useState(String(current.amount ?? 0));
  const [currency, setCurrency] = useState(current.currency || "USD");
  const [days, setDays] = useState(String(current.durationDays || 365));
  const [features, setFeatures] = useState(current.features || []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const toggle = (key) => setFeatures((prev) => prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]);
  const save = async () => {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const { data } = await api.put(`/teams/${team._id}/subscription`, {
        amount: Number(amount), currency, durationDays: Number(days), features,
      }, { noCoachMode: true });
      onSaved(data.subscription);
      setMessage(km ? "បានរក្សាទុកការកំណត់ជាវ" : "Subscription settings saved");
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចរក្សាទុកបានទេ" : "Could not save subscription settings"));
    } finally {
      setBusy(false);
    }
  };

  const expiryText = current.expiresAt ? new Date(current.expiresAt).toLocaleDateString(km ? "km-KH" : "en-US") : (km ? "មិនទាន់មាន" : "Not set");

  return <section style={{ marginTop: 14, padding: 14, border: "1px solid #dbe1ea", borderRadius: 10, background: "#f8fafc" }}>
    <h3 style={{ margin: "0 0 8px" }}>{km ? `ការជាវប្រចាំក្រុម — ${team.name}` : `Team subscription — ${team.name}`}</h3>
    <p className="help-text" style={{ margin: "0 0 10px" }}>
      {km ? "ស្ថានភាព" : "Status"}: <b>{current.status || "inactive"}</b> · {km ? "ផុតកំណត់" : "Expires"}: {expiryText}
    </p>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
      <label className="field" style={{ margin: 0 }}>{km ? "តម្លៃ" : "Price"}<input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label className="field" style={{ margin: 0 }}>{km ? "រូបិយប័ណ្ណ" : "Currency"}<select value={currency} onChange={(e) => setCurrency(e.target.value)}><option value="USD">USD</option><option value="KHR">KHR</option></select></label>
      <label className="field" style={{ margin: 0 }}>{km ? "រយៈពេល (ថ្ងៃ)" : "Duration (days)"}<input type="number" min="1" max="730" value={days} onChange={(e) => setDays(e.target.value)} /></label>
    </div>
    <p className="help-text" style={{ margin: "12px 0 6px" }}>{km ? "មុខងារដែលត្រូវការការជាវ (Roster និង ID នៅតែបើកជានិច្ច)" : "Features requiring an active subscription (Roster and IDs always stay available)"}</p>
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
      {SUBSCRIPTION_FEATURES.map((key) => <label key={key} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><input type="checkbox" checked={features.includes(key)} onChange={() => toggle(key)} />{key === "attendance" ? t("navbar.attendance") : t(`coachPerms.${key}`)}</label>)}
    </div>
    {error && <p className="error-text">{error}</p>}
    {message && <p className="success-text">{message}</p>}
    <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={save}>{busy ? t("common.loading") : (km ? "រក្សាទុកការជាវ" : "Save subscription")}</button>
  </section>;
}
