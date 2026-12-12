import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowUp, History, List, Loader2, PlaySquare, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { CardSkeleton, EmptyState } from "../../components/ui/States";
import { useInfiniteEvents } from "../../hooks/useEvents";
import { useDebounced } from "../../hooks/useDebounced";
import { useIsWide } from "../../hooks/useMediaQuery";
import { useCategories } from "../../hooks/useCategories";
import { useCities } from "../../hooks/useCities";
import { countActiveFilters, readFilters } from "../../features/events/utils/listFilters";
import { eventPath, getEventId } from "../../features/events/utils/eventFormat";
import FilterSheet from "../../features/events/components/FilterSheet";
import ChipRow from "../../features/home/components/ChipRow";
import FeedList from "../../features/feed/FeedList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/i18n";

const DATE_CHIPS = [
  { key: "", label: t("Toutes les dates") },
  { key: "today", label: t("Aujourd'hui") },
  { key: "tomorrow", label: t("Demain") },
  { key: "week", label: t("Cette semaine") },
  { key: "month", label: t("Ce mois") },
];
const PAGE_SIZE = 12; // événements par page, chargés par le serveur

// Vue choisie (« Fil » ou « Liste »), mémorisée sur l'appareil ; le fil par défaut
const VIEW_KEY = "qrevent.explore.view";
const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "feed";
  } catch {
    return "feed";
  }
};
const saveView = (view) => {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    /* stockage indisponible : le choix vaut pour cette visite */
  }
};

/** Écrit les filtres dans l'URL (la page reste partageable et le bouton retour fonctionne). */
const toParams = (f) => {
  const p = new URLSearchParams();
  if (f.query) p.set("query", f.query);
  if (f.cities.length) p.set("cities", f.cities.join(","));
  if (f.categories.length) p.set("categories", f.categories.join(","));
  if (f.types.length) p.set("types", f.types.join(","));
  if (f.formats.length) p.set("formats", f.formats.join(","));
  if (f.date) p.set("date", f.date);
  if (f.day) p.set("day", f.day);
  return p;
};

/**
 * Explorer : le fil (découverte) ou la liste (recherche, période, filtres avancés).
 * Une recherche ou un filtre affiche toujours la liste : le fil ne se filtre pas.
 */
