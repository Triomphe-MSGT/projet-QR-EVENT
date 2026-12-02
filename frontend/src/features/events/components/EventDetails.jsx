import { lazy, Suspense, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, BadgeCheck, CalendarDays, Clock, Heart, Lock, MapPin, MapPinOff, Share2, Ticket, Users, Video } from "lucide-react";
import CategoryIcon from "../../categories/CategoryIcon";
import EventCover from "../../../components/ui/EventCover";
import EventTile from "../../../components/ui/EventTile";
import Modal from "../../../components/ui/modal";
import { SectionHeader } from "../../../components/ui/States";
import HorizontalRail, { RailItem } from "../../home/components/HorizontalRail";
import ParticipationFormModal from "./ParticipationFormModal";
import QrCodeDisplay from "./QrCodeDisplay";
import { useEvents, useRegisterToEvent, useToggleLikeEvent } from "../../../hooks/useEvents";
import { useUserProfile } from "../../../hooks/useUserProfile";
import { useEventLocation } from "../../../hooks/useEventLocation";
import { getEventTitle } from "../utils/eventFilters";
import { formatEventLongDate, formatPrice, getEventId, isEventPast } from "../utils/eventFormat";
import { Button } from "@/components/ui/button";

// La carte (Leaflet) est chargée seulement quand elle s'affiche
const LocalisationCart = lazy(() => import("./Localisationcart"));

const idOf = (x) => x?._id || x?.id || x;
const CERTIFIED_THRESHOLD = 10;

const InfoRow = ({ icon: Icon, title, text }) => (
  <div className="flex items-start gap-4">
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-coral shadow-card">
      <Icon className="h-5 w-5" />
    </div>
    <div className="min-w-0 pt-0.5">
      <p className="font-medium text-ink-900">{title}</p>
      {text && <p className="text-sm text-ink-500">{text}</p>}
    </div>
  </div>
);

/** État du bouton principal selon l'utilisateur et la date. */
const useTicketState = (event, user, justRegistered) => {
  const registered = !!user && event.participants?.some((p) => idOf(p) === user.id || idOf(p) === user._id);
  const past = isEventPast(event);
  if (registered || justRegistered) return { kind: "registered", label: "Voir mon billet" };
  if (past) return { kind: "past", label: "Événement terminé" };
  return { kind: "open", label: event.price ? "Réserver" : "S'inscrire" };
};

/**
 * Détail d'un événement.
 * Mobile : image plein écran, informations, barre de réservation fixée en bas.
 * Web : deux colonnes, carte de réservation collante à droite.
 */
