import { Search, MapPin, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/**
 * Recherche « quoi + où ».
 * Téléphone : une seule ligne compacte (mot-clé, ville, bouton loupe), comme un champ de recherche d'application.
 * Ordinateur : pilule flottante avec bouton « Rechercher ».
 */
const SearchBar = ({ query, setQuery, city, setCity, onSubmit }) => (
  <form
    role="search"
    onSubmit={onSubmit}
    className="flex items-center gap-1 rounded-full border border-ink-100 bg-surface p-1 shadow-card sm:border-transparent sm:bg-surface/90 sm:p-2 sm:shadow-float sm:backdrop-blur-xl"
  >
    <label className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 sm:gap-3 sm:py-2">
      <Search className="h-[18px] w-[18px] shrink-0 text-coral sm:h-5 sm:w-5" />
      <span className="sr-only">{t("Événement")}</span>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("Rechercher")}
        className="w-full min-w-0 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-ink-400"
      />
    </label>
    <span className="h-6 w-px shrink-0 bg-ink-100 sm:h-7" />
    <label className="flex w-[34%] min-w-0 items-center gap-1.5 px-2 py-1.5 sm:w-auto sm:flex-1 sm:gap-3 sm:px-3 sm:py-2">
      <MapPin className="h-[18px] w-[18px] shrink-0 text-coral sm:h-5 sm:w-5" />
      <span className="sr-only">{t("Ville")}</span>
      <input
        value={city}
        onChange={(e) => setCity(e.target.value)}
        placeholder={t("Ville")}
        className="w-full min-w-0 bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-ink-400"
      />
    </label>
    <Button type="submit" size="icon" aria-label={t("Lancer la recherche")} className="h-10 w-10 shrink-0 rounded-full sm:hidden">
      <Search className="h-[18px] w-[18px]" />
    </Button>
    <Button type="submit" size="lg" className="hidden sm:inline-flex">
      {t("Rechercher")}{" "}<ArrowRight className="h-4 w-4" />
    </Button>
  </form>
);

export default SearchBar;
