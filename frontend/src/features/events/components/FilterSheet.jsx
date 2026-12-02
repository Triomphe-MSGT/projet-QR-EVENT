import { useEffect, useState } from "react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CategoryIcon from "@/features/categories/CategoryIcon";

const TYPES = [
  { key: "free", label: "Gratuit" },
  { key: "paid", label: "Payant" },
];
const FORMATS = [
  { key: "Présentiel", label: "Présentiel" },
  { key: "En ligne", label: "En ligne" },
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
      title="Filtres"
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" onClick={clear}>Effacer</Button>
          <Button className="flex-1" size="lg" onClick={() => onApply(draft)}>Afficher les résultats</Button>
        </div>
      }
    >
      <div className="space-y-7 pt-2">
        <Group title="Prix">
          {TYPES.map((t) => (
            <Pill key={t.key} active={draft.types.includes(t.key)} onClick={() => set("types", toggle(draft.types, t.key))}>{t.label}</Pill>
          ))}
        </Group>
        <Group title="Format">
          {FORMATS.map((t) => (
            <Pill key={t.key} active={draft.formats.includes(t.key)} onClick={() => set("formats", toggle(draft.formats, t.key))}>{t.label}</Pill>
          ))}
        </Group>
        {categories.length > 0 && (
          <Group title="Catégorie">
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
          <Group title="Ville">
            {cities.map((city) => (
              <Pill key={city} active={draft.cities.includes(city)} onClick={() => set("cities", toggle(draft.cities, city))}>{city}</Pill>
            ))}
          </Group>
        )}
        <div className="space-y-3">
          <Label htmlFor="filter-day">Date précise</Label>
          <Input id="filter-day" type="date" value={draft.day} onChange={(e) => set("day", e.target.value)} />
        </div>
      </div>
    </Modal>
  );
};

export default FilterSheet;
