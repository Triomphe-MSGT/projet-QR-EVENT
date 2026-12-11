import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, ThumbsUp } from "lucide-react";
import { toggleLikeEvent, toggleSaveEvent } from "../../../services/eventService";
import { t } from "@/i18n";

/**
 * Réaction à bascule avec réponse immédiate (l'écran change tout de suite,
 * puis revient en arrière si le serveur refuse). Sans connexion : page de connexion.
 */
const useToggleReaction = ({ eventId, active, count, request, apply }) => {
  const { token } = useSelector((s) => s.auth);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [state, setState] = useState({ active: !!active, count: count ?? 0 });
  const [busy, setBusy] = useState(false);

  useEffect(() => setState({ active: !!active, count: count ?? 0 }), [active, count]);

  const toggle = async (e) => {
    e?.stopPropagation();
    if (!token) return navigate("/login", { state: { from: location } });
    if (busy) return undefined;
    const previous = state;
    const next = { active: !state.active, count: Math.max(0, state.count + (state.active ? -1 : 1)) };
    setState(next);
    setBusy(true);
    try {
      setState(apply(await request(eventId), next));
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event"] });
    } catch {
      setState(previous);
    } finally {
      setBusy(false);
    }
    return undefined;
  };
  return { ...state, toggle, busy };
};

const formatCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")} k` : String(n));

/** « J'aime » avec un pouce et le nombre total (visible par tous). */
export const LikeButton = ({ event, eventId, variant = "plain", className = "" }) => {
  const { active, count, toggle } = useToggleReaction({
    eventId,
    active: event.likedByMe,
    count: event.likesCount,
    request: toggleLikeEvent,
    apply: (data, fallback) => ({ active: data.likedByMe ?? fallback.active, count: data.likesCount ?? fallback.count }),
  });
  const glass = variant === "glass";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={active ? t("Ne plus aimer ({0} J'aime)", count) : t("J'aime ({0})", count)}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition active:scale-95 ${
        glass ? "bg-black/35 text-white backdrop-blur" : active ? "text-coral" : "text-ink-700 hover:bg-ink-100"
      } ${className}`}
    >
      <ThumbsUp className={`h-[18px] w-[18px] ${active ? "fill-coral text-coral" : ""}`} strokeWidth={2} />
      <span>{formatCount(count)}</span>
    </button>
  );
};

/** Favori : icône signet (marque-page), comme dans la plupart des applications. */
export const SaveButton = ({ event, eventId, variant = "plain", className = "" }) => {
  const { active, toggle } = useToggleReaction({
    eventId,
    active: event.savedByMe,
    count: 0,
    request: toggleSaveEvent,
    apply: (data, fallback) => ({ active: data.savedByMe ?? fallback.active, count: 0 }),
  });
  const glass = variant === "glass";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={active}
      aria-label={active ? t("Retirer des favoris") : t("Ajouter aux favoris")}
      title={active ? t("Retirer des favoris") : t("Ajouter aux favoris")}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95 ${
        glass ? "bg-black/35 text-white backdrop-blur" : "text-ink-700 hover:bg-ink-100"
      } ${className}`}
    >
      <Bookmark className={`h-[19px] w-[19px] ${active ? "fill-current" : ""} ${active && !glass ? "text-coral" : ""}`} strokeWidth={2} />
    </button>
  );
};
