import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Loader2, MailCheck } from "lucide-react";
import { forgotPassword } from "../../services/authService";
import AuthShell from "../../features/auth/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const mutation = useMutation({ mutationFn: forgotPassword });
  const back = <Link to="/login" className="font-medium text-ink-700 hover:underline">{t("Retour à la connexion")}</Link>;

  if (mutation.isSuccess) {
    return (
      <AuthShell title={t("Vérifiez vos emails")} footer={back}>
        <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <MailCheck className="h-5 w-5 shrink-0" />
          <p>{t("Si un compte existe pour")}{" "}<strong>{email}</strong>{t(", vous allez recevoir un lien pour choisir un nouveau mot de passe.")}</p>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t("Mot de passe oublié")} subtitle={t("Indiquez votre email, nous vous envoyons un lien de réinitialisation.")} footer={back}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate(email);
        }}
        className="space-y-4"
      >
        <div>
          <Label htmlFor="fp-email">{t("Email")}</Label>
          <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        {mutation.isError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutation.error?.response?.data?.message || t("Une erreur est survenue.")}</p>}
        <Button type="submit" disabled={mutation.isPending} size="lg" className="w-full">
          {mutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Envoyer le lien")}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ForgotPasswordPage;
