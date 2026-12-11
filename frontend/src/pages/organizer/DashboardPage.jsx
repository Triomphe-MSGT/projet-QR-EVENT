import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarDays, Plus, ScanLine, ShieldCheck, Users } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/features/dashboard/components/StatCard";
import DeleteAllEvents from "@/features/events/components/DeleteAllEvents";
import OrganizerEventList from "@/features/dashboard/components/OrganizerEventList";
import { getDashboardStats, getMyOrganizedEvents } from "@/services/dashboardService";
import { useUserProfile } from "@/hooks/useUserProfile";
import { isEventPast } from "@/features/events/utils/eventFormat";
import { t } from "@/i18n";

/** Tableau de bord organisateur : chiffres clés, actions rapides, événements à venir / terminés. */
const DashboardPage = () => {
  const navigate = useNavigate();
  const { data: user } = useUserProfile();
  const { data: stats, isLoading: loadingStats } = useQuery({ queryKey: ["organizerStats"], queryFn: getDashboardStats });
  const { data: events, isLoading: loadingEvents } = useQuery({ queryKey: ["myOrganizedEvents"], queryFn: getMyOrganizedEvents });

  const { upcoming, past } = useMemo(() => {
    const list = [...(events || [])].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    return { upcoming: list.filter((e) => !isEventPast(e)), past: list.filter((e) => isEventPast(e)).reverse() };
  }, [events]);

  const registrations = stats?.totalRegistrations || 0;
  const validated = stats?.qrValidated || 0;
  const rate = registrations ? Math.round((validated / registrations) * 100) : 0;
  const create = () => navigate("/createevent");

  return (
    <MainLayout title={t("Tableau de bord")}>
      <p className="text-sm text-muted-foreground">{t("Bonjour")}{" "}{(user?.nom || user?.name || "").split(" ")[0]}</p>
      <h1 className="page-title">{t("Tableau de bord")}</h1>
      {user?.organizerVerified && <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-coral"><BadgeCheck className="h-4 w-4" />{" "}{t("Organisateur vérifié")}</p>}

      {loadingStats || loadingEvents ? (
        <Loading />
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard highlight title={t("Événements")} value={stats?.totalEvents || 0} icon={CalendarDays} hint={t("{0} à venir", upcoming.length)} />
            <StatCard title={t("Inscriptions")} value={registrations} icon={Users} hint={t("Tous événements")} />
            <StatCard title={t("Entrées validées")} value={validated} icon={ShieldCheck} hint={t("Billets scannés")} />
            <StatCard title={t("Taux de présence")} value={`${rate} %`} icon={ScanLine} hint={t("Validées / inscriptions")} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:hidden">
            <Button size="lg" onClick={create}><Plus />{" "}{t("Créer")}</Button>
            <Button size="lg" variant="secondary" asChild><Link to="/scan"><ScanLine />{" "}{t("Scanner")}</Link></Button>
          </div>

          <Tabs defaultValue="upcoming" className="mt-10">
            <div className="flex items-center justify-between gap-4">
              <h2 className="section-title">{t("Mes événements")}</h2>
              <TabsList>
                <TabsTrigger value="upcoming">{t("À venir")}</TabsTrigger>
                <TabsTrigger value="past">{t("Terminés")}</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="upcoming" className="mt-2">
              <OrganizerEventList events={upcoming} onCreate={create} />
            </TabsContent>
            <TabsContent value="past" className="mt-2">
              <OrganizerEventList events={past} onCreate={create} />
            </TabsContent>
          </Tabs>
          {events?.length > 0 && <div className="mt-8 border-t border-border pt-6"><DeleteAllEvents scope="mine" /></div>}
        </>
      )}
    </MainLayout>
  );
};

export default DashboardPage;
