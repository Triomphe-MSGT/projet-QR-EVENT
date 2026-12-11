import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Loader2, MapPin, Minus, PartyPopper, Plus, Sun, Video, XCircle } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import EventCover from "@/components/ui/EventCover";
import { EmptyState, Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import TicketVisual, { TicketActions } from "@/features/tickets/TicketVisual";
import { Input } from "@/components/ui/input";
import JoinPanel from "@/features/online/JoinPanel";
import AddToCalendar from "@/features/online/AddToCalendar";
import { formatEventLongDate } from "@/features/events/utils/eventFormat";
import { eventStart, formatTimes, isOnline, isOnlineOnly } from "@/features/events/utils/eventTime";
import { joinFromInvitation, respondInvitation, viewInvitation } from "@/services/invitationService";
import { t } from "@/i18n";

/**
 * Page d'invitation personnelle (/i/:token) — aucun compte requis.
 * L'invité voit l'événement, répond « Je serai présent » / « Je ne pourrai pas venir »,
 * puis retrouve ici son billet QR (sur place) ou son bouton « Rejoindre » (en ligne).
 * Ce lien lui est personnel : il ne sert qu'à lui.
 */
const InvitationPage = () => {
  const { token } = useParams();
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ["invitation", token], queryFn: () => viewInvitation(token), retry: false });
  const [error, setError] = useState("");
  const [companions, setCompanions] = useState(null); // nombre choisi (null = valeur actuelle)
  const [names, setNames] = useState([]);
  const respond = useMutation({
    mutationFn: ({ response, count, companionNames }) => respondInvitation(token, response, count, companionNames),
    onSuccess: (fresh) => {
      setError("");
      queryClient.setQueryData(["invitation", token], fresh);
      setCompanions(null);
      queryClient.invalidateQueries({ queryKey: ["userEvents"] });
    },
    onError: (err) => setError(err.response?.data?.error || err.message),
  });

  if (isLoading) return <MainLayout title={t("Invitation")}><Loading className="pt-24" /></MainLayout>;
  if (isError || !data) {
    return (
      <MainLayout title={t("Invitation")}>
        <EmptyState icon={XCircle} title={t("Invitation introuvable")} text={t("Le lien est peut-être incomplet. Ouvrez à nouveau le message que vous avez reçu.")} className="pt-24" />
      </MainLayout>
    );
  }

  const { invitation, event } = data;
  const start = eventStart(event);
  const times = start ? formatTimes(start) : null;
  const venue = !isOnlineOnly(event);
  const confirmed = invitation.status === "confirmed";
  const ended = event.endsAt && new Date(event.endsAt) < new Date();
  const full = event.placesLeft === 0 && !confirmed;
  const allowed = invitation.plusOnes || 0;
  const currentCount = (invitation.companions || []).length;
  const count = companions ?? (confirmed ? currentCount : 0);
  const ticketLabel = t("Invité(e)");
  const sayYes = () => respond.mutate({ response: "yes", count, companionNames: names.slice(0, count) });

  /** Choix du nombre d'accompagnants (si l'organisateur en a autorisé). */
  const companionPicker = allowed > 0 && (
    <div className="rounded-2xl bg-ink-50 p-4">
      <p className="text-sm font-semibold">{t("Vous pouvez venir accompagné(e) : jusqu'à")}{" "}{allowed} personne{allowed > 1 ? "s" : ""}</p>
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" variant="outline" size="icon" aria-label={t("Moins")} onClick={() => setCompanions(Math.max(0, count - 1))} disabled={count === 0}><Minus /></Button>
        <span className="min-w-[110px] text-center text-sm font-medium">{count === 0 ? t("Je viens seul(e)") : t("Avec {0} personne{1}", count, count > 1 ? "s" : "")}</span>
        <Button type="button" variant="outline" size="icon" aria-label={t("Plus")} onClick={() => setCompanions(Math.min(allowed, count + 1))} disabled={count >= allowed}><Plus /></Button>
      </div>
      {Array.from({ length: count }).map((_, i) => (
        <Input
          key={i}
          className="mt-2"
          placeholder={t("Nom de l'accompagnant {0} (facultatif)", i + 1)}
          value={names[i] ?? invitation.companions?.[i]?.name ?? ""}
          onChange={(e) => setNames((list) => Object.assign([...list], { [i]: e.target.value }))}
        />
      ))}
    </div>
  );

  return (
    <MainLayout title={t("Invitation : {0}", event.name)}>
      <div className="mx-auto max-w-lg">
        <div className="overflow-hidden rounded-[2rem] bg-surface shadow-lift">
          <EventCover event={event} alt={event.name} className="aspect-[16/9] w-full" />
          <div className="p-6">
            <p className="text-sm font-semibold text-coral">{invitation.name}{t(", vous êtes invité(e)")}</p>
            <h1 className="mt-1 text-3xl font-extrabold leading-tight">{event.name}</h1>
            {event.organizer?.nom && <p className="mt-1 text-sm text-ink-500">par {event.organizer.nom}</p>}

            <div className="mt-5 space-y-2 text-sm text-ink-700">
              <p className="flex items-start gap-2">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <span>
                  {formatEventLongDate(event)}
                  {times?.douala && event.time ? ` · ${times.douala}${event.endTime ? ` – ${event.endTime}` : ""}` : ""}
                  {times?.local && <span className="block text-ink-500">{times.local}{" "}{t("à")}{" "}{times.localCity}</span>}
                </span>
              </p>
              {venue && (
                <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" /> {[event.neighborhood, event.city].filter(Boolean).join(", ") || t("Lieu communiqué par l'organisateur")}</p>
              )}
              {isOnline(event) && (
                <p className="flex items-start gap-2"><Video className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />{" "}{t("En ligne")}{event.onlinePlatform ? ` · ${event.onlinePlatform}` : ""}</p>
              )}
            </div>

            {event.description && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-ink-600">{event.description}</p>}

            {/* Réponse */}
            {invitation.status === "requested" && (
              <p className="mt-6 rounded-2xl bg-orange-50 p-4 text-sm text-orange-900">{t("Votre demande est en attente : l'organisateur va y répondre.")}</p>
            )}
            {invitation.status === "refused" && (
              <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{t("Cette invitation n'est pas valable.")}</p>
            )}
            {(invitation.status === "invited" || invitation.status === "declined") && !ended && (
              <div className="mt-6 space-y-3">
                {invitation.status === "declined" && <p className="text-sm text-ink-500">{t("Vous aviez répondu que vous ne pourriez pas venir. Vous pouvez changer d'avis :")}</p>}
                {!full && companionPicker}
                {full ? (
                  <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{t("Désolé, l'événement est complet.")}</p>
                ) : (
                  <Button type="button" size="lg" className="w-full" onClick={sayYes} disabled={respond.isPending}>
                    {respond.isPending ? <Loader2 className="animate-spin" /> : <PartyPopper />}{" "}{t("Je serai présent(e)")}
                  </Button>
                )}
                {invitation.status === "invited" && (
                  <Button type="button" variant="outline" className="w-full" onClick={() => respond.mutate({ response: "no" })} disabled={respond.isPending}>
                    {t("Je ne pourrai pas venir")}
                  </Button>
                )}
              </div>
            )}
            {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            {/* Billet / accès */}
            {confirmed && (
              <div className="mt-6">
                <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="h-5 w-5" />{" "}{t("Présence confirmée")}</p>
                {/* Billet de l'invité, puis un billet par accompagnant */}
                {(invitation.qrCodeImage || isOnlineOnly(event)) && (
                  <div className="mt-4 flex flex-col items-center">
                    <TicketVisual event={event} qrImage={invitation.qrCodeImage} holder={invitation.name} label={ticketLabel} />
                    {invitation.qrCodeImage && <TicketActions ticket={{ event, qrImage: invitation.qrCodeImage, holder: invitation.name, label: ticketLabel }} shareLabel={t("Partager")} />}
                    {invitation.checkedIn ? (
                      <p className="mt-3 text-sm font-medium text-emerald-700">{t("Billet déjà utilisé à l'entrée.")}</p>
                    ) : invitation.qrCodeImage ? (
                      <p className="mt-3 flex items-center gap-2 rounded-2xl bg-orange-50 px-3 py-2 text-xs text-orange-900">
                        <Sun className="h-4 w-4 shrink-0" />{" "}{t("Présentez ce QR code à l'entrée. Gardez ce lien : votre billet y reste disponible.")}
                      </p>
                    ) : null}
                  </div>
                )}
                {(invitation.companions || []).length > 0 && (
                  <div className="mt-8">
                    <p className="font-semibold">{t("Billets de vos accompagnants")}</p>
                    <p className="text-sm text-ink-500">{t("Chaque accompagnant a son propre billet : envoyez-le-lui par WhatsApp avec « Envoyer ».")}</p>
                    <div className="mt-4 flex flex-col items-center gap-6">
                      {invitation.companions.map((c, i) => {
                        const holder = c.name || t("Accompagnant {0}", i + 1);
                        const label = t("Accompagnant de {0}", invitation.name);
                        return (
                          <div key={i} className="flex w-full flex-col items-center">
                            <TicketVisual event={event} qrImage={c.qrCodeImage} holder={holder} label={label} />
                            {c.qrCodeImage && <TicketActions ticket={{ event, qrImage: c.qrCodeImage, holder, label }} />}
                            {c.checkedIn && <p className="mt-2 text-sm font-medium text-emerald-700">{t("Déjà entré.")}</p>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {allowed > 0 && !ended && (
                  <div className="mt-6 space-y-2">
                    {companionPicker}
                    {count !== currentCount || names.some(Boolean) ? (
                      <Button type="button" variant="outline" className="w-full" onClick={sayYes} disabled={respond.isPending}>
                        {respond.isPending ? <Loader2 className="animate-spin" /> : null}{" "}{t("Mettre à jour mes accompagnants")}
                      </Button>
                    ) : null}
                  </div>
                )}
                {isOnline(event) && (
                  <div className="mt-4">
                    <JoinPanel compact event={{ ...event, replayAvailable: event.replayAvailable }} onJoin={() => joinFromInvitation(token)} />
                  </div>
                )}
                {!ended && <AddToCalendar event={event} pageUrl={window.location.href} className="mt-4" />}
                <button
                  type="button"
                  onClick={() => window.confirm(t("Annuler votre présence ? Vos billets ne seront plus valables.")) && respond.mutate({ response: "no" })}
                  className="mt-5 text-xs text-ink-400 hover:underline"
                >
                  {t("Je ne pourrai finalement pas venir")}
                </button>
              </div>
            )}
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-ink-400">
          {t("Envie de retrouver tous vos billets au même endroit ?")}{" "}<Link to="/login" className="font-semibold text-coral">{t("Créez un compte gratuit")}</Link>{" "}{t("avec le même e-mail.")}
        </p>
      </div>
    </MainLayout>
  );
};

export default InvitationPage;
