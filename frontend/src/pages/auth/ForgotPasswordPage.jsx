import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Loader2, MailCheck } from "lucide-react";
import { forgotPassword } from "../../services/authService";
import AuthShell from "../../features/auth/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const mutation = useMutation({ mutationFn: forgotPassword });
  const back = <Link to="/login" className="font-medium text-ink-700 hover:underline">Retour à la connexion</Link>;

  if (mutation.isSuccess) {
    return (
      <AuthShell title="Vérifiez vos emails" footer={back}>
        <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <MailCheck className="h-5 w-5 shrink-0" />
          <p>Si un compte existe pour <strong>{email}</strong>, vous allez recevoir un lien pour choisir un nouveau mot de passe.</p>
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Mot de passe oublié" subtitle="Indiquez votre email, nous vous envoyons un lien de réinitialisation." footer={back}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate(email);
        }}
        className="space-y-4"
      >
        <div>
          <Label htmlFor="fp-email">Email</Label>
          <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
        {mutation.isError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{mutation.error?.response?.data?.message || "Une erreur est survenue."}</p>}
        <Button type="submit" disabled={mutation.isPending} size="lg" className="w-full">
          {mutation.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Envoyer le lien"}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ForgotPasswordPage;
