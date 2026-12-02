import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import Modal from "../../../components/ui/modal";
import { useUpgradeToOrganizer } from "../../../hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import OptionSelect from "@/components/forms/OptionSelect";

/** Passage du compte participant au rôle organisateur. */
const UpgradeToOrganizerModal = ({ onClose, user }) => {
  const [form, setForm] = useState({ sexe: user?.sexe || "", profession: user?.profession || "", phone: user?.phone || "" });
  const upgrade = useUpgradeToOrganizer();
  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    if (!form.sexe || !form.profession || !form.phone) return alert("Veuillez remplir tous les champs.");
    upgrade.mutate(form, { onSuccess: () => setTimeout(onClose, 1800) });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Devenir organisateur"
      footer={
        !upgrade.isSuccess && (
          <Button type="submit" form="upgrade-form" disabled={upgrade.isPending} size="lg" className="w-full">
            {upgrade.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Activer mon compte organisateur"}
          </Button>
        )
      }
    >
      {upgrade.isSuccess ? (
        <div className="flex flex-col items-center py-8 text-center">
          <CheckCircle2 className="h-14 w-14 text-emerald-500" />
          <p className="mt-3 text-lg font-semibold">C'est fait !</p>
          <p className="text-sm text-ink-500">Vous pouvez maintenant créer des événements et scanner les billets.</p>
        </div>
      ) : (
        <form id="upgrade-form" onSubmit={submit} className="space-y-4">
          <p className="text-sm text-ink-500">Complétez ces informations pour publier vos propres événements.</p>
          <div>
            <Label htmlFor="up-job">Métier</Label>
            <Input id="up-job" name="profession" value={form.profession} onChange={change} />
          </div>
          <div>
            <Label htmlFor="up-phone">Téléphone</Label>
            <Input id="up-phone" name="phone" type="tel" value={form.phone} onChange={change} />
          </div>
          <div>
            <Label htmlFor="up-sexe">Sexe</Label>
            <OptionSelect id="up-sexe" value={form.sexe} onChange={(sexe) => setForm((f) => ({ ...f, sexe }))} />
          </div>
          {upgrade.isError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{upgrade.error?.response?.data?.error || upgrade.error?.message}</p>}
        </form>
      )}
    </Modal>
  );
};

export default UpgradeToOrganizerModal;
