import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, MailCheck } from "lucide-react";
import AuthShell from "../../features/auth/components/AuthShell";
import authService from "../../services/authService";
import { login } from "../../slices/authSlice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n";

const CODE_LENGTH = 6;

/** Compte à rebours (secondes) avant de pouvoir renvoyer un code. */
const useCountdown = (initial) => {
  const [seconds, setSeconds] = useState(initial);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  return [seconds, setSeconds];
};

/**
 * Saisie du code à 6 chiffres reçu par e-mail (après l'inscription,
 * ou à la connexion d'un compte pas encore vérifié).
 * Arrivée attendue : navigate("/verify-email", { state: { email, retryIn, returnTo } }).
 */
const VerifyEmailPage = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const inputRef = useRef(null);

  const email = state?.email;
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useCountdown(state?.retryIn ?? 60);

  useEffect(() => inputRef.current?.focus(), []);

  if (!email) return <Navigate to="/login" replace />;

  const submit = async (value = code) => {
    if (value.length !== CODE_LENGTH || submitting) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const session = await authService.verifyEmail(email, value);
      dispatch(login(session));
      await queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      // Fin de l'inscription : choix des centres d'intérêt (jamais demandé à une simple connexion)
      navigate("/centres-interet", { replace: true, state: { next: state?.returnTo || "/home" } });
    } catch (err) {
      setError(err.message);
      setCode("");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const onChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setError("");
    // Envoi automatique dès le 6e chiffre (saisie ou collage depuis l'e-mail)
    if (digits.length === CODE_LENGTH) submit(digits);
  };

  const resend = async () => {
    setError("");
    setResending(true);
    try {
      const { retryIn } = await authService.resendCode(email);
      setWait(retryIn);
      setNotice(t("Un nouveau code vous a été envoyé."));
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title={t("Vérifiez votre e-mail")}
      subtitle={
        <>
          {t("Saisissez le code à 6 chiffres envoyé à")}{" "}<span className="font-semibold text-ink-900">{email}</span>.
        </>
      }
      footer={<Link to="/login" className="font-semibold text-coral hover:underline">{t("Utiliser une autre adresse")}</Link>}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-5"
        noValidate
      >
        <div>
          <Label htmlFor="verification-code" className="sr-only">{t("Code de vérification")}</Label>
          <input
            ref={inputRef}
            id="verification-code"
            name="code"
            value={code}
            onChange={onChange}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={CODE_LENGTH}
            placeholder="••••••"
            aria-invalid={Boolean(error)}
            aria-describedby="verification-help"
            disabled={submitting}
            className="block w-full rounded-2xl border border-ink-200 bg-surface px-4 py-4 text-center font-display text-3xl font-bold tracking-[0.5em] text-ink-950 placeholder:text-ink-300 focus:border-coral focus:outline-none focus:ring-4 focus:ring-coral/15 disabled:opacity-60"
          />
          <p id="verification-help" className="mt-2 text-xs text-ink-500">
            {t("Le code expire au bout de 10 minutes. Pensez à regarder dans les courriers indésirables.")}
          </p>
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && !error && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <MailCheck className="h-4 w-4 shrink-0" /> {notice}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={code.length !== CODE_LENGTH || submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("Vérifier")}
        </Button>

        <p className="text-center text-sm text-ink-500">
          {t("Vous n'avez rien reçu ?")}{" "}
          {wait > 0 ? (
            <span>{t("Nouveau code dans")}{" "}{wait} s</span>
          ) : (
            <button type="button" onClick={resend} disabled={resending} className="font-semibold text-coral hover:underline disabled:opacity-60">
              {t("Renvoyer le code")}
            </button>
          )}
        </p>
      </form>
    </AuthShell>
  );
};

export default VerifyEmailPage;
