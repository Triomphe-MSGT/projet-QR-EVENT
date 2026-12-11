import { useEffect, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import Modal from "../../../components/ui/modal";
import Avatar from "../../../components/ui/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import OptionSelect from "@/components/forms/OptionSelect";
import { t } from "@/i18n";

const fromUser = (u) => ({ nom: u.nom || "", email: u.email || "", profession: u.profession || "", phone: u.phone || "", sexe: u.sexe || "Autre" });

/** Modification du profil et de la photo. */
const ProfileEditModal = ({ user, onClose, onUpdate, onUploadPhoto, isUpdating, updateError, isUpdateSuccess }) => {
  const [form, setForm] = useState(fromUser(user));
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    setForm(fromUser(user));
    setFile(null);
    setPreview(null);
  }, [user]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const pick = (e) => {
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    setFile(chosen);
    setPreview(URL.createObjectURL(chosen));
  };
  const submit = (e) => {
    e.preventDefault();
    onUpdate(form);
    if (file) onUploadPhoto(file);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t("Modifier le profil")}
      footer={
        <Button type="submit" form="profile-form" disabled={isUpdating} size="lg" className="w-full">
          {isUpdating ? <Loader2 className="h-5 w-5 animate-spin" /> : t("Enregistrer")}
        </Button>
      }
    >
      <form id="profile-form" onSubmit={submit} className="space-y-4">
        <label className="mx-auto flex w-fit cursor-pointer flex-col items-center gap-2">
          <span className="relative">
            {preview ? <img src={preview} alt="" className="h-24 w-24 rounded-full object-cover" /> : <Avatar user={user} size={96} />}
            <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-night text-white">
              <Camera className="h-4 w-4" />
            </span>
          </span>
          <span className="text-sm font-medium text-coral">{t("Changer la photo")}</span>
          <input type="file" accept="image/*" onChange={pick} className="sr-only" />
        </label>

        <div>
          <Label htmlFor="pf-nom">{t("Nom complet")}</Label>
          <Input id="pf-nom" name="nom" value={form.nom} onChange={change} autoComplete="name" />
        </div>
        <div>
          <Label htmlFor="pf-email">{t("Email")}</Label>
          <Input id="pf-email" name="email" type="email" value={form.email} readOnly disabled autoComplete="email" aria-describedby="pf-email-hint" />
          <p id="pf-email-hint" className="mt-1 text-xs text-ink-500">{t("Pour changer d'adresse e-mail, contactez le support.")}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="pf-job">{t("Métier")}</Label>
            <Input id="pf-job" name="profession" value={form.profession} onChange={change} />
          </div>
          <div>
            <Label htmlFor="pf-phone">{t("Téléphone")}</Label>
            <Input id="pf-phone" name="phone" type="tel" value={form.phone} onChange={change} autoComplete="tel" />
          </div>
        </div>
        <div>
          <Label htmlFor="pf-sexe">{t("Sexe")}</Label>
          <OptionSelect id="pf-sexe" value={form.sexe} onChange={(sexe) => setForm((f) => ({ ...f, sexe }))} />
        </div>
        {isUpdateSuccess && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{t("Profil mis à jour.")}</p>}
        {updateError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{updateError.response?.data?.error || updateError.message}</p>}
      </form>
    </Modal>
  );
};

export default ProfileEditModal;
