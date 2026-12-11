import { useState } from "react";
import { useSelector } from "react-redux";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CircleCheck, Loader2, Mail, MessageCircle, Send } from "lucide-react";
import api from "@/slices/axiosInstance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SITE, filled, whatsappLink } from "../../config/site";

// Mêmes clés que le serveur (routes/contact.js)
const SUBJECTS = {
  autre: "Une question",
  billet: "Un billet",
  evenement: "Un événement",
  compte: "Mon compte",
  organisateur: "Devenir organisateur",
  donnees: "Mes données personnelles",
};

/** « Nous contacter » : formulaire envoyé à l'équipe, plus WhatsApp et e-mail quand ils sont renseignés. */
const ContactContent = () => {
  const user = useSelector((state) => state.auth.user);
  const [form, setForm] = useState({ name: user?.nom || "", email: user?.email || "", subject: "autre", message: "", website: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const send = useMutation({ mutationFn: () => api.post("/contact", form) });
  const wa = whatsappLink("Bonjour, j'ai une question sur QR-Event.");
  const email = filled(SITE.email);

  if (send.isSuccess) {
    return (
      <div role="status" className="mt-8 flex flex-col items-center rounded-3xl bg-ink-50 p-8 text-center">
        <CircleCheck className="h-12 w-12 text-emerald-600" />
        <p className="mt-3 text-lg font-semibold">Message envoyé</p>
        <p className="mt-1 text-sm text-ink-600">Nous vous répondrons à {form.email}.</p>
      </div>
    );
  }

  return (
    <>
      <p className="mt-4 text-ink-700">
        Une question sur un billet ou votre compte ? Regardez l'<Link to="/qrevent_help" className="text-coral underline underline-offset-2">aide</Link> ou
        écrivez-nous. Pour les horaires ou un remboursement, contactez d'abord l'organisateur de l'événement.
      </p>
      {(wa || email) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {wa && <Button asChild><a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle /> Écrire sur WhatsApp</a></Button>}
          {email && <Button asChild variant="outline"><a href={`mailto:${email}`}><Mail /> {email}</a></Button>}
        </div>
      )}
      <form className="mt-8 max-w-lg space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <div>
          <Label htmlFor="c-name">Votre nom</Label>
          <Input id="c-name" autoComplete="name" required minLength={2} maxLength={100} value={form.name} onChange={set("name")} />
        </div>
        <div>
          <Label htmlFor="c-email">Votre e-mail</Label>
          <Input id="c-email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        </div>
        <div>
          <Label htmlFor="c-subject">Sujet</Label>
          <Select value={form.subject} onValueChange={(subject) => setForm((f) => ({ ...f, subject }))}>
            <SelectTrigger id="c-subject"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(SUBJECTS).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="c-message">Votre message</Label>
          <Textarea id="c-message" required minLength={10} maxLength={3000} value={form.message} onChange={set("message")} />
        </div>
        {/* Piège à robots : invisible, une personne le laisse vide */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={set("website")} />
        {send.isError && <p role="alert" className="text-sm text-destructive">{send.error.response?.data?.error || send.error.response?.data?.message || "Votre message n'a pas pu être envoyé. Vérifiez votre connexion et réessayez."}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={send.isPending}>
          {send.isPending ? <Loader2 className="animate-spin" /> : <Send />} Envoyer le message
        </Button>
      </form>
    </>
  );
};

export default ContactContent;