const EventListPage = () => {
  const navigate = useNavigate();
  const { name: categoryName } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const [text, setText] = useState(filters.query);
  const [sheetOpen, setSheetOpen] = useState(searchParams.get("filters") === "1");
  const wide = useIsWide(); // une seule présentation est dessinée
  const [view, setView] = useState(() => (searchParams.get("vue") === "liste" ? "list" : readView()));
  const active = countActiveFilters(filters);
  const searching = Boolean(categoryName || filters.query || active > 0);
  const showFeed = view === "feed" && !searching;
  const { data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteEvents({
    ...filters,
    categoryName: categoryName || undefined,
    limit: PAGE_SIZE,
  }, { enabled: !showFeed });
  const { data: categories } = useCategories();
  const { data: cities } = useCities();

  const results = useMemo(() => (data?.pages || []).flatMap((p) => p.items || []), [data]);
  const sentinel = useRef(null);

  // Défilement sans fin : la suite se charge quand le bas de la liste approche
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && !isFetchingNextPage && fetchNextPage(),
      { rootMargin: "600px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, results.length]);
  const update = (next) => {
    setSearchParams(toParams({ ...filters, ...next }), { replace: true });
  };

  // Recherche en direct : les résultats suivent ce qu'on écrit (sans attendre « Entrée »)
  const liveText = useDebounced(text.trim(), 300);
  useEffect(() => {
    if (liveText !== filters.query) setSearchParams(toParams({ ...filters, query: liveText }), { replace: true });
    // seulement quand le texte écrit change : les autres filtres passent par update()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveText]);
  const open = (event) => navigate(eventPath(event));
  const chooseView = (next) => {
    setView(next);
    saveView(next);
    // Le fil montre tous les événements : on quitte la recherche en cours
    if (next === "feed" && searching) {
      setText("");
      setSearchParams({}, { replace: true });
    }
  };
  const title = categoryName || (filters.query ? `« ${filters.query} »` : t("Explorer"));

  return (
    <MainLayout noPadding title={t("Explorer")}>
      {/* Barre de recherche collante */}
      <div className="stick-under-appbar sticky z-30 border-b border-ink-100/70 bg-page md:bg-page/85 md:backdrop-blur-xl">
        <div className="page space-y-3 py-3">
          <div className="flex items-center gap-2">
            {categoryName && (
              <Button variant="ghost" size="icon" aria-label={t("Retour")} onClick={() => navigate(-1)} className="-ml-2 shrink-0">
                <ArrowLeft />
              </Button>
            )}
            <form
              role="search"
              className="relative flex-1"
              onSubmit={(e) => {
                e.preventDefault();
                update({ query: text.trim() });
              }}
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" />
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t("Rechercher un événement, une ville…")}
                aria-label={t("Rechercher")}
                className="rounded-full pl-11 pr-10"
              />
              {text && (
                <button
                  type="button"
                  aria-label={t("Effacer la recherche")}
                  onClick={() => {
                    setText("");
                    update({ query: "" });
                  }}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-ink-100 text-ink-500"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label={t("Filtres")}
              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-ink-200 hover:bg-ink-50 sm:w-auto sm:gap-2 sm:px-5"
            >
              <SlidersHorizontal className="h-5 w-5" />
              <span className="hidden text-sm font-medium sm:inline">{t("Filtres")}</span>
              {active > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-coral text-[11px] font-bold text-white">
                  {active}
                </span>
              )}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 [&>div]:mr-0 [&>div]:pr-0">
              <ChipRow label={t("Période")} items={DATE_CHIPS} activeKey={filters.date} onSelect={(date) => update({ date })} />
            </div>
            {/* Fil photo / vidéo à faire défiler, ou liste avec filtres */}
            {!categoryName && (
              <div role="group" aria-label={t("Affichage des événements")} className="inline-flex shrink-0 rounded-full bg-ink-100 p-1">
                {[
                  { key: "feed", label: t("Fil"), Icon: PlaySquare },
                  { key: "list", label: t("Liste"), Icon: List },
                ].map(({ key, label, Icon }) => {
                  const on = (key === "feed") === showFeed;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => chooseView(key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition active:scale-95 ${
                        on ? (key === "feed" ? "bg-sunset text-white shadow-glow" : "bg-surface text-ink-950 shadow-sm") : "text-ink-600 hover:text-ink-950"
                      }`}
                    >
                      <Icon className="h-4 w-4" />{" "}{label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {showFeed ? (
        <div className="mx-auto w-full max-w-xl sm:px-4 sm:pt-6">
          <FeedList emptyAction={<Button type="button" variant="outline" onClick={() => chooseView("list")}>{t("Voir la liste")}</Button>} />
        </div>
      ) : (
        <div className="page pt-6">
          <div className="mb-5">
            <h1 className="page-title">{title}</h1>
          </div>

          {isError ? (
            <EmptyState
              icon={SearchX}
              title={t("Impossible de charger les événements")}
              text={error?.message}
              action={<Button type="button" onClick={() => refetch()} variant="outline">{t("Réessayer")}</Button>}
            />
          ) : isLoading ? (
            <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              <CardSkeleton count={6} />
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t("Aucun événement trouvé")}
              text={t("Modifiez votre recherche ou retirez des filtres.")}
              action={
                <Button type="button" onClick={() => { setText(""); setSearchParams({}, { replace: true }); }} variant="outline">
                  {t("Tout effacer")}
                </Button>
              }
            />
          ) : (
            <>
              {wide ? (
                <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map((event) => (
                    <EventTile key={getEventId(event)} event={event} onOpen={open} />
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-ink-100">
                  {results.map((event) => (
                    <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-3" />
                  ))}
                </div>
              )}
              {hasNextPage ? (
                <div ref={sentinel} className="flex justify-center py-8" aria-hidden="true">
                  {isFetchingNextPage && <Loader2 className="h-5 w-5 animate-spin text-ink-400" />}
                </div>
              ) : (
                <div className="mt-8 text-center">
                  <Button type="button" variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                    <ArrowUp className="h-4 w-4" />{" "}{t("Revenir au début")}
                  </Button>
                </div>
              )}
            </>
          )}

          <Link to="/past-events" className="mt-10 flex items-center justify-center gap-2 text-sm font-medium text-ink-500 hover:text-ink-900">
            <History className="h-4 w-4" />{" "}{t("Voir les événements passés")}
          </Link>
        </div>
      )}

      <FilterSheet
        open={sheetOpen}
        initial={filters}
        categories={categories}
        cities={cities}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          update(next);
          setSheetOpen(false);
        }}
      />
    </MainLayout>
  );
};

export default EventListPage;
