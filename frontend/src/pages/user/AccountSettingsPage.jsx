import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import MainLayout from "../../components/layout/MainLayout";
import { useChangePassword, useDeleteMyAccount } from "../../hooks/useUserProfile";
import { isStrongPassword } from "../../features/auth/password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";


const Notice = ({ type, children }) =>
  children ? <p className={`rounded-xl p-3 text-sm ${type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{children}</p> : null;

/** Paramètres du compte : mot de passe et suppression du compte. */
const AccountSettingsPage = () => {
  const navigate = useNavigate();
  const changePassword = useChangePassword();
  const deleteAccount = useDeleteMyAccount();
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [confirmText, setConfirmText] = useState("");

  const submitPassword = (e) => {
    e.preventDefault();
    setFeedback({ type: "", message: "" });
    if (!isStrongPassword(newPassword)) {
      setFeedback({ type: "error", message: "8 caractères minimum, avec une majuscule, un chiffre et un caractère spécial." });
      return;
    }
    changePassword.mutate(
      { oldPassword, newPassword },
      {
        onSuccess: () => {
          setFeedback({ type: "success", message: "Mot de passe mis à jour." });
          setOldPassword("");
          setNewPassword("");
        },
        onError: (err) => setFeedback({ type: "error", message: err.response?.data?.error || "La mise à jour a échoué." }),
      }
    );
  };

  const removeAccount = () => {
    if (confirmText !== "SUPPRIMER") return;
    deleteAccount.mutate(undefined, {
      onSuccess: () => navigate("/", { replace: true }),
      onError: (err) => alert(err.response?.data?.error || "La suppression a échoué."),
    });
  };

  return (
    <MainLayout>
      <div className="mx-auto max-w-xl">
        <Button type="button" onClick={() => navigate(-1)} variant="ghost" className="-ml-3 mb-2">
          <ArrowLeft className="h-4 w-4" /> Retour
        </Button>
        <h1 className="page-title">Paramètres</h1>

        <section className="card mt-6 p-5 sm:p-6">
          <h2 className="text-base font-semibold">Mot de passe</h2>
          <form onSubmit={submitPassword} className="mt-4 space-y-4">
            <div>
              <Label htmlFor="old-pw">Mot de passe actuel</Label>
              <Input id="old-pw" type={visible ? "text" : "password"} value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            <div>
              <Label htmlFor="new-pw">Nouveau mot de passe</Label>
              <div className="relative">
                <Input id="new-pw" type={visible ? "text" : "password"} className="pr-11" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
                <button type="button" aria-label={visible ? "Masquer" : "Afficher"} onClick={() => setVisible((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-ink-400">
                  {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-xs text-ink-500">8 caractères minimum, une majuscule, un chiffre et un caractère spécial.</p>
            </div>
            <Notice type={feedback.type}>{feedback.message}</Notice>
            <Button type="submit" disabled={changePassword.isPending}>
              {changePassword.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Mettre à jour"}
            </Button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl border border-red-200 p-5 sm:p-6">
          <h2 className="text-base font-semibold text-red-700">Supprimer le compte</h2>
          <p className="mt-1 text-sm text-ink-600">Votre profil, vos billets et vos événements seront définitivement effacés.</p>
          <label htmlFor="confirm-delete" className="label mt-4">Tapez <span className="font-mono font-semibold">SUPPRIMER</span> pour confirmer</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input id="confirm-delete" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
            <Button type="button" onClick={removeAccount} disabled={confirmText !== "SUPPRIMER" || deleteAccount.isPending} variant="destructive" className="shrink-0">
              {deleteAccount.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Supprimer"}
            </Button>
          </div>
        </section>
      </div>
    </MainLayout>
  );
};

export default AccountSettingsPage;
