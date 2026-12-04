import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CalendarX2 } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventDetails from "../../features/events/components/EventDetails";
import { EmptyState, Loading } from "../../components/ui/States";
import { useEventDetails } from "../../hooks/useEvents";
import { Button } from "@/components/ui/button";

const EventDetailsPage = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const inviteKey = params.get("k") || undefined; // lien d'invitation d'un événement privé
  const navigate = useNavigate();
  const { data: event, isLoading, isError } = useEventDetails(id, inviteKey);

  return (
    <MainLayout noPadding immersive={!!event} hideTabs={!!event} title={event ? event.name || event.title : undefined}>
      {isLoading && <Loading label="Chargement de l'événement…" className="pt-32" />}
      {isError && (
        <EmptyState
          icon={CalendarX2}
          title="Événement introuvable"
          text="Il a peut-être été supprimé, ou il est sur invitation : ouvrez le lien complet que l'organisateur vous a envoyé."
          action={<Button type="button" onClick={() => navigate("/events")} variant="outline">Explorer les événements</Button>}
          className="pt-32"
        />
      )}
      {event && <EventDetails event={event} inviteKey={inviteKey} />}
    </MainLayout>
  );
};

export default EventDetailsPage;
