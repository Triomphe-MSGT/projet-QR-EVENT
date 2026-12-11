import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Bookmark, Compass, HelpCircle, History, Home, LayoutDashboard, Plus, ScanLine, Settings, Shield, Sparkles, Ticket, UserRound,
} from "lucide-react";
import { useUserProfile } from "../../hooks/useUserProfile";
import { t } from "@/i18n";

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
      { label: t("Accueil"), path: "/home", icon: Home, match: ["/home", "/"] },
      { label: t("Explorer"), path: "/events", icon: Compass, match: ["/events", "/fil", "/categories", "/filters", "/past-events"] },
      { label: t("Favoris"), path: "/favoris", icon: Bookmark, match: ["/favoris"] },
      { label: t("Paramètres"), path: "/parametres", icon: Settings, match: ["/parametres", "/account-settings", "/centres-interet"] },
    ],
    []
  );

  const menu = useMemo(() => {
    if (!token) return [{ label: t("Aide"), path: "/qrevent_help", icon: HelpCircle }];
    return [
      { label: t("Profil"), path: "/user-profile", icon: UserRound },
      { label: t("Mes billets"), path: "/my-qrcodes", icon: Ticket },
      ...(isCreator
        ? [
            { label: t("Créer un événement"), path: "/createevent", icon: Plus, group: "organizer" },
            { label: t("Tableau de bord"), path: "/dashboard", icon: LayoutDashboard, group: "organizer" },
            { label: t("Scanner les billets"), path: "/scan", icon: ScanLine, group: "organizer" },
            { label: t("Historique"), path: "/historique", icon: History, group: "organizer" },
          ]
        : [{ label: t("Devenir organisateur"), path: "/devenir-organisateur", icon: Sparkles }]),
      ...(role === "Administrateur" ? [{ label: t("Administration"), path: "/admin", icon: Shield, group: "organizer" }] : []),
      { label: t("Aide"), path: "/qrevent_help", icon: HelpCircle },
    ];
  }, [token, isCreator, role]);

  return { token, user, role, isCreator, tabs, menu };
};

export const isTabActive = (tab, pathname) =>
  tab.match.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));

/** Écran racine d'un onglet (pas de bouton retour) ? */
export const isTabRoot = (tabs, pathname) => pathname === "/" || tabs.some((tab) => tab.path === pathname);
