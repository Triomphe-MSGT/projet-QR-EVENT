import { t } from "@/i18n";
// src/components/admin/UserCards.jsx
import { useAllUsers } from "../../../hooks/useAdmin"; // Utilise le hook admin

const UserCards = () => {
  // Récupération de TOUS les utilisateurs via React Query
  const { data: users = [], isLoading, isError } = useAllUsers();

  // Calcul des statistiques directement depuis les données
  const totalUsers = users.length;
  const participantCount = users.filter((u) => u.role === "Participant").length;
  const organizerCount = users.filter((u) => u.role === "Organisateur").length;
  const adminCount = users.filter((u) => u.role === "Administrateur").length;

  if (isLoading) return <div className="h-24 animate-pulse rounded-2xl bg-ink-100" />;
  if (isError) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t("Erreur de chargement des utilisateurs.")}</p>;

  const segments = [
    { label: t("Participants"), count: participantCount, color: "bg-ink-400" },
    { label: t("Organisateurs"), count: organizerCount, color: "bg-coral" },
    { label: t("Administrateurs"), count: adminCount, color: "bg-night" },
  ];
  return (
    <div className="card p-5">
      <p className="text-3xl font-bold">{totalUsers} <span className="text-base font-normal text-ink-500">comptes</span></p>
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-ink-100">
        {segments.map((s) => totalUsers > 0 && <span key={s.label} className={s.color} style={{ width: `${(s.count / totalUsers) * 100}%` }} />)}
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-sm">
            <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} /> {s.label}
            <span className="ml-auto font-semibold sm:ml-1">{s.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default UserCards;
