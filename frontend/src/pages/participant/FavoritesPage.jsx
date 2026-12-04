import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Heart, HeartOff } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { EmptyState, Loading } from "../../components/ui/States";
import { useFavoriteEvents, useToggleLikeEvent } from "../../hooks/useEvents";
import { getEventDate } from "../../features/events/utils/eventFilters";
import { getEventId, isEventPast } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";

/** Mes favoris : les événements aimés avec le cœur, à venir d'abord, puis les terminés. */
const FavoritesPage = () => {
  const navigate = useNavigate();
  const { data: events, isLoading, isError, refetch } = useFavoriteEvents();
  const toggleLike = useToggleLikeEvent();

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
            <EventTile event={event} layout="row" className={`min-w-0 flex-1 ${faded ? "opacity-70" : ""}`} onOpen={() => navigate(`/events/${id}`)} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Retirer « ${event.name} » des favoris`}
              title="Retirer des favoris"
              disabled={toggleLike.isPending && toggleLike.variables === id}
              onClick={() => toggleLike.mutate(id)}
            >
              <HeartOff className="h-5 w-5 text-ink-500" />
            </Button>
          </div>
        );
      })}
    </div>
  );

  return (
    <MainLayout title="Mes favoris">
      <Button type="button" onClick={() => navigate(-1)} variant="ghost" className="-ml-3 mb-2">
        <ArrowLeft className="h-4 w-4" /> Retour
      </Button>
      <h1 className="page-title">Mes favoris</h1>
      <p className="mt-1 text-sm text-ink-500">Les événements que vous avez aimés avec le cœur.</p>

      {isLoading ? (
        <Loading />
      ) : isError ? (
        <EmptyState
          icon={Heart}
          title="Impossible de charger vos favoris"
          text="Vérifiez votre connexion puis réessayez."
          action={<Button onClick={() => refetch()}>Réessayer</Button>}
        />
      ) : upcoming.length + past.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Aucun favori pour l'instant"
          text="Touchez le cœur sur un événement pour le retrouver ici."
          action={<Button asChild><Link to="/events">Explorer les événements</Link></Button>}
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-ink-500">À venir ({upcoming.length})</h2>
              {renderList(upcoming)}
            </section>
          )}
          {past.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-ink-500">Terminés ({past.length})</h2>
              {renderList(past, true)}
            </section>
          )}
        </>
      )}
    </MainLayout>
  );
};

export default FavoritesPage;
