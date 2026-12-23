import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { resolveFileUrl } from "../utils/fileUrl";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";

export default function AdminIdentityReview() {
  const { t, language } = useLanguage();
  const { role } = useAuth();
  const isAdmin = role === "ADMIN";
  const canManageRoster = isAdmin || role === "HEAD_COACH";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [team, setTeam] = useState("");
  const [verifyStatus, setVerifyStatus] = useState("");
  const [query, setQuery] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [actionBusy, setActionBusy] = useState("");
  const km = language === "km";

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/athletes");
      setRows(Array.isArray(data) ? data : data.rows || []);
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចផ្ទុកទិន្នន័យបានទេ" : "Could not load athlete records"));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [km]);

  useEffect(() => { load(); }, [load]);

  const teams = useMemo(() => [...new Set(rows.map((r) => r.team).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [rows]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (team && r.team !== team) return false;
      if (verifyStatus && r.status !== verifyStatus) return false;
      if (pendingOnly && r.status === "verified") return false;
      return !q || [r.fullName, r.khmerName, r.verifyId, r.team].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [rows, team, verifyStatus, query, pendingOnly]);

  const verify = async (row) => {
    const key = `${row._id}:${row.assignmentId}`;
    setBusy(key);
    setError("");
    try {
      const form = new FormData();
      form.append("status", "verified");
      await api.put(`/athletes/${row._id}`, form, { headers: { "Content-Type": "multipart/form-data" } });
      await load({ silent: true });
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចបញ្ជាក់បានទេ" : "Could not verify this player"));
    } finally {
      setBusy("");
    }
  };

  const removeAssignment = async (row) => {
    const lastTeam = rows.filter((item) => item._id === row._id).length <= 1;
    const prompt = lastTeam
      ? (km ? "នេះជាក្រុម/តួនាទីតែមួយគត់របស់កីឡាករនេះ។ ការដកចេញនឹងលុបកំណត់ត្រាកីឡាករទាំងមូល។ បន្តទេ?" : "This is the player's only team/role. Removing it will delete the full player record. Continue?")
      : (km ? `ដក ${row.khmerName || row.fullName} ចេញពីក្រុម ${row.team} ឬ?` : `Remove ${row.fullName} from ${row.team}?`);
    if (!window.confirm(prompt)) return;
    const key = `delete:${row.assignmentId}`;
    setActionBusy(key);
    setError("");
    try {
      await api.delete(`/athletes/${row._id}/assignments/${row.assignmentId}`);
      await load({ silent: true });
    } catch (err) {
      setError(err.response?.data?.message || (km ? "មិនអាចលុបកីឡាករបានទេ" : "Could not remove player"));
    } finally {
      setActionBusy("");
    }
  };

  return (
    <main className="container dash-body" style={{ paddingTop: 24, paddingBottom: 40 }}>
      <h1>{km ? "ពិនិត្យអត្តសញ្ញាណ និងគ្រប់គ្រងកីឡាករ" : "Player identity and roster"}</h1>
      <p>{isAdmin
        ? (km ? "ពិនិត្យឯកសារកីឡាករគ្រប់ក្រុម និងផ្ទៀងផ្ទាត់អត្តសញ្ញាណ។ អ្នកក៏អាចមើល កែប្រែ និងគ្រប់គ្រងបញ្ជីកីឡាករបាន។" : "Review identity documents across teams, verify players, and manage player records.")
        : (km ? "គ្រប់គ្រងកីឡាករក្នុងក្រុមរបស់អ្នក។ អ្នកអាចមើល ឬកែព័ត៌មាន និងបន្ថែម/ដកកីឡាករ; Admin ជាអ្នកផ្ទៀងផ្ទាត់ឯកសារអត្តសញ្ញាណ។" : "Manage your team's players: view or edit details, add or remove players. Admin verifies identity documents.")}</p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "0 0 16px" }}>
        <span className="badge">{km ? "កំណត់ត្រា" : "Records"}: {rows.length}</span>
        <span className="badge verified">{km ? "បានផ្ទៀងផ្ទាត់" : "Verified"}: {rows.filter((r) => r.status === "verified").length}</span>
        <span className="badge pending">{km ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified"}: {rows.filter((r) => r.status !== "verified").length}</span>
        <span className="badge rejected">{km ? "ខ្វះឯកសារ" : "Missing documents"}: {rows.filter((r) => !(r.supportingDocuments || []).some((d) => d.fileUrl)).length}</span>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", margin: "18px 0" }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={km ? "ស្វែងរកឈ្មោះ ឬ ID" : "Search name or ID"} />
        <select value={team} onChange={(e) => setTeam(e.target.value)} aria-label={km ? "ជ្រើសក្រុម" : "Filter by team"}>
          <option value="">{km ? "គ្រប់ក្រុម" : "All teams"}</option>
          {teams.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <select value={verifyStatus} onChange={(e) => setVerifyStatus(e.target.value)} aria-label={km ? "ស្ថានភាពផ្ទៀងផ្ទាត់" : "Filter by verification status"}>
          <option value="">{km ? "គ្រប់ស្ថានភាពផ្ទៀងផ្ទាត់" : "All verification statuses"}</option>
          <option value="verified">{km ? "បានផ្ទៀងផ្ទាត់" : "Verified"}</option>
          <option value="unverified">{km ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified"}</option>
        </select>
        <label style={{ display: "inline-flex", gap: 7, alignItems: "center" }}>
          <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
          {km ? "បង្ហាញតែមិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified only"}
        </label>
        <strong>{filtered.length} {km ? "កំណត់ត្រា" : "records"}</strong>
        {canManageRoster && <Link to="/admin/new" className="btn btn-primary">{km ? "+ បន្ថែមកីឡាករ" : "+ Add player"}</Link>}
      </div>

      {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
      {loading ? <p>{km ? "កំពុងផ្ទុក…" : "Loading…"}</p> : filtered.length === 0 ? <p>{km ? "មិនមានកីឡាករទេ" : "No players found."}</p> : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 16 }}>
          {filtered.map((r) => {
            const key = `${r._id}:${r.assignmentId}`;
            const docs = (r.supportingDocuments || []).filter((d) => d.fileUrl);
            const waiting = r.status !== "verified";
            const canVerify = isAdmin && docs.length > 0 && waiting;
            return <article key={key} style={{ border: "1px solid #d8dce5", borderRadius: 12, padding: 14, background: "white" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {r.photoUrl ? <a href={resolveFileUrl(r.photoUrl)} target="_blank" rel="noreferrer"><img src={resolveFileUrl(r.photoUrl)} alt={r.fullName} style={{ width: 76, height: 76, objectFit: "cover", borderRadius: 9 }} /></a> : <div style={{ width: 76, height: 76, display: "grid", placeItems: "center", background: "#eef0f4", borderRadius: 9 }}>—</div>}
                <div style={{ minWidth: 0 }}><h2 style={{ margin: "0 0 5px", fontSize: 18 }}>{r.khmerName || r.fullName}</h2><div>{r.fullName}</div><small>{r.verifyId} · {r.team} · {r.role}</small></div>
              </div>
              <p style={{ margin: "10px 0 0" }}>
                <strong>{km ? "ស្ថានភាពផ្ទៀងផ្ទាត់កីឡាករ៖ " : "Player verification status: "}</strong>
                <span className={`badge ${r.status === "verified" ? "verified" : "pending"}`}>
                  {r.status === "verified" ? (km ? "បានផ្ទៀងផ្ទាត់" : "Verified") : (km ? "មិនទាន់ផ្ទៀងផ្ទាត់" : "Unverified")}
                </span>
                {canVerify && <button className="action-btn positive" disabled={busy === key} onClick={() => verify(r)}>
                  {busy === key ? (km ? "កំពុងផ្ទៀងផ្ទាត់…" : "Verifying…") : (km ? "✓ ផ្ទៀងផ្ទាត់ឯកសារ" : "✓ Verify documents")}
                </button>}
              </p>
              <h3 style={{ margin: "14px 0 8px", fontSize: 15 }}>{km ? "ឯកសារកំណត់អត្តសញ្ញាណ" : "Identity documents"} ({docs.length})</h3>
              {docs.length ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: 8 }}>
                {docs.map((doc, i) => <a key={doc._id || `${doc.fileUrl}-${i}`} href={resolveFileUrl(doc.fileUrl)} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
                  {doc.resourceType === "video" ? <div style={{ height: 82, display: "grid", placeItems: "center", background: "#eef0f4", borderRadius: 7 }}>▶ Video</div> : <img src={resolveFileUrl(doc.fileUrl)} alt={doc.label || `Document ${i + 1}`} style={{ width: "100%", height: 82, objectFit: "cover", borderRadius: 7, background: "#eef0f4" }} />}
                  <small style={{ display: "block", overflowWrap: "anywhere", marginTop: 3 }}>{doc.label || (km ? `ឯកសារ ${i + 1}` : `Document ${i + 1}`)}</small>
                </a>)}
              </div> : <p style={{ color: "#b42318", fontWeight: 600 }}>{km ? "ខ្វះឯកសារកំណត់អត្តសញ្ញាណ — មិនទាន់អាចបញ្ជាក់បានទេ" : "Identity documents missing — cannot verify yet"}</p>}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                <span className={`badge ${waiting ? "pending" : "verified"}`}>{waiting ? (docs.length ? (km ? "ឯកសាររង់ចាំផ្ទៀងផ្ទាត់" : "Documents need verification") : (km ? "ខ្វះឯកសារ" : "Missing documents")) : (km ? "បានផ្ទៀងផ្ទាត់ឯកសារ" : "Documents verified")}</span>
                {canManageRoster && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <Link className="action-btn" to={`/admin/athlete/${r._id}?team=${encodeURIComponent(r.team || "")}`}>{km ? "មើល" : "View"}</Link>
                  <Link className="action-btn" to={`/admin/athlete/${r._id}/edit`}>{km ? "កែប្រែ" : "Edit"}</Link>
                  <button className="action-btn danger" disabled={actionBusy === `delete:${r.assignmentId}`} onClick={() => removeAssignment(r)}>{actionBusy === `delete:${r.assignmentId}` ? "…" : (km ? "លុប" : "Delete")}</button>
                </div>}
              </div>
            </article>;
          })}
        </div>
      )}
    </main>
  );
}
