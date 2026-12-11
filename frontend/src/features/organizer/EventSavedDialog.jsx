import { Link } from "react-router-dom";
import { CircleCheck, Globe2, Lock } from "lucide-react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import ShareLink from "./ShareLink";
import { eventPath } from "../events/utils/eventFormat";
import { eventShareUrl } from "./eventValidation";
import { t } from "@/i18n";

/**
 * Confirmation après création / modification.
 * Public : l'événement apparaît dans Explorer. Privé : seul le lien y donne accès, il faut donc le partager.
 */
const EventSavedDialog = ({ event, isEdit, onClose }) => {
  if (!event) return null;
  const isPrivate = event.visibility === "private";
  const mode = isPrivate ? event.privateAccess || "link" : null;
  const url = eventShareUrl(event);
  const PRIVATE_TEXT = {
    link: t("Il n'apparaît ni sur l'accueil ni dans Explorer. Envoyez ce lien aux personnes invitées : elles pourront s'inscrire et recevoir leur billet."),
    approval: t("Les personnes qui ont ce lien demandent à venir ; vous acceptez ou refusez chaque demande depuis « Invités et demandes »."),
    guestlist: t("Ajoutez maintenant vos invités (contacts, Excel, PDF ou saisie) : chacun reçoit son lien personnel. Ce lien général permet seulement de demander une invitation."),
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? t("Modifications enregistrées") : isPrivate ? t("Événement privé créé") : t("Événement publié")}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline"><Link to="/dashboard">{t("Tableau de bord")}</Link></Button>
          {mode === "guestlist" || mode === "approval" ? (
            <Button asChild><Link to={`/dashboard/events/${event.id}/invites`}>{mode === "guestlist" ? t("Ajouter mes invités") : t("Voir les demandes")}</Link></Button>
          ) : (
            <Button asChild><Link to={eventPath(event)}>{t("Voir la page")}</Link></Button>
          )}
        </div>
      }
    >
      <div className="flex items-start gap-3 rounded-2xl bg-secondary p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-coral shadow-card">
          {isPrivate ? <Lock className="h-5 w-5" /> : <Globe2 className="h-5 w-5" />}
        </span>
        <div className="text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <CircleCheck className="h-4 w-4 text-emerald-600" /> {event.name}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {isPrivate
              ? PRIVATE_TEXT[mode]
              : t("Il est visible par tous dans Explorer et sur l'accueil. Partagez le lien pour attirer plus de participants.")}
          </p>
        </div>
      </div>
      <p className="mb-2 mt-5 text-sm font-medium">
        {isPrivate ? (mode === "link" ? t("Lien d'invitation") : t("Lien pour demander une invitation")) : t("Lien de l'événement")}
      </p>
      <ShareLink url={url} title={event.name} />
    </Modal>
  );
};

export default EventSavedDialog;
