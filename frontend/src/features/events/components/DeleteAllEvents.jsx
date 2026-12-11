import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bulkDeleteEvents, previewBulkDelete } from "@/services/eventService";
import { t } from "@/i18n";

const CONFIRM_WORD = "SUPPRIMER";
const plural = (n) => t("{0} événement{1}", n, n > 1 ? "s" : "");

const Kept = ({ keptPaid, keptExpired }) =>
  keptPaid + keptExpired > 0 && (
    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
      {keptPaid > 0 && <li>{plural(keptPaid)}{" "}{t("conservé")}{keptPaid > 1 ? "s" : ""}{" "}{t(": billets payés ou paiement en cours.")}</li>}
      {keptExpired > 0 && <li>{plural(keptExpired)}{" "}{t("conservé")}{keptExpired > 1 ? "s" : ""}{" "}{t(": créé")}{keptExpired > 1 ? "s" : ""}{" "}{t("il y a plus de 24 h (seul un administrateur peut supprimer).")}</li>}
    </ul>
  );

/** Bouton « tout supprimer » et sa confirmation. scope : "mine" (organisateur) ou "all" (administrateur). */
const DeleteAllEvents = ({ scope }) => {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const queryClient = useQueryClient();
  const label = scope === "all" ? t("Supprimer tous les événements") : t("Supprimer tous mes événements");

  const preview = useQuery({ queryKey: ["bulkDeletePreview", scope], queryFn: () => previewBulkDelete(scope), enabled: open, gcTime: 0, staleTime: 0 });
  const mutation = useMutation({
    mutationFn: () => bulkDeleteEvents({ scope, confirm: word.trim().toUpperCase() }),
    onSettled: () => ["events", "event", "myOrganizedEvents", "adminStats", "organizerStats"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  });

  const toggle = (next) => {
    if (mutation.isPending) return;
    setOpen(next);
    if (next) {
      setWord("");
      mutation.reset();
    }
  };
  const done = mutation.data;
  const info = preview.data;
  const ready = info?.deletable > 0 && word.trim().toUpperCase() === CONFIRM_WORD;

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="text-destructive" onClick={() => toggle(true)}><Trash2 /> {label}</Button>
      <Dialog open={open} onOpenChange={toggle}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{done ? t("Suppression terminée") : `${label} ?`}</DialogTitle>
            <DialogDescription>
              {done ? t("{0} supprimé{1}.", plural(done.deleted), done.deleted > 1 ? "s" : "") : t("Les inscriptions, billets et invitations seront supprimés aussi. Cette action est définitive.")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 overflow-y-auto px-5 pb-5 text-sm">
            {done ? (
              <>
                <Kept {...done} />
                {done.failed > 0 && <p className="text-destructive">{plural(done.failed)}{" "}{t("en échec : réessayez.")}</p>}
              </>
            ) : preview.isError ? (
              <p className="text-destructive">{t("Impossible de compter les événements. Fermez puis réessayez.")}</p>
            ) : !info || preview.isFetching ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-label={t("Chargement")} />
            ) : (
              <>
                <p className="font-semibold">{info.deletable ? t("{0} à supprimer", plural(info.deletable)) : t("Aucun événement à supprimer.")}</p>
                <Kept {...info} />
                {info.deletable > 0 && (
                  <div>
                    <Label htmlFor="bulk-confirm">{t("Écrivez")}{" "}{CONFIRM_WORD}{" "}{t("pour confirmer")}</Label>
                    <Input id="bulk-confirm" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" disabled={mutation.isPending} />
                  </div>
                )}
                {mutation.isError && <p role="alert" className="text-destructive">{mutation.error?.response?.data?.error || t("La suppression a échoué. Réessayez.")}</p>}
              </>
            )}
          </div>
          <DialogFooter className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => toggle(false)}>{done ? t("Fermer") : t("Annuler")}</Button>
            {!done && (
              <Button type="button" variant="destructive" disabled={!ready || mutation.isPending || preview.isFetching} onClick={() => mutation.mutate()}>
                {mutation.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}{" "}{t("Supprimer définitivement")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DeleteAllEvents;
