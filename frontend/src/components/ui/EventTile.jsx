import { Heart, MapPin } from "lucide-react";
import EventCover from "./EventCover";
import CategoryIcon from "../../features/categories/CategoryIcon";
import { getEventTitle, getEventPlace } from "../../features/events/utils/eventFilters";
import { formatEventWhen, getCategoryName, getDateBadge, priceLabelOf } from "../../features/events/utils/eventFormat";

/** Pastille de date en verre dépoli (jour + mois). */
export const DateBadge = ({ event, className = "" }) => {
  const { day, month } = getDateBadge(event);
  return (
    <span className={`flex h-11 w-10 flex-col items-center justify-center rounded-xl bg-white/90 text-ink-950 shadow-card backdrop-blur sm:h-14 sm:w-12 sm:rounded-2xl ${className}`}>
      <span className="font-display text-base font-extrabold leading-none sm:text-lg">{day}</span>
      <span className="mt-0.5 text-[9px] font-bold tracking-wider text-coral sm:text-[10px]">{month}</span>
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
    // Ligne compacte, comme une conversation : vignette, titre + date à droite, lieu + prix à droite.
    const { day, month } = getDateBadge(event);
    return (
      <article {...open} className={`group flex cursor-pointer items-center gap-3 active:bg-ink-100/50 ${className}`}>
        <EventCover event={event} small className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-sans text-[15px] font-semibold text-ink-950 group-hover:underline">{title}</h3>
            <span className="shrink-0 text-xs font-medium text-coral">{day} {month.toLowerCase()}</span>
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1 truncate text-[13px] text-ink-500">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{getEventPlace(event)}{event.time ? ` · ${event.time}` : ""}</span>
            </p>
            {showPrice && <span className="shrink-0 whitespace-nowrap rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-900">{priceLabelOf(event)}</span>}
          </div>
        </div>
      </article>
    );
  }

  if (layout === "poster") {
    return (
      <article {...open} className={`group relative cursor-pointer overflow-hidden rounded-2xl bg-ink-900 shadow-card sm:rounded-3xl sm:shadow-float ${className}`}>
        <EventCover event={event} className="aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-105 sm:aspect-[4/5]" />
        <div className="absolute inset-0 bg-fade-b" />
        <div className="absolute left-3 right-3 top-3 flex items-start justify-between sm:left-4 sm:right-4 sm:top-4">
          <DateBadge event={event} />
          <span className="badge badge-glass">{priceLabelOf(event)}</span>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5">
          {category && <span className="badge badge-glass mb-2 hidden sm:inline-flex"><CategoryIcon category={event.category} className="h-3.5 w-3.5" /> {category}</span>}
          <h3 className="line-clamp-2 text-lg font-extrabold leading-tight text-white sm:text-2xl">{title}</h3>
          <p className="mt-1 flex items-center gap-1.5 truncate text-[13px] text-white/80 sm:mt-1.5 sm:text-sm">
            <MapPin className="h-4 w-4 shrink-0" /> {getEventPlace(event)}
            {event.time && <span className="text-white/50">·</span>}
            {event.time}
          </p>
        </div>
      </article>
    );
  }

  return (
    <article {...open} className={`group cursor-pointer ${className}`}>
      <div className="relative overflow-hidden rounded-2xl bg-ink-100 sm:rounded-3xl">
        <EventCover event={event} className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-105" />
        <DateBadge event={event} className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3" />
        <span className="absolute right-2.5 top-2.5 flex h-8 w-8 sm:right-3 sm:top-3 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-white/90 shadow-card backdrop-blur">
          <Heart className={`h-4 w-4 ${(liked ?? event?.likedByMe) ? "fill-coral text-coral" : "text-ink-700"}`} />
        </span>
        {showPrice && <span className="badge absolute bottom-2.5 left-2.5 bg-ink-950/80 sm:bottom-3 sm:left-3 text-white backdrop-blur">{priceLabelOf(event)}</span>}
      </div>
      <div className="mt-2 space-y-0.5 px-0.5 sm:mt-3 sm:space-y-1 sm:px-1">
        <h3 className="line-clamp-2 font-sans text-[15px] font-semibold leading-snug text-ink-950 sm:text-[17px]">{title}</h3>
        <p className="flex items-center gap-1 truncate text-[13px] text-ink-500 sm:text-sm">
          {formatEventWhen(event)}
          <span className="text-ink-300">·</span>
          {getEventPlace(event)}
        </p>
      </div>
    </article>
  );
};

export default EventTile;
