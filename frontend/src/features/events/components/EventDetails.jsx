import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, BadgeCheck, Maximize2, CalendarDays, Check, Compass, Mail, Clock, ExternalLink, Megaphone, MessageCircle, Link2, Lock, MapPin, MapPinOff, MonitorPlay, Pencil, RefreshCw, Share2, Shuffle, Ticket, UserPlus, Users, Video, Wallet,
} from "lucide-react";
import CategoryIcon from "../../categories/CategoryIcon";
import EventCover from "../../../components/ui/EventCover";
import EventTile from "../../../components/ui/EventTile";
import Modal from "../../../components/ui/modal";
import { SectionHeader } from "../../../components/ui/States";
import HorizontalRail, { RailItem } from "../../home/components/HorizontalRail";
import PosterViewer from "./PosterViewer";
import ParticipationFormModal from "./ParticipationFormModal";
import TicketVisual, { TicketActions } from "../../tickets/TicketVisual";
import JoinPanel from "../../online/JoinPanel";
import AddToCalendar from "../../online/AddToCalendar";
import RequestInvitationModal from "../../invitations/RequestInvitationModal";
import ShareLink from "../../organizer/ShareLink";
import { useEventsPage, useRegisterToEvent } from "../../../hooks/useEvents";
import { LikeButton, SaveButton } from "./EventReactions";
import ReportEvent from "../../trust/ReportEvent";
import EventVideo from "./EventVideo";
import { useUserProfile } from "../../../hooks/useUserProfile";
import { useEventLocation } from "../../../hooks/useEventLocation";
import { getEventCover, getEventTitle } from "../utils/eventFilters";
import { resolveMediaUrl } from "../../../utils/mediaUrl";
import { formatEventLongDate, formatEventWhen, formatPrice, eventPath, getEventId, isEventPast, isMultiDay, priceLabelOf } from "../utils/eventFormat";
import { eventStart, formatTimes, isHybrid, isOnline, isOnlineOnly } from "../utils/eventTime";
import { siteOrigin } from "../../../config/siteOrigin";
import { eventShareUrl } from "../../organizer/eventValidation";
import { Button } from "@/components/ui/button";
import { startCheckout } from "../../../services/paymentService";
import { contactRelayOrganizer, joinEvent, recordInterest, regenerateInviteToken } from "../../../services/eventService";
import { useGoBack } from "../../../components/layout/Navbar";
import { isOrganizerUnknown, organizerLabel, relayContactOf } from "../utils/relayContact";
import { useQueryClient } from "@tanstack/react-query";
import { t } from "@/i18n";

// La carte (Leaflet) est chargée seulement quand elle s'affiche
const LocalisationCart = lazy(() => import("./Localisationcart"));

const idOf = (x) => x?._id || x?.id || x;
const FEW_PLACES = 20;

const InfoRow = ({ icon: Icon, title, text }) => (
  <div className="flex items-start gap-4">
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-coral shadow-card">
      <Icon className="h-5 w-5" />
    </div>
    <div className="min-w-0 pt-0.5">
      <p className="font-medium text-ink-900">{title}</p>
      {text && <p className="text-sm text-ink-500">{text}</p>}
    </div>
  </div>
);

/** Événement privé où il faut une invitation personnelle (validation ou liste d'invités). */
const needsInvitation = (event) =>
  event.visibility === "private" && (event.privateAccess === "approval" || event.privateAccess === "guestlist");

/** État du bouton principal selon le visiteur, la date et les places. */
const ticketStateOf = (event, justRegistered) => {
  const viewer = event.viewer || {};
  if (viewer.registered || justRegistered) {
    return { kind: "registered", label: isOnlineOnly(event) ? t("Mon accès") : t("Voir mon billet") };
  }
  if (isEventPast(event)) return { kind: "past", label: t("Événement terminé") };
  if (viewer.isOrganizer) return { kind: "organizer", label: t("Vous organisez") };
  if (needsInvitation(event)) {
    if (viewer.invitationStatus === "requested") return { kind: "pending", label: t("Demande envoyée") };
    if (viewer.invitationStatus === "invited") return { kind: "pending", label: t("Vous êtes invité(e)") };
    return { kind: "invite", label: t("Demander une invitation") };
  }
  if (event.placesLeft === 0) return { kind: "full", label: t("Complet") };
  return { kind: "open", label: event.price ? t("Réserver") : t("S'inscrire") };
};

