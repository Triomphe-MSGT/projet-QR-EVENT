import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CircleAlert, Globe2, ImagePlus, Loader2, Lock, MonitorPlay, MapPin, Plus, QrCode } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useCategories } from "@/hooks/useCategories";
import { useCities } from "@/hooks/useCities";
import { useEventForm } from "@/features/organizer/useEventForm";
import NewCategorySheet from "@/features/organizer/NewCategorySheet";
import EventSavedDialog from "@/features/organizer/EventSavedDialog";
import CategoryIcon from "@/features/categories/CategoryIcon";
import { resolveMediaUrl } from "@/utils/mediaUrl";

const CAMEROON_CITIES = [
  "Akonolinga", "Bafang", "Bafia", "Bafoussam", "Bamenda", "Bertoua", "Buea", "Douala", "Dschang", "Ebolowa", "Edéa",
  "Eséka", "Foumban", "Garoua", "Guider", "Kousséri", "Kribi", "Kumba", "Kumbo", "Limbe", "Mamfé", "Maroua", "Mbalmayo",
  "Mbouda", "Meiganga", "Ngaoundéré", "Nkongsamba", "Obala", "Sangmélima", "Tiko", "Wum", "Yagoua", "Yaoundé",
];

const VISIBILITY_OPTIONS = [
  { value: "public", icon: Globe2, title: "Public", text: "Visible par tous sur l'accueil et dans Explorer." },
  { value: "private", icon: Lock, title: "Privé", text: "Invisible dans les listes. Seules les personnes qui ont le lien peuvent s'inscrire." },
];
const FORMAT_OPTIONS = [
  { value: "Présentiel", icon: MapPin, title: "Sur place" },
  { value: "En ligne", icon: MonitorPlay, title: "En ligne" },
];

/** Champ de formulaire : libellé, contrôle, message d'erreur ou d'aide (reliés par aria-describedby). */
const Field = ({ name, label, error, hint, action, children }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <Label htmlFor={`field-${name}`}>{label}</Label>
      {action}
    </div>
    {children}
    {error ? (
      <p id={`${name}-msg`} className="flex items-center gap-1 text-xs text-destructive"><CircleAlert className="h-3.5 w-3.5" /> {error}</p>
    ) : (
      hint && <p id={`${name}-msg`} className="text-xs text-muted-foreground">{hint}</p>
    )}
  </div>
);
const aria = (name, error) => ({ id: `field-${name}`, name, "aria-invalid": !!error, "aria-describedby": `${name}-msg` });

/** Carte de choix (radio) avec icône, titre et texte. */
const ChoiceCard = ({ value, icon: Icon, title, text, checked }) => (
  <Label
    htmlFor={`choice-${value}`}
    className={cn(
      "flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition",
      checked ? "border-coral bg-accent ring-1 ring-coral" : "border-input hover:border-ink-300"
    )}
  >
    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", checked ? "bg-sunset text-white" : "bg-secondary text-ink-700")}>
      <Icon className="h-5 w-5" />
    </span>
    <span className="flex-1">
      <span className="block text-[15px] font-semibold text-foreground">{title}</span>
      {text && <span className="mt-0.5 block text-sm font-normal leading-snug text-muted-foreground">{text}</span>}
    </span>
    <RadioGroupItem id={`choice-${value}`} value={value} className="mt-1" />
  </Label>
);

/** Aperçu de l'image choisie (fichier local) ou de l'image existante (modification). */
const useImagePreview = (file, existing) => {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) {
      setUrl(resolveMediaUrl(existing));
      return undefined;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, existing]);
  return url;
};

