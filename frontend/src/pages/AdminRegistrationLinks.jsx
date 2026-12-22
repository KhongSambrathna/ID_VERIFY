import RegistrationInviteManager from "../components/RegistrationInviteManager";
import { useLanguage } from "../i18n/LanguageContext";

export default function AdminRegistrationLinks() {
  const { t } = useLanguage();
  return (
    <main className="container dash-body" style={{ paddingTop: 24, paddingBottom: 40 }}>
      <h1>{t("adminDashboard.registrationLinksTab")}</h1>
      <RegistrationInviteManager />
    </main>
  );
}
