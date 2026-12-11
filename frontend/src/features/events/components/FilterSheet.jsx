import { useEffect, useState } from "react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CategoryIcon from "@/features/categories/CategoryIcon";
import { t } from "@/i18n";

const TYPES = [
  { key: "free", label: t("Gratuit") },
  { key: "paid", label: t("Payant") },
];
const FORMATS = [
  { key: "Présentiel", label: t("Présentiel") },
  { key: "En ligne", label: t("En ligne") },
];
const toggle = (arr, key) => (arr.includes(key) ? arr.filter((k) => k !== key) : [...arr, key]);

const Group = ({ title, children }) => (
  <fieldset className="space-y-3">
    <legend className="mb-3 text-sm font-semibold">{title}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

const Pill = ({ active, onClick, children }) => (
  <button type="button" aria-pressed={active} onClick={onClick} className={`chip ${active ? "chip-active" : ""}`}>
    {children}
  </button>
);

/**
 * Panneau de filtres (Dialog shadcn/ui) : feuille qui monte du bas sur mobile, fenêtre centrée sur ordinateur.
 * Travaille sur une copie ; « Afficher » applique, « Effacer » remet à zéro.
 */
const FilterSheet = ({ open, initial, categories = [], cities = [], onApply, onClose }) => {
  const [draft, setDraft] = useState(initial);
  useEffect(() => {
    if (open) setDraft(initial);
  }, [open, initial]);

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const clear = () => setDraft({ ...initial, cities: [], categories: [], types: [], formats: [], date: "", day: "" });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("Filtres")}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={clear}>{t("Effacer")}</Button>
          <Button className="flex-1" size="lg" onClick={() => onApply(draft)}>{t("Afficher les résultats")}</Button>
        </div>
      }
    >
      <div className="space-y-7 pt-2">
        <Group title={t("Prix")}>
          {TYPES.map((opt) => (
            <Pill key={opt.key} active={draft.types.includes(opt.key)} onClick={() => set("types", toggle(draft.types, opt.key))}>{opt.label}</Pill>
          ))}
        </Group>
        <Group title={t("Format")}>
          {FORMATS.map((opt) => (
            <Pill key={opt.key} active={draft.formats.includes(opt.key)} onClick={() => set("formats", toggle(draft.formats, opt.key))}>{opt.label}</Pill>
          ))}
        </Group>
        {categories.length > 0 && (
          <Group title={t("Catégorie")}>
            {categories.map((c) => {
              const id = c._id || c.id;
              return (
                <Pill key={id} active={draft.categories.includes(id)} onClick={() => set("categories", toggle(draft.categories, id))}>
                  <CategoryIcon category={c} /> {c.name}
                </Pill>
              );
            })}
          </Group>
        )}
        {cities.length > 0 && (
          <Group title={t("Ville")}>
            {cities.map((city) => (
              <Pill key={city} active={draft.cities.includes(city)} onClick={() => set("cities", toggle(draft.cities, city))}>{city}</Pill>
            ))}
          </Group>
        )}
        <div className="space-y-3">
          <Label htmlFor="filter-day">{t("Date précise")}</Label>
          <Input id="filter-day" type="date" value={draft.day} onChange={(e) => set("day", e.target.value)} />
        </div>
      </div>
    </Modal>
  );
};

export default FilterSheet;
