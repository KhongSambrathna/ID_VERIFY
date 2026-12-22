import { useNavigate } from "react-router-dom";
import TrustedBy from "../components/TrustedBy";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";

export default function Landing() {
  const { t } = useLanguage();
  const { isAuthed, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>{t("landing.heroTitle")}</h1>
          <p>{t("landing.heroDescription")}</p>
          <div className="cta-row">
            <a href="/search" className="btn btn-primary">
              {t("landing.findPlayerCta")}
            </a>
            {isAuthed ? (
              <a
                href="#"
                className="btn btn-outline-invert"
                onClick={(e) => {
                  e.preventDefault();
                  logout();
                  navigate("/");
                }}
              >
                {t("landing.logout")}
              </a>
            ) : (
              <a href="/login" className="btn btn-outline-invert">
                {t("landing.adminSignIn")}
              </a>
            )}
            <a href="#how" className="btn btn-outline-invert">
              {t("landing.howItWorksLink")}
            </a>
            <a href="#capabilities" className="btn btn-outline-invert">
              {t("landing.capabilitiesLink")}
            </a>
          </div>
        </div>
      </section>

      <TrustedBy />

      <section className="features" id="how">
        <div className="container">
          <h2>{t("landing.howVerificationWorksTitle")}</h2>
          <div className="grid">
            <div className="feature-card">
              <div className="num">01</div>
              <h3>{t("landing.step1Title")}</h3>
              <p>{t("landing.step1Desc")}</p>
            </div>
            <div className="feature-card">
              <div className="num">02</div>
              <h3>{t("landing.step2Title")}</h3>
              <p>{t("landing.step2Desc")}</p>
            </div>
            <div className="feature-card">
              <div className="num">03</div>
              <h3>{t("landing.step3Title")}</h3>
              <p>{t("landing.step3Desc")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="features landing-capabilities" id="capabilities">
        <div className="container">
          <h2>{t("landing.capabilitiesTitle")}</h2>
          <p>{t("landing.capabilitiesIntro")}</p>
          <div className="grid">
            <div className="feature-card"><div className="num">🔎</div><h3>{t("landing.capabilitySearchTitle")}</h3><p>{t("landing.capabilitySearchDesc")}</p></div>
            <div className="feature-card"><div className="num">🪪</div><h3>{t("landing.capabilityCardsTitle")}</h3><p>{t("landing.capabilityCardsDesc")}</p></div>
            <div className="feature-card"><div className="num">👥</div><h3>{t("landing.capabilityTeamsTitle")}</h3><p>{t("landing.capabilityTeamsDesc")}</p></div>
            <div className="feature-card"><div className="num">🏆</div><h3>{t("landing.capabilityTournamentTitle")}</h3><p>{t("landing.capabilityTournamentDesc")}</p></div>
            <div className="feature-card"><div className="num">📋</div><h3>{t("landing.capabilityAttendanceTitle")}</h3><p>{t("landing.capabilityAttendanceDesc")}</p></div>
            <div className="feature-card"><div className="num">💳</div><h3>{t("landing.capabilityPaymentsTitle")}</h3><p>{t("landing.capabilityPaymentsDesc")}</p></div>
          </div>
        </div>
      </section>

      <section className="features landing-roles">
        <div className="container">
          <h2>{t("landing.rolesTitle")}</h2>
          <div className="grid grid-4">
            <div className="feature-card"><div className="num">🛡️</div><h3>{t("landing.adminTitle")}</h3><p>{t("landing.adminDesc")}</p></div>
            <div className="feature-card"><div className="num">🧢</div><h3>{t("landing.coachTitle")}</h3><p>{t("landing.coachDesc")}</p></div>
            <div className="feature-card"><div className="num">⚽</div><h3>{t("landing.playerTitle")}</h3><p>{t("landing.playerDesc")}</p></div>
            <div className="feature-card"><div className="num">📱</div><h3>{t("landing.publicTitle")}</h3><p>{t("landing.publicDesc")}</p></div>
          </div>
          <div style={{ textAlign: "center", marginTop: 28 }}>
            <a href="/search" className="btn btn-primary">{t("landing.findPlayerCta")}</a>
          </div>
        </div>
      </section>
    </>
  );
}
