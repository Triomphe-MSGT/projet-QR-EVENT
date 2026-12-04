import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../../components/ui/modal";
import { validateParticipation } from "../utils/participation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import OptionSelect from "@/components/forms/OptionSelect";

const EMPTY = { fullName: "", profession: "", email: "", gender: "", phone: "", notify: true };

const Field = ({ id, label, error, children }) => (
  <div>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

/** Formulaire d'inscription à un événement, prérempli avec le profil. */
/**
 * priceLabel : renseigné pour un événement payant (« 5 000 F ») ; le bouton mène alors au paiement.
 * paymentMode : "whatsapp" (demande validée par l'organisateur) ou "online" (guichet Notch Pay).
 */
const ParticipationFormModal = ({ isOpen, onClose, onSubmit, eventName, isSubmitting, user, priceLabel, paymentMode = "online" }) => {
  const viaWhatsapp = Boolean(priceLabel) && paymentMode === "whatsapp";
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen && user) {
      setForm({ fullName: user.nom || user.name || "", profession: user.profession || "", email: user.email || "", gender: user.sexe || "", phone: user.phone || "", notify: true });
      setErrors({});
    }
  }, [isOpen, user]);

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
    setErrors((er) => ({ ...er, [name]: null }));
  };
  const submit = (e) => {
    e.preventDefault();
    const found = validateParticipation(form);
    // Sur WhatsApp, l'organisateur doit pouvoir joindre l'acheteur
    if (viaWhatsapp && String(form.phone || "").replace(/\D/g, "").length < 8) found.phone = "Indiquez votre numéro WhatsApp.";
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(form);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={priceLabel ? "Réserver mon billet" : "Confirmer l'inscription"}
      footer={
        <Button type="submit" form="participation-form" disabled={isSubmitting} size="lg" className="w-full">
          {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : viaWhatsapp ? "Envoyer ma demande" : priceLabel ? `Payer ${priceLabel}` : "Obtenir mon billet"}
        </Button>
      }
    >
      <p className="mb-5 text-sm text-ink-500">
        Votre billet QR pour <span className="font-medium text-ink-900">{eventName}</span> sera disponible dans « Billets »
        {viaWhatsapp ? " dès que l'organisateur aura validé votre paiement." : priceLabel ? " dès que le paiement est confirmé." : "."}
      </p>
      {viaWhatsapp && (
        <ol className="mb-5 space-y-1.5 rounded-xl bg-emerald-50 p-3 text-sm text-ink-700">
          <li><strong>1.</strong> Vous envoyez votre demande ({priceLabel}).</li>
          <li><strong>2.</strong> Vous écrivez à l'organisateur sur <strong>WhatsApp</strong> (message déjà prêt) et vous convenez du paiement : MoMo, Orange Money…</li>
          <li><strong>3.</strong> Il valide : votre billet QR arrive dans « Billets » et par e-mail.</li>
        </ol>
      )}
      {priceLabel && !viaWhatsapp && (
        <p className="mb-5 rounded-xl bg-orange-50 p-3 text-sm text-ink-700">
          Paiement sécurisé par Notch Pay : <strong>MTN Mobile Money</strong>, <strong>Orange Money</strong> ou carte bancaire.
          Vous serez redirigé vers le guichet de paiement, puis ramené ici.
        </p>
      )}
      <form id="participation-form" onSubmit={submit} noValidate className="space-y-4">
        <Field id="p-name" label="Nom complet" error={errors.fullName}>
          <Input id="p-name" name="fullName" value={form.fullName} onChange={change} autoComplete="name" />
        </Field>
        <Field id="p-email" label="Email" error={errors.email}>
          <Input id="p-email" name="email" type="email" value={form.email} onChange={change} autoComplete="email" />
        </Field>
        {priceLabel && (
          <Field id="p-phone" label={viaWhatsapp ? "Votre numéro WhatsApp" : "Téléphone (facultatif, pour Mobile Money)"} error={errors.phone}>
            <Input id="p-phone" name="phone" type="tel" inputMode="tel" placeholder="6XX XX XX XX" value={form.phone} onChange={change} autoComplete="tel" />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field id="p-job" label="Métier" error={errors.profession}>
            <Input id="p-job" name="profession" value={form.profession} onChange={change} />
          </Field>
          <Field id="p-gender" label="Sexe" error={errors.gender}>
            <OptionSelect id="p-gender" value={form.gender} invalid={!!errors.gender} onChange={(gender) => change({ target: { name: "gender", value: gender } })} />
          </Field>
        </div>
        <label className="flex items-center gap-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-700">
          <input type="checkbox" name="notify" checked={form.notify} onChange={change} className="h-4 w-4 accent-coral" />
          Me prévenir avant le début de l'événement
        </label>
      </form>
    </Modal>
  );
};

export default ParticipationFormModal;
