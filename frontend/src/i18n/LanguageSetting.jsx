import { Check } from "lucide-react";
import { LANGUAGES, lang, setLanguage, t } from "./index";

/** Choix de la langue (Paramètres). Chaque langue s'affiche dans sa propre langue. */
const LanguageSetting = () => (
  <fieldset>
    <legend className="sr-only">{t("Langue")}</legend>
    <ul className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-100 bg-surface">
      {LANGUAGES.map(({ code, label }) => {
        const active = lang === code;
        return (
          <li key={code}>
            <button
              type="button"
              role="radio"
              aria-checked={active}
              lang={code}
              onClick={() => setLanguage(code)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[15px] text-ink-900 transition active:bg-ink-100"
            >
              <span className="flex-1">{label}</span>
              {active && <Check className="h-5 w-5 text-coral" strokeWidth={2.5} />}
            </button>
          </li>
        );
      })}
    </ul>
  </fieldset>
);

export default LanguageSetting;
