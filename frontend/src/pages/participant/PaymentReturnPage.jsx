import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Loader2, MessageCircle, XCircle } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import TicketVisual, { TicketActions } from "../../features/tickets/TicketVisual";
import { Button } from "@/components/ui/button";
import { cancelPaymentRequest, getPaymentStatus } from "../../services/paymentService";
import { formatPrice } from "../../features/events/utils/eventFormat";
import { t } from "@/i18n";

const POLL_EVERY_MS = 4000;
const POLL_FOR_MS = 3 * 60 * 1000; // au-delà, on laisse le webhook du fournisseur finir le travail
// Demande WhatsApp : l'organisateur peut mettre du temps à valider ; on vérifie moins souvent, plus longtemps
const WHATSAPP_POLL_EVERY_MS = 10000;
const WHATSAPP_POLL_FOR_MS = 60 * 60 * 1000;

/**
 * Page de retour après le guichet de paiement (Notch Pay).
 * Interroge le serveur (qui vérifie chez le fournisseur) jusqu'à ce que le paiement soit
 * accepté ou refusé, puis affiche le billet.
 */
const PaymentReturnPage = () => {
  const [params] = useSearchParams();
  // Notch Pay renvoie ?trxref=<notre référence> ; CinetPay (option) : ?tx=
  const tx = params.get("tx") || params.get("trxref") || params.get("transaction_id") || "";
  const queryClient = useQueryClient();
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const startedAt = useRef(Date.now());
  const latest = useRef(null);

  useEffect(() => {
    if (!tx) return undefined;
    let stop = false;
    let timer;

    const poll = async () => {
      try {
        const data = await getPaymentStatus(tx);
        if (stop) return;
        latest.current = data;
        setPayment(data);
        setError("");
        const done = data.ticketIssued || data.status === "REFUSED" || data.status === "CANCELLED";
        if (data.ticketIssued) {
          queryClient.invalidateQueries({ queryKey: ["userProfile"] });
          queryClient.invalidateQueries({ queryKey: ["userEvents"] });
          queryClient.invalidateQueries({ queryKey: ["event"] });
        }
        if (done) return;
      } catch (err) {
        if (stop) return;
        setError(err.response?.data?.error || t("Impossible de vérifier le paiement pour le moment."));
      }
      const manual = latest.current?.provider === "whatsapp";
      if (Date.now() - startedAt.current > (manual ? WHATSAPP_POLL_FOR_MS : POLL_FOR_MS)) {
        setTimedOut(true);
        return;
      }
      timer = setTimeout(poll, manual ? WHATSAPP_POLL_EVERY_MS : POLL_EVERY_MS);
    };

    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [tx, queryClient]);

  const status = payment?.status;
  const success = payment?.ticketIssued;
  const failed = status === "REFUSED" || status === "CANCELLED";
  const manual = payment?.provider === "whatsapp";
  const waiting = manual && status === "PENDING";

  const cancel = async () => {
    if (!window.confirm(t("Retirer votre demande de billet ? L'organisateur ne pourra plus la valider."))) return;
    setCancelling(true);
    try {
      const data = await cancelPaymentRequest(tx);
      setPayment((p) => ({ ...p, status: data.status }));
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    } finally {
      setCancelling(false);
    }
  };

  let icon = <Loader2 className="h-8 w-8 animate-spin text-coral" />;
  let title = t("Vérification du paiement…");
  let text = t("Si l'opérateur vous demande de confirmer sur votre téléphone (code Orange Money ou MTN MoMo), faites-le maintenant.");
  if (!tx) {
    icon = <XCircle className="h-8 w-8 text-red-600" />;
    title = t("Référence de paiement manquante");
    text = t("Retrouvez vos billets dans l'onglet « Billets ».");
  } else if (success) {
    icon = <CheckCircle2 className="h-8 w-8 text-emerald-600" />;
    title = manual ? t("Billet validé par l'organisateur") : t("Paiement confirmé");
    text = payment.qrCode
      ? t("Votre billet est prêt. Présentez ce QR code à l'entrée ; il reste disponible dans l'onglet « Billets ».")
      : t("Vous êtes inscrit. Le bouton « Rejoindre » apparaîtra sur la page de l'événement et dans « Billets » 15 minutes avant le début.");
  } else if (manual && status === "REFUSED") {
    icon = <XCircle className="h-8 w-8 text-red-600" />;
    title = t("Demande non validée");
    text = payment.decisionNote
      ? t("L'organisateur n'a pas validé votre demande. Motif : {0}", payment.decisionNote)
      : t("L'organisateur n'a pas validé votre demande. Contactez-le si vous pensez qu'il s'agit d'une erreur.");
  } else if (manual && status === "CANCELLED") {
    icon = <XCircle className="h-8 w-8 text-ink-500" />;
    title = t("Demande retirée");
    text = t("Vous avez retiré cette demande. Vous pouvez en faire une nouvelle depuis la page de l'événement.");
  } else if (waiting) {
    icon = <Clock className="h-8 w-8 text-amber-600" />;
    title = t("Demande envoyée");
    text = t("Écrivez maintenant à {0} sur WhatsApp pour convenir du paiement. Dès qu'il valide, votre billet QR apparaît ici, dans « Billets » et par e-mail.", payment.organizerName || "l'organisateur");
  } else if (failed) {
    icon = <XCircle className="h-8 w-8 text-red-600" />;
    title = t("Paiement non abouti");
    text = t("Aucun montant n'a été validé pour ce billet. Vous pouvez réessayer depuis la page de l'événement.");
  } else if (status === "ACCEPTED") {
    title = t("Paiement reçu, billet en préparation…");
    text = t("Encore quelques secondes.");
  } else if (timedOut && !manual) {
    icon = <Clock className="h-8 w-8 text-ink-500" />;
    title = t("Paiement en attente");
    text = t("La confirmation de l'opérateur peut prendre quelques minutes. Votre billet apparaîtra automatiquement dans « Billets » dès qu'elle arrive.");
  }

  return (
    <MainLayout title={t("Paiement")}>
      <div className="mx-auto flex max-w-md flex-col items-center pt-10 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-ink-50">{icon}</div>
        <h1 className="mt-5 text-2xl font-extrabold">{title}</h1>
        {payment?.eventName && (
          <p className="mt-1 font-medium text-ink-700">
            {payment.eventName} · {formatPrice(payment.amount)}
          </p>
        )}
        <p className="mt-3 text-sm text-ink-500">{text}</p>
        {error && !success && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

        {waiting && (
          <div className="mt-6 w-full space-y-3">
            {payment.reference && (
              <p className="rounded-2xl bg-ink-50 p-3 text-sm text-ink-700">
                {t("Votre référence :")}{" "}<strong className="font-mono text-base tracking-wider">{payment.reference}</strong>
                <span className="block text-xs text-ink-500">{t("Elle est déjà dans le message WhatsApp ; citez-la si vous payez autrement.")}</span>
              </p>
            )}
            {payment.whatsappUrl ? (
              <Button asChild size="lg" className="w-full bg-[#25D366] text-white hover:bg-[#1ebe5b]">
                <a href={payment.whatsappUrl} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-5 w-5" />{" "}{t("Écrire à l'organisateur sur WhatsApp")}
                </a>
              </Button>
            ) : (
              <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
                {t("L'organisateur n'a pas indiqué de numéro WhatsApp. Il a été prévenu de votre demande et vous contactera.")}
              </p>
            )}
            <p className="text-xs text-ink-400">{t("Cette page se met à jour toute seule. Vous pouvez la fermer : vous serez prévenu dès la validation.")}</p>
          </div>
        )}

        {success && payment.qrCode && (
          <div className="mt-6 flex w-full flex-col items-center">
            <TicketVisual event={payment.event || { name: payment.eventName }} qrImage={payment.qrCode} label={t("Billet payé")} />
            <TicketActions ticket={{ event: payment.event || { name: payment.eventName }, qrImage: payment.qrCode, label: t("Billet payé") }} shareLabel={t("Partager")} />
          </div>
        )}

        <div className="mt-8 flex w-full flex-col gap-3">
          {success && <Button asChild size="lg"><Link to={payment.qrCode ? "/my-qrcodes" : `/events/${payment.eventId}`}>{payment.qrCode ? t("Voir mes billets") : t("Aller à l'événement")}</Link></Button>}
          {failed && payment?.eventId && <Button asChild size="lg"><Link to={`/events/${payment.eventId}`}>{manual ? t("Revenir à l'événement") : t("Réessayer")}</Link></Button>}
          {!success && !failed && (
            <Button asChild variant="outline"><Link to="/my-qrcodes">{t("Aller à mes billets")}</Link></Button>
          )}
          {waiting && (
            <Button type="button" variant="ghost" onClick={cancel} disabled={cancelling} className="text-ink-500">
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{" "}{t("Retirer ma demande")}
            </Button>
          )}
        </div>
        {tx && !manual && <p className="mt-6 text-xs text-ink-400">{t("Référence :")}{" "}{tx}</p>}
      </div>
    </MainLayout>
  );
};

export default PaymentReturnPage;
