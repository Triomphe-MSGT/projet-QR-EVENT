import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { resetPassword } from "../../services/authService";
import AuthShell from "../../features/auth/components/AuthShell";
import { isStrongPassword, PASSWORD_HINT } from "../../features/auth/password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n";

const ResetPasswordPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => resetPassword(token, password),
    onSuccess: () => setTimeout(() => navigate("/login"), 2500),
    onError: (err) => setError(err.response?.data?.message || t("Lien invalide ou expiré.")),
  });

  const submit = (e) => {
    e.preventDefault();
    if (password !== confirm) return setError(t("Les mots de passe ne correspondent pas."));
    if (!isStrongPassword(password)) return setError(PASSWORD_HINT);
    setError("");
    return mutation.mutate();
  };

  if (mutation.isSuccess) {
    return (
      <AuthShell title={t("Mot de passe modifié")}>
        <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0" />{" "}{t("Vous allez être redirigé vers la connexion…")}
        </div>
      </AuthShell>
    );
  }
  const type = visible ? "text" : "password";
  return (
    <AuthShell title={t("Nouveau mot de passe")} footer={<Link to="/login" className="font-medium text-ink-700 hover:underline">{t("Retour à la connexion")}</Link>}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="rp-new">{t("Nouveau mot de passe")}</Label>
          <div className="relative">
            <Input id="rp-new" type={type} className="pr-11" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            <button type="button" aria-label={visible ? t("Masquer") : t("Afficher")} onClick={() => setVisible((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-400">
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div>
          <Label htmlFor="rp-confirm">{t("Confirmer")}</Label>
          <Input id="rp-confirm" type={type} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
        </div>
        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Button type="submit" disabled={mutation.isPending} size="lg" className="w-full">
          {mutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Enregistrer")}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ResetPasswordPage;
