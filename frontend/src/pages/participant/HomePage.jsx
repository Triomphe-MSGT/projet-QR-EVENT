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
import { eventPath, getEventId } from "../../features/events/utils/eventFormat";
import SearchBar from "../../features/home/components/SearchBar";
import ChipRow from "../../features/home/components/ChipRow";
import HorizontalRail, { RailItem } from "../../features/home/components/HorizontalRail";
import OrganizerBanner from "../../features/home/components/OrganizerBanner";
import CategoryRail from "../../features/home/components/CategoryRail";
import HeroTicket from "../../features/home/components/HeroTicket";
import { PERIODS } from "../../features/home/periods";
import { firstNameOf, salutationFor, todayLabel } from "../../features/home/greeting";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const FEATURED_COUNT = 3;
const UPCOMING_COUNT = 8;
// L'accueil ne télécharge que les 60 prochains événements (et non plus tout le catalogue)
const HOME_LIMIT = 60;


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
    <MainLayout noPadding>
      {/* En-tête : halo dégradé, titre, recherche */}
      <section className="aurora under-appbar">
        <div className="page grid items-center gap-10 pb-5 pt-4 md:pb-14 md:pt-14 lg:grid-cols-[1fr_340px]">
          <div>
            <p className="text-[15px] font-semibold text-ink-900">
              {salutationFor()}
              {name && `, ${name}`}
            </p>
            <p className="text-xs text-ink-500">{todayLabel()}</p>
            <h1 className="mt-3 max-w-3xl text-[26px] font-extrabold leading-[1.1] sm:text-6xl sm:leading-[1.05]">
              {t("Vivez les meilleurs moments")}{" "}<span className="text-gradient">{t("près de chez vous")}</span>
            </h1>
            <p className="mt-2 hidden max-w-xl text-ink-500 sm:mt-3 sm:block sm:text-lg">{t("Concerts, ateliers, salons, festivals : réservez en un geste et entrez avec votre billet QR.")}</p>
            <div className="mt-4 max-w-3xl sm:mt-6">
              <SearchBar query={query} setQuery={setQuery} city={city} setCity={setCity} onSubmit={submitSearch} />
            </div>
          </div>
          <HeroTicket event={upcoming[0]} />
        </div>
      </section>

      <div className="page space-y-8 pb-6 md:space-y-16">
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
            <HorizontalRail arrows>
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
            <SectionHeader title={t("Prochainement")} subtitle={t("Les dates qui arrivent")} />
            <div className="card divide-y divide-ink-100 px-3 sm:hidden">
              {next.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-2.5" />
              ))}
            </div>
            <div className="hidden gap-x-6 gap-y-10 sm:grid sm:grid-cols-2 lg:grid-cols-4">
              {next.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} />
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button asChild variant="dark"><Link to="/events">{t("Voir tous les événements")}</Link></Button>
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
      </div>
    </MainLayout>
  );
};

export default HomePage;
