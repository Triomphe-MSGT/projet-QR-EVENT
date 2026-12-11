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
import { t } from "@/i18n";

const STATUS = {
  requested: { label: t("Demande"), className: "bg-orange-100 text-orange-800" },
  invited: { label: t("Sans réponse"), className: "bg-ink-100 text-ink-700" },
  confirmed: { label: t("Confirmé"), className: "bg-emerald-100 text-emerald-800" },
  declined: { label: t("Décliné"), className: "bg-red-50 text-red-700" },
  refused: { label: t("Refusé"), className: "bg-red-50 text-red-700" },
};

const FILTERS = [
  { key: "all", label: t("Tous") },
  { key: "requested", label: t("Demandes") },
  { key: "invited", label: t("Sans réponse") },
  { key: "confirmed", label: t("Confirmés") },
  { key: "declined", label: t("Déclinés") },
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
      const skipped = res.skipped?.length ? t(" · {0} ignoré(s) (déjà invités ou incomplets)", res.skipped.length) : "";
      setNotice(t("{0} invité(s) ajouté(s){1}{2}. Envoyez l'invitation par WhatsApp à ceux qui n'ont pas d'e-mail.", res.created, res.withEmail ? `, dont ${res.withEmail} avec e-mail` : "", skipped));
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
    onSuccess: (res) => setNotice(t("Relance envoyée par e-mail à {0} invité(s).{1}", res.emailed, res.withoutEmail ? ` ${res.withoutEmail} n'ont pas d'e-mail : relancez-les par WhatsApp.` : "")),
  });

  const invitations = data?.invitations || [];
  const summary = data?.summary || {};
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invitations
      .filter((i) => filter === "all" || i.status === filter)
      .filter((i) => !q || i.name.toLowerCase().includes(q) || (i.phone || "").includes(q.replace(/\D/g, "") || "§") || (i.email || "").includes(q));
  }, [invitations, filter, search]);

  const when = event ? `le ${formatEventLongDate(event).toLowerCase()}${event.time ? t(" à {0}", event.time) : ""}` : "";
  const whatsapp = (g) => whatsappInviteUrl({ phone: g.phone, name: g.name, eventName: event?.name || t("notre événement"), when, url: g.url });

  /** Billets illustrés (invité + accompagnants), à imprimer ou envoyer à un invité sans smartphone. */
  const downloadTickets = async (g) => {
    const ticket = await getInvitationTicket(id, g.id);
    if (!ticket.qrCodeImage) return alert(t("Pas de billet QR pour cet invité (événement en ligne ou présence non confirmée)."));
    await downloadTicket({ event, qrImage: ticket.qrCodeImage, holder: g.name, label: t("Invité") });
    for (const c of ticket.companions || []) {
      if (c.qrCodeImage) await downloadTicket({ event, qrImage: c.qrCodeImage, holder: c.name || t("Accompagnant de {0}", g.name), label: c.name ? t("Accompagnant de {0}", g.name) : t("Accompagnant") });
    }
    return undefined;
  };

  const setPlusOnes = (g) => {
    const answer = window.prompt(t("Combien d'accompagnants {0} peut-il amener ? (0 à 10)", g.name), String(g.plusOnes || 0));
    if (answer === null) return;
    const n = Number.parseInt(answer, 10);
    if (!Number.isFinite(n) || n < 0 || n > 10) return alert(t("Indiquez un nombre entre 0 et 10."));
    act.mutate({ invId: g.id, action: "edit", plusOnes: n });
  };

  const confirmDelete = (g) => {
    if (window.confirm(t("Retirer {0} de la liste ? Son lien d'invitation ne fonctionnera plus.", g.name))) remove.mutate(g.id);
  };

  return (
    <MainLayout title={t("Invités et demandes")}>
      <div className="mx-auto max-w-4xl">
        <Button asChild variant="ghost" className="-ml-3 mb-2"><Link to="/dashboard"><ArrowLeft />{" "}{t("Tableau de bord")}</Link></Button>
        <h1 className="page-title">{t("Invités et demandes")}</h1>
        {event && <p className="mt-1 text-sm text-ink-500">{event.name} · {formatEventLongDate(event)}</p>}

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <EmptyState title={t("Liste indisponible")} text={t("Seul l'organisateur de cet événement peut voir ses invités.")} />
        ) : (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Stat label={summary.companions ? t("Confirmés (+{0} acc.)", summary.companions) : t("Confirmés")} value={summary.confirmed || 0} tone="text-emerald-700" />
              <Stat label={t("Sans réponse")} value={summary.invited || 0} />
              <Stat label={t("Déclinés")} value={summary.declined || 0} />
              <Stat label={t("Demandes")} value={summary.requested || 0} tone={summary.requested ? "text-orange-700" : ""} />
              <Stat label={event?.format === "En ligne" ? t("Ont rejoint") : t("Entrés")} value={event?.format === "En ligne" ? summary.joined || 0 : summary.checkedIn || 0} />
            </div>
            {data?.placesLeft != null && <p className="mt-2 text-sm text-ink-500">{data.placesLeft}{" "}{t("place(s) restante(s).")}</p>}

            <div className="mt-6 flex flex-wrap gap-2">
              <Button type="button" onClick={() => setShowImport((v) => !v)}><UserPlus />{" "}{t("Ajouter des invités")}</Button>
              {summary.invited > 0 && (
                <Button type="button" variant="outline" onClick={() => remind.mutate()} disabled={remind.isPending}><Mail />{" "}{t("Relancer les invités sans réponse")}</Button>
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
                <Input className="pl-9" placeholder={t("Chercher un invité (nom, numéro…)")} value={search} onChange={(e) => setSearch(e.target.value)} />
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
                title={invitations.length ? t("Personne dans ce filtre") : t("Aucun invité pour l'instant")}
                text={invitations.length ? t("Changez de filtre ou de recherche.") : t("Ajoutez vos invités depuis vos contacts, un fichier Excel ou PDF, ou à la main.")}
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
                              +{g.plusOnes}{g.status === "confirmed" ? t(" · {0} viennent", (g.companions || []).length) : ""}
                            </span>
                          )}
                          {g.checkedInAt && <span className="flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCheck className="h-3.5 w-3.5" />{" "}{t("Entré")}</span>}
                          {(g.companions || []).some((c) => c.checkedInAt) && (
                            <span className="text-xs font-medium text-emerald-700">{(g.companions || []).filter((c) => c.checkedInAt).length}{" "}{t("accompagnant(s) entré(s)")}</span>
                          )}
                          {g.joinedAt && <span className="text-xs font-medium text-emerald-700">{t("A rejoint")}</span>}
                        </p>
                        <p className="truncate text-sm text-ink-500">{[g.phone && formatPhone(g.phone), g.email].filter(Boolean).join(" · ")}</p>
                        {g.requestMessage && <p className="mt-1 text-sm italic text-ink-600">« {g.requestMessage} »</p>}
                      </div>

                      {g.status === "requested" ? (
                        <div className="flex gap-2">
                          <Button type="button" size="sm" onClick={() => act.mutate({ invId: g.id, action: "approve" })}><Check />{" "}{t("Accepter")}</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => act.mutate({ invId: g.id, action: "refuse" })}><X />{" "}{t("Refuser")}</Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          {g.phone && ["invited", "confirmed"].includes(g.status) && (
                            <Button asChild size="sm" variant="outline">
                              <a href={whatsapp(g)} target="_blank" rel="noopener noreferrer"><MessageCircle />{" "}{t("WhatsApp")}</a>
                            </Button>
                          )}
                          {g.status === "confirmed" && event?.format !== "En ligne" && !g.checkedInAt && (
                            <Button type="button" size="sm" variant="secondary" onClick={() => act.mutate({ invId: g.id, action: "checkin" })}>
                              <UserCheck />{" "}{t("Entré")}
                            </Button>
                          )}
                        </div>
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={t("Actions pour {0}", g.name)}><MoreHorizontal /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => copy(g.url)}><Copy />{" "}{t("Copier son lien d'invitation")}</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setPlusOnes(g)}><Users />{" "}{t("Accompagnants autorisés (+")}{g.plusOnes || 0})</DropdownMenuItem>
                          {g.status === "confirmed" && (g.companions || []).some((c) => !c.checkedInAt) && event?.format !== "En ligne" && (
                            <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "checkin-companions" })}><UserCheck />{" "}{t("Accompagnants entrés")}</DropdownMenuItem>
                          )}
                          {g.email && ["invited", "confirmed"].includes(g.status) && (
                            <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "resend" })}><Mail />{" "}{t("Renvoyer par e-mail")}</DropdownMenuItem>
                          )}
                          {g.status === "confirmed" && event?.format !== "En ligne" && (
                            <DropdownMenuItem onSelect={() => downloadTickets(g)}><Download />{" "}{t("Télécharger ses billets")}</DropdownMenuItem>
                          )}
                          {g.checkedInAt && <DropdownMenuItem onSelect={() => act.mutate({ invId: g.id, action: "undo-checkin" })}><Undo2 />{" "}{t("Annuler l'entrée")}</DropdownMenuItem>}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => confirmDelete(g)} className="text-red-600"><Trash2 />{" "}{t("Retirer de la liste")}</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-4 text-xs text-ink-500">
              {t("Le jour J, scannez les billets QR avec « Scanner », ou touchez « Entré » à côté du nom d'un invité qui n'a pas son téléphone.")}
            </p>
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default GuestsPage;
