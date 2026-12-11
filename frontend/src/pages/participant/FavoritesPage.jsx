import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { EmptyState, Loading } from "../../components/ui/States";
import { useFavoriteEvents } from "../../hooks/useEvents";
import { SaveButton } from "../../features/events/components/EventReactions";
import { getEventDate } from "../../features/events/utils/eventFilters";
import { eventPath, getEventId, isEventPast } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";

/** Favoris : les événements enregistrés avec le signet, à venir d'abord, puis les terminés. */
const FavoritesPage = () => {
  const navigate = useNavigate();
  const { data: events, isLoading, isError, refetch } = useFavoriteEvents();

  const { upcoming, past } = useMemo(() => {
    const list = events || [];
    return {
      upcoming: list.filter((e) => !isEventPast(e)).sort((a, b) => getEventDate(a) - getEventDate(b)),
      past: list.filter((e) => isEventPast(e)).sort((a, b) => getEventDate(b) - getEventDate(a)),
    };
  }, [events]);

  const renderList = (list, faded = false) => (
    <div className="divide-y divide-ink-100">
      {list.map((event) => {
        const id = getEventId(event);
        return (
          <div key={id} className="flex items-center gap-3 py-3">
            <EventTile event={event} layout="row" className={`min-w-0 flex-1 ${faded ? "opacity-70" : ""}`} onOpen={() => navigate(eventPath(event))} />
            <SaveButton event={event} eventId={id} />
          </div>
        );
      })}
    </div>
  );

  return (
    <MainLayout title="Favoris">
      <h1 className="page-title">Favoris</h1>
      <p className="mt-1 text-sm text-ink-500">Les événements enregistrés avec le signet.</p>

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <EmptyState
          icon={Bookmark}
          title="Impossible de charger vos favoris"
          text="Vérifiez votre connexion puis réessayez."
          action={<Button onClick={() => refetch()}>Réessayer</Button>}
        />
      ) : upcoming.length + past.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Aucun favori pour l'instant"
          text="Touchez le signet sur un événement pour le retrouver ici."
          action={<Button asChild><Link to="/events">Explorer les événements</Link></Button>}
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-1 text-sm font-semibold text-ink-500">À venir ({upcoming.length})</h2>
              {renderList(upcoming)}
            </section>
          )}
          {past.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-1 text-sm font-semibold text-ink-500">Terminés ({past.length})</h2>
              {renderList(past, true)}
            </section>
          )}
        </>
      )}
    </MainLayout>
  );
};

export default FavoritesPage;
