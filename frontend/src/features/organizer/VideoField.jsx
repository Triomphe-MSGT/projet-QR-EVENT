import { useEffect, useState } from "react";
import { Film, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

export const VIDEO_MAX_MB = 40;
export const VIDEO_MAX_SECONDS = 60;
const ACCEPT = "video/mp4,video/quicktime,video/webm";

/** Durée d'un fichier vidéo (secondes), lue dans le navigateur avant l'envoi. */
const readDuration = (file) =>
  new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(video.duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    video.src = url;
  });

/**
 * Vidéo de présentation facultative : MP4, MOV ou WebM, 40 Mo et 60 secondes au plus
 * (au-delà, le serveur la coupe à 60 secondes).
 * @param {{ file: File|null, existingUrl?: string, removed: boolean, onChange: (file: File|null) => void, onRemove: () => void }} props
 */
const VideoField = ({ file, existingUrl, removed, onChange, onRemove }) => {
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setError("");
    if (!ACCEPT.split(",").includes(chosen.type)) return setError(t("Format non pris en charge : utilisez une vidéo MP4, MOV ou WebM."));
    if (chosen.size > VIDEO_MAX_MB * 1024 * 1024) return setError(t("Vidéo trop lourde : {0} Mo au maximum.", VIDEO_MAX_MB));
    const duration = await readDuration(chosen);
    if (duration && duration > VIDEO_MAX_SECONDS + 1) {
      setError(t("Cette vidéo dure {0} s : seules les {1} premières secondes seront gardées.", Math.round(duration), VIDEO_MAX_SECONDS));
    }
    onChange(chosen);
    return undefined;
  };

  const current = preview || (!removed ? existingUrl : null);

  return (
    <div className="space-y-3">
      {current ? (
        <video src={current} controls playsInline preload="metadata" className="aspect-video w-full rounded-2xl bg-night" />
      ) : (
        <label
          htmlFor="field-video"
          className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-input bg-card p-4 transition hover:border-coral"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-coral"><Film className="h-6 w-6" /></span>
          <span>
            <span className="block text-sm font-semibold text-foreground">{t("Ajouter une vidéo (facultatif)")}</span>
            <span className="block text-xs text-muted-foreground">{t("MP4, MOV ou WebM,")}{" "}{VIDEO_MAX_SECONDS}{" "}{t("s et")}{" "}{VIDEO_MAX_MB}{" "}{t("Mo au maximum")}</span>
          </span>
        </label>
      )}
      <input id="field-video" type="file" accept={ACCEPT} onChange={pick} className="sr-only" />
      {current && (
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("field-video")?.click()}>{t("Changer la vidéo")}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => { onChange(null); onRemove(); }}>
            <Trash2 className="h-4 w-4" />{" "}{t("Retirer")}
          </Button>
        </div>
      )}
      {error && <p role="status" className="text-xs text-orange-700">{error}</p>}
    </div>
  );
};

export default VideoField;
