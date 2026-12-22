import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useLanguage } from "../i18n/LanguageContext";

export default function TeamSubscriptionPage() {
  const { t, language } = useLanguage();
  const km = language === "km";
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/teams/mine/subscription");
      setData(res.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចផ្ទុកស្ថានភាពជាវបានទេ" : "Could not load subscription"));
    } finally {
      setLoading(false);
    }
  }, [km]);
  useEffect(() => { load(); }, [load]);

  const requestPayment = async () => {
    setBusy(true);
    setError("");
    try {
      const payment = data?.payment?.status === "PENDING"
        ? data.payment
        : (await api.post("/teams/mine/subscription/payment")).data;
      navigate(`/payment/return?md5=${encodeURIComponent(payment.md5)}`);
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចបង្កើត QR បានទេ" : "Could not create payment QR"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="container dash-body"><p>{t("common.loading")}</p></div>;
  const sub = data?.subscription || {};
  const expiry = sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString(km ? "km-KH" : "en-US") : (km ? "មិនទាន់មាន" : "Not set");
  const amount = sub.currency === "KHR" ? `៛${Math.round(sub.amount || 0).toLocaleString("en-US")}` : `$${Number(sub.amount || 0).toFixed(2)}`;

  return <main className="container dash-body" style={{ maxWidth: 760, paddingTop: 24 }}>
    <h1>{km ? "ការជាវក្រុម" : "Team subscription"}</h1>
    <p>{km ? `ក្រុម៖ ${data?.team || "—"}` : `Team: ${data?.team || "—"}`}</p>
    {error && <p className="error-text">{error}</p>}
    <section className="card">
      <p><strong>{km ? "ស្ថានភាព" : "Status"}:</strong> <span className={`badge ${sub.status === "active" ? "verified" : "pending"}`}>{sub.status || "inactive"}</span></p>
      <p><strong>{km ? "តម្លៃ" : "Price"}:</strong> {amount}</p>
      <p><strong>{km ? "រយៈពេល" : "Duration"}:</strong> {sub.durationDays || 365} {km ? "ថ្ងៃ" : "days"}</p>
      <p><strong>{km ? "ផុតកំណត់" : "Expires"}:</strong> {expiry}</p>
      <h3>{km ? "មុខងារដែលត្រូវការការជាវ" : "Subscription features"}</h3>
      {sub.features?.length ? <ul>{sub.features.map((key) => <li key={key}>{t(`coachPerms.${key}`)}</li>)}</ul> : <p>{km ? "Admin មិនទាន់កំណត់មុខងារ ឬតម្លៃសម្រាប់ក្រុមនេះទេ។" : "Admin has not configured a price or subscription features for this team yet."}</p>}
      {data?.payment?.status === "PENDING" && <p>{km ? "មាន QR រង់ចាំការបង់ប្រាក់រួចហើយ។" : "A payment QR is already waiting for payment."}</p>}
      <button type="button" className="btn btn-primary" disabled={busy || !sub.features?.length || !(sub.amount > 0)} onClick={requestPayment}>
        {busy ? t("common.loading") : data?.payment?.status === "PENDING" ? (km ? "បន្តការបង់ប្រាក់" : "Continue payment") : (km ? "ស្នើជាវ និងបង់តាម KHQR" : "Subscribe and pay by KHQR")}
      </button>
      <p className="help-text" style={{ marginTop: 12 }}>{km ? "បន្ទាប់ពីការបង់ត្រូវបានផ្ទៀងផ្ទាត់ដោយ Bakong ការជាវនឹងសកម្ម ហើយថ្ងៃបង់បន្ថែមលើកាលបរិច្ឆេទផុតកំណត់បច្ចុប្បន្ន។" : "Bakong confirmation activates the subscription. Renewals extend from the current expiry date."}</p>
    </section>
  </main>;
}
