import { useEffect, useMemo, useState } from "react";
import { useCreateEvent, useEventDetails, useUpdateEvent } from "../../hooks/useEvents";
import { validateEvent } from "./eventValidation";

export const EMPTY_EVENT = {
  name: "",
  format: "Présentiel",
  visibility: "public",
  startDate: "",
  endDate: "",
  time: "",
  endTime: "",
  city: "",
  neighborhood: "",
  country: "Cameroun",
  description: "",
  price: "0",
  category: "",
  qrOption: true,
  image: null,
  // Places (vide = illimité)
  capacity: "",
  // En ligne / hybride
  onlineLink: "",
  linkLater: false, // case « Je l'ajouterai plus tard » (non envoyée)
  onlineInstructions: "",
  replayUrl: "",
  // Privé : "link" (lien d'invitation), "approval" (avec validation), "guestlist" (liste d'invités)
  privateAccess: "link",
  // Apparence du billet (facultatif)
  ticketImage: null, // nouveau fichier
  removeTicketImage: false,
  // Vidéo de présentation (facultative)
  video: null, // nouveau fichier
  removeVideo: false,
  ticketColor: "",
  ticketNote: "",
  // Paiement d'un événement payant : "whatsapp" (vous validez chaque billet) ou "online" (Notch Pay)
  paymentMode: "whatsapp",
  whatsappNumber: "",
};

/** Champs qu'on peut vider en modification : envoyés même vides (le serveur les efface). */
const CLEARABLE = ["endDate", "endTime", "capacity", "onlineLink", "onlineInstructions", "replayUrl", "neighborhood", "ticketColor", "ticketNote", "whatsappNumber"];
const UI_ONLY = ["linkLater"];

const toDay = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");
const idOf = (x) => x?._id || x?.id || x || "";

/**
 * Convertit le formulaire en FormData pour l'API.
 * - valeurs vides ignorées, sauf les champs effaçables (envoyés vides pour les effacer) ;
 * - événement uniquement en ligne : pas de ville ni de QR code ;
 * - sur place : pas de lien de connexion.
 */
export const toFormData = (f) => {
  const data = new FormData();
  const online = f.format === "En ligne" || f.format === "Hybride";
  const payload = { ...f };
  if (f.format === "En ligne") Object.assign(payload, { city: "", neighborhood: "", qrOption: false });
  if (!online) Object.assign(payload, { onlineLink: "", onlineInstructions: "", replayUrl: "" });
  if (online && f.linkLater) payload.onlineLink = "";
  if (f.visibility !== "private") payload.privateAccess = "link";
  if (!payload.removeTicketImage) delete payload.removeTicketImage;
  if (!payload.removeVideo) delete payload.removeVideo;
  Object.entries(payload).forEach(([key, value]) => {
    if (UI_ONLY.includes(key)) return;
    if (value === null || value === undefined || value === "") {
      if (CLEARABLE.includes(key)) data.append(key, "");
      return;
    }
    data.append(key, key === "category" ? idOf(value) : value);
  });
  return data;
};

/**
 * État, validation et envoi du formulaire de création / modification.
 * `created` contient l'événement renvoyé par l'API après une création réussie
 * (la page affiche alors le lien à partager).
 */
export const useEventForm = ({ editId, visibility }) => {
  const { data: existing, isLoading } = useEventDetails(editId);
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const [form, setForm] = useState({ ...EMPTY_EVENT, visibility: visibility === "private" ? "private" : "public" });
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    if (!editId || !existing) return;
    setForm({
      ...EMPTY_EVENT,
      ...Object.fromEntries(Object.keys(EMPTY_EVENT).map((k) => [k, existing[k] ?? EMPTY_EVENT[k]])),
      startDate: toDay(existing.startDate),
      endDate: toDay(existing.endDate),
      price: String(existing.price ?? 0),
      capacity: existing.capacity ? String(existing.capacity) : "",
      linkLater: (existing.format === "En ligne" || existing.format === "Hybride") && !existing.onlineLink,
      category: idOf(existing.category),
      image: null,
      ticketImage: null,
      removeTicketImage: false,
    });
  }, [editId, existing]);

  const originalStartDate = useMemo(() => toDay(existing?.startDate), [existing]);

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e) => {
    e?.preventDefault();
    const found = validateEvent(form, { originalStartDate: editId ? originalStartDate : "" });
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      const field = document.getElementById(`field-${first}`);
      field?.scrollIntoView?.({ block: "center", behavior: "smooth" });
      field?.focus({ preventScroll: true });
      return;
    }
    const callbacks = {
      onSuccess: (event) => setSaved({ ...event, id: idOf(event) || editId, visibility: form.visibility, name: form.name, privateAccess: form.privateAccess }),
      onError: (err) => setErrors({ form: err.response?.data?.error || err.response?.data?.message || err.message }),
    };
    if (editId) update.mutate({ id: editId, formData: toFormData(form) }, callbacks);
    else create.mutate(toFormData(form), callbacks);
  };

  return {
    form,
    errors,
    set,
    submit,
    saved,
    existingImage: existing?.imageUrl,
    existingTicketImage: existing?.ticketImageUrl,
    existingVideo: existing?.videoUrl,
    existing,
    isEdit: !!editId,
    isLoading: !!editId && isLoading,
    isSubmitting: create.isPending || update.isPending,
  };
};
