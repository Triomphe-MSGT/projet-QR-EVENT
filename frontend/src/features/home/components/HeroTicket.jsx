import { CircleCheck, QrCode } from "lucide-react";
import EventCover from "../../../components/ui/EventCover";
import { LogoMark } from "../../../components/ui/Logo";
import { getEventTitle } from "../../events/utils/eventFilters";
import { formatEventWhen } from "../../events/utils/eventFormat";
import { t } from "@/i18n";

/** Illustration de l'en-tête (ordinateur) : un billet incliné qui montre le produit. */
const HeroTicket = ({ event }) => {
  if (!event) return null;
  return (
    <div className="relative mx-auto hidden w-[300px] lg:block" aria-hidden="true">
      <div className="absolute -inset-10 rounded-full bg-sunset opacity-25 blur-3xl" />
      <div className="relative rotate-[5deg] overflow-hidden rounded-[2rem] bg-surface shadow-float transition duration-500 hover:rotate-0">
        <EventCover event={event} className="h-44 w-full" />
        <div className="space-y-1 p-5">
          <p className="text-xs font-semibold text-coral">{formatEventWhen(event)}</p>
          <p className="font-display text-xl font-extrabold leading-tight text-ink-950">{getEventTitle(event)}</p>
          <p className="text-sm text-ink-500">{event.city}</p>
        </div>
        <div className="relative flex items-center">
          <span className="-ml-3 h-6 w-6 rounded-full bg-page" />
          <span className="flex-1 border-t-2 border-dashed border-ink-100" />
          <span className="-mr-3 h-6 w-6 rounded-full bg-page" />
        </div>
        <div className="flex items-center justify-between p-5">
          <div>
            <p className="text-xs text-ink-500">{t("Billet")}</p>
            <p className="font-semibold">{t("Entrée · 1 personne")}</p>
          </div>
          <QrCode className="h-14 w-14 text-ink-950" strokeWidth={1.5} />
        </div>
      </div>
      <div className="absolute -bottom-6 -left-10 flex -rotate-6 items-center gap-2 rounded-2xl bg-surface px-3 py-2 shadow-float">
        <LogoMark size={28} />
        <span className="flex items-center gap-1 text-sm font-semibold">{t("Entrée validée")}{" "}<CircleCheck className="h-4 w-4 text-emerald-600" /></span>
      </div>
    </div>
  );
};

export default HeroTicket;
