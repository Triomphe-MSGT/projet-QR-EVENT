import { WifiOff } from "lucide-react";
import { LogoMark } from "../../components/ui/Logo";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const MESSAGES = {
  starting: "",
  slow: t("Connexion au serveur…"),
  waking: t("Le serveur démarre, encore quelques secondes…"),
  offline: t("Pas de connexion Internet."),
};

/**
 * Écran de chargement de l'application mobile, dans la continuité de l'écran
 * de démarrage Android (même fond, même logo). Affiché tant que le serveur ne répond pas.
 */
const AppSplash = ({ phase, onRetry }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={t("Chargement de QR-Event")}
    className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#1D0B19] px-8 text-center text-white"
    style={{ paddingTop: "var(--sat)", paddingBottom: "var(--sab)" }}
  >
    <LogoMark size={88} className="drop-shadow-[0_18px_40px_rgba(255,77,61,0.45)]" />
    <p className="mt-5 font-display text-2xl font-extrabold tracking-tight">{t("QR-Event")}</p>

    {phase === "offline" ? (
      <div className="mt-8 flex flex-col items-center gap-4">
        <p className="flex items-center gap-2 text-sm text-white/80">
          <WifiOff className="h-4 w-4" /> {MESSAGES.offline}
        </p>
        <Button type="button" variant="outline" onClick={onRetry} className="border-white/30 bg-white text-ink-950 hover:bg-white/90">{t("Réessayer")}</Button>
      </div>
    ) : (
      <>
        <div className="mt-8 h-1 w-32 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
          <div className="h-full w-1/3 rounded-full bg-sunset motion-safe:animate-splash-bar" />
        </div>
        <p className="mt-4 min-h-[1.25rem] text-sm text-white/70">{MESSAGES[phase]}</p>
      </>
    )}
  </div>
);

export default AppSplash;
