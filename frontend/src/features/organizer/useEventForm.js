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
  city: "",
  neighborhood: "",
  country: "Cameroun",
  description: "",
  price: "0",
  category: "",
  qrOption: true,
  image: null,
};

const toDay = (d) => (d ? new Date(d).toISOString().split("T")[0] : "");
const idOf = (x) => x?._id || x?.id || x || "";

/** Convertit le formulaire en FormData pour l'API (sans valeurs vides ; ville vidée pour un événement en ligne). */
export const toFormData = (f) => {
  const data = new FormData();
  const payload = f.format === "En ligne" ? { ...f, city: "", neighborhood: "" } : f;
  Object.entries(payload).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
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
      category: idOf(existing.category),
      image: null,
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
      onSuccess: (event) => setSaved({ ...event, id: idOf(event) || editId, visibility: form.visibility, name: form.name }),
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
    isEdit: !!editId,
    isLoading: !!editId && isLoading,
    isSubmitting: create.isPending || update.isPending,
  };
};
