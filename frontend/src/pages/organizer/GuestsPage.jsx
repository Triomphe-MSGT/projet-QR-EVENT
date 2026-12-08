import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, Check, CheckCheck, Copy, Download, Mail, MessageCircle, MoreHorizontal, Search, Trash2, Undo2, UserCheck, UserPlus, Users, X,
} from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { EmptyState, Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import ImportGuestsPanel from "@/features/invitations/ImportGuestsPanel";
import { formatPhone, whatsappInviteUrl } from "@/features/invitations/importGuests";
import { formatEventLongDate } from "@/features/events/utils/eventFormat";
import { downloadTicket } from "@/features/tickets/TicketVisual";
import { useEventDetails } from "@/hooks/useEvents";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import {
  addInvitations, deleteInvitation, getInvitationTicket, listInvitations, remindInvitations, updateInvitation,
} from "@/services/invitationService";

const STATUS = {
  requested: { label: "Demande", className: "bg-orange-100 text-orange-800" },
  invited: { label: "Sans réponse", className: "bg-ink-100 text-ink-700" },
  confirmed: { label: "Confirmé", className: "bg-emerald-100 text-emerald-800" },
  declined: { label: "Décliné", className: "bg-red-50 text-red-700" },
  refused: { label: "Refusé", className: "bg-red-50 text-red-700" },
};

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "requested", label: "Demandes" },
  { key: "invited", label: "Sans réponse" },
  { key: "confirmed", label: "Confirmés" },
  { key: "declined", label: "Déclinés" },
];

const Stat = ({ label, value, tone = "" }) => (
  <div className="rounded-2xl bg-surface p-3 text-center shadow-card">
    <p className={`font-display text-2xl font-extrabold ${tone}`}>{value}</p>
    <p className="text-xs text-ink-500">{label}</p>
  </div>
);

/**
 * « Invités et demandes » d'un événement privé :
 * ajout (contacts, Excel, PDF, saisie), envoi WhatsApp / e-mail, suivi des réponses,
 * validation des demandes, entrée par le nom (sans QR) et billets à télécharger.
 */
