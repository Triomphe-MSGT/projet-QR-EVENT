import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";
import Logo from "../ui/Logo";
import NotificationBell from "./NotificationBell";
import AppMenu from "./AppMenu";
import { useNavigation, isTabActive, isTabRoot } from "./useNavigation";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

export const HomeLogo = ({ light = false }) => (
  <Link to="/home" className="shrink-0" aria-label={t("QR-Event, accueil")}>
    <Logo light={light} />
  </Link>
);

/** Retour à l'écran précédent ; sans historique (lien ouvert directement), retour à l'accueil. */
export const useGoBack = () => {
  const navigate = useNavigate();
  return () => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/home", { replace: true }));
};

/**
 * Barre du haut, à la manière de WhatsApp.
 *  - Écran principal d'un onglet : logo, cloche, menu « ⋮ ».
 *  - Écran secondaire (mobile) : bouton retour et titre de l'écran.
 *  - Ordinateur : logo, onglets, « Créer », cloche, menu.
 */
const Navbar = ({ hideOnMobile = false, title, brand = false }) => {
  const { pathname } = useLocation();
  const goBack = useGoBack();
  const { token, isCreator, tabs } = useNavigation();
  const root = isTabRoot(tabs, pathname);
  // Barre « couleur de l'appli » (mobile) : transparente sur l'en-tête colorée, pleine couleur dès qu'on défile
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!brand) return undefined;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [brand]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-ink-100 bg-surface md:border-ink-100/70 md:bg-surface/80 md:backdrop-blur-xl ${hideOnMobile ? "hidden md:block" : ""} ${
        brand ? `on-brand max-md:border-transparent ${scrolled ? "max-md:bg-sunset max-md:shadow-card" : "max-md:bg-transparent"}` : ""
      }`}
      style={{ paddingTop: "var(--sat)" }}
    >
      <div className="page flex h-14 items-center gap-2 md:h-[68px] md:gap-6">
        {root ? (
          <HomeLogo />
        ) : (
          <>
            <Button variant="ghost" size="icon" aria-label={t("Retour")} onClick={goBack} className="-ml-2 md:hidden">
              <ArrowLeft className="h-[22px] w-[22px]" />
            </Button>
            <span className="min-w-0 flex-1 truncate font-sans text-[17px] font-semibold text-ink-950 md:hidden">{title}</span>
            <span className="hidden md:block"><HomeLogo /></span>
          </>
        )}

        <nav aria-label={t("Navigation principale")} className="hidden items-center gap-1 rounded-full bg-ink-100/70 p-1 md:flex">
          {tabs.map((tab) => {
            const active = isTabActive(tab, pathname);
            return (
              <Link
                key={tab.path}
                to={tab.path}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${active ? "bg-surface text-ink-950 shadow-card" : "text-ink-500 hover:text-ink-900"}`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="brand-actions ml-auto flex items-center gap-0.5 sm:gap-1">
          {isCreator && (
            <Button asChild size="sm" className="hidden md:inline-flex">
              <Link to="/createevent"><Plus className="h-4 w-4" />{" "}{t("Créer un événement")}</Link>
            </Button>
          )}
          {token ? <NotificationBell /> : (
            <Button asChild size="sm" variant="ghost" className="font-semibold text-coral"><Link to="/login">{t("Se connecter")}</Link></Button>
          )}
          <AppMenu />
        </div>
      </div>
    </header>
  );
};

export default Navbar;
