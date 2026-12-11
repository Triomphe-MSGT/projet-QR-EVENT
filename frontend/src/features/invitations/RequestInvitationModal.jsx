import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import Modal from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requestInvitation } from "@/services/eventService";
import { normalizeEmail, normalizePhone } from "./importGuests";
import { t } from "@/i18n";

/**
 * « Demander une invitation » (événement privé avec validation ou liste d'invités).
 * Aucun compte requis : nom + téléphone ou e-mail. L'organisateur accepte ou refuse.
 */
const RequestInvitationModal = ({ open, onClose, event, inviteKey, user }) => {
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (open) {
      setForm({ name: user?.nom || user?.name || "", phone: user?.phone || "", email: user?.email || "", message: "" });
      setError("");
      setResult(null);
    }
  }, [open, user]);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError(t("Indiquez votre nom."));
    if (!normalizePhone(form.phone) && !normalizeEmail(form.email)) return setError(t("Indiquez un numéro de téléphone ou un e-mail valide."));
    setSending(true);
    try {
      setResult(await requestInvitation(event.id || event._id, { ...form, k: inviteKey }));
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSending(false);
    }
    return undefined;
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={result ? t("Demande envoyée") : t("Demander une invitation")}
      size="sm"
      footer={
        result ? (
          <Button type="button" className="w-full" onClick={onClose}>{t("Fermer")}</Button>
        ) : (
          <Button type="submit" form="request-form" size="lg" className="w-full" disabled={sending}>
            {sending ? <Loader2 className="animate-spin" /> : t("Envoyer ma demande")}
          </Button>
        )
      }
    >
      {result ? (
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-600" />
          <p className="mt-3 text-sm text-ink-600">{result.message}</p>
        </div>
      ) : (
        <form id="request-form" onSubmit={submit} noValidate className="space-y-4">
          <p className="text-sm text-ink-500">
            « {event.name}{" "}{t("» est sur invitation. L'organisateur recevra votre demande ; s'il l'accepte, vous recevrez votre invitation par e-mail")}{form.phone ? t(" ou WhatsApp") : ""}.
          </p>
          <div>
            <Label htmlFor="r-name">{t("Nom complet")}</Label>
            <Input id="r-name" name="name" value={form.name} onChange={change} autoComplete="name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="r-phone">{t("Téléphone")}</Label>
              <Input id="r-phone" name="phone" type="tel" inputMode="tel" value={form.phone} onChange={change} placeholder={t("6XX XX XX XX")} autoComplete="tel" />
            </div>
            <div>
              <Label htmlFor="r-email">{t("E-mail")}</Label>
              <Input id="r-email" name="email" type="email" value={form.email} onChange={change} autoComplete="email" />
            </div>
          </div>
          <div>
            <Label htmlFor="r-msg">{t("Message (facultatif)")}</Label>
            <Textarea id="r-msg" name="message" rows={2} value={form.message} onChange={change} maxLength={500} placeholder={t("Ex. Je suis un collègue de Paul.")} />
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </form>
      )}
    </Modal>
  );
};

export default RequestInvitationModal;
