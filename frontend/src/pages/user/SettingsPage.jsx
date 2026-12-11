import { Link } from "react-router-dom";
import { ChevronRight, FileText, Heart, HelpCircle, Info, KeyRound, LogIn, Mail, Scale, ShieldCheck } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import Avatar from "../../components/ui/Avatar";
import ThemeSetting from "../../features/theme/ThemeSetting";
import LanguageSetting from "@/i18n/LanguageSetting";
import { useNavigation } from "../../components/layout/useNavigation";
import { t } from "@/i18n";

const Row = ({ to, icon: Icon, label, hint }) => (
  <li>
    <Link to={to} className="flex items-center gap-4 px-4 py-3.5 transition active:bg-ink-100 md:hover:bg-ink-50">
      <Icon className="h-5 w-5 shrink-0 text-ink-500" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] text-ink-950">{label}</span>
        {hint && <span className="block truncate text-[13px] text-ink-500">{hint}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" />
    </Link>
  </li>
);

const Group = ({ title, children }) => (
  <section className="mt-6">
    <h2 className="mb-2 px-4 font-sans text-[13px] font-semibold text-coral">{title}</h2>
    <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">{children}</ul>
  </section>
);

/** Paramètres, à la manière de WhatsApp : profil, apparence, préférences, compte, aide. */
const SettingsPage = () => {
  const { token, user } = useNavigation();

  return (
    <MainLayout title={t("Paramètres")}>
      <div className="mx-auto max-w-xl">
        <h1 className="page-title hidden md:block">{t("Paramètres")}</h1>

        <div className="mt-2 overflow-hidden rounded-2xl border border-ink-100 bg-surface md:mt-6">
          {token ? (
            <Link to="/user-profile" className="flex items-center gap-4 px-4 py-4 transition active:bg-ink-100">
              <Avatar user={user} size={56} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold text-ink-950">{user?.nom || user?.name || t("Mon profil")}</span>
                <span className="block truncate text-[13px] text-ink-500">{user?.email}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-300" />
            </Link>
          ) : (
            <Link to="/login" className="flex items-center gap-4 px-4 py-4 transition active:bg-ink-100">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sunset text-white"><LogIn className="h-6 w-6" /></span>
              <span className="flex-1">
                <span className="block text-[17px] font-semibold text-ink-950">{t("Se connecter")}</span>
                <span className="block text-[13px] text-ink-500">{t("Billets, favoris et suggestions")}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-300" />
            </Link>
          )}
        </div>

        <section className="mt-6">
          <h2 className="mb-2 px-4 font-sans text-[13px] font-semibold text-coral">{t("Thème")}</h2>
          <ThemeSetting />
        </section>

        <section className="mt-6">
          <h2 className="mb-2 px-4 font-sans text-[13px] font-semibold text-coral">{t("Langue")}</h2>
          <LanguageSetting />
        </section>

        {token && (
          <Group title={t("Préférences")}>
            <Row to="/centres-interet" icon={Heart} label={t("Centres d'intérêt")} hint={t("Catégories mises en avant pour vous")} />
          </Group>
        )}

        {token && (
          <Group title={t("Compte")}>
            <Row to="/account-settings" icon={KeyRound} label={t("Mot de passe et suppression du compte")} />
          </Group>
        )}

        <Group title={t("Aide et informations")}>
          <Row to="/contact" icon={Mail} label={t("Nous contacter")} hint={t("Écrire à l'équipe QR-Event")} />
          <Row to="/qrevent_help" icon={HelpCircle} label={t("Aide")} hint={t("Questions fréquentes")} />
          <Row to="/a-propos" icon={Info} label={t("À propos de QR-Event")} />
        </Group>

        <Group title={t("Informations légales")}>
          <Row to="/confidentialite" icon={ShieldCheck} label={t("Politique de confidentialité")} hint={t("Comment nous utilisons vos données")} />
          <Row to="/cgu" icon={FileText} label={t("Conditions d'utilisation")} />
          <Row to="/mentions-legales" icon={Scale} label={t("Mentions légales")} />
        </Group>

        <p className="mt-8 text-center text-xs text-ink-400">{t("QR-Event")}</p>
      </div>
    </MainLayout>
  );
};

export default SettingsPage;
