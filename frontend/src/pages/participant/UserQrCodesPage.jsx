import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { CalendarDays, ChevronRight, Clock, MailOpen, MapPin, QrCode, Sun, Ticket, Video, XCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getMyPaymentRequests } from "../../services/paymentService";
import MainLayout from "../../components/layout/MainLayout";
import EventCover from "../../components/ui/EventCover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogoMark } from "../../components/ui/Logo";
import CategoryIcon from "../../features/categories/CategoryIcon";
import Modal from "../../components/ui/modal";
import { EmptyState, Loading } from "../../components/ui/States";
import { useUserEvents } from "../../hooks/useUserProfile";
import { useUnregisterFromEvent } from "../../hooks/useEvents";
import { getEventTitle } from "../../features/events/utils/eventFilters";
import { formatEventWhen, formatPrice, eventPath, getEventId, isEventPast } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";
import JoinPanel from "../../features/online/JoinPanel";
import TicketVisual, { TicketActions } from "../../features/tickets/TicketVisual";
import { useUserProfile } from "../../hooks/useUserProfile";
import { isOnline, isOnlineOnly } from "../../features/events/utils/eventTime";
import { joinEvent } from "../../services/eventService";
import { joinFromInvitation } from "../../services/invitationService";
import { t } from "@/i18n";

