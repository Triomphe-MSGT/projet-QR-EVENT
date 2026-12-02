import { useState } from "react";
import { getEventCover, getEventInitial } from "../../features/events/utils/eventFilters";
import { resolveMediaUrl } from "../../utils/mediaUrl";

/** Image d'un événement, avec un fond neutre et l'initiale si l'image manque. */
const EventCover = ({ event, className = "", alt }) => {
  const [failed, setFailed] = useState(false);
  const src = resolveMediaUrl(getEventCover(event));
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-sunset ${className}`}>
        <span className="font-display text-5xl font-extrabold text-white/70">{getEventInitial(event)}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt ?? ""}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export default EventCover;
