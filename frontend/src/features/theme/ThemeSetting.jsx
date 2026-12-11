import { useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { getStoredTheme, setTheme } from "./theme";
import { t } from "@/i18n";

const OPTIONS = [
  { value: "system", label: t("Comme le téléphone"), icon: Monitor },
  { value: "light", label: t("Clair"), icon: Sun },
  { value: "dark", label: t("Sombre"), icon: Moon },
];

/** Choix du thème (Paramètres), à la manière de WhatsApp. */
const ThemeSetting = () => {
  const [theme, setCurrent] = useState(getStoredTheme);
  const choose = (value) => {
    setTheme(value);
    setCurrent(value);
  };
  return (
    <fieldset>
      <legend className="sr-only">{t("Thème")}</legend>
      <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">
        {OPTIONS.map(({ value, label, icon: Icon }) => {
          const active = theme === value;
          return (
            <li key={value}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(value)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] text-ink-900 transition active:bg-ink-100"
              >
                <Icon className="h-5 w-5 text-ink-500" />
                <span className="flex-1">{label}</span>
                {active && <Check className="h-5 w-5 text-coral" strokeWidth={2.5} />}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
};

export default ThemeSetting;
