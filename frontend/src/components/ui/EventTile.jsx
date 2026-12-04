import { Heart, MapPin } from "lucide-react";
import EventCover from "./EventCover";
import CategoryIcon from "../../features/categories/CategoryIcon";
import { getEventTitle, getEventPlace } from "../../features/events/utils/eventFilters";
import { formatEventWhen, formatPrice, getCategoryName, getDateBadge } from "../../features/events/utils/eventFormat";

/** Pastille de date en verre dépoli (jour + mois). */
export const DateBadge = ({ event, className = "" }) => {
  const { day, month } = getDateBadge(event);
  return (
    <span className={`flex h-14 w-12 flex-col items-center justify-center rounded-2xl bg-white/90 text-ink-950 shadow-card backdrop-blur ${className}`}>
      <span className="font-display text-lg font-extrabold leading-none">{day}</span>
      <span className="mt-0.5 text-[10px] font-bold tracking-wider text-coral">{month}</span>
    </span>
  );
};

const useOpen = (event, onOpen) => ({
  role: "link",
  tabIndex: 0,
  onClick: () => onOpen?.(event),
  onKeyDown: (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen?.(event);
    }
  },
});

/**
 * Carte d'événement unique, en trois variantes :
 *  - "poster" : grande affiche, texte blanc sur la photo (carrousels « À la une »)
 *  - "card"   : photo avec date et prix en surimpression, texte dessous (grilles)
 *  - "row"    : vignette à gauche, texte à droite (listes mobiles)
 */
const EventTile = ({ event, onOpen, layout = "card", className = "", showPrice = true, liked }) => {
  const title = getEventTitle(event);
  const open = useOpen(event, onOpen);
  const category = getCategoryName(event);

  if (layout === "row") {
    return (
      <article {...open} className={`group flex cursor-pointer items-center gap-3.5 ${className}`}>
        <div className="relative shrink-0">
          <EventCover event={event} className="h-[84px] w-[84px] rounded-2xl" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-coral">{formatEventWhen(event)}</p>
          <h3 className="mt-0.5 truncate font-sans text-[15px] font-semibold text-ink-950 group-hover:underline">{title}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-ink-500">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {getEventPlace(event)}
          </p>
        </div>
        {showPrice && <span className="whitespace-nowrap rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-900">{formatPrice(event.price)}</span>}
      </article>
    );
  }

  if (layout === "poster") {
    return (
      <article {...open} className={`group relative cursor-pointer overflow-hidden rounded-3xl bg-ink-900 shadow-float ${className}`}>
        <EventCover event={event} className="aspect-[4/5] w-full transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-fade-b" />
        <div className="absolute left-4 right-4 top-4 flex items-start justify-between">
          <DateBadge event={event} />
          <span className="badge badge-glass">{formatPrice(event.price)}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-5">
          {category && <span className="badge badge-glass mb-2"><CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {category}</span>}
          <h3 className="line-clamp-2 text-2xl font-extrabold leading-tight text-white">{title}</h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-white/80">
            <MapPin className="h-4 w-4" /> {getEventPlace(event)}
            {event.time && <span className="text-white/50">·</span>}
            {event.time}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article {...open} className={`group cursor-pointer ${className}`}>
      <div className="relative overflow-hidden rounded-3xl bg-ink-100">
        <EventCover event={event} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-105" />
        <DateBadge event={event} className="absolute left-3 top-3" />
        <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-card backdrop-blur">
          <Heart className={`h-4 w-4 ${(liked ?? event?.likedByMe) ? "fill-coral text-coral" : "text-ink-700"}`} />
        </span>
        {showPrice && <span className="badge absolute bottom-3 left-3 bg-ink-950/80 text-white backdrop-blur">{formatPrice(event.price)}</span>}
      </div>
      <div className="mt-3 space-y-1 px-1">
        <h3 className="line-clamp-2 font-sans text-[17px] font-semibold leading-snug text-ink-950">{title}</h3>
        <p className="flex items-center gap-1 truncate text-sm text-ink-500">
          {formatEventWhen(event)}
          <span className="text-ink-300">·</span>
          {getEventPlace(event)}
        </p>
      </div>
    </article>
  );
};

export default EventTile;
