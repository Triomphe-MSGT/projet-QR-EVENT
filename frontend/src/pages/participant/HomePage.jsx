import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { CalendarX2, ChevronRight } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { CardSkeleton, EmptyState, SectionHeader } from "../../components/ui/States";
import { useEvents } from "../../hooks/useEvents";
import { useCategories } from "../../hooks/useCategories";
import { useUserProfile } from "../../hooks/useUserProfile";
import { filterByPeriod, getUpcomingEvents } from "../../features/events/utils/eventFilters";
import { getEventId } from "../../features/events/utils/eventFormat";
import SearchBar from "../../features/home/components/SearchBar";
import ChipRow from "../../features/home/components/ChipRow";
import HorizontalRail, { RailItem } from "../../features/home/components/HorizontalRail";
import OrganizerBanner from "../../features/home/components/OrganizerBanner";
import CategoryRail from "../../features/home/components/CategoryRail";
import HeroTicket from "../../features/home/components/HeroTicket";
import { PERIODS } from "../../features/home/periods";
import { Button } from "@/components/ui/button";

const FEATURED_COUNT = 3;
const UPCOMING_COUNT = 8;
// L'accueil ne télécharge que les 60 prochains événements (et non plus tout le catalogue)
const HOME_LIMIT = 60;

const firstName = (user) => (user?.name || user?.nom || "").split(" ")[0];

/**
 * Accueil : recherche, catégories, filtre de période,
 * « À la une » (3 prochains), « Prochainement » (8 suivants), « Gratuits ».
 */
const HomePage = () => {
  const navigate = useNavigate();
  const { token } = useSelector((state) => state.auth);
  const { data: user } = useUserProfile({ enabled: !!token });
  const { data: events, isLoading } = useEvents({ limit: HOME_LIMIT });
  const { data: categories } = useCategories();

  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [period, setPeriod] = useState("all");

  const upcoming = useMemo(() => getUpcomingEvents(events), [events]);
  const visible = useMemo(() => filterByPeriod(upcoming, period === "all" ? null : period), [upcoming, period]);
  const featured = visible.slice(0, FEATURED_COUNT);
  const next = visible.slice(FEATURED_COUNT, FEATURED_COUNT + UPCOMING_COUNT);
  const free = upcoming.filter((e) => !e.price).slice(0, 4);

  const open = (event) => navigate(`/events/${getEventId(event)}`);
  const submitSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query) params.append("query", query);
    if (city) params.append("city", city);
    navigate(`/events?${params.toString()}`);
  };

  const name = firstName(user);
  const isCreator = user?.role === "Organisateur" || user?.role === "Administrateur";

  return (
    <MainLayout noPadding>
      {/* En-tête : halo dégradé, titre, recherche */}
      <section className="aurora -mt-14 pt-14 md:-mt-[68px] md:pt-[68px]">
        <div className="page grid items-center gap-10 pb-8 pt-6 md:pb-14 md:pt-14 lg:grid-cols-[1fr_340px]">
          <div>
            {name && <p className="text-sm font-medium text-ink-500">Bonjour {name}</p>}
            <h1 className="mt-1 max-w-3xl text-[34px] font-extrabold leading-[1.05] sm:text-6xl">
              Vivez les meilleurs moments <span className="text-gradient">près de chez vous</span>
            </h1>
            <p className="mt-3 max-w-xl text-ink-500 sm:text-lg">Concerts, ateliers, salons, festivals : réservez en un geste et entrez avec votre billet QR.</p>
            <div className="mt-6 max-w-3xl">
              <SearchBar query={query} setQuery={setQuery} city={city} setCity={setCity} onSubmit={submitSearch} />
            </div>
          </div>
          <HeroTicket event={upcoming[0]} />
        </div>
      </section>

      <div className="page space-y-12 pb-6 md:space-y-16">
        {(categories || []).length > 0 && (
          <section>
            <CategoryRail categories={categories} onSelect={(id) => navigate(`/events?categories=${id}`)} />
          </section>
        )}

        {/* À la une */}
        <section>
          <SectionHeader
            title="À la une"
            action={
              <Link to="/events" className="flex items-center text-sm font-semibold text-coral hover:underline">
                Tout voir <ChevronRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="mb-5">
            <ChipRow label="Période" items={PERIODS} activeKey={period} onSelect={setPeriod} />
          </div>
          {isLoading ? (
            <HorizontalRail>
              <CardSkeleton count={3} layout="poster" />
            </HorizontalRail>
          ) : featured.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="Aucun événement sur cette période"
              text="Essayez une autre période ou explorez tous les événements."
              action={<Button asChild variant="outline"><Link to="/events">Explorer</Link></Button>}
              className="rounded-3xl bg-white"
            />
          ) : (
            <HorizontalRail>
              {featured.map((event) => (
                <RailItem key={getEventId(event)} wide>
                  <EventTile event={event} onOpen={open} layout="poster" />
                </RailItem>
              ))}
            </HorizontalRail>
          )}
        </section>

        {/* Prochainement */}
        {next.length > 0 && (
          <section>
            <SectionHeader title="Prochainement" subtitle="Les dates qui arrivent" />
            <div className="card divide-y divide-ink-100 px-4 sm:hidden">
              {next.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-3.5" />
              ))}
            </div>
            <div className="hidden gap-x-6 gap-y-10 sm:grid sm:grid-cols-2 lg:grid-cols-4">
              {next.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} />
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button asChild variant="dark"><Link to="/events">Voir tous les événements</Link></Button>
            </div>
          </section>
        )}

        {/* Gratuits */}
        {free.length > 0 && (
          <section>
            <SectionHeader title="Gratuits" subtitle="Entrée libre, sur inscription" />
            <HorizontalRail columns={4}>
              {free.map((event) => (
                <RailItem key={getEventId(event)}>
                  <EventTile event={event} onOpen={open} />
                </RailItem>
              ))}
            </HorizontalRail>
          </section>
        )}

        <OrganizerBanner to={isCreator ? "/createevent" : token ? "/user-profile" : "/login"} />
      </div>
    </MainLayout>
  );
};

export default HomePage;
