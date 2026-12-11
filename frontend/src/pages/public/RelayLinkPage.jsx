import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BellOff, Bell, CheckCircle2, Loader2, Megaphone, Trash2 } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { actOnRelayLink, getRelayLink } from "@/services/relayService";
import { t, LOCALE } from "@/i18n";

/**
 * Page ouverte par l'organisateur d'un événement relayé, depuis l'e-mail reçu :
 * arrêter les e-mails, les réactiver, ou retirer l'événement de QR-Event. Sans compte.
 */
const RelayLinkPage = () => {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    getRelayLink(token)
      .then(setInfo)
      .catch((err) => setError(err.response?.data?.error || t("Lien invalide.")));
  }, [token]);

  const act = async (action) => {
    if (action === "remove" && !window.confirm(t("Retirer définitivement cet événement de QR-Event ?"))) return;
    setBusy(action);
    try {
      setInfo(await actOnRelayLink(token, action));
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setBusy("");
    }
  };

  const date = info?.startDate
    ? new Date(info.startDate).toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";

  return (
    <MainLayout title={t("Votre événement sur QR-Event")}>
      <div className="mx-auto max-w-xl py-6">
        <h1 className="page-title flex items-center gap-2"><Megaphone className="h-7 w-7 text-coral" />{" "}{t("Votre événement sur QR-Event")}</h1>
        {error ? (
          <p className="mt-6 rounded-2xl bg-red-50 p-4 text-red-800">{error}</p>
        ) : !info ? (
          <p className="mt-6 flex items-center gap-2 text-ink-500"><Loader2 className="h-4 w-4 animate-spin" />{" "}{t("Chargement…")}</p>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="card p-5">
              <p className="font-display text-xl font-bold">{info.name}</p>
              <p className="mt-1 text-sm capitalize text-ink-500">{date}{info.city ? ` · ${info.city}` : ""}</p>
              <p className="mt-3 text-sm text-ink-700">
                {t("QR-Event a relayé cet événement à partir des informations que vous avez publiées en ligne.")}
                {info.interestCount > 0 && <> <strong>{info.interestCount} personne{info.interestCount > 1 ? "s" : ""}</strong> {info.interestCount > 1 ? "ont" : "a"}{" "}{t("cliqué « Je suis intéressé » et")}{" "}{info.interestCount > 1 ? t("ont été envoyées") : t("a été envoyée")}{" "}{t("vers votre annonce.")}</>}
              </p>
            </div>

            {info.removed ? (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900"><CheckCircle2 className="h-5 w-5" />{" "}{t("L'événement a été retiré de QR-Event. Vous ne recevrez plus d'e-mails à son sujet.")}</p>
            ) : (
              <div className="space-y-3">
                {info.emailsStopped ? (
                  <>
                    <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-emerald-900"><CheckCircle2 className="h-5 w-5" />{" "}{t("Vous ne recevez plus d'e-mails pour cet événement.")}</p>
                    <Button variant="outline" className="w-full" onClick={() => act("resume")} disabled={Boolean(busy)}>
                      {busy === "resume" ? <Loader2 className="animate-spin" /> : <Bell />}{" "}{t("Recevoir à nouveau les e-mails")}
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" className="w-full" onClick={() => act("stop")} disabled={Boolean(busy)}>
                    {busy === "stop" ? <Loader2 className="animate-spin" /> : <BellOff />}{" "}{t("Ne plus recevoir d'e-mails")}
                  </Button>
                )}
                <Button variant="ghost" className="w-full text-red-700" onClick={() => act("remove")} disabled={Boolean(busy)}>
                  {busy === "remove" ? <Loader2 className="animate-spin" /> : <Trash2 />}{" "}{t("Retirer l'événement de QR-Event")}
                </Button>
              </div>
            )}

            <div className="rounded-2xl bg-ink-50 p-5">
              <p className="font-semibold">{t("Gérez vous-même votre billetterie, gratuitement")}</p>
              <p className="mt-1 text-sm text-ink-600">{t("Billets QR, paiement par WhatsApp ou Mobile Money, liste des inscrits et scan à l'entrée.")}</p>
              <Button asChild className="mt-3"><Link to="/register">{t("Créer mon compte organisateur")}</Link></Button>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
};

export default RelayLinkPage;
