import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

// Staff card on a tournament's squad page: make shareable sign-up links
// (one per team, usually), copy / send them to the team's Telegram group,
// switch them on/off, and set when they open and close. People who open a
// link register themselves with no login — see pages/TournamentJoin.jsx.

const HOUR = 3600 * 1000;
const PRESETS = { noEnd: null, "1d": 24 * HOUR, "3d": 72 * HOUR, "7d": 168 * HOUR };

// Date ↔ value of an <input type="datetime-local"> (in the phone's own time).
const toInput = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromInput = (v) => (v ? new Date(v).toISOString() : null);
const fmt = (d, language) =>
  new Date(d).toLocaleString(language === "km" ? "km-KH" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const STATE_BADGE = { open: "verified", scheduled: "pending", ended: "rejected", off: "rejected" };

export default function TournamentLinkManager({ tournament }) {
  const { t, language } = useLanguage();
  const { isAdmin, team: myTeam } = useAuth();

  const [links, setLinks] = useState([]);
  const [masterClosed, setMasterClosed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [teams, setTeams] = useState([]);
  const [team, setTeam] = useState("");
  const [label, setLabel] = useState("");
  const [preset, setPreset] = useState("3d");
  const [customOpen, setCustomOpen] = useState("");
  const [customClose, setCustomClose] = useState("");
  const [creating, setCreating] = useState(false);

  const [copiedId, setCopiedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editOpen, setEditOpen] = useState("");
  const [editClose, setEditClose] = useState("");

  const tid = tournament._id;

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/tournaments/${tid}/links`);
      setLinks(data.links || []);
      setMasterClosed(!!data.registrationClosed);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || t("common.failedToLoad"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tid]);

  useEffect(() => {
    load();
  }, [load, tournament.registrationClosed]);

  // Teams an Admin can make a link for: the tournament's own team(s), or —
  // for a tournament open to every team — every team in the system.
  useEffect(() => {
    if (!isAdmin) return;
    const own = tournament.team ? [tournament.team] : (tournament.allowedTeams || []).filter(Boolean);
    if (own.length) {
      setTeams(own);
      if (own.length === 1) setTeam(own[0]);
      return;
    }
    api
      .get("/teams")
      .then(({ data }) => setTeams((data || []).map((x) => x.name).filter(Boolean)))
      .catch(() => setTeams([]));
  }, [isAdmin, tournament.team, tournament.allowedTeams]);

  const linkUrl = (token) => `${window.location.origin}/t/${token}`;

  const create = async () => {
    setError("");
    if (isAdmin && !team) {
      setError(t("tournamentLinks.teamRequired"));
      return;
    }
    let opensAt = null;
    let closesAt = null;
    if (preset === "custom") {
      opensAt = fromInput(customOpen);
      closesAt = fromInput(customClose);
    } else if (PRESETS[preset]) {
      closesAt = new Date(Date.now() + PRESETS[preset]).toISOString();
    }
    setCreating(true);
    try {
      await api.post(`/tournaments/${tid}/links`, { team: isAdmin ? team : myTeam, label, opensAt, closesAt });
      setLabel("");
      setCustomOpen("");
      setCustomClose("");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || t("tournamentLinks.failed"));
    } finally {
      setCreating(false);
    }
  };

  const patch = async (link, body) => {
    setBusyId(link._id);
    try {
      await api.patch(`/tournaments/${tid}/links/${link._id}`, body);
      await load();
      return true;
    } catch (err) {
      alert(err.response?.data?.message || t("tournamentLinks.failed"));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  // Turning a link back on after its time ran out also clears the old end
  // time, otherwise "Turn on" would look like it did nothing.
  const toggle = (link) => {
    if (link.enabled && link.state !== "ended") return patch(link, { enabled: false });
    const body = { enabled: true };
    if (link.state === "ended") body.closesAt = null;
    return patch(link, body);
  };

  const startEdit = (link) => {
    setEditId(link._id);
    setEditOpen(toInput(link.opensAt));
    setEditClose(toInput(link.closesAt));
  };
  const saveEdit = async (link) => {
    const ok = await patch(link, { opensAt: fromInput(editOpen), closesAt: fromInput(editClose) });
    if (ok) setEditId(null);
  };

  const remove = async (link) => {
    if (!confirm(t("tournamentLinks.confirmDelete"))) return;
    setBusyId(link._id);
    try {
      await api.delete(`/tournaments/${tid}/links/${link._id}`);
      await load();
    } catch (err) {
      alert(err.response?.data?.message || t("tournamentLinks.failed"));
    } finally {
      setBusyId(null);
    }
  };

  const copy = async (link) => {
    try {
      await navigator.clipboard.writeText(linkUrl(link.token));
      setCopiedId(link._id);
      setTimeout(() => setCopiedId((c) => (c === link._id ? null : c)), 2000);
    } catch {
      const input = document.getElementById(`tlink-${link._id}`);
      if (input) input.select();
    }
  };

  const shareText = (link) =>
    t("tournamentLinks.shareText").replace("{name}", tournament.name).replace("{team}", link.team);
  const telegramUrl = (link) =>
    `https://t.me/share/url?url=${encodeURIComponent(linkUrl(link.token))}&text=${encodeURIComponent(shareText(link))}`;

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginTop: 0 }}>{t("tournamentLinks.title")}</h3>
      <p className="help-text">{t("tournamentLinks.intro")}</p>
      {masterClosed && <p className="error-text">{t("tournamentLinks.masterClosed")}</p>}

      {/* ---- new link ---- */}
      <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 8 }}>
        {isAdmin && (
          <label>
            {t("tournamentLinks.team")}
            <select value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="">{t("tournamentLinks.pickTeam")}</option>
              {teams.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("tournamentLinks.openFor")}
          <select value={preset} onChange={(e) => setPreset(e.target.value)}>
            {["1d", "3d", "7d", "noEnd", "custom"].map((p) => (
              <option key={p} value={p}>
                {t(`tournamentLinks.preset.${p}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("tournamentLinks.label")}
          <input value={label} maxLength={80} placeholder={t("tournamentLinks.labelPlaceholder")} onChange={(e) => setLabel(e.target.value)} />
        </label>
      </div>
      {preset === "custom" && (
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 8 }}>
          <label>
            {t("tournamentLinks.opensAt")}
            <input type="datetime-local" value={customOpen} onChange={(e) => setCustomOpen(e.target.value)} />
            <small className="help-text">{t("tournamentLinks.blankNow")}</small>
          </label>
          <label>
            {t("tournamentLinks.closesAt")}
            <input type="datetime-local" value={customClose} onChange={(e) => setCustomClose(e.target.value)} />
            <small className="help-text">{t("tournamentLinks.blankNever")}</small>
          </label>
        </div>
      )}
      <button className="btn btn-primary" disabled={creating} onClick={create}>
        {creating ? t("tournamentLinks.creating") : t("tournamentLinks.create")}
      </button>
      {error && <p className="error-text">{error}</p>}

      {/* ---- existing links ---- */}
      <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
        {loading ? (
          <p>{t("common.loading")}</p>
        ) : links.length === 0 ? (
          <p className="help-text">{t("tournamentLinks.none")}</p>
        ) : (
          links.map((link) => {
            const busy = busyId === link._id;
            return (
              <div key={link._id} style={{ border: "1px solid var(--border, #ddd)", borderRadius: 10, padding: 12 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                  <strong>{link.team}</strong>
                  {link.label && <span>· {link.label}</span>}
                  <span className={`badge ${STATE_BADGE[link.state] || ""}`}>{t(`tournamentLinks.state.${link.state}`)}</span>
                  <small className="help-text" style={{ margin: 0 }}>
                    {t("tournamentLinks.used").replace("{n}", link.useCount)}
                  </small>
                </div>
                <small className="help-text" style={{ display: "block", marginBottom: 6 }}>
                  {link.opensAt ? t("tournamentLinks.from").replace("{date}", fmt(link.opensAt, language)) + " · " : ""}
                  {link.closesAt ? t("tournamentLinks.until").replace("{date}", fmt(link.closesAt, language)) : t("tournamentLinks.noEnd")}
                </small>
                <input id={`tlink-${link._id}`} readOnly value={linkUrl(link.token)} onFocus={(e) => e.target.select()} style={{ width: "100%", marginBottom: 8 }} />

                {editId === link._id ? (
                  <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", marginBottom: 8 }}>
                    <label>
                      {t("tournamentLinks.opensAt")}
                      <input type="datetime-local" value={editOpen} onChange={(e) => setEditOpen(e.target.value)} />
                      <small className="help-text">{t("tournamentLinks.blankNow")}</small>
                    </label>
                    <label>
                      {t("tournamentLinks.closesAt")}
                      <input type="datetime-local" value={editClose} onChange={(e) => setEditClose(e.target.value)} />
                      <small className="help-text">{t("tournamentLinks.blankNever")}</small>
                    </label>
                    <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
                      <button className="btn btn-primary" disabled={busy} onClick={() => saveEdit(link)}>
                        {t("tournamentLinks.save")}
                      </button>
                      <button className="btn btn-outline" onClick={() => setEditId(null)}>
                        {t("tournamentLinks.cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-outline" onClick={() => copy(link)}>
                      {copiedId === link._id ? t("tournamentLinks.copied") : t("tournamentLinks.copy")}
                    </button>
                    <a className="btn btn-outline" href={telegramUrl(link)} target="_blank" rel="noreferrer">
                      {t("tournamentLinks.shareTelegram")}
                    </a>
                    <button className="btn btn-outline" disabled={busy} onClick={() => toggle(link)}>
                      {link.enabled && link.state !== "ended" ? t("tournamentLinks.turnOff") : t("tournamentLinks.turnOn")}
                    </button>
                    <button className="btn btn-outline" disabled={busy} onClick={() => startEdit(link)}>
                      {t("tournamentLinks.editTime")}
                    </button>
                    <button className="btn btn-outline" disabled={busy} onClick={() => remove(link)}>
                      {t("tournamentLinks.delete")}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