/** Création et modification d'un événement public ou privé. */
const CreateEventPage = () => {
  const navigate = useNavigate();
  const params = new URLSearchParams(useLocation().search);
  const editId = params.get("edit");
  const { form, errors, set, submit, saved, existingImage, isEdit, isLoading, isSubmitting } = useEventForm({ editId, visibility: params.get("visibility") });
  const { data: categories } = useCategories();
  const { data: dbCities } = useCities();
  const [catOpen, setCatOpen] = useState(false);
  const preview = useImagePreview(form.image, existingImage);
  const online = form.format === "En ligne";
  const cities = useMemo(() => [...new Set([...CAMEROON_CITIES, ...(dbCities || [])])].sort((a, b) => a.localeCompare(b, "fr")), [dbCities]);
  const onText = (e) => set(e.target.name, e.target.value);

  return (
    <MainLayout hideTabs>
      <div className="mx-auto max-w-2xl">
        <Button variant="ghost" className="-ml-3 mb-2" onClick={() => navigate(-1)}>
          <ArrowLeft /> Retour
        </Button>
        <h1 className="page-title">{isEdit ? "Modifier l'événement" : "Nouvel événement"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Les champs marqués d'un * sont obligatoires.</p>

        {isLoading ? (
          <Loading />
        ) : (
          <form id="event-form" onSubmit={submit} noValidate className="mt-6 space-y-4">
            {errors.form && (
              <p role="alert" className="flex items-center gap-2 rounded-2xl bg-red-50 p-4 text-sm text-red-700"><CircleAlert className="h-4 w-4" /> {errors.form}</p>
            )}

            {/* Visibilité */}
            <Card>
              <CardHeader>
                <CardTitle>Qui peut voir l'événement ?</CardTitle>
                <CardDescription>Vous pourrez changer ce choix plus tard.</CardDescription>
              </CardHeader>
              <CardContent>
                <RadioGroup value={form.visibility} onValueChange={(v) => set("visibility", v)} aria-label="Visibilité" className="sm:grid-cols-2">
                  {VISIBILITY_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} {...o} checked={form.visibility === o.value} />
                  ))}
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Affiche */}
            <div>
              <label
                htmlFor="field-image"
                className={cn(
                  "group relative flex aspect-[16/9] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed bg-card text-muted-foreground transition hover:border-coral",
                  errors.image ? "border-destructive" : "border-input"
                )}
              >
                {preview ? (
                  <>
                    <img src={preview} alt="Aperçu de l'affiche" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute bottom-3 right-3 rounded-full bg-ink-950/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">Changer l'image</span>
                  </>
                ) : (
                  <>
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-coral"><ImagePlus className="h-6 w-6" /></span>
                    <span className="mt-3 text-sm font-semibold text-foreground">Ajouter une affiche</span>
                    <span className="text-xs">Paysage (16/9), 5 Mo maximum</span>
                  </>
                )}
                <input id="field-image" type="file" accept="image/*" onChange={(e) => set("image", e.target.files?.[0] || null)} className="sr-only" />
              </label>
              {errors.image && <p className="mt-2 flex items-center gap-1 text-xs text-destructive"><CircleAlert className="h-3.5 w-3.5" /> {errors.image}</p>}
            </div>

            {/* Informations */}
            <Card>
              <CardHeader><CardTitle>Informations</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Field name="name" label="Nom de l'événement *" error={errors.name}>
                  <Input {...aria("name", errors.name)} value={form.name} onChange={onText} placeholder="Ex. Festival de musique urbaine" maxLength={100} />
                </Field>
                <Field
                  name="category"
                  label="Catégorie *"
                  error={errors.category}
                  action={
                    <Button type="button" variant="link" size="sm" className="h-auto px-0 text-coral" onClick={() => setCatOpen(true)}>
                      <Plus /> Nouvelle
                    </Button>
                  }
                >
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger {...aria("category", errors.category)}>
                      <SelectValue placeholder="Choisir une catégorie" />
                    </SelectTrigger>
                    <SelectContent>
                      {(categories || []).map((c) => (
                        <SelectItem key={c.id || c._id} value={c.id || c._id}>
                          <CategoryIcon category={c} className="h-4 w-4 text-coral" /> {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field name="description" label="Description *" error={errors.description} hint={`${form.description.trim().length} caractères (20 minimum)`}>
                  <Textarea {...aria("description", errors.description)} rows={5} value={form.description} onChange={onText} placeholder="Programme, intervenants, ce que les participants vont vivre…" />
                </Field>
              </CardContent>
            </Card>

            {/* Date et lieu */}
            <Card>
              <CardHeader><CardTitle>Date et lieu</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <RadioGroup value={form.format} onValueChange={(v) => set("format", v)} aria-label="Format" className="grid-cols-2">
                  {FORMAT_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} {...o} checked={form.format === o.value} />
                  ))}
                </RadioGroup>
                <div className="grid grid-cols-2 gap-3">
                  <Field name="startDate" label="Date *" error={errors.startDate}>
                    <Input {...aria("startDate", errors.startDate)} type="date" value={form.startDate} onChange={onText} />
                  </Field>
                  <Field name="time" label="Heure">
                    <Input {...aria("time")} type="time" value={form.time} onChange={onText} />
                  </Field>
                </div>
                <Field name="endDate" label="Date de fin (événement sur plusieurs jours)" error={errors.endDate}>
                  <Input {...aria("endDate", errors.endDate)} type="date" min={form.startDate || undefined} value={form.endDate} onChange={onText} />
                </Field>
                {online ? (
                  <p className="rounded-2xl bg-secondary p-4 text-sm text-muted-foreground">
                    Le lien de connexion (Meet, Zoom…) est à envoyer aux inscrits depuis la liste des participants.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Field name="city" label="Ville *" error={errors.city}>
                      <Input {...aria("city", errors.city)} list="cities" value={form.city} onChange={onText} placeholder="Douala" autoComplete="off" />
                      <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
                    </Field>
                    <Field name="neighborhood" label="Quartier / lieu">
                      <Input {...aria("neighborhood")} value={form.neighborhood} onChange={onText} placeholder="Akwa" />
                    </Field>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Billetterie */}
            <Card>
              <CardHeader><CardTitle>Billetterie</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Field name="price" label="Prix (F CFA)" error={errors.price} hint="0 pour un événement gratuit.">
                  <Input {...aria("price", errors.price)} type="number" min="0" step="500" inputMode="numeric" value={form.price} onChange={onText} />
                </Field>
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-input p-4">
                  <Label htmlFor="field-qrOption" className="flex cursor-pointer items-start gap-3">
                    <QrCode className="mt-0.5 h-5 w-5 text-coral" />
                    <span>
                      <span className="block text-sm font-semibold text-foreground">Billets QR code</span>
                      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Chaque inscrit reçoit un QR code à scanner à l'entrée.</span>
                    </span>
                  </Label>
                  <Switch id="field-qrOption" checked={form.qrOption} onCheckedChange={(v) => set("qrOption", v)} />
                </div>
              </CardContent>
            </Card>
          </form>
        )}
      </div>

      {/* Barre d'envoi */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 backdrop-blur-xl safe-bottom">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <span className="hidden items-center gap-1.5 text-sm text-muted-foreground sm:flex">
            {form.visibility === "private" ? <Lock className="h-4 w-4" /> : <Globe2 className="h-4 w-4" />}
            {form.visibility === "private" ? "Privé : accessible par lien" : "Public : visible par tous"}
          </span>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Annuler</Button>
            <Button type="submit" form="event-form" disabled={isSubmitting || isLoading} className="min-w-[160px]">
              {isSubmitting ? <Loader2 className="animate-spin" /> : isEdit ? "Enregistrer" : form.visibility === "private" ? "Créer l'événement privé" : "Publier l'événement"}
            </Button>
          </div>
        </div>
      </div>

      <NewCategorySheet open={catOpen} onClose={() => setCatOpen(false)} onCreated={(id) => set("category", id)} onPick={(id) => set("category", id)} />
      <EventSavedDialog event={saved} isEdit={isEdit} onClose={() => navigate("/dashboard")} />
    </MainLayout>
  );
};

export default CreateEventPage;
