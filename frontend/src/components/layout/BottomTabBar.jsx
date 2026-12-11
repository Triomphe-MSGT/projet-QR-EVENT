import { Link, useLocation } from "react-router-dom";
import { useNavigation, isTabActive } from "./useNavigation";
import { t } from "@/i18n";

/**
 * Barre d'onglets du bas (mobile uniquement), à la manière des applications de messagerie :
 * pleine largeur, fond blanc opaque, filet en haut, icône active sur une pastille teintée.
 * Elle s'arrête au-dessus de la barre de gestes du téléphone.
 */
const BottomTabBar = () => {
  const { pathname } = useLocation();
  const { tabs } = useNavigation();
  return (
    <nav
      aria-label={t("Navigation principale")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-surface md:hidden"
      style={{ paddingBottom: "var(--sab)" }}
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch">
        {tabs.map((tab) => {
          const active = isTabActive(tab, pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.path} className="flex-1">
              <Link
                to={tab.path}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition active:bg-ink-100/60 ${active ? "text-ink-950" : "text-ink-500"}`}
              >
                <span className={`flex h-7 w-14 items-center justify-center rounded-full transition ${active ? "bg-coral/15 text-coral" : ""}`}>
                  <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.3 : 1.9} />
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default BottomTabBar;
