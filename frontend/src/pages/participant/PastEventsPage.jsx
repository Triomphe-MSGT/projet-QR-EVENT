import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, History } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { EmptyState, Loading } from "../../components/ui/States";
import { usePastEvents } from "../../hooks/useEvents";
import { getEventDate } from "../../features/events/utils/eventFilters";
import { eventPath, getEventId, isEventPast } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";
import { t, LOCALE } from "@/i18n";

/** Événements passés, regroupés par mois (du plus récent au plus ancien). */
const PastEventsPage = () => {
  const navigate = useNavigate();
  const { data: events, isLoading } = usePastEvents();

  const groups = useMemo(() => {
    const past = (events || []).filter((e) => isEventPast(e)).sort((a, b) => getEventDate(b) - getEventDate(a));
    return past.reduce((acc, event) => {
      const label = getEventDate(event).toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
      const key = label.charAt(0).toUpperCase() + label.slice(1);
      (acc[key] ||= []).push(event);
      return acc;
    }, {});
  }, [events]);

  return (
    <MainLayout title={t("Événements passés")}>
      <Button type="button" onClick={() => navigate(-1)} variant="ghost" className="-ml-3 mb-2 hidden md:inline-flex">
        <ArrowLeft className="h-4 w-4" />{" "}{t("Retour")}
      </Button>
      <h1 className="page-title">{t("Événements passés")}</h1>
      <p className="mt-1 text-sm text-ink-500">{t("L'historique des événements publiés sur QR-Event.")}</p>

      {isLoading ? (
        <Loading />
      ) : Object.keys(groups).length === 0 ? (
        <EmptyState icon={History} title={t("Pas encore d'historique")} text={t("Les événements terminés apparaîtront ici.")} />
      ) : (
        Object.entries(groups).map(([month, list]) => (
          <section key={month} className="mt-8">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-500">{month}</h2>
            <div className="divide-y divide-ink-100 sm:grid sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0 lg:grid-cols-3">
              {list.map((event) => (
                <EventTile key={getEventId(event)} event={event} layout="row" className="py-3 opacity-80" onOpen={(e) => navigate(eventPath(e))} />
              ))}
            </div>
          </section>
        ))
      )}
    </MainLayout>
  );
};

export default PastEventsPage;
