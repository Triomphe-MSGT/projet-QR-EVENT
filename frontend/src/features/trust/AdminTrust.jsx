import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Ban, Check, ExternalLink, Eye, EyeOff, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, Loading } from "@/components/ui/States";
import { eventPath } from "@/features/events/utils/eventFormat";
import { decideApplication, errorText, getTrustOverview, REASON_LABELS, resolveReports, setSuspended, setVerified } from "@/services/trustService";
import { t, LOCALE } from "@/i18n";

const HIDDEN_LABELS = { reports: t("masqué automatiquement"), suspended: t("organisateur suspendu"), admin: t("masqué par vous") };

const Section = ({ title, empty, items, children }) => (
  <section>
    <h2 className="section-title">{title} ({items.length})</h2>
    {items.length ? <ul className="mt-2 divide-y divide-ink-100">{items.map(children)}</ul> : <p className="mt-2 text-sm text-ink-500">{empty}</p>}
  </section>
);

/** Onglet « Confiance » de l'administrateur : demandes, signalements, badge « Vérifié », suspensions. */
const AdminTrust = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["trustOverview"], queryFn: getTrustOverview });
  const action = useMutation({
    mutationFn: ({ run, ...args }) => run(args),
    onSuccess: () => ["trustOverview", "events", "event"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] })),
    onError: (err) => alert(errorText(err)),
  });
  const [search, setSearch] = useState("");
  if (isLoading) return <Loading />;
  if (isError) return <EmptyState title={t("Liste indisponible")} text={t("Rouvrez cet onglet pour réessayer.")} />;

  const busy = action.isPending;
  const approve = (r) => window.confirm(t("Accepter {0} ? Vérifiez d'abord que son paiement est bien arrivé.", r.nom)) && action.mutate({ run: decideApplication, userId: r.id, approve: true });
  const refuse = (r) => {
    const note = window.prompt(t("Refuser la demande de {0} ? Motif, qui lui sera montré :{1}", r.nom, r.paymentRef ? "\n(Pensez à rembourser ses frais.)" : ""), "");
    if (note !== null) action.mutate({ run: decideApplication, userId: r.id, approve: false, note });
  };
  const badge = (u) => window.confirm(u.verified ? t("Retirer le badge « Vérifié » de {0} ?", u.nom) : t("Donner le badge « Vérifié » à {0} ?", u.nom)) && action.mutate({ run: setVerified, userId: u.id, verified: !u.verified });
  const suspend = ({ id, nom }) =>
    window.confirm(t("Suspendre {0} ? Tous ses événements seront masqués et les ventes arrêtées.", nom)) && action.mutate({ run: setSuspended, userId: id, suspended: true });
  const restore = ({ id, nom }) => window.confirm(t("Rétablir {0} ? Ses événements seront de nouveau visibles.", nom)) && action.mutate({ run: setSuspended, userId: id, suspended: false });
  const resolve = (eventId, choice) => action.mutate({ run: resolveReports, eventId, action: choice });

  const eventRow = (event, reports = []) => (
    <li key={event._id} className="space-y-2 py-4">
      <p className="font-medium">
        <Link to={eventPath(event)} className="underline">{event.name}</Link>
        {event.hidden && <span className="ml-2 text-xs font-normal text-red-700">{HIDDEN_LABELS[event.hidden]}</span>}
      </p>
      <p className="text-xs text-ink-500">{t("Organisé par")}{" "}{event.organizer?.nom} ({event.organizer?.email})</p>
      {reports.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-ink-700">
          {reports.map((r, i) => <li key={i}>{REASON_LABELS[r.reason]}{r.details && ` : « ${r.details} »`}</li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => resolve(event._id, "keep")}><Eye /> {event.hidden ? t("Réafficher") : t("Rien à signaler")}</Button>
        {event.hidden !== "admin" && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => resolve(event._id, "hide")}><EyeOff />{" "}{t("Masquer l'événement")}</Button>}
        {event.organizer && !event.organizer.suspended && <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => suspend({ id: event.organizer._id, nom: event.organizer.nom })}><Ban />{" "}{t("Suspendre l'organisateur")}</Button>}
      </div>
    </li>
  );
  const reportedIds = new Set(data.reported.map((r) => String(r.event._id)));
  const q = search.trim().toLowerCase();
  const organizers = data.organizers.filter((u) => !q || `${u.nom} ${u.email} ${u.phone} ${u.city}`.toLowerCase().includes(q));

  /** Réponses du formulaire (vides pour un organisateur inscrit avant le formulaire). */
  const person = (u) => (
    <>
      <p className="font-medium">
        {u.nom} <span className="text-xs font-normal text-ink-500">{u.email}</span>
        {u.verified && <span className="ml-2 inline-flex items-center gap-1 text-xs text-coral"><BadgeCheck className="h-4 w-4" />{" "}{t("Vérifié")}</span>}
        {u.suspended && <span className="ml-2 text-xs text-red-700">{t("Suspendu")}</span>}
      </p>
      <p className="text-sm">{[u.profession, u.age && `${u.age} ans`, u.sexe, [u.city, u.neighborhood].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</p>
      {u.motivation && <p className="rounded-xl bg-secondary p-3 text-sm italic text-ink-700">« {u.motivation} »</p>}
      <p className="text-sm">{t("Téléphone :")}{" "}{u.phone || t("non indiqué")}{u.code && data.rules.whatsapp && <>{" "}{t("· code WhatsApp attendu :")}{" "}<strong>{u.code}</strong></>}</p>
      {u.paymentRef && <p className="text-sm">{t("Transaction :")}{" "}<strong>{u.paymentRef}</strong></p>}
      {u.socialUrl && <a href={u.socialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-sm underline"><ExternalLink className="h-3.5 w-3.5 shrink-0" /> {u.socialUrl}</a>}
    </>
  );

  return (
    <div className="space-y-10">
      <p className="rounded-2xl bg-secondary p-4 text-sm">
        {data.rules.enforced
          ? t("Devenir organisateur coûte {0} F : acceptez une demande quand le paiement est arrivé. Un événement signalé 3 fois est masqué.", data.rules.fee)
          : t("Période de lancement : devenir organisateur est gratuit, rien n'est masqué automatiquement{0}.", data.rules.from ? ` jusqu'au ${new Date(data.rules.from).toLocaleDateString(LOCALE)}` : "")}
      </p>

      <Section title={t("Paiements à vérifier")} empty={t("Aucune demande.")} items={data.requests}>
        {(r) => (
          <li key={r.id} className="space-y-2 py-4">
            {person(r)}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" disabled={busy} onClick={() => approve(r)}><Check />{" "}{t("Accepter comme organisateur")}</Button>
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => refuse(r)}><X />{" "}{t("Refuser")}</Button>
            </div>
          </li>
        )}
      </Section>

      <Section title={t("Événements signalés")} empty={t("Aucun signalement.")} items={data.reported}>{(r) => eventRow(r.event, r.reports)}</Section>
      <Section title={t("Événements masqués")} empty={t("Aucun événement masqué.")} items={data.hidden.filter((e) => e.hidden !== "suspended" && !reportedIds.has(String(e._id)))}>{(e) => eventRow(e)}</Section>

      <div>
        <Input type="search" aria-label={t("Chercher un organisateur")} placeholder={t("Chercher un organisateur")} value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4" />
        <Section title={t("Organisateurs")} empty={t("Aucun organisateur.")} items={organizers}>
          {(u) => (
            <li key={u.id} className="space-y-2 py-4">
              {person(u)}
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => badge(u)}>{u.verified ? <><X />{" "}{t("Retirer le badge")}</> : <><BadgeCheck />{" "}{t("Donner le badge « Vérifié »")}</>}</Button>
                {u.suspended ? (
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => restore(u)}><RotateCcw />{" "}{t("Rétablir")}</Button>
                ) : (
                  <Button type="button" size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => suspend(u)}><Ban />{" "}{t("Suspendre")}</Button>
                )}
              </div>
            </li>
          )}
        </Section>
      </div>
    </div>
  );
};

export default AdminTrust;
