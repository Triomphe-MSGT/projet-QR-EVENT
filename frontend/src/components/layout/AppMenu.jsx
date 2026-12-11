import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { LogIn, LogOut, MoreVertical } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import Avatar from "../ui/Avatar";
import { logout } from "../../slices/authSlice";
import { useNavigation } from "./useNavigation";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/** Menu « ⋮ » de la barre du haut : profil, billets, outils organisateur, aide, connexion. */
const AppMenu = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { token, user, role, menu } = useNavigation();

  const signOut = () => {
    dispatch(logout());
    queryClient.clear();
    navigate("/login");
  };

  const personal = menu.filter((m) => !m.group);
  const organizer = menu.filter((m) => m.group === "organizer");
  const item = (m) => (
    <DropdownMenuItem key={m.label} onSelect={() => navigate(m.path)}>
      <m.icon /> {m.label}
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("Plus d'options")}>
          <MoreVertical className="h-[22px] w-[22px]" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {token && (
          <>
            <DropdownMenuLabel className="flex items-center gap-3">
              <Avatar user={user} size={40} />
              <span className="min-w-0">
                <span className="block truncate font-semibold">{user?.name || user?.nom || t("Mon compte")}</span>
                <span className="block text-xs font-normal text-muted-foreground">{role}</span>
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        )}
        {personal.filter((m) => m.label !== "Aide").map(item)}
        {organizer.length > 0 && <DropdownMenuSeparator />}
        {organizer.map(item)}
        <DropdownMenuSeparator />
        {personal.filter((m) => m.label === "Aide").map(item)}
        {token ? (
          <DropdownMenuItem destructive onSelect={signOut}><LogOut />{" "}{t("Se déconnecter")}</DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => navigate("/login")}><LogIn />{" "}{t("Se connecter")}</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default AppMenu;
