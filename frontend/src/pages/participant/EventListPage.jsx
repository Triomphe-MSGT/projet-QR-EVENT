import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, History, Loader2, PlaySquare, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventTile from "../../components/ui/EventTile";
import { CardSkeleton, EmptyState } from "../../components/ui/States";
import { useInfiniteEvents } from "../../hooks/useEvents";
import { useCategories } from "../../hooks/useCategories";
import { useCities } from "../../hooks/useCities";
import { countActiveFilters, readFilters } from "../../features/events/utils/listFilters";
import { eventPath, getEventId } from "../../features/events/utils/eventFormat";
import FilterSheet from "../../features/events/components/FilterSheet";
import ChipRow from "../../features/home/components/ChipRow";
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

/** Explorer : recherche, période, filtres avancés et résultats. */
const EventListPage = () => {
  const navigate = useNavigate();
  const { name: categoryName } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const [text, setText] = useState(filters.query);
  const [sheetOpen, setSheetOpen] = useState(searchParams.get("filters") === "1");
  const { data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteEvents({
    ...filters,
    categoryName: categoryName || undefined,
    limit: PAGE_SIZE,
  });
  const { data: categories } = useCategories();
  const { data: cities } = useCities();

  const results = useMemo(() => (data?.pages || []).flatMap((p) => p.items || []), [data]);
  const total = data?.pages?.[0]?.total ?? results.length;
  const active = countActiveFilters(filters);
  const update = (next) => {
    setSearchParams(toParams({ ...filters, ...next }), { replace: true });
  };
  const open = (event) => navigate(eventPath(event));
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
            {/* Fil photo / vidéo des événements, à faire défiler */}
            <Link to="/fil" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-sunset px-3.5 py-2 text-sm font-semibold text-white shadow-glow transition active:scale-95">
              <PlaySquare className="h-4 w-4" />{" "}{t("Voir le fil")}
            </Link>
          </div>
        </div>
      </div>

      <div className="page pt-6">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h1 className="page-title">{title}</h1>
          {!isLoading && <p className="shrink-0 text-sm text-ink-500">{total}{" "}{t("résultat")}{total > 1 ? "s" : ""}</p>}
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
            <div className="divide-y divide-ink-100 sm:hidden">
              {results.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} layout="row" className="py-3" />
              ))}
            </div>
            <div className="hidden gap-x-5 gap-y-10 sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {results.map((event) => (
                <EventTile key={getEventId(event)} event={event} onOpen={open} />
              ))}
            </div>
            {hasNextPage && (
              <div className="mt-8 text-center">
                <Button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} variant="outline">
                  {isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {t("Afficher plus (")}{total - results.length} restant{total - results.length > 1 ? "s" : ""})
                </Button>
              </div>
            )}
          </>
        )}

        <Link to="/past-events" className="mt-10 flex items-center justify-center gap-2 text-sm font-medium text-ink-500 hover:text-ink-900">
          <History className="h-4 w-4" />{" "}{t("Voir les événements passés")}
        </Link>
      </div>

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
