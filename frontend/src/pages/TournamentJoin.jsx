import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import { formatFee } from "../utils/currency";
import { resolveFileUrl } from "../utils/fileUrl";
import { useLanguage } from "../i18n/LanguageContext";

// PUBLIC tournament sign-up page — opened from the link a coach posts in the
// team's group (…/t/<token>). No login: pick your name from the team list,
// confirm with your date of birth, done. The link only works while it's open
// (see backend/models/TournamentLink.js).
export default function TournamentJoin() {
  const { token } = useParams();
  const { t, language } = useLanguage();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(null);
  const [dob, setDob] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const fmtDate = (d, withTime) =>
    new Date(d).toLocaleString(language === "km" ? "km-KH" : "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    });

  const load = async () => {
    try {
      const { data } = await api.get(`/tournament-links/${token}`);
      setInfo(data);
      setLoadError("");
    } catch (err) {
      setLoadError(err.response?.status === 404 ? t("tournamentJoin.notFound") : err.response?.data?.message || t("tournamentJoin.notFound"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const players = useMemo(() => {
    const list = info?.players || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => [p.fullName, p.khmerName].filter(Boolean).some((s) => s.toLowerCase().includes(q)));
  }, [info, query]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const { data } = await api.post(`/tournament-links/${token}/register`, { athleteId: picked._id, dateOfBirth: dob });
      setDone(data);
      setInfo((cur) => ({
        ...cur,
        players: cur.players.map((p) => (p._id === picked._id ? { ...p, registered: true } : p)),
      }));
    } catch (err) {
      const d = err.response?.data || {};
      if (d.code === "WRONG_DOB") setError(t("tournamentJoin.wrongDob"));
      else if (d.code === "TOO_MANY_TRIES") setError(t("tournamentJoin.tooMany").replace("{n}", d.retryInMinutes || 15));
      else if (d.code === "ALREADY") setError(t("tournamentJoin.already"));
      else if (d.code === "LINK_CLOSED") {
        setPicked(null);
        load();
      } else setError(d.message || t("tournamentJoin.failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setDone(null);
    setPicked(null);
    setDob("");
    setQuery("");
    setError("");
  };

  if (loading) {
    return (
      <div className="auth-wrap">
        <div className="card">
          <p>{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (loadError || !info) {
    return (
      <div className="auth-wrap">
        <div className="card">
          <h2>{t("tournamentJoin.title")}</h2>
          <p className="error-text">{loadError}</p>
          <Link className="link-btn" to="/">
            {t("common.back")}
          </Link>
        </div>
      </div>
    );
  }

  const tour = info.tournament;
  const header = (
    <>
      <h2 style={{ marginBottom: 4 }}>🏆 {tour.name}</h2>
      <p style={{ marginTop: 0 }}>
        <strong>{t("tournamentJoin.forTeam").replace("{team}", info.team)}</strong>
      </p>
      <div className="help-text" style={{ display: "grid", gap: 2, marginBottom: 12 }}>
        {tour.matchDates?.length > 0 && (
          <span>
            {t("tournamentJoin.dates")}: {tour.matchDates.map((d) => fmtDate(d)).join(", ")}
          </span>
        )}
        {tour.entryFee > 0 && (
          <span>
            {t("tournamentJoin.fee")}: {formatFee(tour.entryFee, tour.entryFeeCurrency)}
          </span>
        )}
        {tour.ageLimitYear && <span>{t("tournamentJoin.ageLimit").replace("{year}", tour.ageLimitYear)}</span>}
        {info.state === "open" && info.closesAt && (
          <span>⏰ {t("tournamentJoin.closesAt").replace("{date}", fmtDate(info.closesAt, true))}</span>
        )}
      </div>
      {tour.description && <p style={{ whiteSpace: "pre-line" }}>{tour.description}</p>}
      {tour.rulesText && (
        <details style={{ marginBottom: 12 }}>
          <summary>{t("tournamentJoin.rules")}</summary>
          <p style={{ whiteSpace: "pre-line" }}>{tour.rulesText}</p>
        </details>
      )}
    </>
  );

  // Link isn't open right now — say why, nothing else.
  if (info.state !== "open") {
    return (
      <div className="auth-wrap">
        <div className="card" style={{ maxWidth: 560 }}>
          {header}
          <p className="error-text">
            {t(`tournamentJoin.state.${info.state}`).replace("{date}", info.opensAt ? fmtDate(info.opensAt, true) : "")}
          </p>
          <p className="help-text">{t("tournamentJoin.askCoach")}</p>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="auth-wrap">
        <div className="card" style={{ maxWidth: 520, textAlign: "center" }}>
          <h2>✅ {t("tournamentJoin.successTitle")}</h2>
          {done.photoUrl && (
            <img
              src={resolveFileUrl(done.photoUrl)}
              alt={done.fullName}
              style={{ width: 96, height: 96, objectFit: "cover", borderRadius: "50%", margin: "8px auto" }}
            />
          )}
          <p>
            {t("tournamentJoin.successText")
              .replace("{name}", done.khmerName || done.fullName)
              .replace("{tournament}", done.tournamentName)
              .replace("{team}", done.team)}
          </p>
          <button type="button" className="btn btn-outline" onClick={reset}>
            {t("tournamentJoin.registerAnother")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      <div className="card" style={{ maxWidth: 560, width: "100%" }}>
        {header}

        {!picked ? (
          <>
            <h3>{t("tournamentJoin.pickYourName")}</h3>
            <input
              type="search"
              value={query}
              placeholder={t("tournamentJoin.search")}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: "100%", marginBottom: 8 }}
            />
            <div style={{ display: "grid", gap: 6, maxHeight: 420, overflowY: "auto" }}>
              {players.length === 0 && <p className="help-text">{t("tournamentJoin.noPlayers")}</p>}
              {players.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  className="btn btn-outline"
                  disabled={p.registered}
                  onClick={() => {
                    setPicked(p);
                    setError("");
                    setDob("");
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", justifyContent: "flex-start" }}
                >
                  {p.photoUrl ? (
                    <img src={resolveFileUrl(p.photoUrl)} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: "50%" }} />
                  ) : (
                    <span style={{ width: 40, textAlign: "center" }}>📷</span>
                  )}
                  <span style={{ flex: 1 }}>
                    <strong>{p.khmerName || p.fullName}</strong>
                    {p.khmerName && <small style={{ display: "block" }}>{p.fullName}</small>}
                  </span>
                  {p.jerseyNumber != null && <small>#{p.jerseyNumber}</small>}
                  {p.registered && <span className="badge verified">{t("tournamentJoin.registered")}</span>}
                </button>
              ))}
            </div>
            <p className="help-text" style={{ marginTop: 10 }}>
              {t("tournamentJoin.notOnList")}
            </p>
          </>
        ) : (
          <form onSubmit={submit}>
            <h3>{t("tournamentJoin.confirmTitle")}</h3>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              {picked.photoUrl && (
                <img src={resolveFileUrl(picked.photoUrl)} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: "50%" }} />
              )}
              <div>
                <strong>{picked.khmerName || picked.fullName}</strong>
                {picked.khmerName && <div>{picked.fullName}</div>}
              </div>
            </div>
            <label>
              {t("tournamentJoin.dob")}
              <input type="date" required value={dob} onChange={(e) => setDob(e.target.value)} style={{ width: "100%" }} />
            </label>
            {error && <p className="error-text">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={submitting || !dob} style={{ width: "100%", marginTop: 8 }}>
              {submitting ? t("tournamentJoin.submitting") : t("tournamentJoin.submit")}
            </button>
            <button type="button" className="link-btn" onClick={() => setPicked(null)} style={{ marginTop: 8 }}>
              {t("tournamentJoin.changeName")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
