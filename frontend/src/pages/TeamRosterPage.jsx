import { useEffect, useState } from "react";
import api from "../api/axios";
import { resolveFileUrl } from "../utils/fileUrl";
import { useLanguage } from "../i18n/LanguageContext";

const ROLE_LABELS = {
  PLAYER: ["role.PLAYER", "កីឡាករ (Player)"],
  "HEAD COACH": ["role.HEAD_COACH", "គ្រូបង្វឹក (Head Coach)"],
  HEAD_COACH: ["role.HEAD_COACH", "គ្រូបង្វឹក (Head Coach)"],
  "ASSISTAN COACH": ["role.ASSISTAN_COACH", "គ្រូជំនួយ (Assistant Coach)"],
  ASSISTAN_COACH: ["role.ASSISTAN_COACH", "គ្រូជំនួយ (Assistant Coach)"],
  TECHNICAL: ["role.TECHNICAL", "បច្ចេកទេស (Technical)"],
  MEDIC: ["role.MEDIC", "ពេទ្យ (Medic)"],
};

function roleLabel(role, t) {
  const map = ROLE_LABELS[role];
  if (map) return t(map[0], map[1]);
  return role || "—";
}

function statusLabel(status, t) {
  if (status === "approved" || status === "verified") {
    return t("status.approved", "បានបញ្ជាក់");
  }
  return t("status.pending", "រង់ចាំពិនិត្យ");
}

function printImageUrl(url) {
  if (!url) return "";
  const resolved = resolveFileUrl(url);
  if (!resolved) return "";
  if (/^https?:\/\//i.test(resolved) && resolved.includes("/image/upload/")) {
    return resolved.replace("/image/upload/", "/image/upload/q_auto:best,f_auto,w_1400,c_limit/");
  }
  return resolved;
}

