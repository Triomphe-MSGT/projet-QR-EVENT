import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { CalendarPlus, Check, Download, Eye, Globe2, Link2, ListChecks, Lock, MonitorPlay, MoreHorizontal, Pencil, Trash2, Users, Wallet } from "lucide-react";
import EventCover from "@/components/ui/EventCover";
import { EmptyState } from "@/components/ui/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ParticipantManagementModal from "./ParticipantManagementModal";
import EventRevenue from "./EventRevenue";
import { useDeleteEvent } from "@/hooks/useEvents";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadEventReport } from "@/services/dashboardService";
import { formatEventWhen, eventPath, getEventId } from "@/features/events/utils/eventFormat";
import { eventShareUrl } from "@/features/organizer/eventValidation";
import { canDelete } from "../utils/eventPermissions";
import { t } from "@/i18n";

/** Liste des événements de l'organisateur, avec un menu d'actions par événement. */
const OrganizerEventList = ({ events = [], onCreate }) => {
  const navigate = useNavigate();
  const deleteMutation = useDeleteEvent();
  const { user } = useSelector((state) => state.auth);
  const isAdmin = user?.role === "Administrateur";
  const [managing, setManaging] = useState(null);
  const { copied, copy } = useCopyToClipboard();
  const [copiedId, setCopiedId] = useState(null);

  const remove = (event) => {
    if (!canDelete(event, isAdmin)) return alert(t("La suppression n'est possible que dans les 24 h suivant la création."));
    if (window.confirm(t("Supprimer « {0} » ?", event.name))) deleteMutation.mutate(getEventId(event));
    return undefined;
  };
  const report = async (event, format) => {
    try {
      await downloadEventReport(getEventId(event), event.name, format);
    } catch {
      alert(t("Échec du téléchargement."));
    }
  };
  const copyLink = async (event) => {
    const id = getEventId(event);
    if (await copy(eventShareUrl(event))) setCopiedId(id);
  };

  if (!events.length) {
    return (
      <EmptyState
        icon={CalendarPlus}
        title={t("Aucun événement ici")}
        text={t("Créez un événement public ou privé : la page et les billets QR sont générés automatiquement.")}
        action={<Button onClick={onCreate}>{t("Créer un événement")}</Button>}
      />
    );
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {events.map((event) => {
          const id = getEventId(event);
          const count = event.participants?.length || 0;
          const isPrivate = event.visibility === "private";
          return (
            <li key={id} className="flex items-center gap-3.5 py-3.5">
              <button type="button" onClick={() => navigate(eventPath(event))} className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                <EventCover event={event} className="h-16 w-16 shrink-0 rounded-2xl" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{formatEventWhen(event)}</p>
                  <p className="truncate font-semibold">{event.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Badge variant={isPrivate ? "default" : "secondary"}>
                      {isPrivate ? <Lock /> : <Globe2 />} {isPrivate ? t("Privé") : t("Public")}
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> {count} inscrit{count > 1 ? "s" : ""}</span>
                    {Number(event.price) > 0 && <EventRevenue eventId={id} />}
                    {(event.format === "En ligne" || event.format === "Hybride") && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground"><MonitorPlay className="h-3.5 w-3.5" /> {event.joinedCount || 0}{" "}{t("ont rejoint")}</span>
                    )}
                    {event.pendingPayments > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/dashboard/events/${id}/paiements`);
                        }}
                        className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800"
                      >
                        {event.pendingPayments} paiement{event.pendingPayments > 1 ? "s" : ""}{" "}{t("à valider")}
                      </button>
                    )}
                    {isPrivate && event.guestStats?.requested > 0 && (
                      <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">
                        {event.guestStats.requested} demande{event.guestStats.requested > 1 ? "s" : ""}{" "}{t("à traiter")}
                      </span>
                    )}
                    {isPrivate && event.guestStats?.confirmed > 0 && (
                      <span className="text-xs text-muted-foreground">{event.guestStats.confirmed}{" "}{t("invité")}{event.guestStats.confirmed > 1 ? "s" : ""}{" "}{t("confirmé")}{event.guestStats.confirmed > 1 ? "s" : ""}</span>
                    )}
                  </div>
                </div>
              </button>
              <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => copyLink(event)}>
                {copied && copiedId === id ? <Check /> : <Link2 />} {copied && copiedId === id ? t("Lien copié") : t("Copier le lien")}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={t("Actions pour {0}", event.name)}><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => navigate(eventPath(event))}><Eye />{" "}{t("Voir la page")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => copyLink(event)}><Link2 /> {isPrivate ? t("Copier le lien d'invitation") : t("Copier le lien")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setManaging(event)}><Users />{" "}{t("Gérer les inscrits")}</DropdownMenuItem>
                  {Number(event.price) > 0 && event.paymentMode !== "online" && (
                    <DropdownMenuItem onSelect={() => navigate(`/dashboard/events/${id}/paiements`)}><Wallet />{" "}{t("Paiements à valider")}</DropdownMenuItem>
                  )}
                  {isPrivate && <DropdownMenuItem onSelect={() => navigate(`/dashboard/events/${id}/invites`)}><ListChecks />{" "}{t("Invités et demandes")}</DropdownMenuItem>}
                  <DropdownMenuItem onSelect={() => navigate(`/createevent?edit=${id}`)}><Pencil />{" "}{t("Modifier")}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => report(event, "pdf")}><Download />{" "}{t("Rapport PDF")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => report(event, "csv")}><Download />{" "}{t("Export CSV")}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive disabled={!canDelete(event, isAdmin)} onSelect={() => remove(event)}><Trash2 />{" "}{t("Supprimer")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
      {managing && <ParticipantManagementModal event={managing} onClose={() => setManaging(null)} />}
    </>
  );
};

export default OrganizerEventList;
