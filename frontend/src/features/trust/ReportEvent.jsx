import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Flag, Loader2 } from "lucide-react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorText, REASON_LABELS, reportEvent } from "@/services/trustService";
import { t } from "@/i18n";

/** Lien « Signaler cet événement » et son formulaire. */
const ReportEvent = ({ eventId, inviteKey }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const mutation = useMutation({ mutationFn: () => reportEvent({ eventId, reason, details, k: inviteKey }) });

  const start = () => {
    if (!localStorage.getItem("token")) return navigate("/login", { state: { from: location } });
    return setOpen(true);
  };

  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="mt-8 text-ink-500" onClick={start}><Flag />{" "}{t("Signaler cet événement")}</Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={mutation.isSuccess ? t("Signalement envoyé") : t("Signaler cet événement")}
        footer={
          mutation.isSuccess ? (
            <Button type="button" className="w-full" onClick={() => setOpen(false)}>{t("Fermer")}</Button>
          ) : (
            <Button type="button" variant="destructive" className="w-full" disabled={!reason || mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? <Loader2 className="animate-spin" /> : <Flag />}{" "}{t("Envoyer le signalement")}
            </Button>
          )
        }
      >
        {mutation.isSuccess ? (
          <p className="text-sm">{t("Merci, nous allons vérifier cet événement.")}</p>
        ) : (
          <div className="space-y-4">
            <fieldset className="space-y-1">
              <legend className="mb-2 text-sm text-muted-foreground">{t("Votre nom ne sera pas montré à l'organisateur.")}</legend>
              {Object.entries(REASON_LABELS).map(([value, label]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input type="radio" name="report-reason" className="h-4 w-4 accent-coral" checked={reason === value} onChange={() => setReason(value)} /> {label}
                </label>
              ))}
            </fieldset>
            <div>
              <Label htmlFor="report-details">{t("Précisions (facultatif)")}</Label>
              <Textarea id="report-details" className="min-h-[80px]" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} />
            </div>
            {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorText(mutation.error)}</p>}
          </div>
        )}
      </Modal>
    </>
  );
};

export default ReportEvent;