function formatDob(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("km-KH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function getAthleteDocuments(r) {
  const docs = [];
  const pushDoc = (d) => {
    if (!d) return;
    const rawUrl =
      typeof d === "string"
        ? d
        : d.fileUrl || d.url || d.imageUrl || d.secure_url || "";
    const label =
      typeof d === "string"
        ? "ឯកសារកំណត់អត្តសញ្ញាណ"
        : d.label || d.title || d.name || "ឯកសារកំណត់អត្តសញ្ញាណ";
    if (rawUrl && !docs.some((item) => item.fileUrl === rawUrl)) {
      docs.push({
        _id: d._id,
        label,
        fileUrl: rawUrl,
        resourceType: d.resourceType || "image",
      });
    }
  };

  if (Array.isArray(r?.supportingDocuments)) {
    r.supportingDocuments.forEach(pushDoc);
  }
  if (Array.isArray(r?.pendingChanges?.supportingDocuments)) {
    r.pendingChanges.supportingDocuments.forEach(pushDoc);
  }

  return docs;
}

export default function TeamRosterPage() {
  const { t } = useLanguage();
  const [roster, setRoster] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get("/athletes")
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.rows)
          ? res.data.rows
          : Array.isArray(res.data?.athletes)
          ? res.data.athletes
          : [];
        setRoster(list);
        setSelectedIds(new Set(list.map((r, i) => r.assignmentId || `${r._id}-${i}`)));
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.response?.data?.message || err?.message || "Failed to load athletes");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rowKey = (r, idx) => r.assignmentId || `${r._id}-${idx}`;
  const teams = [...new Set(roster.map((r) => r.team).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const visibleRoster = selectedTeam ? roster.filter((r) => r.team === selectedTeam) : roster;

  const toggleSelect = (key) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) =>
      prev.size === visibleRoster.length && visibleRoster.every((r, i) => prev.has(rowKey(r, roster.indexOf(r))))
        ? new Set()
        : new Set([...prev, ...visibleRoster.map((r) => rowKey(r, roster.indexOf(r)))])
    );
  };

  const handlePrint = () => {
    setShowPreview(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  if (loading) {
    return (
      <div className="container dash-body">
        <p>{t("common.loading", "កំពុងផ្ទុក...")}</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className="container dash-body">
        <p style={{ color: "crimson" }}>
          {t("common.error", "បញ្ហា")}: {error}
        </p>
      </div>
    );
  }
  if (roster.length === 0) {
    return (
      <div className="container dash-body">
        <p>{t("teamRoster.noData", "មិនមានទិន្នន័យកីឡាករទេ")}</p>
      </div>
    );
  }

  const selectedRoster = visibleRoster.filter((r) => selectedIds.has(rowKey(r, roster.indexOf(r))));
  const teamName = selectedRoster.length > 0 ? selectedRoster[0].team || "" : "";

  return (
    <div className="container dash-body roster-page-wrapper">
      <style>{`
        .kh-title {
          font-family: "Khmer OS Muol Light", "Khmer OS Muol", serif;
        }
        .kh-body {
          font-family: "Khmer OS", "Khmer OS Siemreap", sans-serif;
        }
        .a4-preview-backdrop {
          margin-top: 22px;
          padding: 28px;
          background: #e5e5e0;
          border-radius: 10px;
          max-height: 78vh;
          overflow-y: auto;
          border: 1px solid #ccc7ba;
        }
        .a4-sheet {
          width: 210mm;
          min-height: 297mm;
          margin: 0 auto;
          background: #ffffff;
          color: #111827;
          padding: 15mm 15mm;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.14);
          box-sizing: border-box;
        }
        .a4-row {
          display: flex;
          align-items: center;
          gap: 12px;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 10px 12px;
          margin-bottom: 12px;
          background: #fff;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .a4-seq {
          width: 30px;
          text-align: center;
          font-weight: 700;
          font-size: 13px;
          color: #1e3a8a;
          flex-shrink: 0;
        }
        .a4-photo {
          width: 68px;
          height: 85px;
          object-fit: cover;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          background: #f3f4f6;
          flex-shrink: 0;
        }
        .a4-photo-placeholder {
          width: 68px;
          height: 85px;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          background: #f3f4f6;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          color: #9ca3af;
          flex-shrink: 0;
        }
        .a4-info {
          flex: 1;
          min-width: 0;
          font-size: 11.5px;
          line-height: 1.65;
        }
        .a4-docs {
          width: 225px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          gap: 6px;
          align-items: flex-end;
        }
        .a4-doc-img {
          width: 220px;
          height: 132px;
          object-fit: contain;
          border-radius: 5px;
          border: 1px solid #94a3b8;
          background: #f8fafc;
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm;
          }
          body * {
            visibility: hidden;
          }
          #a4-print-area,
          #a4-print-area * {
            visibility: visible;
          }
          #a4-print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 0;
            box-shadow: none;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Top Controls (Screen Only) */}
      <div className="dash-header no-print">
        <div>
          <h2 className="kh-title">{t("teamRoster.title", "បញ្ជីឈ្មោះកីឡាករ")}</h2>
          <p className="kh-body">
            {t(
              "teamRoster.subtitle",
              "ជ្រើសរើសកីឡាករដែលត្រូវលេង រួចពិនិត្យ និងបោះពុម្ពជាក្រដាស A4"
            )}
          </p>
        </div>
        <div className="dash-actions" style={{ gap: 8, display: "flex", flexWrap: "wrap" }}>
          {teams.length > 1 && (
            <select className="kh-body" value={selectedTeam} onChange={(e) => setSelectedTeam(e.target.value)} aria-label={t("teamRoster.filterTeam", "Filter by team")}>
              <option value="">{t("teamRoster.filterAllTeams", "All teams")}</option>
              {teams.map((team) => <option key={team} value={team}>{team}</option>)}
            </select>
          )}
          <button className="btn btn-outline kh-body" onClick={toggleSelectAll}>
            {visibleRoster.length > 0 && visibleRoster.every((r) => selectedIds.has(rowKey(r, roster.indexOf(r))))
              ? t("teamRoster.selectNone", "ដកការជ្រើសរើសទាំងអស់")
              : t("teamRoster.selectAll", "ជ្រើសរើសទាំងអស់")}
          </button>
          <button
            className="btn btn-outline kh-body"
            onClick={() => setShowPreview((v) => !v)}
            disabled={selectedRoster.length === 0}
          >
            {showPreview
              ? "បិទ Print Preview"
              : `មើល Print Preview (${selectedRoster.length})`}
          </button>
          <button
            className="btn btn-primary kh-body"
            onClick={handlePrint}
            disabled={selectedRoster.length === 0}
          >
            បោះពុម្ព A4 ({selectedRoster.length})
          </button>
        </div>
      </div>

      <p className="kh-body no-print" style={{ marginBottom: 10, fontSize: 14, color: "#555" }}>
        បានជ្រើសរើសកីឡាករចំនួន <strong>{selectedRoster.length}</strong> / {visibleRoster.length} នាក់
      </p>

      {/* Selection Table (Screen Only) */}
      <div className="no-print" style={{ overflowX: "auto" }}>
        <table className="athletes kh-body">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={visibleRoster.length > 0 && visibleRoster.every((r) => selectedIds.has(rowKey(r, roster.indexOf(r))))}
                  onChange={toggleSelectAll}
                />
              </th>
              <th>{t("teamRoster.colNo", "ល.រ")}</th>
              <th>{t("teamRoster.colPhoto", "រូបភាព")}</th>
              <th>{t("teamRoster.colName", "ឈ្មោះកីឡាករ")}</th>
              <th>{t("teamRoster.colPlayer", "តួនាទី")}</th>
              <th>{t("teamRoster.colJerseyNumber", "លេខអាវ")}</th>
              <th>{t("teamRoster.colJerseyName", "ឈ្មោះអាវ")}</th>
              <th>{t("teamRoster.colDocument", "ឯកសារកំណត់អត្តសញ្ញាណ")}</th>
              <th>{t("teamRoster.colStatus", "ស្ថានភាព")}</th>
            </tr>
          </thead>
          <tbody>
            {visibleRoster.map((r) => {
              const idx = roster.indexOf(r);
              const key = rowKey(r, idx);
              const isSelected = selectedIds.has(key);
              const docs = getAthleteDocuments(r);
              return (
                <tr
                  key={key}
                  style={{ background: isSelected ? "rgba(30, 58, 138, 0.04)" : "transparent" }}
                >
                  <td>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(key)}
                    />
                  </td>
                  <td>{idx + 1}</td>
                  <td>
                    {r.photoUrl ? (
                      <img
                        src={resolveFileUrl(r.photoUrl)}
                        alt={r.fullName}
                        style={{
                          width: 42,
                          height: 50,
                          objectFit: "cover",
                          borderRadius: 4,
                          border: "1px solid var(--line)",
                          background: "#eee",
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 42,
                          height: 50,
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 20,
                          color: "#aaa",
                          background: "#f3f4f6",
                        }}
                      >
                        👤
                      </div>
                    )}
                  </td>
                  <td>
                    {r.khmerName && (
                      <div className="kh-title" style={{ fontSize: 13.5, color: "var(--navy)" }}>
                        {r.khmerName}
                      </div>
                    )}
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{r.fullName || "—"}</div>
                  </td>
                  <td>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "2px 8px",
                        borderRadius: 20,
                        fontSize: 12.5,
                        fontWeight: 600,
                        background: "#efe9da",
                        color: "var(--navy)",
                      }}
                    >
                      {roleLabel(r.role, t)}
                    </span>
                  </td>
                  <td>{r.jerseyNumber ?? "—"}</td>
                  <td>{r.khmerName || r.fullName || "—"}</td>
                  <td>
                    {docs.length > 0
                      ? docs.map((d) => d.label).join(", ")
                      : t("teamRoster.docNone", "មិនមាន")}
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        r.approvalStatus === "approved" ? "verified" : "pending"
                      }`}
                    >
                      {statusLabel(r.approvalStatus, t)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Scrollable A4 Print Preview & Actual Print Area */}
      {(showPreview || selectedRoster.length > 0) && (
        <div
          className={showPreview ? "a4-preview-backdrop" : ""}
          style={showPreview ? {} : { position: "absolute", left: "-9999px", top: 0 }}
        >
          <div id="a4-print-area" className="a4-sheet">
            <div
              style={{
                textAlign: "center",
                marginBottom: 16,
                borderBottom: "2px solid #1e3a8a",
                paddingBottom: 10,
              }}
            >
              <div className="kh-title" style={{ fontSize: 16, color: "#1e3a8a" }}>
                បញ្ជីរាយនាមកីឡាករ និងឯកសារកំណត់អត្តសញ្ញាណ
              </div>
              <div className="kh-body" style={{ fontSize: 12.5, color: "#374151", marginTop: 4 }}>
                {teamName ? `ក្រុម៖ ${teamName}  |  ` : ""}
                សរុបកីឡាករចូលរួម៖ {selectedRoster.length} នាក់
              </div>
            </div>

            {selectedRoster.map((r, idx) => {
              const docs = getAthleteDocuments(r);
              return (
                <div key={rowKey(r, idx)} className="a4-row">
                  <div className="a4-seq kh-title">#{idx + 1}</div>

                  {r.photoUrl ? (
                    <img
                      src={printImageUrl(r.photoUrl)}
                      alt={r.fullName || "Player"}
                      className="a4-photo"
                    />
                  ) : (
                    <div className="a4-photo-placeholder">👤</div>
                  )}

                  <div className="a4-info kh-body">
                    {r.khmerName && (
                      <div className="kh-title" style={{ fontSize: 13.5, color: "#111827" }}>
                        {r.khmerName}
                      </div>
                    )}
                    <div style={{ fontWeight: 700, fontSize: 12.5, color: "#1f2937" }}>
                      {r.fullName || "—"}
                    </div>
                    <div>
                      <strong>តួនាទី៖</strong> {roleLabel(r.role, t)}  | {" "}
                      <strong>លេខអាវ៖</strong> {r.jerseyNumber ?? "—"}  | {" "}
                      <strong>ឈ្មោះអាវ៖</strong> {r.khmerName || r.fullName || "—"}
                    </div>
                    <div>
                      <strong>ថ្ងៃខែឆ្នាំកំណើត៖</strong> {formatDob(r.dateOfBirth)}
                      {r.verifyId ? ` | ID៖ ${r.verifyId}` : ""}
                    </div>
                    {(r.placeOfBirth || r.address) && (
                      <div>
                        {r.placeOfBirth ? `ទីកន្លែងកំណើត៖ ${r.placeOfBirth}` : ""}
                        {r.placeOfBirth && r.address ? " | " : ""}
                        {r.address ? `ទីលំនៅ៖ ${r.address}` : ""}
                      </div>
                    )}
                  </div>

                  <div className="a4-docs kh-body">
                    {docs.length === 0 ? (
                      <span style={{ fontSize: 11.5, color: "#9ca3af" }}>
                        គ្មានឯកសារកំណត់អត្តសញ្ញាណ
                      </span>
                    ) : (
                      docs.map((d, dIdx) => {
                        const imgSrc = printImageUrl(d.fileUrl);
                        const isPdf =
                          d.resourceType === "raw" ||
                          (typeof d.fileUrl === "string" && /\.pdf($|\?)/i.test(d.fileUrl));
                        if (!imgSrc) {
                          return (
                            <span key={dIdx} style={{ fontSize: 11, color: "#4b5563" }}>
                              {d.label}
                            </span>
                          );
                        }
                        return (
                          <div key={d._id || dIdx} style={{ textAlign: "right" }}>
                            {isPdf ? (
                              <a
                                href={imgSrc}
                                target="_blank"
                                rel="noreferrer"
                                style={{
                                  display: "inline-block",
                                  padding: "8px 12px",
                                  border: "1px solid #94a3b8",
                                  borderRadius: 5,
                                  fontSize: 11.5,
                                  color: "#1e3a8a",
                                  textDecoration: "none",
                                  background: "#f8fafc",
                                }}
                              >
                                📄 {d.label}
                              </a>
                            ) : (
                              <img
                                src={imgSrc}
                                alt={d.label}
                                className="a4-doc-img"
                              />
                            )}
                            {d.label && (
                              <div style={{ fontSize: 10.5, color: "#4b5563", marginTop: 2 }}>
                                {d.label}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
