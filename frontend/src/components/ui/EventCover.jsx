import { useState } from "react";
import { getEventCover, getEventInitial } from "../../features/events/utils/eventFilters";
import { optimizedMediaUrl, resolveMediaUrl } from "../../utils/mediaUrl";

/**
 * Image d'un événement, avec un fond neutre et l'initiale si l'image manque.
 * Elle est chargée en version allégée ; si celle-ci échoue, on retombe sur l'image d'origine.
 */
const EventCover = ({ event, className = "", alt, small = false, width = 800 }) => {
  const [failed, setFailed] = useState(false);
  const [original, setOriginal] = useState(false);
  const cover = getEventCover(event);
  const light = optimizedMediaUrl(cover, width);
  const src = original ? resolveMediaUrl(cover) : light;
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-sunset ${className}`}>
        <span className={`font-display font-extrabold text-white/80 ${small ? "text-xl" : "text-4xl sm:text-5xl"}`}>{getEventInitial(event)}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt ?? ""}
      loading="lazy"
      decoding="async"
      onError={() => (!original && light !== resolveMediaUrl(cover) ? setOriginal(true) : setFailed(true))}
      className={`object-cover ${className}`}
    />
  );
};

export default EventCover;