const EventDetails = ({ event }) => {
  const navigate = useNavigate();
  const { data: user } = useUserProfile();
  const { data: allEvents } = useEvents();
  const register = useRegisterToEvent();
  const toggleLike = useToggleLikeEvent();
  const location = useEventLocation(event);

  const [formOpen, setFormOpen] = useState(false);
  const [ticketQr, setTicketQr] = useState(null);
  const ticket = useTicketState(event, user, !!ticketQr);

  const title = getEventTitle(event);
  const organizerId = idOf(event.organizer);
  const organizerName = event.organizer?.name || event.organizer?.nom || "Organisateur";
  const liked = !!user && event.likes?.some((l) => idOf(l) === (user.id || user._id));
  const canSeeParticipants = !!user && (user.role === "Administrateur" || (user.id || user._id) === organizerId);
  const isOnline = /ligne/i.test(event.format || event.type || "");

  const { similar, organizerCount } = useMemo(() => {
    const list = allEvents || [];
    const categoryId = idOf(event.category);
    return {
      similar: list.filter((e) => idOf(e.category) === categoryId && getEventId(e) !== getEventId(event)).slice(0, 3),
      organizerCount: list.filter((e) => idOf(e.organizer) === organizerId).length,
    };
  }, [allEvents, event, organizerId]);

  const onMainAction = () => {
    if (ticket.kind === "registered") {
      navigate("/my-qrcodes");
      return;
    }
    if (ticket.kind !== "open") return;
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    setFormOpen(true);
  };

  const onSubmit = (formData) =>
    register.mutate(
      { eventId: getEventId(event), formData },
      {
        onSuccess: (data) => {
          setFormOpen(false);
          setTicketQr(data?.qrCode || "ok");
        },
        onError: (err) => alert(`Inscription impossible : ${err.response?.data?.error || err.message}`),
      }
    );

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, text: event.description, url });
      else {
        await navigator.clipboard.writeText(url);
        alert("Lien copié !");
      }
    } catch {
      /* partage annulé */
    }
  };
  const like = () => (user ? toggleLike.mutate(getEventId(event)) : navigate("/login"));

  const mainButton = (extra = "") => (
    <Button
      type="button"
      size="lg"
      variant={ticket.kind === "registered" ? "secondary" : "default"}
      onClick={onMainAction}
      disabled={ticket.kind === "past" || register.isPending}
      className={extra}
    >
      {ticket.kind === "registered" && <Ticket />}
      {ticket.label}
    </Button>
  );

  return (
    <>
      <div className="md:page md:pt-8">
        {/* Retour (web) */}
        <Button type="button" onClick={() => navigate(-1)} variant="ghost" className="-ml-3 mb-4 hidden md:inline-flex">
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>

        <div className="md:grid md:grid-cols-[1fr_360px] md:gap-10 lg:gap-14">
          <div>
            {/* Affiche : image, dégradé, titre en surimpression */}
            <div className="relative overflow-hidden bg-ink-900 md:rounded-[2rem]">
              <EventCover event={event} alt={title} className="h-[62vh] max-h-[560px] min-h-[380px] w-full md:h-auto md:min-h-0 md:aspect-[16/9]" />
              <div className="absolute inset-0 bg-fade-b" />
              <div className="absolute inset-x-0 top-0 flex justify-between p-4 md:justify-end md:p-5" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
                <button type="button" aria-label="Retour" onClick={() => navigate(-1)} className="glass-icon md:hidden">
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="flex gap-2">
                  <button type="button" aria-label="Partager" onClick={share} className="glass-icon">
                    <Share2 className="h-[18px] w-[18px]" />
                  </button>
                  <button type="button" aria-label="J'aime" aria-pressed={liked} onClick={like} className="glass-icon">
                    <Heart className={`h-[18px] w-[18px] ${liked ? "fill-coral text-coral" : ""}`} />
                  </button>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-5 pb-9 md:p-8">
                <div className="flex flex-wrap gap-2">
                  {event.category?.name && (
                    <Link to={`/events?categories=${idOf(event.category)}`} className="badge badge-glass">
                      <CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {event.category.name}
                    </Link>
                  )}
                  {event.visibility === "private" && (
                    <span className="badge badge-glass"><Lock className="h-3.5 w-3.5" /> Privé · sur invitation</span>
                  )}
                </div>
                <h1 className="mt-3 text-[32px] font-extrabold leading-[1.05] text-white sm:text-5xl">{title}</h1>
                <p className="mt-2 text-white/80">{formatEventLongDate(event)}{event.time ? ` · ${event.time}` : ""}</p>
              </div>
            </div>

            {/* Contenu */}
            <div className="page relative -mt-5 rounded-t-[1.75rem] bg-[#FAFAFB] pt-6 md:mt-0 md:px-0 md:pt-8">
              <div className="mt-6 space-y-4">
                <InfoRow icon={CalendarDays} title={formatEventLongDate(event)} text={event.time ? `À partir de ${event.time}` : "Heure à confirmer"} />
                <InfoRow
                  icon={isOnline ? Video : MapPin}
                  title={isOnline ? "En ligne" : event.city || "Lieu à confirmer"}
                  text={isOnline ? "Le lien est envoyé aux inscrits" : [event.neighborhood, event.country].filter(Boolean).join(", ")}
                />
                {canSeeParticipants && <InfoRow icon={Users} title={`${event.participants?.length || 0} inscrits`} text="Visible par l'organisateur uniquement" />}
              </div>

              {/* Organisateur */}
              <div className="card mt-6 flex items-center gap-3 p-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sunset font-display text-lg font-bold text-white">
                  {organizerName.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-500">Organisé par</p>
                  <p className="flex items-center gap-1 truncate font-semibold">
                    {organizerName}
                    {organizerCount >= CERTIFIED_THRESHOLD && <BadgeCheck className="h-4 w-4 text-coral" aria-label="Organisateur certifié" />}
                  </p>
                </div>
                <span className="text-xs text-ink-500">{organizerCount} événement{organizerCount > 1 ? "s" : ""}</span>
              </div>

              {/* Description */}
              <section className="mt-8">
                <h2 className="section-title">À propos</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-ink-700">{event.description || "Aucune description."}</p>
              </section>

              {/* Lieu */}
              {!isOnline && (
                <section className="mt-8">
                  <h2 className="section-title">Lieu</h2>
                  <p className="mt-1 text-sm text-ink-500">{location.address || "Adresse à confirmer"}</p>
                  <div className="relative z-0 mt-3 h-56 overflow-hidden rounded-3xl bg-ink-100 sm:h-72">
                    {location.coords ? (
                      <Suspense fallback={null}>
                        <LocalisationCart location={{ address: event.neighborhood || event.city, city: event.city, country: event.country, coords: location.coords }} />
                      </Suspense>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-ink-500">
                        <MapPinOff className="h-6 w-6" />
                        {location.loading ? "Chargement de la carte…" : location.error}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Carte de réservation (web) */}
          <aside className="hidden md:block">
            <div className="card sticky top-24 space-y-5 p-6 shadow-lift">
              <div>
                <p className="text-sm text-ink-500">Prix</p>
                <p className="font-display text-3xl font-extrabold">{formatPrice(event.price)}</p>
              </div>
              <div className="space-y-2 text-sm text-ink-700">
                <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-ink-400" /> {formatEventLongDate(event)}</p>
                <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-ink-400" /> {event.time || "Heure à confirmer"}</p>
                <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-ink-400" /> {isOnline ? "En ligne" : event.city}</p>
              </div>
              {mainButton("w-full")}
              <p className="text-center text-xs text-ink-500">Billet QR envoyé immédiatement, à présenter à l'entrée.</p>
            </div>
          </aside>
        </div>

        {/* Similaires */}
        {similar.length > 0 && (
          <section className="page mt-12 md:px-0">
            <SectionHeader title="Dans la même catégorie" />
            <HorizontalRail>
              {similar.map((e) => (
                <RailItem key={getEventId(e)}>
                  <EventTile event={e} onOpen={() => navigate(`/events/${getEventId(e)}`)} />
                </RailItem>
              ))}
            </HorizontalRail>
          </section>
        )}
      </div>

      {/* Barre de réservation (mobile) */}
      <div className="fixed inset-x-3 z-40 rounded-full border border-white/60 bg-white/85 py-2 pl-5 pr-2 shadow-float backdrop-blur-xl md:hidden" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-display text-lg font-extrabold leading-tight">{formatPrice(event.price)}</p>
            <p className="text-xs text-ink-500">{event.time ? `${formatEventLongDate(event).split(" ").slice(0, 3).join(" ")} · ${event.time}` : formatEventLongDate(event)}</p>
          </div>
          {mainButton("min-w-[150px]")}
        </div>
      </div>

      <ParticipationFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={onSubmit}
        eventName={title}
        isSubmitting={register.isPending}
        user={user}
      />

      <Modal open={!!ticketQr && ticketQr !== "seen"} onClose={() => setTicketQr("seen")} title="Inscription confirmée" size="sm">
        <div className="flex flex-col items-center text-center">
          {ticketQr && ticketQr.startsWith?.("data:image") && <QrCodeDisplay value={ticketQr} size={200} />}
          <p className="mt-3 text-sm text-ink-500">Présentez ce QR code à l'entrée. Il reste disponible dans l'onglet « Billets ».</p>
          <Button asChild className="mt-5 w-full"><Link to="/my-qrcodes">Voir mes billets</Link></Button>
        </div>
      </Modal>
    </>
  );
};

export default EventDetails;
