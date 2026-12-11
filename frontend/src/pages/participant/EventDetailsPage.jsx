import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CalendarX2 } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventDetails from "../../features/events/components/EventDetails";
import { EmptyState, Loading } from "../../components/ui/States";
import { useEventDetails } from "../../hooks/useEvents";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const EventDetailsPage = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const inviteKey = params.get("k") || undefined; // lien d'invitation d'un événement privé
  const navigate = useNavigate();
  const { data: event, isLoading, isError } = useEventDetails(id, inviteKey);
  const location = useLocation();
  const queryClient = useQueryClient();

  // Ancien lien (identifiant) : la barre d'adresse affiche l'adresse lisible, sans recharger
  const slug = event?.slug;
  useEffect(() => {
    if (!slug || slug === id) return;
    queryClient.setQueryData(["event", slug, inviteKey || null], event);
    navigate({ pathname: `/events/${slug}`, search: location.search }, { replace: true, state: { ...location.state, keepScroll: true } });
  }, [slug, id, inviteKey, event, location, navigate, queryClient]);

  return (
    <MainLayout noPadding immersive={!!event} hideTabs={!!event} title={event ? event.name || event.title : undefined}>
      {isLoading && <Loading label={t("Chargement de l'événement…")} className="pt-32" />}
      {isError && (
        <EmptyState
          icon={CalendarX2}
          title={t("Événement introuvable")}
          text={t("Il a peut-être été supprimé, ou il est sur invitation : ouvrez le lien complet que l'organisateur vous a envoyé.")}
          action={<Button type="button" onClick={() => navigate("/events")} variant="outline">{t("Explorer les événements")}</Button>}
          className="pt-32"
        />
      )}
      {event && <EventDetails event={event} inviteKey={inviteKey} />}
    </MainLayout>
  );
};

export default EventDetailsPage;