/** Demandes de billet (paiement via WhatsApp) en attente de l'organisateur, ou refusées récemment. */
const PendingRequests = () => {
  const { data } = useQuery({ queryKey: ["myPaymentRequests"], queryFn: getMyPaymentRequests, refetchInterval: 30000 });
  if (!data?.length) return null;
  return (
    <section className="mt-5 space-y-2" aria-label={t("Demandes de billet")}>
      {data.map((r) => {
        const pending = r.status === "PENDING";
        return (
          <Link
            key={r.transactionId}
            to={`/paiement/retour?tx=${r.transactionId}`}
            className={`flex items-center gap-3 rounded-2xl p-3 text-sm ${pending ? "bg-amber-50 text-amber-950" : "bg-red-50 text-red-900"}`}
          >
            {pending ? <Clock className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{r.event.name}</span>
              <span className="block text-xs opacity-80">
                {pending ? t("En attente de validation par l'organisateur · {0} · {1}", formatPrice(r.amount), r.reference) : t("Demande non validée{0}", r.decisionNote ? ` : ${r.decisionNote}` : "")}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </Link>
        );
      })}
    </section>
  );
};

const placeOf = (event) =>
  isOnlineOnly(event) ? t("En ligne{0}", event.onlinePlatform ? ` · ${event.onlinePlatform}` : "") : event.city || event.location || t("Lieu à confirmer");

const footerOf = (event, past) => {
  if (isOnlineOnly(event)) return { icon: Video, text: past ? t("Voir l'accès") : t("Rejoindre en ligne") };
  if (!event.qrCodeImage && event.kind === "invitation") return { icon: MailOpen, text: t("Ouvrir mon invitation") };
  return { icon: QrCode, text: past ? t("Voir le billet") : t("Afficher le QR code") };
};

const TABS = [
  { key: "upcoming", label: t("À venir") },
  { key: "past", label: t("Passés") },
];

/** Billet façon portefeuille : bandeau image, informations, séparateur perforé. */
const TicketCard = ({ event, onOpen, past }) => (
  <button
    type="button"
    onClick={() => onOpen(event)}
    className={`group relative block w-full overflow-hidden rounded-[1.75rem] bg-night text-left text-white shadow-float transition hover:-translate-y-0.5 ${past ? "opacity-60 grayscale" : ""}`}
  >
    <EventCover event={event} className="absolute inset-0 h-full w-full scale-110 opacity-60 blur-[2px]" />
    <div className="absolute inset-0 bg-gradient-to-br from-ink-950/30 via-ink-950/60 to-ink-950/95" />
    <div className="relative p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="badge badge-glass"><CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {event.category?.name || t("Événement")}</span>
        <LogoMark size={28} />
      </div>
      <p className="mt-10 font-display text-2xl font-extrabold leading-tight">{getEventTitle(event)}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/80">
        <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {formatEventWhen(event)}</span>
        <span className="flex items-center gap-1.5">{isOnlineOnly(event) ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />} {placeOf(event)}</span>
      </div>
    </div>
    {/* Perforation */}
    <div className="relative flex items-center">
      <span className="-ml-3 h-6 w-6 rounded-full bg-page" />
      <span className="flex-1 border-t-2 border-dashed border-white/25" />
      <span className="-mr-3 h-6 w-6 rounded-full bg-page" />
    </div>
    <div className="relative flex items-center justify-between px-5 py-4">
      {(() => {
        const { icon: Icon, text } = footerOf(event, past);
        return (
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-ink-950"><Icon className="h-5 w-5" /></span>
            {text}
          </span>
        );
      })()}
      <ChevronRight className="h-5 w-5 text-white/60 transition group-hover:translate-x-0.5" />
    </div>
  </button>
);

/** « Billets » : les inscriptions de l'utilisateur, à présenter à l'entrée. */
const UserQrCodesPage = () => {
  const navigate = useNavigate();
  const { token } = useSelector((state) => state.auth);
  const { data, isLoading } = useUserEvents({ enabled: !!token });
  const { data: me } = useUserProfile();
  const unregister = useUnregisterFromEvent();
  const [tab, setTab] = useState("upcoming");
  const [selected, setSelected] = useState(null);

  const { upcoming, past } = useMemo(() => {
    // Billets QR, accès en ligne et invitations (avant : seuls les billets QR apparaissaient)
    const tickets = data?.participated || [];
    const byDate = (a, b) => new Date(a.startDate) - new Date(b.startDate);
    return {
      upcoming: tickets.filter((e) => !isEventPast(e)).sort(byDate),
      past: tickets.filter((e) => isEventPast(e)).sort((a, b) => byDate(b, a)),
    };
  }, [data]);
  const list = tab === "upcoming" ? upcoming : past;

  const cancel = () => {
    if (!window.confirm(t("Annuler votre inscription ? Ce billet ne sera plus valable."))) return;
    unregister.mutate(getEventId(selected), { onSuccess: () => setSelected(null) });
  };

  return (
    <MainLayout title={t("Mes billets")}>
      <h1 className="page-title">{t("Billets")}</h1>
      <PendingRequests />
      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.key} value={tab.key}>
              {tab.label} ({tab.key === "upcoming" ? upcoming.length : past.length})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <Loading label={t("Chargement de vos billets…")} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={tab === "upcoming" ? t("Aucun billet à venir") : t("Aucun billet passé")}
          text={tab === "upcoming" ? t("Inscrivez-vous à un événement : votre billet ou votre accès en ligne apparaîtra ici.") : t("Vos anciens billets apparaîtront ici.")}
          action={tab === "upcoming" && <Button asChild><Link to="/events">{t("Trouver un événement")}</Link></Button>}
        />
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((event) => (
            <TicketCard key={getEventId(event)} event={event} past={tab === "past"} onOpen={setSelected} />
          ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? getEventTitle(selected) : ""} size="sm">
        {selected && (
          <div className="flex flex-col items-center text-center">
            <p className="text-sm text-ink-500">{formatEventWhen(selected)} · {placeOf(selected)}</p>
            {selected.qrCodeImage && (
              <>
                {(() => {
                  const ticket = {
                    event: selected,
                    qrImage: selected.qrCodeImage,
                    holder: selected.holderName || me?.nom || me?.name || "",
                    label: selected.kind === "invitation" ? t("Invité(e)") : t("Participant"),
                  };
                  return (
                    <div className="mt-5 flex w-full flex-col items-center">
                      <TicketVisual {...ticket} />
                      <TicketActions ticket={ticket} shareLabel={t("Partager")} />
                    </div>
                  );
                })()}
                {selected.companionsCount > 0 && (
                  <p className="mt-3 text-sm text-ink-600">
                    + {selected.companionsCount} billet{selected.companionsCount > 1 ? "s" : ""}{" "}{t("d'accompagnant : ouvrez « Mon invitation ».")}
                  </p>
                )}
                <p className="mt-4 flex items-center gap-2 rounded-2xl bg-orange-50 px-3 py-2 text-xs text-orange-900">
                  <Sun className="h-4 w-4 shrink-0" />{" "}{t("Augmentez la luminosité de l'écran pour faciliter le scan.")}
                </p>
              </>
            )}
            {isOnline(selected) && (
              <div className="mt-5 w-full text-left">
                <JoinPanel
                  compact
                  event={selected}
                  onJoin={() => (selected.kind === "invitation" ? joinFromInvitation(selected.invitationToken) : joinEvent(getEventId(selected)))}
                />
              </div>
            )}
            <div className="mt-5 grid w-full grid-cols-2 gap-2">
              <Button type="button" onClick={() => navigate(eventPath(selected))} variant="outline">
                {t("Voir l'événement")}
              </Button>
              {selected.kind === "invitation" ? (
                <Button type="button" variant="ghost" onClick={() => navigate(`/i/${selected.invitationToken}`)}>
                  {t("Mon invitation")}
                </Button>
              ) : !isEventPast(selected) ? (
                <Button type="button" disabled={unregister.isPending} onClick={cancel} variant="ghost" className="text-red-600 hover:bg-red-50">
                  {t("Annuler")}
                </Button>
              ) : (
                <span />
              )}
            </div>
          </div>
        )}
      </Modal>
    </MainLayout>
  );
};

export default UserQrCodesPage;