const GuestsPage = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { data: event } = useEventDetails(id);
  const { data, isLoading, isError } = useQuery({ queryKey: ["invitations", id], queryFn: () => listInvitations(id) });
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState("");
  const { copy } = useCopyToClipboard();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["invitations", id] });
    queryClient.invalidateQueries({ queryKey: ["myOrganizedEvents"] });
  };

  const add = useMutation({
    mutationFn: ({ guests, send }) => addInvitations(id, guests, send),
    onSuccess: (res) => {
      refresh();
      setShowImport(false);
      const skipped = res.skipped?.length ? ` · ${res.skipped.length} ignoré(s) (déjà invités ou incomplets)` : "";
      setNotice(`${res.created} invité(s) ajouté(s)${res.withEmail ? `, dont ${res.withEmail} avec e-mail` : ""}${skipped}. Envoyez l'invitation par WhatsApp à ceux qui n'ont pas d'e-mail.`);
    },
    onError: (err) => setNotice(err.response?.data?.error || err.message),
  });
  const act = useMutation({
    mutationFn: ({ invId, action, ...extra }) => updateInvitation(id, invId, { action, ...extra }),
    onSuccess: refresh,
    onError: (err) => alert(err.response?.data?.error || err.message),
  });
  const remove = useMutation({ mutationFn: (invId) => deleteInvitation(id, invId), onSuccess: refresh });
  const remind = useMutation({
    mutationFn: () => remindInvitations(id),
    onSuccess: (res) => setNotice(`Relance envoyée par e-mail à ${res.emailed} invité(s).${res.withoutEmail ? ` ${res.withoutEmail} n'ont pas d'e-mail : relancez-les par WhatsApp.` : ""}`),
  });

  const invitations = data?.invitations || [];
  const summary = data?.summary || {};
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invitations
      .filter((i) => filter === "all" || i.status === filter)
      .filter((i) => !q || i.name.toLowerCase().includes(q) || (i.phone || "").includes(q.replace(/\D/g, "") || "§") || (i.email || "").includes(q));
  }, [invitations, filter, search]);

  const when = event ? `le ${formatEventLongDate(event).toLowerCase()}${event.time ? ` à ${event.time}` : ""}` : "";
  const whatsapp = (g) => whatsappInviteUrl({ phone: g.phone, name: g.name, eventName: event?.name || "notre événement", when, url: g.url });

  /** Billets illustrés (invité + accompagnants), à imprimer ou envoyer à un invité sans smartphone. */
  const downloadTickets = async (g) => {
    const ticket = await getInvitationTicket(id, g.id);
    if (!ticket.qrCodeImage) return alert("Pas de billet QR pour cet invité (événement en ligne ou présence non confirmée).");
    await downloadTicket({ event, qrImage: ticket.qrCodeImage, holder: g.name, label: "Invité" });
    for (const c of ticket.companions || []) {
      if (c.qrCodeImage) await downloadTicket({ event, qrImage: c.qrCodeImage, holder: c.name || `Accompagnant de ${g.name}`, label: c.name ? `Accompagnant de ${g.name}` : "Accompagnant" });
    }
    return undefined;
  };

  const setPlusOnes = (g) => {
    const answer = window.prompt(`Combien d'accompagnants ${g.name} peut-il amener ? (0 à 10)`, String(g.plusOnes || 0));
    if (answer === null) return;
    const n = Number.parseInt(answer, 10);
    if (!Number.isFinite(n) || n < 0 || n > 10) return alert("Indiquez un nombre entre 0 et 10.");
    act.mutate({ invId: g.id, action: "edit", plusOnes: n });
  };

  const confirmDelete = (g) => {
    if (window.confirm(`Retirer ${g.name} de la liste ? Son lien d'invitation ne fonctionnera plus.`)) remove.mutate(g.id);
  };

  return (
    <MainLayout title="Invités et demandes">
      <div className="mx-auto max-w-4xl">
        <Button asChild variant="ghost" className="-ml-3 mb-2"><Link to="/dashboard"><ArrowLeft /> Tableau de bord</Link></Button>
        <h1 className="page-title">Invités et demandes</h1>
        {event && <p className="mt-1 text-sm text-ink-500">{event.name} · {formatEventLongDate(event)}</p>}

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <EmptyState title="Liste indisponible" text="Seul l'organisateur de cet événement peut voir ses invités." />
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Stat label={summary.companions ? `Confirmés (+${summary.companions} acc.)` : "Confirmés"} value={summary.confirmed || 0} tone="text-emerald-700" />
              <Stat label="Sans réponse" value={summary.invited || 0} />
              <Stat label="Déclinés" value={summary.declined || 0} />
              <Stat label="Demandes" value={summary.requested || 0} tone={summary.requested ? "text-orange-700" : ""} />
              <Stat label={event?.format === "En ligne" ? "Ont rejoint" : "Entrés"} value={event?.format === "En ligne" ? summary.joined || 0 : summary.checkedIn || 0} />
            </div>
            {data?.placesLeft != null && <p className="mt-2 text-sm text-ink-500">{data.placesLeft} place(s) restante(s).</p>}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button type="button" onClick={() => setShowImport((v) => !v)}><UserPlus /> Ajouter des invités</Button>
              {summary.invited > 0 && (
                <Button type="button" variant="outline" onClick={() => remind.mutate()} disabled={remind.isPending}><Mail /> Relancer les invités sans réponse</Button>
              )}
            </div>
            {notice && <p className="mt-3 rounded-xl bg-orange-50 p-3 text-sm text-ink-700">{notice}</p>}

            {showImport && (
              <div className="card mt-4 p-5">
                <ImportGuestsPanel existing={invitations} saving={add.isPending} onConfirm={(guests, send) => add.mutateAsync({ guests, send })} />
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <Input className="pl-9" placeholder="Chercher un invité (nom, numéro…)" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={`rounded-full px-3 py-1.5 text-sm ${filter === f.key ? "bg-inverse text-inverse-foreground" : "bg-surface text-ink-700 shadow-card"}`}
                  >
                    {f.label}{f.key !== "all" && summary[f.key] ? ` (${summary[f.key]})` : ""}
                  </button>
                ))}
              </div>
            </div>

            {list.length === 0 ? (
              <EmptyState
                icon={UserPlus}
                title={invitations.length ? "Personne dans ce filtre" : "Aucun invité pour l'instant"}
                text={invitations.length ? "Changez de filtre ou de recherche." : "Ajoutez vos invités depuis vos contacts, un fichier Excel ou PDF, ou à la main."}
              />
            ) : (
              <ul className="mt-4 divide-y divide-ink-100 rounded-3xl bg-surface shadow-card">
                {list.map((g) => {
                  const status = STATUS[g.status] || STATUS.invited;
                  return (
                    <li key={g.id} className="flex flex-wrap items-center gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          {g.name}
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
                          {g.plusOnes > 0 && (
                            <span className="rounded-full bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-700">
                              +{g.plusOnes}{g.status === "confirmed" ? ` · ${(g.companions || []).length} viennent` : ""}
                            </span>
                          )}
                          {g.checkedInAt && <span className="flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCheck className="h-3.5 w-3.5" /> Entré</span>}
                          {(g.companions || []).some((c) => c.checkedInAt) && (
                            <span className="text-xs font-medium text-emerald-700">{(g.companions || []).filter((c) => c.checkedInAt).length} accompagnant(s) entré(s)</span>
                          )}
                          {g.joinedAt && <span className="text-xs font-medium text-emerald-700">A rejoint</span>}
                        </p>
                        <p className="truncate text-sm text-ink-500">{[g.phone && formatPhone(g.phone), g.email].filter(Boolean).join(" · ")}</p>
                        {g.requestMessage && <p className="mt-1 text-sm italic text-ink-600">« {g.requestMessage} »</p>}
                      </div>

                      {g.status === "requested" ? (
                        <div className="flex gap-2">
                          <Button type="button" size="sm" onClick={() => act.mutate({ invId: g.id, action: "approve" })}><Check /> Accepter</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => act.mutate({ invId: g.id, action: "refuse" })}><X /> Refuser</Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          {g.phone && ["invited", "confirmed"].includes(g.status) && (
                            <Button asChild size="sm" variant="outline">
                              <a href={whatsapp(g)} target="_blank" rel="noopener noreferrer"><MessageCircle /> WhatsApp</a>
                            </Button>
                          )}
                          {g.status === "confirmed" && event?.format !== "En ligne" && !g.checkedInAt && (
                            <Button type="button" size="sm" variant="secondary" onClick={() => act.mutate({ invId: g.id, action: "checkin" })}>
                              <UserCheck /> Entré
                            </Button>
                          )}
                        </div>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Actions pour ${g.name}`}><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => copy(g.url)}><Copy /> Copier son lien d'invitation</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setPlusOnes(g)}><Users /> Accompagnants autorisés (+{g.plusOnes || 0})</DropdownMenuItem>
                          {g.status === "confirmed" && (g.companions || []).some((c) => !c.checkedInAt) && event?.format !== "En ligne" && (
                            <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "checkin-companions" })}><UserCheck /> Accompagnants entrés</DropdownMenuItem>
                          )}
                          {g.email && ["invited", "confirmed"].includes(g.status) && (
                            <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "resend" })}><Mail /> Renvoyer par e-mail</DropdownMenuItem>
                          )}
                          {g.status === "confirmed" && event?.format !== "En ligne" && (
                            <DropdownMenuItem onSelect={() => downloadTickets(g)}><Download /> Télécharger ses billets</DropdownMenuItem>
                          )}
                          {g.checkedInAt && <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "undo-checkin" })}><Undo2 /> Annuler l'entrée</DropdownMenuItem>}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => confirmDelete(g)} className="text-red-600"><Trash2 /> Retirer de la liste</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-4 text-xs text-ink-500">
              Le jour J, scannez les billets QR avec « Scanner », ou touchez « Entré » à côté du nom d'un invité qui n'a pas son téléphone.
            </p>
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default GuestsPage;
