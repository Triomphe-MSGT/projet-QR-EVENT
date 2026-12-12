import { LogoMark } from "./Logo";
import { t } from "@/i18n";

/** Indicateur de chargement centré : le logo qui pulse, avec une barre qui avance. */
export const Loading = ({ label = t("Chargement…"), className = "" }) => (
  <div className={`flex flex-col items-center justify-center gap-4 py-20 text-ink-500 ${className}`} role="status">
    <LogoMark size={44} className="qe-pulse rounded-2xl shadow-glow" />
    <span className="qe-bar relative block h-1 w-24 overflow-hidden rounded bg-ink-200" aria-hidden="true" />
    <p className="text-sm">{label}</p>
  </div>
);

/** Écran de chargement d'une page entière : même dessin que l'écran de démarrage (index.html), sans à-coup. */
export const PageLoader = () => (
  <div className="fixed inset-0 flex flex-col items-center justify-center gap-[22px] bg-page" role="status" aria-label="QR-Event">
    <LogoMark size={76} className="qe-pulse rounded-[22px] shadow-glow" />
    <p className="font-display text-[26px] font-extrabold leading-none tracking-tight text-ink-950">qr<span className="text-gradient">event</span></p>
    <span className="qe-bar relative block h-1 w-[120px] overflow-hidden rounded bg-ink-200" aria-hidden="true" />
  </div>
);

/** État vide : icône, titre, texte et action facultative. */
export const EmptyState = ({ icon: Icon, title, text, action, className = "" }) => (
  <div className={`flex flex-col items-center justify-center px-6 py-16 text-center ${className}`}>
    {Icon && (
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-ink-100 text-ink-500">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold">{title}</h3>
    {text && <p className="mt-1 max-w-sm text-sm text-ink-500">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

/** Grille de cartes fantômes pendant le chargement. */
export const CardSkeleton = ({ count = 3, layout = "card" }) => (
  <>
    {Array.from({ length: count }).map((_, i) =>
      layout === "poster" ? (
        <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-ink-100" />
      ) : layout === "row" ? (
        <div key={i} className="flex animate-pulse gap-3.5 py-2">
          <div className="h-20 w-20 rounded-xl bg-ink-100" />
          <div className="flex-1 space-y-2 py-2">
            <div className="h-3 w-24 rounded bg-ink-100" />
            <div className="h-4 w-3/4 rounded bg-ink-100" />
            <div className="h-3 w-1/2 rounded bg-ink-100" />
          </div>
        </div>
      ) : (
        <div key={i} className="animate-pulse">
          <div className="aspect-[4/3] rounded-3xl bg-ink-100" />
          <div className="mt-3 h-3 w-24 rounded bg-ink-100" />
          <div className="mt-2 h-4 w-3/4 rounded bg-ink-100" />
        </div>
      )
    )}
  </>
);

/** Titre de section avec lien « Tout voir » facultatif. */
export const SectionHeader = ({ title, subtitle, action }) => (
  <div className="mb-3 flex items-end justify-between gap-4 sm:mb-5">
    <div>
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
    </div>
    {action}
  </div>
);
