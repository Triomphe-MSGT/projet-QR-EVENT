import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, User, Settings, HelpCircle, LogOut, Shield, Sparkles, Ticket, Heart } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { logout } from "../../slices/authSlice";
import Avatar from "../ui/Avatar";
import Logo from "../ui/Logo";
import NotificationBell from "./NotificationBell";
import { useNavigation, isTabActive } from "./useNavigation";
import { Button } from "@/components/ui/button";

export const HomeLogo = ({ light = false }) => (
  <Link to="/home" className="shrink-0" aria-label="QR-Event, accueil">
    <Logo light={light} />
  </Link>
);

/**
 * Barre du haut. Web : logo, liens, bouton « Créer », notifications, menu du compte.
 * Mobile : logo et notifications seulement (la navigation est dans la barre d'onglets).
 */
const Navbar = ({ hideOnMobile = false }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { token, user, role, isCreator, tabs } = useNavigation();

  const handleLogout = () => {
    dispatch(logout());
    queryClient.clear();
    navigate("/login");
  };

  const desktopLinks = tabs.filter((t) => t.path !== "/user-profile" && t.path !== "/login");

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b border-ink-100 bg-white md:border-ink-100/70 md:bg-white/75 md:backdrop-blur-xl ${hideOnMobile ? "hidden md:block" : ""}`}
      style={{ paddingTop: "var(--sat)" }}
    >
      <div className="page flex h-14 items-center gap-6 md:h-[68px]">
        <HomeLogo />

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 rounded-full bg-ink-100/70 p-1 md:flex">
          {desktopLinks.map((link) => {
            const active = isTabActive(link, pathname);
            return (
              <Link
                key={link.path}
                to={link.path}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${active ? "bg-white text-ink-950 shadow-card" : "text-ink-500 hover:text-ink-900"}`}
              >
                {link.label === "Billets" ? "Mes billets" : link.label === "Gérer" ? "Tableau de bord" : link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {isCreator && (
            <Button asChild size="sm" className="hidden md:inline-flex"><Link to="/createevent">
              <Plus className="h-4 w-4" /> Créer un événement
            </Link></Button>
          )}

          {!token ? (
            <Button asChild size="sm"><Link to="/login">Se connecter</Link></Button>
          ) : (
            <>
              <NotificationBell />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="Mon compte" className="hidden items-center rounded-full p-0.5 transition hover:ring-4 hover:ring-ink-100 md:flex">
                    <Avatar user={user} size={34} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel className="flex items-center gap-3">
                    <Avatar user={user} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{user?.name || user?.nom || "Mon compte"}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{role}</span>
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => navigate("/user-profile")}><User /> Profil</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/my-qrcodes")}><Ticket /> Mes billets</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/favoris")}><Heart /> Mes favoris</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/account-settings")}><Settings /> Paramètres</DropdownMenuItem>
                  {role === "Administrateur" && <DropdownMenuItem onSelect={() => navigate("/admin")}><Shield /> Administration</DropdownMenuItem>}
                  {role === "Participant" && <DropdownMenuItem onSelect={() => navigate("/user-profile")}><Sparkles /> Devenir organisateur</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => navigate("/qrevent_help")}><HelpCircle /> Aide</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive onSelect={handleLogout}><LogOut /> Se déconnecter</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
