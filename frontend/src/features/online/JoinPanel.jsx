import { useEffect, useState } from "react";
import { CalendarClock, Clapperboard, Loader2, Lock, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCountdown, formatOpening, joinOpensAt, joinState } from "../events/utils/eventTime";
import { t } from "@/i18n";

/** Ouvre le lien dans un nouvel onglet (préparé avant l'appel réseau pour éviter le blocage des pop-ups). */
export const openExternal = async (getUrl) => {
  const win = window.open("", "_blank");
  try {
    const { url } = await getUrl();
    if (win) {
      win.opener = null;
      win.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (err) {
    win?.close();
    throw err;
  }
};

/**
 * Bouton « Rejoindre » d'un événement en ligne, selon le moment :
 *  - avant (plus de 15 min) : date d'ouverture + compte à rebours
 *  - pendant : gros bouton « Rejoindre sur Zoom »
 *  - après : « Événement terminé » + rediffusion si disponible
 * `onJoin` appelle le serveur, qui vérifie l'inscription et renvoie { url, kind }.
 */
const JoinPanel = ({ event, onJoin, compact = false }) => {
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 20 * 1000);
    return () => clearInterval(timer);
  }, []);

  const state = joinState(event, now);
  const opens = joinOpensAt(event);
  const platform = event.onlinePlatform || t("la plateforme en ligne");
  const hasReplay = Boolean(event.replayUrl || event.hasReplay || event.replayAvailable);

  const join = async () => {
    setError("");
    setLoading(true);
    try {
      await openExternal(onJoin);
    } catch (err) {
      setError(err.response?.data?.error || err.message || t("Impossible d'ouvrir le lien."));
    } finally {
      setLoading(false);
    }
  };

  const box = compact ? "rounded-2xl bg-ink-50 p-4" : "rounded-3xl border border-ink-100 bg-surface p-5 shadow-card";

  if (state === "ended") {
    return (
      <div className={box}>
        <p className="flex items-center gap-2 font-semibold"><Clapperboard className="h-5 w-5 text-ink-400" />{" "}{t("Événement terminé")}</p>
        {hasReplay ? (
          <>
            <p className="mt-1 text-sm text-ink-500">{t("La rediffusion est disponible pour les inscrits.")}</p>
            <Button type="button" className="mt-3 w-full" onClick={join} disabled={loading}>
              {loading ? <Loader2 className="animate-spin" /> : <Clapperboard />}{" "}{t("Voir la rediffusion")}
            </Button>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-500">{t("Merci d'avoir participé.")}</p>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  if (state === "before") {
    return (
      <div className={box}>
        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-5 w-5 text-coral" />{" "}{t("Vous êtes inscrit")}</p>
        <p className="mt-1 text-sm text-ink-600">
          {t("Le bouton « Rejoindre » s'activera")}{" "}<strong>{formatOpening(opens)}</strong> ({formatCountdown(opens, now)}{t("), 15 minutes avant le début.")}
        </p>
        {!event.hasOnlineLink && event.hasOnlineLink !== undefined && (
          <p className="mt-2 text-xs text-ink-500">{t("L'organisateur communiquera le lien avant le début : vous serez prévenu.")}</p>
        )}
        {event.onlineInstructions && <p className="mt-3 whitespace-pre-line rounded-xl bg-orange-50 p-3 text-sm text-ink-700">{event.onlineInstructions}</p>}
        <Button type="button" variant="outline" className="mt-3 w-full" disabled>
          <Lock />{" "}{t("Rejoindre")}
        </Button>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="flex items-center gap-2 font-semibold text-emerald-700">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />{" "}{t("C'est le moment")}
      </p>
      {event.onlineInstructions && <p className="mt-2 whitespace-pre-line rounded-xl bg-orange-50 p-3 text-sm text-ink-700">{event.onlineInstructions}</p>}
      <Button type="button" size="lg" className="mt-3 w-full" onClick={join} disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <Video />}{" "}{t("Rejoindre sur")}{" "}{platform}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
};

export default JoinPanel;
