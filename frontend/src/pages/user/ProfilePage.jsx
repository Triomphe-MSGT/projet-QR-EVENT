import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, ChevronRight, HelpCircle, LayoutDashboard, LogOut, Pencil, Settings, Shield, Sparkles, Ticket, UserRound } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import Avatar from "../../components/ui/Avatar";
import EventTile from "../../components/ui/EventTile";
import { EmptyState, Loading } from "../../components/ui/States";
import ProfileEditModal from "../../features/user/components/ProfileEditModal";
import UpgradeToOrganizerModal from "../../features/dashboard/components/UpgradeToOrganizerModal";
import { useUpdateProfile, useUploadAvatar, useUserEvents, useUserProfile } from "../../hooks/useUserProfile";
import { logout } from "../../slices/authSlice";
import { getEventId } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";

const MenuItem = ({ to, icon: Icon, label, onClick, danger }) => {
  const content = (
    <>
      <Icon className={`h-5 w-5 ${danger ? "text-red-600" : "text-ink-500"}`} />
      <span className={`flex-1 ${danger ? "text-red-600" : ""}`}>{label}</span>
      {!danger && <ChevronRight className="h-4 w-4 text-ink-300" />}
    </>
  );
  const cls = "flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] hover:bg-ink-50";
  return to ? <Link to={to} className={cls}>{content}</Link> : <button type="button" onClick={onClick} className={cls}>{content}</button>;
};

/** Profil : identité, accès rapides selon le rôle, activité récente. */
const ProfilePage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { token } = useSelector((state) => state.auth);
  const { data: user, isLoading } = useUserProfile({ enabled: !!token });
  const { data: eventsData } = useUserEvents({ enabled: !!token });
  const update = useUpdateProfile();
  const upload = useUploadAvatar();
  const [editing, setEditing] = useState(false);
  const [upgrading, setUpgrading] = useState(false);

  const counts = useMemo(
    () => ({ organized: eventsData?.organized?.length || 0, participated: eventsData?.participated?.length || 0 }),
    [eventsData]
  );
  const recent = useMemo(
    () => [...(eventsData?.participated || [])].sort((a, b) => new Date(b.startDate) - new Date(a.startDate)).slice(0, 3),
    [eventsData]
  );

  const signOut = () => {
    dispatch(logout());
    queryClient.clear();
    navigate("/login");
  };

  if (!token) {
    return (
      <MainLayout>
        <EmptyState
          icon={UserRound}
          title="Connectez-vous"
          text="Retrouvez vos billets, vos événements et vos paramètres."
          action={<Button asChild><Link to="/login">Se connecter</Link></Button>}
        />
      </MainLayout>
    );
  }
  if (isLoading || !user) return <MainLayout><Loading /></MainLayout>;

  const role = user.role || "Participant";
  const isCreator = role === "Organisateur" || role === "Administrateur";

  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl">
        {/* Identité */}
        <section className="relative overflow-hidden rounded-[2rem] bg-night p-5 text-white sm:p-6">
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sunset opacity-60 blur-3xl" />
          <div className="relative flex items-center gap-4">
            <Avatar user={user} size={72} className="ring-4 ring-white/20" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-extrabold text-white">{user.nom || user.name}</h1>
              <p className="truncate text-sm text-white/70">{user.email}</p>
              <span className="badge badge-glass mt-2">{role}</span>
            </div>
            <button type="button" aria-label="Modifier le profil" onClick={() => setEditing(true)} className="glass-icon shrink-0">
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        </section>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="card p-4">
            <p className="font-display text-3xl font-extrabold">{counts.participated}</p>
            <p className="text-sm text-ink-500">Participations</p>
          </div>
          <div className="card p-4">
            <p className="font-display text-3xl font-extrabold">{counts.organized}</p>
            <p className="text-sm text-ink-500">Événements organisés</p>
          </div>
        </div>

        {role === "Participant" && (
          <button type="button" onClick={() => setUpgrading(true)} className="mt-4 flex w-full items-center gap-4 rounded-3xl bg-orange-50 p-4 text-left transition hover:bg-orange-100">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sunset text-white shadow-glow"><Sparkles className="h-5 w-5" /></span>
            <span className="flex-1">
              <span className="block font-semibold">Devenir organisateur</span>
              <span className="block text-sm text-ink-600">Publiez vos événements et scannez les billets.</span>
            </span>
            <ChevronRight className="h-5 w-5 text-coral" />
          </button>
        )}

        {/* Menu */}
        <nav className="card mt-6 divide-y divide-ink-100 overflow-hidden">
          <MenuItem to="/my-qrcodes" icon={Ticket} label="Mes billets" />
          <MenuItem to="/favoris" icon={Bookmark} label="Favoris" />
          {isCreator && <MenuItem to="/dashboard" icon={LayoutDashboard} label="Tableau de bord" />}
          {role === "Administrateur" && <MenuItem to="/admin" icon={Shield} label="Administration" />}
          <MenuItem to="/account-settings" icon={Settings} label="Paramètres du compte" />
          <MenuItem to="/qrevent_help" icon={HelpCircle} label="Aide" />
          <MenuItem onClick={signOut} icon={LogOut} label="Se déconnecter" danger />
        </nav>

        {/* Activité */}
        {recent.length > 0 && (
          <section className="mt-8">
            <h2 className="section-title mb-2">Dernières inscriptions</h2>
            <div className="divide-y divide-ink-100">
              {recent.map((e) => (
                <EventTile key={getEventId(e)} event={e} layout="row" showPrice={false} className="py-3" onOpen={() => navigate(`/events/${getEventId(e)}`)} />
              ))}
            </div>
          </section>
        )}
      </div>

      {editing && (
        <ProfileEditModal
          user={user}
          onClose={() => setEditing(false)}
          onUpdate={(data) => update.mutateAsync(data).then(() => setTimeout(() => setEditing(false), 1200)).catch(() => {})}
          onUploadPhoto={(file) => upload.mutate(file)}
          isUpdating={update.isPending || upload.isPending}
          updateError={update.error}
          isUpdateSuccess={update.isSuccess}
        />
      )}
      {upgrading && <UpgradeToOrganizerModal user={user} onClose={() => setUpgrading(false)} />}
    </MainLayout>
  );
};

export default ProfilePage;
