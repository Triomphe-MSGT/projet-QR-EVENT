import { useMemo } from "react";
import { useSelector } from "react-redux";
import { Home, Compass, Ticket, User, LayoutDashboard, ScanLine } from "lucide-react";
import { useUserProfile } from "../../hooks/useUserProfile";

/**
 * Liens de navigation selon le rôle, partagés par la barre du haut (web)
 * et la barre d'onglets (mobile).
 */
export const useNavigation = () => {
  const { token, user: reduxUser } = useSelector((state) => state.auth);
  const { data: queryUser } = useUserProfile({ enabled: !!token });
  const user = queryUser || reduxUser;
  const role = user?.role || "Participant";
  const isCreator = !!token && (role === "Organisateur" || role === "Administrateur");

  const tabs = useMemo(() => {
    const base = [
      { label: "Accueil", path: "/home", icon: Home, match: ["/home", "/"] },
      { label: "Explorer", path: "/events", icon: Compass, match: ["/events", "/categories", "/filters", "/past-events"] },
    ];
    const creator = [
      { label: "Gérer", path: "/dashboard", icon: LayoutDashboard, match: ["/dashboard", "/createevent", "/organizer"] },
      { label: "Scanner", path: "/scan", icon: ScanLine, match: ["/scan"] },
    ];
    const tickets = { label: "Billets", path: "/my-qrcodes", icon: Ticket, match: ["/my-qrcodes"] };
    const profile = token
      ? { label: "Profil", path: "/user-profile", icon: User, match: ["/user-profile", "/account-settings", "/admin", "/qrevent_help"] }
      : { label: "Connexion", path: "/login", icon: User, match: ["/login"] };
    return isCreator ? [...base, ...creator, profile] : [...base, tickets, profile];
  }, [token, isCreator]);

  return { token, user, role, isCreator, tabs };
};

export const isTabActive = (tab, pathname) =>
  tab.match.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));
