import { Link } from "react-router-dom";
import { HomeLogo } from "./Navbar";
import { LEGAL_LINKS } from "../../config/site";
import { t } from "@/i18n";

/** Pied de page sobre, affiché sur ordinateur uniquement. */
const Footer = () => (
  <footer className="mt-20 hidden border-t border-ink-100 md:block">
    <div className="page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
      <div className="space-y-2">
        <HomeLogo />
        <p className="max-w-xs text-sm text-ink-500">{t("Découvrez, réservez et entrez aux événements avec un simple QR code.")}</p>
      </div>
      <nav className="flex gap-6 text-sm text-ink-500">
        <Link to="/events" className="hover:text-ink-900">{t("Explorer")}</Link>
        <Link to="/qrevent_help" className="hover:text-ink-900">{t("Aide")}</Link>
        <Link to="/createevent" className="hover:text-ink-900">{t("Organiser")}</Link>
      </nav>
      <p className="text-sm text-ink-400">© {new Date().getFullYear()}{" "}{t("QR-Event")}</p>
    </div>
    <nav aria-label={t("Informations légales")} className="page flex flex-wrap gap-x-5 gap-y-2 pb-8 text-xs text-ink-400">
      {LEGAL_LINKS.map((l) => (
        <Link key={l.to} to={l.to} className="hover:text-ink-700">{l.label}</Link>
      ))}
    </nav>
  </footer>
);

export default Footer;
