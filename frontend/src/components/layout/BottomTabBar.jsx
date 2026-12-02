import { Link, useLocation } from "react-router-dom";
import { useNavigation, isTabActive } from "./useNavigation";

/** Barre d'onglets flottante (mobile uniquement) : pilule en verre dépoli, onglet actif en dégradé. */
const BottomTabBar = () => {
  const { pathname } = useLocation();
  const { tabs } = useNavigation();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-3 z-40 md:hidden"
      style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <ul className="mx-auto flex max-w-md items-center justify-around rounded-full border border-white/60 bg-white/80 p-1.5 shadow-float backdrop-blur-xl">
        {tabs.map((tab) => {
          const active = isTabActive(tab, pathname);
          const Icon = tab.icon;
          return (
            <li key={tab.path} className="flex-1">
              <Link
                to={tab.path}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[10.5px] font-semibold transition ${active ? "text-coral" : "text-ink-500"}`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full transition ${active ? "bg-sunset text-white shadow-glow" : ""}`}>
                  <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.3 : 1.9} />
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
