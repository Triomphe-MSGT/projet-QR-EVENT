import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CalendarPlus, Check } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import EventCover from "../../components/ui/EventCover";
import { EmptyState, Loading } from "../../components/ui/States";
import QrScanner from "../../features/events/components/QrScanner";
import { useEvents, useMyOrganizedEvents } from "../../hooks/useEvents";
import { useUserProfile } from "../../hooks/useUserProfile";
import { formatEventWhen, getEventId, isEventPast } from "../../features/events/utils/eventFormat";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

/**
 * Contrôle d'accès : 1) choisir l'événement, 2) scanner les billets.
 * L'organisateur voit ses événements ; l'administrateur, tous les événements.
 */
const ScanQrPage = () => {
  const navigate = useNavigate();
  // Événement contrôlé : identifiant (le serveur vérifie que le billet est bien pour lui) et nom affiché
  const [selected, setSelected] = useState(null);
  const [scanning, setScanning] = useState(false);

  const { data: user, isLoading: loadingUser, isError: userError, error: userErr } = useUserProfile();
  const isAdmin = user?.role?.toLowerCase() === "administrateur";
  const mine = useMyOrganizedEvents({ enabled: !isAdmin && !!user });
  const all = useEvents({ enabled: isAdmin && !!user });
  const source = isAdmin ? all : mine;
  // Pas de scan pour un événement uniquement en ligne (pas de QR code)
  const events = (source.data || []).filter((e) => e.format !== "En ligne" && (!isEventPast(e) || isAdmin));
  const isLoading = loadingUser || source.isLoading;
  const isError = userError || source.isError;

  return (
    <MainLayout title={t("Scanner")}>
      <div className="mx-auto max-w-lg">
        {scanning ? (
          <>
            <Button type="button" onClick={() => setScanning(false)} variant="ghost" className="-ml-3 mb-2">
              <ArrowLeft className="h-4 w-4" />{" "}{t("Changer d'événement")}
            </Button>
            <p className="text-sm text-ink-500">{t("Contrôle des entrées")}</p>
            <h1 className="mb-5 truncate text-xl font-bold">{selected?.name}</h1>
            <QrScanner eventId={selected?.id} eventName={selected?.name} />
          </>
        ) : (
          <>
            <h1 className="page-title">{t("Scanner les billets")}</h1>
            <p className="mt-1 text-sm text-ink-500">{t("Choisissez l'événement, puis présentez les QR codes devant la caméra.")}</p>

            {isLoading ? (
              <Loading />
            ) : isError ? (
              <EmptyState icon={AlertTriangle} title={t("Chargement impossible")} text={(userErr || source.error)?.message} />
            ) : !isAdmin && (source.data || []).length === 0 ? (
              <EmptyState
                icon={CalendarPlus}
                title={t("Aucun événement à contrôler")}
                text={t("Créez d'abord un événement : vous pourrez ensuite scanner les billets de vos participants.")}
                action={<Button type="button" onClick={() => navigate("/createevent")}>{t("Créer un événement")}</Button>}
              />
            ) : (
              <>
                <ul role="radiogroup" aria-label={t("Événement")} className="mt-6 space-y-2">
                  {events.map((event) => {
                    const active = selected?.id === getEventId(event);
                    return (
                      <li key={getEventId(event)}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setSelected({ id: getEventId(event), name: event.name })}
                          className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-coral bg-orange-50/50 ring-1 ring-coral" : "border-ink-100 hover:border-ink-300"}`}
                        >
                          <EventCover event={event} className="h-12 w-12 shrink-0 rounded-xl" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{event.name}</span>
                            <span className="block text-xs text-ink-500">{formatEventWhen(event)} · {event.participants?.length || 0} inscrit{(event.participants?.length || 0) > 1 ? "s" : ""}</span>
                          </span>
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${active ? "border-coral bg-coral text-white" : "border-ink-300"}`}>
                            {active && <Check className="h-4 w-4" />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="stick-above-tabbar sticky mt-6">
                  <Button type="button" disabled={!selected} onClick={() => setScanning(true)} size="lg" className="w-full shadow-lift">
                    {t("Ouvrir la caméra")}
                  </Button>
                  <p className="mt-2 text-center text-xs text-ink-500">{t("L'accès à la caméra vous sera demandé.")}</p>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default ScanQrPage;
