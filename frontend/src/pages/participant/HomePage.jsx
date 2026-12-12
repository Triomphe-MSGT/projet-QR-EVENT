import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { CalendarX2, ChevronRight, SearchX } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { CardSkeleton, EmptyState, SectionHeader } from "../../components/ui/States";
import { useEvents, useEventsPage } from "../../hooks/useEvents";
import { useDebounced } from "../../hooks/useDebounced";
import { useIsWide } from "../../hooks/useMediaQuery";
import { useCategories } from "../../hooks/useCategories";
import { useUserProfile } from "../../hooks/useUserProfile";
import { filterByPeriod, getUpcomingEvents } from "../../features/events/utils/eventFilters";
import { eventPath, getEventId } from "../../features/events/utils/eventFormat";
import SearchBar from "../../features/home/components/SearchBar";
import ChipRow from "../../features/home/components/ChipRow";
import HorizontalRail, { RailItem } from "../../features/home/components/HorizontalRail";
import OrganizerBanner from "../../features/home/components/OrganizerBanner";
import CategoryRail from "../../features/home/components/CategoryRail";
import { PERIODS } from "../../features/home/periods";
import { firstNameOf, salutationFor, todayLabel } from "../../features/home/greeting";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const FEATURED_COUNT = 5;
const UPCOMING_COUNT = 20;
const SEARCH_LIMIT = 12; // résultats montrés pendant la frappe
// L'accueil ne télécharge que les 60 prochains événements (et non plus tout le catalogue)
const HOME_LIMIT = 60;


/**
 * Accueil : en-tête aux couleurs de l'application avec la recherche (qui répond pendant la frappe),
 * catégories, « À la une » (5 prochains, en carrousel), « Prochainement » (20 suivants), « Gratuits ».
 */
