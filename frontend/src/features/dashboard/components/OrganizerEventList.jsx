import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { CalendarPlus, Check, Download, Eye, Globe2, Link2, Lock, MoreHorizontal, Pencil, Trash2, Users } from "lucide-react";
import EventCover from "@/components/ui/EventCover";
import { EmptyState } from "@/components/ui/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ParticipantManagementModal from "./ParticipantManagementModal";
import { useDeleteEvent } from "@/hooks/useEvents";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadEventReport } from "@/services/dashboardService";
import { formatEventWhen, getEventId } from "@/features/events/utils/eventFormat";
import { eventShareUrl } from "@/features/organizer/eventValidation";
import { canDelete } from "../utils/eventPermissions";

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
    if (!canDelete(event, isAdmin)) return alert("La suppression n'est possible que dans les 24 h suivant la création.");
    if (window.confirm(`Supprimer « ${event.name} » ?`)) deleteMutation.mutate(getEventId(event));
    return undefined;
  };
  const report = async (event, format) => {
    try {
      await downloadEventReport(getEventId(event), event.name, format);
    } catch {
      alert("Échec du téléchargement.");
    }
  };
  const copyLink = async (id) => {
    if (await copy(eventShareUrl(id))) setCopiedId(id);
  };

  if (!events.length) {
    return (
      <EmptyState
        icon={CalendarPlus}
        title="Aucun événement ici"
        text="Créez un événement public ou privé : la page et les billets QR sont générés automatiquement."
        action={<Button onClick={onCreate}>Créer un événement</Button>}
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
              <button type="button" onClick={() => navigate(`/events/${id}`)} className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                <EventCover event={event} className="h-16 w-16 shrink-0 rounded-2xl" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">{formatEventWhen(event)}</p>
                  <p className="truncate font-semibold">{event.name}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge variant={isPrivate ? "default" : "secondary"}>
                      {isPrivate ? <Lock /> : <Globe2 />} {isPrivate ? "Privé" : "Public"}
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> {count} inscrit{count > 1 ? "s" : ""}</span>
                  </div>
                </div>
              </button>
              <Button variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => copyLink(id)}>
                {copied && copiedId === id ? <Check /> : <Link2 />} {copied && copiedId === id ? "Lien copié" : "Copier le lien"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={`Actions pour ${event.name}`}><MoreHorizontal /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => navigate(`/events/${id}`)}><Eye /> Voir la page</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => copyLink(id)}><Link2 /> {isPrivate ? "Copier le lien d'invitation" : "Copier le lien"}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setManaging(event)}><Users /> Gérer les inscrits</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate(`/createevent?edit=${id}`)}><Pencil /> Modifier</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => report(event, "pdf")}><Download /> Rapport PDF</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => report(event, "csv")}><Download /> Export CSV</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive disabled={!canDelete(event, isAdmin)} onSelect={() => remove(event)}><Trash2 /> Supprimer</DropdownMenuItem>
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
