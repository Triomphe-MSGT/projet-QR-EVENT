import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { t } from "@/i18n";

/** Lien de l'événement avec boutons « Copier » et « Partager » (partage natif du téléphone). */
const ShareLink = ({ url, title }) => {
  const { copied, copy } = useCopyToClipboard();
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input readOnly value={url} aria-label={t("Lien de l'événement")} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
        <Button type="button" variant={copied ? "secondary" : "dark"} className="h-12 shrink-0" onClick={() => copy(url)}>
          {copied ? <Check /> : <Copy />} {copied ? t("Copié") : t("Copier")}
        </Button>
      </div>
      {canShare && (
        <Button type="button" variant="outline" className="w-full" onClick={() => navigator.share({ title, url }).catch(() => {})}>
          <Share2 />{" "}{t("Partager")}
        </Button>
      )}
    </div>
  );
};

export default ShareLink;
