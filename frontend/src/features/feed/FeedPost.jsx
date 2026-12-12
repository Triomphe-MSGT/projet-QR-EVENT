import { Link } from "react-router-dom";
import { MapPin, Share2 } from "lucide-react";
import Avatar from "../../components/ui/Avatar";
import EventCover from "../../components/ui/EventCover";
import CategoryIcon from "../categories/CategoryIcon";
import EventVideo from "../events/components/EventVideo";
import { LikeButton, SaveButton } from "../events/components/EventReactions";
import { getEventCover, getEventPlace, getEventTitle } from "../events/utils/eventFilters";
import { formatEventWhen, eventPath, getEventId, priceLabelOf } from "../events/utils/eventFormat";
import { organizerLabel } from "../events/utils/relayContact";
import { eventShareUrl } from "../organizer/eventValidation";
import { resolveMediaUrl } from "../../utils/mediaUrl";
import { t } from "@/i18n";

/** Partage natif du téléphone, ou copie du lien. */
const share = async (event) => {
  const url = eventShareUrl(event);
  try {
    if (navigator.share) await navigator.share({ title: getEventTitle(event), url });
    else {
      await navigator.clipboard.writeText(url);
      alert(t("Lien copié !"));
    }
  } catch {
    /* partage annulé */
  }
};

/**
 * Publication du fil, à la manière de Facebook : organisateur, texte, photo ou vidéo,
 * puis J'aime, Favori, Partager et accès au détail.
 */
const FeedPost = ({ event }) => {
  const id = getEventId(event);
  const title = getEventTitle(event);
  const organizer = !event.relayed && event.organizer && typeof event.organizer === "object" ? event.organizer : null;

  return (
    <article className="border-b border-ink-100 bg-surface pb-1 sm:mb-4 sm:rounded-2xl sm:border">
      <header className="flex items-center gap-3 px-4 pb-2 pt-3">
        <Avatar user={organizer || { nom: title }} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-ink-950">{organizerLabel(event)}</p>
          <p className="flex items-center gap-1 truncate text-[13px] text-ink-500">
            {event.relayed && t("Événement relayé · ")}{formatEventWhen(event)}
          </p>
        </div>
        {event.category?.name && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink-100 px-2.5 py-1 text-xs font-medium text-ink-700">
            <CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {event.category.name}
          </span>
        )}
      </header>

      <Link to={eventPath(event)} className="block px-4 pb-3">
        <h2 className="font-sans text-[17px] font-bold leading-snug text-ink-950">{title}</h2>
        {event.description && <p className="mt-1 line-clamp-2 text-[14px] leading-relaxed text-ink-700">{event.description}</p>}
        <p className="mt-1.5 flex items-center gap-1 text-[13px] text-ink-500">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{getEventPlace(event)}</span>
          <span className="ml-auto shrink-0 rounded-full bg-coral/10 px-2 py-0.5 text-xs font-semibold text-coral">{priceLabelOf(event)}</span>
        </p>
      </Link>

      {event.videoUrl ? (
        <EventVideo src={event.videoUrl} poster={resolveMediaUrl(getEventCover(event))} title={title} className="rounded-none sm:rounded-none" />
      ) : (
        <Link to={eventPath(event)} aria-label={t("Voir « {0} »", title)} className="block">
          <EventCover event={event} alt={title} className="aspect-[4/5] max-h-[70vh] supports-[height:1dvh]:max-h-[70dvh] w-full object-cover sm:aspect-[16/10]" />
        </Link>
      )}

      <footer className="flex items-center gap-1 px-2 pt-1.5">
        <LikeButton event={event} eventId={id} />
        <SaveButton event={event} eventId={id} />
        <button type="button" onClick={() => share(event)} aria-label={t("Partager")} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-700 transition hover:bg-ink-100 active:scale-95">
          <Share2 className="h-[18px] w-[18px]" />
        </button>
        <Link to={eventPath(event)} className="ml-auto rounded-full bg-ink-100 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:bg-ink-200 active:scale-95">
          {t("Voir l'événement")}
        </Link>
      </footer>
    </article>
  );
};

export default FeedPost;
