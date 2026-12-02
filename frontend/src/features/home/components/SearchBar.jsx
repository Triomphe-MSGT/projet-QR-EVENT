import { Search, MapPin, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Recherche « quoi + où » : pilule flottante sur ordinateur, carte compacte sur mobile. */
const SearchBar = ({ query, setQuery, city, setCity, onSubmit }) => (
  <form
    role="search"
    onSubmit={onSubmit}
    className="flex flex-col gap-1 rounded-3xl border border-white bg-white/90 p-2 shadow-float backdrop-blur-xl sm:flex-row sm:items-center sm:rounded-full sm:p-2"
  >
    <label className="flex flex-1 items-center gap-3 rounded-2xl px-3 py-2.5 sm:py-2">
      <Search className="h-5 w-5 shrink-0 text-coral" />
      <span className="sr-only">Événement</span>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Rechercher un événement"
        className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-ink-400"
      />
    </label>
    <span className="mx-3 h-px bg-ink-100 sm:mx-0 sm:h-7 sm:w-px" />
    <label className="flex flex-1 items-center gap-3 rounded-2xl px-3 py-2.5 sm:py-2">
      <MapPin className="h-5 w-5 shrink-0 text-coral" />
      <span className="sr-only">Ville</span>
      <input
        value={city}
        onChange={(e) => setCity(e.target.value)}
        placeholder="Ville"
        className="w-full bg-transparent text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-ink-400"
      />
    </label>
    <Button type="submit" size="lg" className="mt-1 sm:mt-0">
      Rechercher <ArrowRight className="h-4 w-4" />
    </Button>
  </form>
);

export default SearchBar;