/** « 10:00 (Douala) · 10:00 à Paris » */
const timeLine = (event) => {
  const start = eventStart(event);
  if (!event.time || !start) return t("Heure à confirmer");
  const times = formatTimes(start);
  const range = event.endTime ? ` – ${event.endTime}` : "";
  const prefix = isMultiDay(event) ? t("Chaque jour, ") : "";
  return t("{0}{1}{2} (heure du Cameroun){3}", prefix, times.douala, range, times.local ? ` · ${times.local} à ${times.localCity}` : "");
};

/**
 * Détail d'un événement.
 * Mobile : image plein écran, informations, barre de réservation fixée en bas.
 * Web : deux colonnes, carte de réservation collante à droite.
 * @param {string} inviteKey  code du lien d'invitation (?k=) pour un événement privé
 */
const EventDetails = ({ event, inviteKey }) => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const queryClient = useQueryClient();
  const goToLogin = (reason) => navigate("/login", { state: { from: routeLocation, reason } });
  // Lien ouvert depuis un partage (pas d'historique) : le retour mène à l'accueil de l'application
  const goBack = useGoBack();
  const { data: user } = useUserProfile();
  // Seulement ce qui est affiché : 4 événements de la catégorie et le nombre d'événements de l'organisateur
  const categoryOfEvent = idOf(event.category);
  const organizerOfEvent = idOf(event.organizer);
  const { data: sameCategory } = useEventsPage({ categories: categoryOfEvent, limit: 4 }, { enabled: Boolean(categoryOfEvent) });
  const { data: byOrganizer } = useEventsPage({ organizer: organizerOfEvent, limit: 1 }, { enabled: Boolean(organizerOfEvent) && !event.relayed });
  const [interestCount, setInterestCount] = useState(event.interestCount || 0);
  const [interested, setInterested] = useState(false);
  // « Je suis intéressé » : le lien s'ouvre tout de suite (pas de blocage de fenêtre), l'intérêt est compté en parallèle
  const markInterest = () => {
    if (interested) return;
    setInterested(true);
    recordInterest(getEventId(event))
      .then((r) => setInterestCount(r.interestCount))
      .catch(() => {});
  };
  // Événement relayé + e-mail : QR-Event écrit à l'organisateur au nom de la personne connectée
  const [mailState, setMailState] = useState("idle"); // idle | sending | sent
  const contactByMail = async () => {
    if (!localStorage.getItem("token")) return goToLogin("contact");
    if (mailState !== "idle") return undefined;
    setMailState("sending");
    try {
      const r = await contactRelayOrganizer(getEventId(event));
      if (r.interestCount != null) setInterestCount(r.interestCount);
      setMailState("sent");
    } catch (err) {
      if (err.response?.status === 409) return setMailState("sent");
      setMailState("idle");
      alert(err.response?.data?.error || err.response?.data?.message || t("Le message n'a pas pu être envoyé."));
    }
    return undefined;
  };
  const register = useRegisterToEvent();
  const venue = !isOnlineOnly(event);
  const location = useEventLocation(venue ? event : { ...event, city: "" });

  const [formOpen, setFormOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const posterSrc = resolveMediaUrl(getEventCover(event));
  const [requestOpen, setRequestOpen] = useState(false);
  const [ticketQr, setTicketQr] = useState(null);
  const [paying, setPaying] = useState(false);
  const isPaid = Number(event.price) > 0;
  const viaWhatsapp = isPaid && !event.relayed && event.paymentMode !== "online";
  const ticket = ticketStateOf(event, !!ticketQr);
  const viewer = event.viewer || {};
  const online = isOnline(event);

  const title = getEventTitle(event);
  // Événement relayé : trouvé en ligne, l'organisateur n'est pas (encore) sur QR-Event
  const relayed = Boolean(event.relayed);
  const organizerName = organizerLabel(event);
  const organizerUnknown = isOrganizerUnknown(event);
  const shareUrl = viewer.isOrganizer ? eventShareUrl(event) : `${siteOrigin()}${window.location.pathname}${window.location.search}`;
  const pageUrl = window.location.href;

  const { similar, organizerCount } = useMemo(
    () => ({
      similar: (sameCategory?.items || []).filter((e) => getEventId(e) !== getEventId(event)).slice(0, 3),
      organizerCount: event.relayed ? 0 : byOrganizer?.total || 0,
    }),
    [sameCategory, byOrganizer, event]
  );

  const onMainAction = () => {
    if (ticket.kind === "registered") {
      if (viewer.invitationToken) navigate(`/i/${viewer.invitationToken}`);
      else if (online) document.getElementById("join-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
      else navigate("/my-qrcodes");
      return;
    }
    if (ticket.kind === "invite") {
      setRequestOpen(true);
      return;
    }
    if (ticket.kind !== "open") return;
    if (!localStorage.getItem("token")) {
      goToLogin("register");
      return;
    }
    setFormOpen(true);
  };

  // Événement payant.
  //  - WhatsApp (par défaut) : la demande est enregistrée, l'acheteur écrit à l'organisateur, qui valide.
  //  - En ligne : guichet Notch Pay (MTN MoMo, Orange Money, carte), billet émis une fois le paiement confirmé.
  const payAndRegister = async (formData) => {
    setPaying(true);
    try {
      const result = await startCheckout({ eventId: getEventId(event), formData: { ...formData, k: inviteKey } });
      if (result.mode === "whatsapp") {
        setFormOpen(false);
        navigate(`/paiement/retour?tx=${encodeURIComponent(result.transactionId)}`);
        return;
      }
      window.location.assign(result.paymentUrl);
    } catch (err) {
      setPaying(false);
      alert(t("Paiement impossible : {0}", err.response?.data?.error || err.message));
    }
  };

  const onSubmit = (formData) =>
    isPaid
      ? payAndRegister(formData)
      : register.mutate(
          { eventId: getEventId(event), formData: { ...formData, k: inviteKey } },
          {
            onSuccess: (data) => {
              setFormOpen(false);
              setTicketQr(data?.qrCode || "ok");
            },
            onError: (err) => alert(t("Inscription impossible : {0}", err.response?.data?.error || err.message)),
          }
        );

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title, text: event.description, url: shareUrl });
      else {
        await navigator.clipboard.writeText(shareUrl);
        alert(t("Lien copié !"));
      }
    } catch {
      /* partage annulé */
    }
  };

  const renewLink = async () => {
    if (!window.confirm(t("Créer un nouveau lien d'invitation ? L'ancien lien ne fonctionnera plus."))) return;
    try {
      await regenerateInviteToken(getEventId(event));
      queryClient.invalidateQueries({ queryKey: ["event"] });
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    }
  };

  const disabled = ["past", "full", "pending", "organizer"].includes(ticket.kind) || register.isPending || paying;
  const relayContact = relayed ? relayContactOf(event, { userName: user?.nom }) : null;
  const relayButton = (extra) => {
    if (relayContact.kind === "email") {
      return (
        <Button type="button" size="lg" className={extra} onClick={contactByMail} disabled={mailState !== "idle"} variant={mailState === "sent" ? "secondary" : "default"}>
          {mailState === "sent" ? <Check /> : <Mail />}
          {mailState === "sent" ? t("Message envoyé") : mailState === "sending" ? t("Envoi…") : t("Je suis intéressé(e)")}
        </Button>
      );
    }
    if (!relayContact.url) return null;
    return (
      <Button asChild size="lg" className={extra}>
        <a href={relayContact.url} target="_blank" rel="noopener noreferrer" onClick={markInterest}>
          {relayContact.kind === "whatsapp" ? <MessageCircle /> : <ExternalLink />}{" "}{t("Je suis intéressé(e)")}
        </a>
      </Button>
    );
  };
  const mainButton = (extra = "") =>
    relayed ? (
      relayButton(extra)
    ) : (
    <Button
      type="button"
      size="lg"
      variant={ticket.kind === "registered" ? "secondary" : "default"}
      onClick={onMainAction}
      disabled={disabled}
      className={extra}
    >
      {ticket.kind === "registered" && (online && !viewer.invitationToken ? <Video /> : <Ticket />)}
      {ticket.kind === "invite" && <UserPlus />}
      {ticket.label}
    </Button>
    );

  const placesNote =
    event.placesLeft === 0 ? t("Complet") : event.placesLeft != null && event.placesLeft <= FEW_PLACES ? t("Plus que {0} place{1}", event.placesLeft, event.placesLeft > 1 ? "s" : "") : null;

  const formatLabel = isOnlineOnly(event) ? t("En ligne") : isHybrid(event) ? t("Sur place et en ligne") : null;

  return (
    <>
      <div className="md:page md:pt-8">
        {/* Retour (web) */}
        <Button type="button" onClick={goBack} variant="ghost" className="-ml-3 mb-4 hidden md:inline-flex">
          <ArrowLeft className="h-4 w-4" />{" "}{t("Retour")}
        </Button>

        <div className="md:grid md:grid-cols-[1fr_360px] md:gap-10 lg:gap-14">
          <div>
            {/* Affiche : image, dégradé, titre en surimpression */}
            <div className="relative overflow-hidden bg-night md:rounded-[2rem]">
              <EventCover event={event} alt={title} className="h-[62vh] supports-[height:1dvh]:h-[62dvh] max-h-[560px] min-h-[380px] w-full md:h-auto md:min-h-0 md:aspect-[16/9]" />
              <div className="absolute inset-0 bg-fade-b" />
              {/* Toucher l'affiche : l'ouvrir en grand (les boutons et le texte laissent passer le toucher) */}
              {posterSrc && (
                <button
                  type="button"
                  aria-label={t("Voir l'affiche en grand")}
                  onClick={() => setPosterOpen(true)}
                  className="absolute inset-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white/70"
                />
              )}
              <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-4 md:justify-end md:p-5" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
                <button type="button" aria-label={t("Retour")} onClick={goBack} className="glass-icon pointer-events-auto md:hidden">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="pointer-events-auto flex gap-2">
                  {posterSrc && (
                    <button type="button" aria-label={t("Agrandir l'affiche")} onClick={() => setPosterOpen(true)} className="glass-icon">
                      <Maximize2 className="h-[18px] w-[18px]" />
                    </button>
                  )}
                  <button type="button" aria-label={t("Partager")} onClick={share} className="glass-icon">
                    <Share2 className="h-[18px] w-[18px]" />
                  </button>
                  <LikeButton event={event} eventId={getEventId(event)} variant="glass" />
                  <SaveButton event={event} eventId={getEventId(event)} variant="glass" className="h-10 w-10" />
                </div>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 pb-9 md:p-8">
                <div className="flex flex-wrap gap-2">
                  {event.category?.name && (
                    <Link to={`/events?categories=${idOf(event.category)}`} className="badge badge-glass pointer-events-auto">
                      <CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {event.category.name}
                    </Link>
                  )}
                  {formatLabel && (
                    <span className="badge badge-glass">
                      {isHybrid(event) ? <Shuffle className="h-3.5 w-3.5" /> : <MonitorPlay className="h-3.5 w-3.5" />} {formatLabel}
                      {event.onlinePlatform ? ` · ${event.onlinePlatform}` : ""}
                    </span>
                  )}
                  {event.visibility === "private" && (
                    <span className="badge badge-glass"><Lock className="h-3.5 w-3.5" />{" "}{t("Sur invitation")}</span>
                  )}
                  {relayed && <span className="badge badge-glass"><Megaphone className="h-3.5 w-3.5" />{" "}{t("Relayé par QR-Event")}</span>}
                </div>
                <h1 className="mt-3 text-[32px] font-extrabold leading-[1.05] text-white sm:text-5xl">{title}</h1>
                <p className="mt-2 text-white/80">{formatEventLongDate(event)}{event.time ? ` · ${event.time}` : ""}</p>
                {event.imageSource === "announce" && (
                  <p className="mt-1 text-xs text-white/60">{t("Image : annonce publique de l'organisateur")}</p>
                )}
              </div>
            </div>

            {/* Contenu */}
            <div className="page relative -mt-5 rounded-t-[1.75rem] bg-page pt-6 md:mt-0 md:px-0 md:pt-8">
              <div className="mt-6 space-y-4">
                <InfoRow icon={CalendarDays} title={formatEventLongDate(event)} text={timeLine(event)} />
                {venue && (
                  <InfoRow icon={MapPin} title={event.city || t("Lieu à confirmer")} text={[event.neighborhood, event.country].filter(Boolean).join(", ")} />
                )}
                {online && (
                  <InfoRow
                    icon={Video}
                    title={t("En ligne{0}", event.onlinePlatform ? ` · ${event.onlinePlatform}` : "")}
                    text={viewer.registered ? t("Rejoignez depuis votre téléphone ou votre ordinateur.") : t("Le lien de connexion est donné aux inscrits, 15 minutes avant le début.")}
                  />
                )}
                {(viewer.isOrganizer || placesNote) && (
                  <InfoRow
                    icon={Users}
                    title={viewer.isOrganizer ? t("{0} inscrit{1}", event.participantsCount || 0, (event.participantsCount || 0) > 1 ? "s" : "") + (event.capacity ? t(" sur {0} places", event.capacity) : "") : placesNote}
                    text={viewer.isOrganizer ? t("Visible par l'organisateur uniquement") : undefined}
                  />
                )}
              </div>

              {/* Espace organisateur */}
              {viewer.isOrganizer && (
                <section className="card mt-6 space-y-4 p-5">
                  <p className="font-semibold">{t("Vous organisez cet événement")}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm"><Link to={`/createevent?edit=${getEventId(event)}`}><Pencil />{" "}{t("Modifier")}</Link></Button>
                    {event.visibility === "private" && (
                      <Button asChild variant="outline" size="sm"><Link to={`/dashboard/events/${getEventId(event)}/invites`}><Users />{" "}{t("Invités et demandes")}</Link></Button>
                    )}
                    {viaWhatsapp && (
                      <Button asChild variant="outline" size="sm"><Link to={`/dashboard/events/${getEventId(event)}/paiements`}><Wallet />{" "}{t("Paiements à valider")}</Link></Button>
                    )}
                    {online && event.onlineLink && (
                      <Button asChild variant="outline" size="sm"><a href={event.onlineLink} target="_blank" rel="noopener noreferrer"><Video />{" "}{t("Tester mon lien")}</a></Button>
                    )}
                  </div>
                  {online && !event.onlineLink && (
                    <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-900">{t("Le lien de connexion n'est pas encore ajouté : vos inscrits ne pourront pas rejoindre.")}</p>
                  )}
                  {event.visibility === "private" && (
                    <div>
                      <p className="mb-2 flex items-center justify-between text-sm font-medium">
                        <span className="flex items-center gap-1.5"><Link2 className="h-4 w-4" /> {event.privateAccess === "link" || !event.privateAccess ? t("Lien d'invitation") : t("Lien pour demander une invitation")}</span>
                        <button type="button" onClick={renewLink} className="flex items-center gap-1 text-xs font-semibold text-coral hover:underline"><RefreshCw className="h-3.5 w-3.5" />{" "}{t("Changer le lien")}</button>
                      </p>
                      <ShareLink url={shareUrl} title={title} />
                    </div>
                  )}
                </section>
              )}

              {/* Accès en ligne (inscrits) */}
              {online && viewer.registered && !viewer.invitationToken && (
                <section id="join-panel" className="mt-6">
                  <JoinPanel event={event} onJoin={() => joinEvent(getEventId(event))} />
                </section>
              )}
              {online && viewer.invitationToken && (
                <section className="mt-6 rounded-3xl border border-ink-100 bg-surface p-5 shadow-card">
                  <p className="font-semibold">{t("Vous êtes invité(e)")}</p>
                  <p className="mt-1 text-sm text-ink-500">{t("Votre accès (billet et bouton « Rejoindre ») est sur votre page d'invitation.")}</p>
                  <Button asChild className="mt-3 w-full"><Link to={`/i/${viewer.invitationToken}`}>{t("Ouvrir mon invitation")}</Link></Button>
                </section>
              )}

              {/* Événement relayé : explication, contact WhatsApp, source */}
              {relayed && (
                <section className="mt-6 rounded-3xl border border-ink-100 bg-surface p-5 shadow-card">
                  <p className="flex items-center gap-2 font-semibold"><Megaphone className="h-4 w-4 text-coral" />{" "}{t("Événement relayé par QR-Event")}</p>
                  <p className="mt-1 text-sm text-ink-600">
                    {organizerUnknown
                      ? t("L'organisateur n'est pas précisé dans l'annonce : vérifiez les informations avant de payer. ")
                      : t("{0} n'est pas encore sur QR-Event : billets et inscriptions se font auprès de lui. ", event.externalOrganizer?.name || "L'organisateur")}
                    {organizerUnknown && relayContact?.kind === "link" ? t("« Je suis intéressé(e) » ouvre l'annonce d'origine.") : relayContact?.kind === "whatsapp"
                      ? t("« Je suis intéressé(e) » ouvre WhatsApp avec un message prêt à lui envoyer.")
                      : relayContact?.kind === "email"
                        ? t("« Je suis intéressé(e) » lui envoie un e-mail de votre part ; il vous répondra directement.")
                        : t("« Je suis intéressé(e) » ouvre son annonce, et il est informé de votre intérêt.")}
                  </p>
                  {interestCount > 0 && (
                    <p className="mt-2 text-sm font-semibold text-coral">{interestCount} personne{interestCount > 1 ? "s" : ""}{" "}{t("intéressée")}{interestCount > 1 ? "s" : ""}</p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {mainButton()}
                    {relayContact?.kind !== "link" && event.externalUrl && (
                      <Button asChild variant="outline" size="lg">
                        <a href={event.externalUrl} target="_blank" rel="noopener noreferrer" onClick={markInterest}>
                          <ExternalLink />{" "}{t("Voir l'annonce")}
                        </a>
                      </Button>
                    )}
                  </div>
                  {event.sourceUrl && event.sourceUrl !== event.externalUrl && (
                    <p className="mt-3 text-xs text-ink-400">
                      {t("Source :")}{" "}<a href={event.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{(() => { try { return new URL(event.sourceUrl).hostname; } catch { return event.sourceUrl; } })()}</a>
                    </p>
                  )}
                </section>
              )}

              {viewer.isOrganizer && event.hidden && (
                <p role="status" className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{t("Cet événement est masqué : le public ne peut plus le voir ni s'y inscrire. Contactez QR-Event pour en savoir plus.")}</p>
              )}

              {/* Organisateur */}
              <div className="card mt-6 flex items-center gap-3 p-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sunset font-display text-lg font-bold text-white">
                  {organizerUnknown ? "?" : organizerName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-500">{relayed ? t("Événement relayé") : t("Organisé par")}</p>
                  <p className="flex items-center gap-1 truncate font-semibold">
                    {organizerName}
                    {event.organizerVerified && !relayed && <span className="flex shrink-0 items-center gap-1 text-xs text-coral"><BadgeCheck className="h-4 w-4" />{" "}{t("Vérifié")}</span>}
                  </p>
                </div>
                {organizerCount > 0 && <span className="text-xs text-ink-500">{organizerCount}{" "}{t("événement")}{organizerCount > 1 ? "s" : ""}</span>}
              </div>

              {/* Description */}
              <section className="mt-8">
                <h2 className="section-title">{t("À propos")}</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-700">{event.description || t("Aucune description.")}</p>
                {event.videoUrl && <EventVideo src={event.videoUrl} poster={resolveMediaUrl(getEventCover(event))} title={title} className="mt-5" />}
              </section>

              {/* Agenda */}
              {!isEventPast(event) && (
                <section className="mt-8">
                  <h2 className="section-title">{t("Ne pas oublier")}</h2>
                  <AddToCalendar event={event} pageUrl={pageUrl} className="mt-3" />
                </section>
              )}

              {/* Lieu */}
              {venue && (
                <section className="mt-8">
                  <h2 className="section-title">{t("Lieu")}</h2>
                  <p className="mt-1 text-sm text-ink-500">{location.address || t("Adresse à confirmer")}</p>
                  <div className="relative z-0 mt-3 h-56 overflow-hidden rounded-3xl bg-ink-100 sm:h-72">
                    {location.coords ? (
                      <Suspense fallback={null}>
                        <LocalisationCart location={{ address: event.neighborhood || event.city, city: event.city, country: event.country, coords: location.coords }} />
                      </Suspense>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-ink-500">
                        <MapPinOff className="h-6 w-6" />
                        {location.loading ? t("Chargement de la carte…") : location.error}
                      </div>
                    )}
                  </div>
                </section>
              )}
              {!viewer.isOrganizer && <ReportEvent eventId={getEventId(event)} inviteKey={inviteKey} />}
            </div>
          </div>

          {/* Carte de réservation (web) */}
          <aside className="hidden md:block">
            <div className="card sticky top-24 space-y-5 p-6 shadow-lift">
              <div>
                <p className="text-sm text-ink-500">{t("Prix")}</p>
                <p className="font-display text-3xl font-extrabold">{priceLabelOf(event)}</p>
                {placesNote && <p className={`mt-1 text-sm font-semibold ${event.placesLeft === 0 ? "text-red-600" : "text-coral"}`}>{placesNote}</p>}
              </div>
              <div className="space-y-2 text-sm text-ink-700">
                <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-ink-400" /> {formatEventLongDate(event)}</p>
                <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-ink-400" /> {event.time ? `${event.time}${event.endTime ? ` – ${event.endTime}` : ""}` : t("Heure à confirmer")}</p>
                <p className="flex items-center gap-2">
                  {online && !venue ? <Video className="h-4 w-4 text-ink-400" /> : <MapPin className="h-4 w-4 text-ink-400" />}
                  {isOnlineOnly(event) ? t("En ligne{0}", event.onlinePlatform ? ` · ${event.onlinePlatform}` : "") : isHybrid(event) ? t("{0} + en ligne", event.city) : event.city}
                </p>
              </div>
              {mainButton("w-full")}
              <p className="text-center text-xs text-ink-500">
                {relayed
                  ? organizerUnknown ? t("Billets et inscriptions sur l'annonce d'origine.") : t("Billets et inscriptions sur le site de l'organisateur. Il est informé de votre intérêt.")
                  : ticket.kind === "invite"
                  ? t("Événement sur invitation : l'organisateur valide chaque demande.")
                  : isOnlineOnly(event)
                    ? t("Bouton « Rejoindre » disponible 15 minutes avant le début.")
                    : isPaid
                      ? viaWhatsapp
                        ? t("Paiement à l'organisateur, convenu sur WhatsApp. Billet QR envoyé dès qu'il valide.")
                        : t("Paiement MTN MoMo, Orange Money ou carte. Billet QR envoyé dès le paiement confirmé.")
                      : t("Billet QR envoyé immédiatement, à présenter à l'entrée.")}
              </p>
            </div>
          </aside>
        </div>

        {/* Lien ouvert depuis un partage : inviter à découvrir le reste de l'application */}
        <section className="page mt-12 md:px-0">
          <div className="flex flex-col items-start gap-4 rounded-3xl bg-ink-50 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-display text-lg font-bold text-ink-900">{t("D'autres sorties vous attendent")}</p>
              <p className="mt-1 text-sm text-ink-600">{t("Concerts, ateliers, festivals… près de chez vous, sur QR-Event.")}</p>
            </div>
            <Button asChild size="lg" variant="secondary">
              <Link to="/events">
                <Compass />{" "}{t("Voir plus d'événements")}
              </Link>
            </Button>
          </div>
        </section>

        {/* Similaires */}
        {similar.length > 0 && (
          <section className="page mt-12 md:px-0">
            <SectionHeader title={t("Dans la même catégorie")} />
            <HorizontalRail>
              {similar.map((e) => (
                <RailItem key={getEventId(e)}>
                  <EventTile event={e} onOpen={() => navigate(eventPath(e))} />
                </RailItem>
              ))}
            </HorizontalRail>
          </section>
        )}
      </div>

      {/* Barre de réservation (mobile) */}
      <div className="fixed inset-x-3 z-40 rounded-full border border-white/60 bg-surface/85 py-2 pl-5 pr-2 shadow-float backdrop-blur-xl md:hidden" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-display text-lg font-extrabold leading-tight">{event.placesLeft === 0 ? t("Complet") : priceLabelOf(event)}</p>
            <p className="text-xs text-ink-500">{formatEventWhen(event)}</p>
          </div>
          {mainButton("min-w-[150px]")}
        </div>
      </div>

      {posterSrc && <PosterViewer open={posterOpen} onOpenChange={setPosterOpen} src={posterSrc} title={title} />}

      <ParticipationFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={onSubmit}
        eventName={title}
        isSubmitting={register.isPending || paying}
        user={user}
        priceLabel={isPaid ? formatPrice(event.price) : undefined}
        paymentMode={viaWhatsapp ? "whatsapp" : "online"}
      />

      <RequestInvitationModal open={requestOpen} onClose={() => setRequestOpen(false)} event={event} inviteKey={inviteKey} user={user} />

      <Modal open={!!ticketQr && ticketQr !== "seen"} onClose={() => setTicketQr("seen")} title={t("Inscription confirmée")} size="sm">
        <div className="flex flex-col items-center text-center">
          {ticketQr && ticketQr.startsWith?.("data:image") && (
            <>
              <TicketVisual event={event} qrImage={ticketQr} holder={user?.nom || user?.name} label={t("Participant")} />
              <TicketActions ticket={{ event, qrImage: ticketQr, holder: user?.nom || user?.name, label: t("Participant") }} shareLabel={t("Partager")} />
            </>
          )}
          <p className="mt-3 text-sm text-ink-500">
            {isOnlineOnly(event)
              ? t("Vous êtes inscrit. Le bouton « Rejoindre » apparaîtra sur cette page et dans « Billets » 15 minutes avant le début. Vous recevrez aussi un rappel.")
              : t("Présentez ce QR code à l'entrée. Il reste disponible dans l'onglet « Billets ».")}
          </p>
          <Button asChild className="mt-5 w-full"><Link to="/my-qrcodes">{t("Voir mes billets")}</Link></Button>
        </div>
      </Modal>
    </>
  );
};

export default EventDetails;
