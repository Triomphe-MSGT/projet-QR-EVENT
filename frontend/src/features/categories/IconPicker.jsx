import { CATEGORY_ICONS } from "./categoryIcons";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** Grille de choix d'icône pour une catégorie. */
const IconPicker = ({ value, onChange }) => (
  <div role="radiogroup" aria-label={t("Icône")} className="grid grid-cols-6 gap-2 sm:grid-cols-7">
    {Object.entries(CATEGORY_ICONS).map(([name, { icon: Icon, label }]) => (
      <button
        key={name}
        type="button"
        role="radio"
        aria-checked={value === name}
        aria-label={label}
        title={label}
        onClick={() => onChange(name)}
        className={cn(
          "flex aspect-square items-center justify-center rounded-2xl transition",
          value === name ? "bg-sunset text-white shadow-glow" : "bg-secondary text-ink-700 hover:bg-ink-200"
        )}
      >
        <Icon className="h-5 w-5" />
      </button>
    ))}
  </div>
);

export default IconPicker;
