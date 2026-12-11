import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import CategoryIcon from "../categories/CategoryIcon";
import { useCategories } from "../../hooks/useCategories";
import { usePreferences, useUpdatePreferences } from "../../hooks/usePreferences";
import { Loading } from "../../components/ui/States";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const DEFAULT_MINIMUM = 3;
const idOf = (c) => String(c.id || c._id);

/**
 * Choix des centres d'intérêt (au moins 3 catégories). Affiché après la première connexion,
 * puis accessible depuis Paramètres. Sert à classer le fil et les suggestions.
 */
const InterestsPage = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { data: categories, isLoading } = useCategories();
  const { data: preferences } = usePreferences();
  const save = useUpdatePreferences();
  const [selected, setSelected] = useState(() => new Set());
  const [error, setError] = useState("");

  const minimum = preferences?.minimum ?? DEFAULT_MINIMUM;
  const firstTime = !preferences?.categories?.length;

  useEffect(() => {
    if (preferences?.categories?.length) setSelected(new Set(preferences.categories.map(String)));
  }, [preferences]);

  const sorted = useMemo(() => [...(categories || [])].sort((a, b) => a.name.localeCompare(b.name, "fr")), [categories]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async () => {
    setError("");
    try {
      await save.mutateAsync([...selected]);
      navigate(state?.next || "/home", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || t("Enregistrement impossible. Réessayez."));
    }
  };

  const missing = Math.max(0, minimum - selected.size);

  return (
    <main className="min-h-screen bg-surface pb-32" style={{ paddingTop: "calc(var(--sat) + 1.5rem)" }}>
      <div className="mx-auto w-full max-w-lg px-5">
        <h1 className="font-display text-[26px] font-extrabold leading-tight text-ink-950">
          {firstTime ? t("Qu'est-ce qui vous intéresse ?") : t("Vos centres d'intérêt")}
        </h1>
        <p className="mt-2 text-[15px] text-ink-500">
          {t("Choisissez au moins")}{" "}{minimum}{" "}{t("catégories. Nous mettrons ces événements en avant pour vous.")}
        </p>

        {isLoading ? (
          <Loading />
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-3" role="list">
            {sorted.map((category) => {
              const id = idOf(category);
              const active = selected.has(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => toggle(id)}
                    aria-pressed={active}
                    className={`relative flex h-full w-full flex-col items-start gap-3 rounded-2xl border p-4 text-left transition active:scale-[0.98] ${
                      active ? "border-coral bg-coral/10" : "border-ink-100 bg-surface hover:border-ink-300"
                    }`}
                  >
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? "bg-sunset text-white" : "bg-ink-100 text-ink-700"}`}>
                      <CategoryIcon category={category} className="h-5 w-5" />
                    </span>
                    <span className="text-[14px] font-semibold leading-snug text-ink-950">{category.name}</span>
                    {active && (
                      <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-coral text-white">
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-ink-100 bg-surface px-5 pt-3" style={{ paddingBottom: "calc(var(--sab) + 0.75rem)" }}>
        <div className="mx-auto max-w-lg">
          {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
          <Button size="lg" className="w-full" disabled={missing > 0 || save.isPending} onClick={submit}>
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {missing > 0 ? t("Encore {0} à choisir", missing) : firstTime ? t("Continuer") : t("Enregistrer")}
          </Button>
        </div>
      </div>
    </main>
  );
};

export default InterestsPage;
