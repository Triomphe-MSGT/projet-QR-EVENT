import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Bookmark, Compass, HelpCircle, History, Home, LayoutDashboard, Plus, ScanLine, Settings, Shield, Sparkles, Ticket, UserRound,
} from "lucide-react";
import { useUserProfile } from "../../hooks/useUserProfile";

/**
 * Navigation partagée par la barre du haut et la barre d'onglets.
 *  - tabs : les 4 onglets du bas (Accueil, Explorer, Favoris, Paramètres) ;
 *  - menu : les entrées du menu « ⋮ » (profil, billets, outils organisateur, aide…).
 */
export const useNavigation = () => {
  const { token, user: reduxUser } = useSelector((state) => state.auth);
  const { data: queryUser } = useUserProfile({ enabled: !!token });
  const user = queryUser || reduxUser;
  const role = user?.role || "Participant";
  const isCreator = !!token && (role === "Organisateur" || role === "Administrateur");

  const tabs = useMemo(
    () => [
      { label: "Accueil", path: "/home", icon: Home, match: ["/home", "/"] },
      { label: "Explorer", path: "/events", icon: Compass, match: ["/events", "/fil", "/categories", "/filters", "/past-events"] },
      { label: "Favoris", path: "/favoris", icon: Bookmark, match: ["/favoris"] },
      { label: "Paramètres", path: "/parametres", icon: Settings, match: ["/parametres", "/account-settings", "/centres-interet"] },
    ],
    []
  );

  const menu = useMemo(() => {
    if (!token) return [{ label: "Aide", path: "/qrevent_help", icon: HelpCircle }];
    return [
      { label: "Profil", path: "/user-profile", icon: UserRound },
      { label: "Mes billets", path: "/my-qrcodes", icon: Ticket },
      ...(isCreator
        ? [
            { label: "Créer un événement", path: "/createevent", icon: Plus, group: "organizer" },
            { label: "Tableau de bord", path: "/dashboard", icon: LayoutDashboard, group: "organizer" },
            { label: "Scanner les billets", path: "/scan", icon: ScanLine, group: "organizer" },
            { label: "Historique", path: "/historique", icon: History, group: "organizer" },
          ]
        : [{ label: "Devenir organisateur", path: "/devenir-organisateur", icon: Sparkles }]),
      ...(role === "Administrateur" ? [{ label: "Administration", path: "/admin", icon: Shield, group: "organizer" }] : []),
      { label: "Aide", path: "/qrevent_help", icon: HelpCircle },
    ];
  }, [token, isCreator, role]);

  return { token, user, role, isCreator, tabs, menu };
};

export const isTabActive = (tab, pathname) =>
  tab.match.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));

/** Écran racine d'un onglet (pas de bouton retour) ? */
export const isTabRoot = (tabs, pathname) => pathname === "/" || tabs.some((t) => t.path === pathname);
