import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { eventEnd, eventStart, isOnlineOnly } from "../events/utils/eventTime";
import { t } from "@/i18n";

const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/**
 * « Ajouter à mon agenda » : Google Agenda, ou fichier .ics (agenda du téléphone, Outlook).
 * Le lien de connexion n'y figure pas : on renvoie vers la page de l'événement (bouton Rejoindre).
 */
const AddToCalendar = ({ event, pageUrl, className = "" }) => {
  const start = eventStart(event);
  const end = eventEnd(event);
  if (!start || !end) return null;
  const place = isOnlineOnly(event) ? "En ligne" : [event.neighborhood, event.city, event.country].filter(Boolean).join(", ");
  const details = `${event.description ? `${event.description.slice(0, 300)}\n\n` : ""}Page de l'événement : ${pageUrl}`;

  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.name)}&dates=${stamp(start)}/${stamp(end)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(place)}`;

  const downloadIcs = () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//QR-Event//FR",
      "BEGIN:VEVENT",
      `UID:${event.id || event._id}@qrevent`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(event.name)}`,
      `DESCRIPTION:${esc(details)}`,
      `LOCATION:${esc(place)}`,
      `URL:${pageUrl}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(event.name)}`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${String(event.name).replace(/[^\w\- ]+/g, "").trim() || "evenement"}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <Button asChild variant="outline" size="sm">
        <a href={google} target="_blank" rel="noopener noreferrer"><CalendarPlus />{" "}{t("Google Agenda")}</a>
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={downloadIcs}>
        <CalendarPlus />{" "}{t("Agenda du téléphone")}
      </Button>
    </div>
  );
};

export default AddToCalendar;