const HomePage = () => {
  const navigate = useNavigate();
  const { token } = useSelector((state) => state.auth);
  const { data: user } = useUserProfile({ enabled: !!token });
  const { data: events, isLoading } = useEvents({ limit: HOME_LIMIT });
  const { data: categories } = useCategories();

  const wide = useIsWide(); // une seule présentation est dessinée (liste sur téléphone, grille sinon)
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [period, setPeriod] = useState("all");

  // Recherche en direct : les résultats remplacent la page dès qu'on écrit
  const typed = query.trim() || city.trim();
  const liveQuery = useDebounced(query.trim(), 250);
  const liveCity = useDebounced(city.trim(), 250);
  const { data: found, isFetching: searchingNow } = useEventsPage(
    { query: liveQuery || undefined, cities: liveCity ? [liveCity] : undefined, limit: SEARCH_LIMIT },
    { enabled: Boolean(liveQuery || liveCity) }
  );
  // Résultats pas encore là : on attend la fin de la frappe, puis la réponse du serveur
  const waiting = searchingNow || !found || query.trim() !== liveQuery || city.trim() !== liveCity;
  const searchLink = () => {
    const params = new URLSearchParams();
    if (query.trim()) params.append("query", query.trim());
    if (city.trim()) params.append("city", city.trim());
    return `/events?${params.toString()}`;
  };

  const upcoming = useMemo(() => getUpcomingEvents(events), [events]);
  const visible = useMemo(() => filterByPeriod(upcoming, period === "all" ? null : period), [upcoming, period]);
  const featured = visible.slice(0, FEATURED_COUNT);
  const next = visible.slice(FEATURED_COUNT, FEATURED_COUNT + UPCOMING_COUNT);
  const free = upcoming.filter((e) => !e.price).slice(0, 4);

  const open = (event) => navigate(eventPath(event));
  const submitSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query) params.append("query", query);
    if (city) params.append("city", city);
    navigate(`/events?${params.toString()}`);
  };

  const name = firstNameOf(user);
  const isCreator = user?.role === "Organisateur" || user?.role === "Administrateur";

  return (
    <MainLayout noPadding brandHeader>
      {/* Mobile : en-tête aux couleurs de l'application (la couleur s'arrête sous la recherche).
          Web : en-tête clair avec un doux halo de couleurs qui se fond dans la page, titre et grande barre de recherche centrés. */}
      <section className="under-appbar relative rounded-b-[2rem] bg-sunset text-white md:mt-0 md:rounded-none md:bg-none md:aurora md:pt-0 md:text-ink-950">
        <div className="page pb-6 pt-2 md:pb-12 md:pt-12">
          <div className="md:mx-auto md:max-w-3xl md:text-center">
            <p className="text-[15px] font-semibold text-white md:text-ink-900">
              {salutationFor()}
              {name && `, ${name}`}
            </p>
            <p className="text-xs text-white/80 md:text-ink-500">{todayLabel()}</p>
            <h1 className="mt-3 text-[28px] font-extrabold leading-[1.08] text-white md:mt-4 md:text-5xl md:leading-[1.1] md:text-ink-950">
              {t("Vivez les meilleurs moments")}{" "}<span className="md:text-gradient">{t("près de chez vous")}</span>
            </h1>
            <p className="mt-2 hidden text-white/85 md:mx-auto md:mt-4 md:block md:max-w-xl md:text-lg md:text-ink-500">{t("Concerts, ateliers, salons, festivals : réservez en un geste et entrez avec votre billet QR.")}</p>
            <div className="mt-4 text-left md:mt-8">
              <SearchBar query={query} setQuery={setQuery} city={city} setCity={setCity} onSubmit={submitSearch} />
            </div>
          </div>
        </div>
      </section>

      <div className="page space-y-8 pb-6 pt-6 md:space-y-14 md:pt-10">
        {typed ? (
          <section aria-live="polite">
            <SectionHeader title={t("Résultats")} />
            {waiting ? (
              <div className="divide-y divide-ink-100">
                <CardSkeleton count={4} layout="row" />
              </div>
            ) : found.items.length === 0 ? (
              <EmptyState icon={SearchX} title={t("Aucun événement trouvé")} text={t("Modifiez votre recherche ou retirez des filtres.")} className="rounded-3xl bg-surface" />
            ) : (
              <>
                {wide ? (
                  <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                    {found.items.map((event) => <EventTile key={getEventId(event)} event={event} onOpen={open} />)}
                  </div>
                ) : (
                  <div className="divide-y divide-ink-100">
                    {found.items.map((event) => <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-3" />)}
                  </div>
                )}
                <div className="mt-8 text-center">
                  <Button asChild variant="dark"><Link to={`${searchLink()}&vue=liste`}>{t("Voir tous les résultats")}</Link></Button>
                </div>
              </>
            )}
          </section>
        ) : (
          <>
        {(categories || []).length > 0 && (
          <section>
            <CategoryRail categories={categories} onSelect={(id) => navigate(`/events?categories=${id}`)} />
          </section>
        )}

        {/* À la une */}
        <section>
          <SectionHeader
            title={t("À la une")}
            action={
              <Link to="/events" className="flex items-center text-sm font-semibold text-coral hover:underline">
                {t("Tout voir")}{" "}<ChevronRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="mb-4 sm:mb-5">
            <ChipRow label={t("Période")} items={PERIODS} activeKey={period} onSelect={setPeriod} />
          </div>
          {isLoading ? (
            <HorizontalRail>
              <CardSkeleton count={3} layout="poster" />
            </HorizontalRail>
          ) : featured.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title={t("Aucun événement sur cette période")}
              text={t("Essayez une autre période ou explorez tous les événements.")}
              action={<Button asChild variant="outline"><Link to="/events">{t("Explorer")}</Link></Button>}
              className="rounded-3xl bg-surface"
            />
          ) : (
            <HorizontalRail arrows carousel>
              {featured.map((event) => (
                <RailItem key={getEventId(event)} wide carousel>
                  <EventTile event={event} onOpen={open} layout="poster" />
                </RailItem>
              ))}
            </HorizontalRail>
          )}
        </section>

        {/* Prochainement */}
        {next.length > 0 && (
          <section>
            <SectionHeader title={t("Prochainement")} subtitle={t("Les dates qui arrivent")} />
            {wide ? (
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                {next.map((event) => (
                  <EventTile key={getEventId(event)} event={event} onOpen={open} />
                ))}
              </div>
            ) : (
              <div className="card divide-y divide-ink-100 px-3">
                {next.map((event) => (
                  <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-2.5" />
                ))}
              </div>
            )}
            <div className="mt-8 text-center">
              <Button asChild variant="dark"><Link to="/events?vue=liste">{t("Voir plus d'événements")}</Link></Button>
            </div>
          </section>
        )}

        {/* Gratuits */}
        {free.length > 0 && (
          <section>
            <SectionHeader title={t("Gratuits")} subtitle={t("Entrée libre, sur inscription")} />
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
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default HomePage;
