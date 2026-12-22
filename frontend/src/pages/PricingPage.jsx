import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios";
import { useLanguage } from "../i18n/LanguageContext";
import { useAuth } from "../context/AuthContext";
import TeamSubscriptionSettings from "../components/TeamSubscriptionSettings";

const TELEGRAM_USERNAME = "sambrathnajr";

// Public pricing page. Admins can also configure each team's subscription here.
export default function PricingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [services, setServices] = useState(null);
  const [teamSubscription, setTeamSubscription] = useState(null);
  const [teamSubscriptionLoading, setTeamSubscriptionLoading] = useState(false);
  const [teamSubscriptionError, setTeamSubscriptionError] = useState("");
  const [teams, setTeams] = useState([]);
  const [teamsLoaded, setTeamsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/services/pricing")
      .then(({ data: serviceData }) => {
        setServices(serviceData);
      })
      .catch((err) => setError(err.response?.data?.message || t("pricingPage.failedToLoad")))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    api.get("/teams", { noCoachMode: true })
      .then(({ data }) => setTeams(data || []))
      .catch((err) => setError(err.response?.data?.message || t("common.failedToLoad")))
      .finally(() => setTeamsLoaded(true));
  }, [user?.role, t]);

  useEffect(() => {
    if (user?.role !== "HEAD_COACH") return;
    setTeamSubscriptionLoading(true);
    api.get("/teams/mine/subscription")
      .then(({ data }) => setTeamSubscription(data))
      .catch((err) => setTeamSubscriptionError(err.response?.data?.message || t("pricingPage.failedToLoad")))
      .finally(() => setTeamSubscriptionLoading(false));
  }, [user?.role, t]);

  // "Contact Admin" placeholder for any service price not filled in yet.
  const money = (value, suffix = "") =>
    value == null ? t("pricingPage.contactForPrice") : `$${value}${suffix}`;

  const contactHref = `https://t.me/${TELEGRAM_USERNAME}`;

  return (
    <div className="container pricing-page">
      <div className="pricing-hero">
        <h1>{t("pricingPage.title")}</h1>
        <p>{t("pricingPage.subtitle")}</p>
      </div>

      <section className="pricing-subscription-entry card">
        <div>
          <h2>{t("pricingPage.subscriptionHeading")}</h2>
          <p>{t("pricingPage.subscriptionIntro")}</p>
          {user?.role === "HEAD_COACH" && !teamSubscriptionLoading && teamSubscription && (() => {
            const sub = teamSubscription.subscription || {};
            const price = sub.currency === "KHR"
              ? `៛${Math.round(sub.amount || 0).toLocaleString("en-US")}`
              : `$${Number(sub.amount || 0).toFixed(2)}`;
            return <div className="pricing-subscription-summary">
              <strong>{teamSubscription.team}</strong>
              {sub.amount > 0 && <span>{price} · {sub.durationDays || 365} {t("pricingPage.days")}</span>}
              {sub.features?.length > 0 && <span>{sub.features.length} {t("pricingPage.featuresIncluded")}</span>}
              {sub.status === "active" && sub.expiresAt && <span>{t("pricingPage.activeUntil")}: {new Date(sub.expiresAt).toLocaleDateString(language === "km" ? "km-KH" : "en-US")}</span>}
            </div>;
          })()}
          {teamSubscriptionLoading && <p>{t("common.loading")}</p>}
          {teamSubscriptionError && <p className="error-text">{teamSubscriptionError}</p>}
        </div>
        {user?.role === "HEAD_COACH" ? (
          <Link to="/team-subscription" className="btn btn-primary">{t("pricingPage.manageSubscription")}</Link>
        ) : user?.role === "ADMIN" ? (
          <a href="#subscription-settings" className="btn btn-primary">{t("pricingPage.manageSubscription")}</a>
        ) : (
          <Link to="/login" className="btn btn-primary">{t("pricingPage.coachSignIn")}</Link>
        )}
      </section>

      {loading && <p>{t("common.loading")}</p>}
      {error && <p className="error-text">{error}</p>}

      {!loading && !error && (
        <>
          {user?.role === "ADMIN" && (
            <section className="pricing-admin-settings" id="subscription-settings">
              <h2 className="pricing-section-title">{t("pricingPage.adminSubscriptionSettings")}</h2>
              <p className="pricing-section-intro">{t("pricingPage.adminSubscriptionSettingsIntro")}</p>
              {!teamsLoaded ? <p>{t("common.loading")}</p> : teams.length === 0 ? <p>{t("pricingPage.noTeams")}</p> : teams.map((team) => (
                <TeamSubscriptionSettings
                  key={`${team._id}:${team.subscription?.amount}:${team.subscription?.durationDays}:${team.subscription?.expiresAt}`}
                  team={team}
                  onSaved={(subscription) => setTeams((items) => items.map((item) => item._id === team._id ? { ...item, subscription } : item))}
                />
              ))}
            </section>
          )}
          <h2 className="pricing-section-title">{t("pricingPage.servicesHeading")}</h2>
          <p className="pricing-section-intro">{t("pricingPage.servicesIntro")}</p>

          <div className="pricing-grid pricing-grid-services">
            <div className="pricing-card">
              <h3 className="pricing-card-name">{t("pricingPage.refereeTitle")}</h3>
              <p className="pricing-card-cap">{t("pricingPage.refereeDesc")}</p>
              <p className="pricing-card-price">
                {services?.referee?.basePrice == null ? (
                  <span className="pricing-amount pricing-amount-contact">{t("pricingPage.contactForPrice")}</span>
                ) : (
                  <>
                    <span className="pricing-amount">${services.referee.basePrice}</span>
                    <span className="pricing-per">/{t("pricingPage.perMatchShort")}</span>
                  </>
                )}
              </p>
              <p className="pricing-card-billed">{t("pricingPage.refereeBase")}</p>
              <ul className="pricing-card-cycles">
                <li>
                  {t("pricingPage.refereeDistance")}:{" "}
                  <strong>{money(services?.referee?.pricePerKm, `/${t("pricingPage.perKmShort")}`)}</strong>
                </li>
                <li>
                  {t("pricingPage.refereeExtraMatch")}:{" "}
                  <strong>{money(services?.referee?.additionalMatchRate, `/${t("pricingPage.perMatchShort")}`)}</strong>
                </li>
              </ul>
            </div>

            <div className="pricing-card">
              <h3 className="pricing-card-name">{t("pricingPage.trophyTitle")}</h3>
              <p className="pricing-card-cap">{t("pricingPage.trophyDesc")}</p>
              <p className="pricing-card-price">
                {services?.trophy?.basePrice == null ? (
                  <span className="pricing-amount pricing-amount-contact">{t("pricingPage.contactForPrice")}</span>
                ) : (
                  <>
                    <span className="pricing-amount">${services.trophy.basePrice}</span>
                    <span className="pricing-per">/{t("pricingPage.perEventShort")}</span>
                  </>
                )}
              </p>
              <p className="pricing-card-billed">{t("pricingPage.trophyBase")}</p>
              <ul className="pricing-card-cycles">
                <li>
                  {t("pricingPage.trophyPerItem")}:{" "}
                  <strong>{money(services?.trophy?.pricePerItem, `/${t("pricingPage.perItemShort")}`)}</strong>
                </li>
              </ul>
            </div>

            <div className="pricing-card">
              <h3 className="pricing-card-name">{t("pricingPage.posterTitle")}</h3>
              <p className="pricing-card-cap">{t("pricingPage.posterDesc")}</p>
              <p className="pricing-card-price">
                {services?.poster?.basePrice == null ? (
                  <span className="pricing-amount pricing-amount-contact">{t("pricingPage.contactForPrice")}</span>
                ) : (
                  <>
                    <span className="pricing-amount">${services.poster.basePrice}</span>
                    <span className="pricing-per">/{t("pricingPage.perDesignShort")}</span>
                  </>
                )}
              </p>
              <p className="pricing-card-billed">{t("pricingPage.posterBase")}</p>
            </div>

            <div className="pricing-card pricing-card-link">
              <h3 className="pricing-card-name">{t("pricingPage.shopTitle")}</h3>
              <p className="pricing-card-cap">{t("pricingPage.shopDesc")}</p>
              <Link to="/shop" className="btn btn-primary pricing-card-link-btn">
                {t("pricingPage.shopCta")}
              </Link>
            </div>
          </div>

          <p className="pricing-contact-note">
            {t("pricingPage.servicesContactNote")}{" "}
            <a href={contactHref} target="_blank" rel="noopener noreferrer">
              Telegram
            </a>
          </p>
        </>
      )}
    </div>
  );
}
