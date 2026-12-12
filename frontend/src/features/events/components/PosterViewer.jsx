import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { t } from "@/i18n";

/**
 * Affiche en grand, entière (sans recadrage), par-dessus la page.
 * Se ferme avec la croix, un toucher sur l'image ou à côté, ou la touche Échap.
 */
const PosterViewer = ({ open, onOpenChange, src, title }) => {
  const [failed, setFailed] = useState(false);
  const close = () => onOpenChange(false);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        {/* Toute la fenêtre : un toucher à côté de l'image la ferme ; la croix reste accessible (dans le contenu) */}
        <DialogPrimitive.Content
          onClick={(e) => e.target === e.currentTarget && close()}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
        >
          <DialogPrimitive.Title className="sr-only">{t("Affiche :")}{" "}{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">{t("Affiche de l'événement en grand. Touchez l'image ou appuyez sur Échap pour fermer.")}</DialogPrimitive.Description>
          {failed ? (
            <p className="rounded-2xl bg-card p-6 text-sm">{t("L'affiche n'a pas pu être chargée.")}</p>
          ) : (
            <img
              src={src}
              alt={t("Affiche : {0}", title)}
              onError={() => setFailed(true)}
              onClick={close}
              className="max-h-[88vh] supports-[height:1dvh]:max-h-[88dvh] max-w-[94vw] cursor-zoom-out rounded-2xl object-contain shadow-float"
            />
          )}
          <DialogPrimitive.Close aria-label={t("Fermer")} className="glass-icon absolute right-4" style={{ top: "max(1rem, env(safe-area-inset-top))" }}>
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default PosterViewer;
