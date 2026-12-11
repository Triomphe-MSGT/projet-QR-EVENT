import { useState } from "react";
import { Play } from "lucide-react";
import { t } from "@/i18n";

/**
 * Vidéo de présentation d'un événement. Rien n'est téléchargé tant que la personne
 * n'appuie pas sur Lecture (respect du forfait internet) : on affiche l'affiche à la place.
 */
const EventVideo = ({ src, poster, title, className = "" }) => {
  const [playing, setPlaying] = useState(false);
  if (!src) return null;

  if (playing) {
    return (
      <video
        src={src}
        poster={poster || undefined}
        controls
        autoPlay
        playsInline
        preload="auto"
        className={`w-full rounded-2xl bg-black ${className}`}
        aria-label={t("Vidéo : {0}", title)}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      className={`group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-night ${className}`}
      aria-label={t("Lire la vidéo de « {0} »", title)}
    >
      {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" loading="lazy" />}
      <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-surface/90 text-ink-950 shadow-float transition group-active:scale-95">
        <Play className="ml-0.5 h-6 w-6 fill-current" />
      </span>
      <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white">{t("Vidéo")}</span>
    </button>
  );
};

export default EventVideo;
