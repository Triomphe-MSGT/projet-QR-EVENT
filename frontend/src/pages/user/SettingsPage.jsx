import { Link } from "react-router-dom";
import { ChevronRight, FileText, Heart, HelpCircle, Info, KeyRound, LogIn, Mail, Scale, ShieldCheck } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import Avatar from "../../components/ui/Avatar";
import ThemeSetting from "../../features/theme/ThemeSetting";
import { useNavigation } from "../../components/layout/useNavigation";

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
    <MainLayout title="Paramètres">
      <div className="mx-auto max-w-xl">
        <h1 className="page-title hidden md:block">Paramètres</h1>

        <div className="mt-2 overflow-hidden rounded-2xl border border-ink-100 bg-surface md:mt-6">
          {token ? (
            <Link to="/user-profile" className="flex items-center gap-4 px-4 py-4 transition active:bg-ink-100">
              <Avatar user={user} size={56} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold text-ink-950">{user?.nom || user?.name || "Mon profil"}</span>
                <span className="block truncate text-[13px] text-ink-500">{user?.email}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-300" />
            </Link>
          ) : (
            <Link to="/login" className="flex items-center gap-4 px-4 py-4 transition active:bg-ink-100">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sunset text-white"><LogIn className="h-6 w-6" /></span>
              <span className="flex-1">
                <span className="block text-[17px] font-semibold text-ink-950">Se connecter</span>
                <span className="block text-[13px] text-ink-500">Billets, favoris et suggestions</span>
              </span>
              <ChevronRight className="h-4 w-4 text-ink-300" />
            </Link>
          )}
        </div>

        <section className="mt-6">
          <h2 className="mb-2 px-4 font-sans text-[13px] font-semibold text-coral">Thème</h2>
          <ThemeSetting />
        </section>

        {token && (
          <Group title="Préférences">
            <Row to="/centres-interet" icon={Heart} label="Centres d'intérêt" hint="Catégories mises en avant pour vous" />
          </Group>
        )}

        {token && (
          <Group title="Compte">
            <Row to="/account-settings" icon={KeyRound} label="Mot de passe et suppression du compte" />
          </Group>
        )}

        <Group title="Aide et informations">
          <Row to="/contact" icon={Mail} label="Nous contacter" hint="Écrire à l'équipe QR-Event" />
          <Row to="/qrevent_help" icon={HelpCircle} label="Aide" hint="Questions fréquentes" />
          <Row to="/a-propos" icon={Info} label="À propos de QR-Event" />
        </Group>

        <Group title="Informations légales">
          <Row to="/confidentialite" icon={ShieldCheck} label="Politique de confidentialité" hint="Comment nous utilisons vos données" />
          <Row to="/cgu" icon={FileText} label="Conditions d'utilisation" />
          <Row to="/mentions-legales" icon={Scale} label="Mentions légales" />
        </Group>

        <p className="mt-8 text-center text-xs text-ink-400">QR-Event</p>
      </div>
    </MainLayout>
  );
};

export default SettingsPage;
