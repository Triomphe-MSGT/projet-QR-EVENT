import CategoryIcon from "../../categories/CategoryIcon";
import { t } from "@/i18n";

/** Catégories en tuiles : icône dans un carré teinté, nom dessous. */
const TINTS = [
  "from-orange-100 to-amber-50 text-orange-600",
  "from-rose-100 to-pink-50 text-rose-600",
  "from-violet-100 to-fuchsia-50 text-violet-600",
  "from-sky-100 to-cyan-50 text-sky-600",
  "from-emerald-100 to-lime-50 text-emerald-600",
];

const CategoryRail = ({ categories, onSelect }) => (
  <div role="group" aria-label={t("Catégories")} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto sm:gap-3 px-4 pb-1 sm:mx-0 sm:px-0">
    {categories.map((c, i) => (
      <button
        key={c._id || c.id}
        type="button"
        onClick={() => onSelect(c._id || c.id)}
        className="group flex w-[64px] shrink-0 flex-col items-center gap-1.5 sm:w-[96px] sm:gap-2"
      >
        <span className={`flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-gradient-to-br shadow-card transition group-hover:-translate-y-0.5 group-hover:shadow-lift sm:h-20 sm:w-20 sm:rounded-3xl ${TINTS[i % TINTS.length]}`}>
          <CategoryIcon category={c} className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={1.8} />
        </span>
        <span className="line-clamp-2 text-center text-[11.5px] font-medium leading-tight text-ink-700 sm:text-[13px]">{c.name}</span>
      </button>
    ))}
  </div>
);

export default CategoryRail;
