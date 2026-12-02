import { getEventId } from "../../events/utils/eventFormat";

const DELETE_WINDOW_HOURS = 24;

/** Un organisateur peut supprimer un événement dans les 24 h qui suivent sa création ; un administrateur, toujours. */
export const canDelete = (event, isAdmin, now = Date.now()) => {
  if (isAdmin) return true;
  const created = event.createdAt
    ? new Date(event.createdAt).getTime()
    : parseInt(String(getEventId(event)).substring(0, 8), 16) * 1000;
  return (now - created) / 36e5 <= DELETE_WINDOW_HOURS;
};
