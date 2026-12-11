import React, { useEffect, useState, useRef, useCallback } from "react";
import { Html5QrcodeScanner, Html5QrcodeScanType } from "html5-qrcode";
import { useValidateQrCode } from "../../../hooks/useEvents";
import { Loader2, CheckCircle, AlertTriangle, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/i18n";

/**
 * Scanner de billets. Le contenu brut du QR (chiffré) est envoyé tel quel au serveur,
 * seul capable de le lire et de vérifier qu'il vise l'événement contrôlé.
 */
const QrScanner = ({ eventId, eventName }) => {
  const scannerRef = useRef(null);
  const { mutate: validateQrCode } = useValidateQrCode();

  const [feedback, setFeedback] = useState({
    status: "idle",
    message: t("Initialisation du scanner..."),
  });

  const feedbackRef = useRef(feedback);
  feedbackRef.current = feedback;

  // Function to start the scanner
  const startScanner = useCallback(() => {
    if (scannerRef.current) return; // Prevent double initialization

    const scannerElementId = "qr-reader-element";
    const config = {
      fps: 10,
      qrbox: { width: 250, height: 250 },
      rememberLastUsedCamera: true,
      supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
    };

    const onScanSuccess = (decodedText) => {
      // Prevent multiple validations
      if (
        ["validating", "success", "error"].includes(feedbackRef.current.status)
      )
        return;

      // Pause scan during validation
      scannerRef.current?.pause(true);
      setFeedback({ status: "validating", message: t("Validation du ticket...") });

      const qrCode = decodedText?.trim();
      if (!qrCode) {
        setFeedback({
          status: "error",
          message: t("QR code invalide ou vide."),
        });
        return;
      }

      // Backend validation
      validateQrCode(
        { qrCode, eventId, eventName },
        {
          onSuccess: (res) => {
            setFeedback({
              status: "success",
              message: res.participant?.nom || t("Participant"),
            });
            // Do not restart scan automatically
          },
          onError: (err) => {
            setFeedback({
              status: "error",
              message: err.response?.data?.error || err.message || t("Erreur inconnue"),
            });
            // Do not restart scan automatically
          },
        }
      );
    };

    const onScanFailure = (error) => {
      if (!error.includes("NotFoundException")) {
        console.warn("Erreur du scanner:", error);
      }
    };

    // Initialize scanner with a slight delay
    const html5QrcodeScanner = new Html5QrcodeScanner(scannerElementId, config);
    setTimeout(() => {
      html5QrcodeScanner.render(onScanSuccess, onScanFailure);
      scannerRef.current = html5QrcodeScanner;
      setFeedback({
        status: "scanning",
        message: t("Scanner un QR code pour valider le ticket..."),
      });
    }, 500);
  }, [eventId, eventName, validateQrCode]);

  // Function to stop the scanner
  const stopScanner = useCallback(() => {
    if (scannerRef.current) {
      scannerRef.current
        .clear()
        .catch((err) => console.error("Erreur arrêt scanner:", err))
        .finally(() => {
          scannerRef.current = null;
        });
    }
  }, []);

  // Initial scanner launch
  useEffect(() => {
    startScanner();
    return () => stopScanner();
  }, [startScanner, stopScanner]);

  // Manually restart after validation
  const handleNextScan = () => {
    stopScanner();
    setFeedback({
      status: "idle",
      message: t("Préparation du scanner..."),
    });
    setTimeout(() => {
      startScanner();
    }, 1000);
  };

  const validateManually = (e) => {
    e.preventDefault();
    const qrCode = new FormData(e.currentTarget).get("code")?.toString().trim();
    if (!qrCode) return;
    scannerRef.current?.pause(true);
    setFeedback({ status: "validating", message: t("Validation du billet…") });
    validateQrCode(
      { qrCode, eventId, eventName },
      {
        onSuccess: (res) => setFeedback({ status: "success", message: res.participant?.nom || t("Participant") }),
        onError: (err) => setFeedback({ status: "error", message: err.response?.data?.error || err.message || t("Billet refusé") }),
      }
    );
  };

  const done = feedback.status === "success" || feedback.status === "error";
  const ok = feedback.status === "success";

  return (
    <div className="w-full space-y-4">
      <div className="relative overflow-hidden rounded-3xl bg-night">
        <div id="qr-reader-element" className="aspect-square w-full [&_button]:!rounded-lg [&_button]:!bg-white [&_button]:!px-3 [&_button]:!py-1.5 [&_button]:!text-sm [&_select]:!rounded-lg [&_span]:!text-white/80" />
        {feedback.status === "scanning" && (
          <span className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />{" "}{t("Caméra active")}
          </span>
        )}
        {(done || feedback.status === "validating") && (
          <div className={`absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white ${feedback.status === "validating" ? "bg-night/80" : ok ? "bg-emerald-600" : "bg-red-600"}`}>
            {feedback.status === "validating" ? (
              <Loader2 className="h-10 w-10 animate-spin" />
            ) : ok ? (
              <CheckCircle className="h-16 w-16" />
            ) : (
              <AlertTriangle className="h-16 w-16" />
            )}
            <p className="mt-4 text-2xl font-bold text-white">{feedback.status === "validating" ? t("Vérification…") : ok ? t("Entrée validée") : t("Billet refusé")}</p>
            {done && <p className="mt-1 text-white/90">{feedback.message}</p>}
          </div>
        )}
      </div>

      {done ? (
        <Button type="button" onClick={handleNextScan} size="lg" className="w-full">
          <ScanLine className="h-5 w-5" />{" "}{t("Scanner le billet suivant")}
        </Button>
      ) : (
        <p className="text-center text-sm text-ink-500">{feedback.message}</p>
      )}

      <form onSubmit={validateManually} className="flex gap-2">
        <Input name="code" aria-label={t("Contenu du QR code")} placeholder={t("Ou coller le contenu du QR code")} autoComplete="off" />
        <Button type="submit" variant="secondary" className="shrink-0">{t("Valider")}</Button>
      </form>
    </div>
  );
};

export default QrScanner;
