import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CircleAlert, Clapperboard, CreditCard, MessageCircle, Globe2, ImagePlus, Info, Link2, ListChecks, Loader2, Lock, MonitorPlay, MapPin, Plus, QrCode, Shuffle, UserCheck, Users } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import VideoField from "../../features/organizer/VideoField";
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
import { compressImage } from "../../utils/compressImage";
import { useQuery } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";
import { getPaymentOptions } from "@/services/paymentService";
import TicketVisual, { DEFAULT_TICKET_COLOR, TICKET_COLORS } from "@/features/tickets/TicketVisual";
import { t } from "@/i18n";

/** QR d'exemple pour l'aperçu du billet (motif décoratif, non scannable). */
const SAMPLE_QR =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21" shape-rendering="crispEdges"><rect width="21" height="21" fill="#fff"/>${Array.from({ length: 21 * 21 }, (_, i) => {
      const x = i % 21;
      const y = Math.floor(i / 21);
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const on = finder ? x % 6 === 0 || y % 6 === 0 || (x % 7 > 1 && x % 7 < 5 && y % 7 > 1 && y % 7 < 5) : (x * 7 + y * 11 + x * y) % 3 === 0;
      return on ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : "";
    }).join("")}</svg>`
  );

const CAMEROON_CITIES = [
  "Akonolinga", "Bafang", "Bafia", "Bafoussam", "Bamenda", "Bertoua", "Buea", "Douala", "Dschang", "Ebolowa", "Edéa",
  "Eséka", "Foumban", "Garoua", "Guider", "Kousséri", "Kribi", "Kumba", "Kumbo", "Limbe", "Mamfé", "Maroua", "Mbalmayo",
  "Mbouda", "Meiganga", "Ngaoundéré", "Nkongsamba", "Obala", "Sangmélima", "Tiko", "Wum", "Yagoua", "Yaoundé",
];

const VISIBILITY_OPTIONS = [
  { value: "public", icon: Globe2, title: t("Public"), text: t("Visible par tous sur l'accueil et dans Explorer.") },
  { value: "private", icon: Lock, title: t("Privé (sur invitation)"), text: t("Invisible dans les listes et la recherche. Vous choisissez qui peut venir.") },
];
const PRIVATE_ACCESS_OPTIONS = [
  { value: "link", icon: Link2, title: t("Lien d'invitation"), text: t("Un lien secret à partager (WhatsApp…). Toute personne qui l'a peut s'inscrire. Vous pouvez le changer s'il circule trop.") },
  { value: "approval", icon: UserCheck, title: t("Avec validation"), text: t("Les personnes qui ont le lien demandent à venir ; vous acceptez ou refusez chaque demande.") },
  { value: "guestlist", icon: ListChecks, title: t("Liste d'invités"), text: t("Mariage, gala, séminaire : vous importez vos invités, chacun reçoit son lien personnel. Pas de compte requis pour eux.") },
];
const FORMAT_OPTIONS = [
  { value: "Présentiel", icon: MapPin, title: t("Sur place") },
  { value: "En ligne", icon: MonitorPlay, title: t("En ligne") },
  { value: "Hybride", icon: Shuffle, title: t("Les deux") },
];
const PLATFORM_RULES = [
  [/zoom\.(us|com)/i, "Zoom"], [/meet\.google/i, "Google Meet"], [/teams\.(microsoft|live)/i, "Microsoft Teams"],
  [/youtu\.?be/i, "YouTube"], [/facebook\.com|fb\.watch/i, "Facebook"], [/whatsapp\.com|wa\.me/i, "WhatsApp"],
  [/t\.me|telegram/i, "Telegram"], [/jit\.si/i, "Jitsi"], [/webex/i, "Webex"],
];
const detectPlatform = (url) => PLATFORM_RULES.find(([re]) => re.test(url || ""))?.[1] || null;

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
const ChoiceCard = ({ value, icon: Icon, title, text, checked, disabled = false }) => (
  <Label
    htmlFor={`choice-${value}`}
    className={cn(
      "flex items-start gap-3 rounded-2xl border p-4 transition",
      disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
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
    <RadioGroupItem id={`choice-${value}`} value={value} disabled={disabled} className="mt-1" />
  </Label>
);

/**
 * Choix compact (format Sur place / En ligne / Les deux) : trois boutons côte à côte qui tiennent
 * sur un téléphone de 320 px — icône au-dessus du libellé, pastille de sélection dans le coin.
 */
const CompactChoice = ({ value, icon: Icon, title, checked }) => (
  <Label
    htmlFor={`choice-${value}`}
    className={cn(
      "relative flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-3 text-center transition sm:min-h-0 sm:flex-row sm:justify-start sm:gap-3 sm:p-4 sm:text-left",
      checked ? "border-coral bg-accent ring-1 ring-coral" : "border-input hover:border-ink-300"
    )}
  >
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10", checked ? "bg-sunset text-white" : "bg-secondary text-ink-700")}>
      <Icon className="h-5 w-5" />
    </span>
    <span className="text-[13px] font-semibold leading-tight text-foreground sm:flex-1 sm:text-[15px]">{title}</span>
    <RadioGroupItem id={`choice-${value}`} value={value} className="absolute right-2 top-2 h-3.5 w-3.5 sm:static sm:h-4 sm:w-4" />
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
  const [compressing, setCompressing] = useState(false);
  const params = new URLSearchParams(useLocation().search);
  const editId = params.get("edit");
  const { form, errors, set, submit, saved, existingImage, existingTicketImage, existingVideo, isEdit, isLoading, isSubmitting } = useEventForm({ editId, visibility: params.get("visibility") });
  const { data: categories } = useCategories();
  const { data: profile } = useUserProfile();
  const { data: paymentOptions } = useQuery({ queryKey: ["paymentOptions"], queryFn: getPaymentOptions, staleTime: 5 * 60 * 1000 });
  const onlinePaymentReady = Boolean(paymentOptions?.online);
  const isPaidEvent = Number(form.price) > 0;
  // Nouveau numéro WhatsApp : prérempli avec celui du profil
  useEffect(() => {
    if (!isEdit && !form.whatsappNumber && profile?.phone) set("whatsappNumber", profile.phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, profile?.phone]);
  const { data: dbCities } = useCities();
  const [catOpen, setCatOpen] = useState(false);
  const preview = useImagePreview(form.image, existingImage);
  const ticketPreview = useImagePreview(form.ticketImage, form.removeTicketImage ? null : existingTicketImage);
  const [compressingTicket, setCompressingTicket] = useState(false);
  const online = form.format === "En ligne";
  const hasOnline = form.format === "En ligne" || form.format === "Hybride";
  const platform = detectPlatform(form.onlineLink);
  const cities = useMemo(() => [...new Set([...CAMEROON_CITIES, ...(dbCities || [])])].sort((a, b) => a.localeCompare(b, "fr")), [dbCities]);
  const onText = (e) => set(e.target.name, e.target.value);

  return (
    <MainLayout hideTabs title={t("Créer un événement")}>
      <div className="mx-auto max-w-2xl">
        <Button variant="ghost" className="-ml-3 mb-2" onClick={() => navigate(-1)}>
          <ArrowLeft />{" "}{t("Retour")}
        </Button>
        <h1 className="page-title">{isEdit ? t("Modifier l'événement") : t("Nouvel événement")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Les champs marqués d'un * sont obligatoires.")}</p>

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
                <CardTitle>{t("Qui peut voir l'événement ?")}</CardTitle>
                <CardDescription>{t("Vous pourrez changer ce choix plus tard.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <RadioGroup value={form.visibility} onValueChange={(v) => set("visibility", v)} aria-label={t("Visibilité")} className="sm:grid-cols-2">
                  {VISIBILITY_OPTIONS.map((o) => (
                    <ChoiceCard key={o.value} {...o} checked={form.visibility === o.value} />
                  ))}
                </RadioGroup>
                {form.visibility === "private" && (
                  <div className="mt-5 space-y-3">
                    <p className="text-sm font-semibold">{t("Comment inviter ?")}</p>
                    <RadioGroup value={form.privateAccess} onValueChange={(v) => set("privateAccess", v)} aria-label={t("Mode d'invitation")}>
                      {PRIVATE_ACCESS_OPTIONS.map((o) => (
                        <ChoiceCard key={o.value} {...o} checked={form.privateAccess === o.value} />
                      ))}
                    </RadioGroup>
                  </div>
                )}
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
                    <img src={preview} alt={t("Aperçu de l'affiche")} className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute bottom-3 right-3 rounded-full bg-night/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">{t("Changer l'image")}</span>
                  </>
                ) : (
                  <>
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-coral"><ImagePlus className="h-6 w-6" /></span>
                    <span className="mt-3 text-sm font-semibold text-foreground">{t("Ajouter une affiche")}</span>
                    <span className="text-xs">{t("Paysage (16/9) · JPG, PNG ou WebP · réduite automatiquement")}</span>
                  </>
                )}
                <input
                  id="field-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0] || null;
                    if (!file) return set("image", null);
                    setCompressing(true);
                    try {
                      set("image", await compressImage(file));
                    } finally {
                      setCompressing(false);
                    }
                    return undefined;
                  }}
                  className="sr-only"
                />
                {compressing && (
                  <span className="absolute inset-0 flex items-center justify-center bg-surface/70 text-sm font-medium text-ink-700">{t("Préparation de l'image…")}</span>
                )}
              </label>
              {errors.image && <p className="mt-2 flex items-center gap-1 text-xs text-destructive"><CircleAlert className="h-3.5 w-3.5" /> {errors.image}</p>}
              <div className="mt-4">
                <VideoField
                  file={form.video}
                  existingUrl={resolveMediaUrl(existingVideo)}
                  removed={form.removeVideo}
                  onChange={(file) => { set("video", file); if (file) set("removeVideo", false); }}
                  onRemove={() => set("removeVideo", Boolean(existingVideo))}
                />
              </div>
            </div>

            {/* Informations */}
            <Card>
              <CardHeader><CardTitle>{t("Informations")}</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Field name="name" label={t("Nom de l'événement *")} error={errors.name}>
                  <Input {...aria("name", errors.name)} value={form.name} onChange={onText} placeholder={t("Ex. Festival de musique urbaine")} maxLength={100} />
                </Field>
                <Field
                  name="category"
                  label={t("Catégorie *")}
                  error={errors.category}
                  action={
                    <Button type="button" variant="link" size="sm" className="h-auto px-0 text-coral" onClick={() => setCatOpen(true)}>
                      <Plus />{" "}{t("Nouvelle")}
                    </Button>
                  }
                >
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger {...aria("category", errors.category)}>
                      <SelectValue placeholder={t("Choisir une catégorie")} />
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
                <Field name="description" label={t("Description *")} error={errors.description} hint={t("{0} caractères (20 minimum)", form.description.trim().length)}>
                  <Textarea {...aria("description", errors.description)} rows={5} value={form.description} onChange={onText} placeholder={t("Programme, intervenants, ce que les participants vont vivre…")} />
                </Field>
              </CardContent>
            </Card>

            {/* Date et lieu */}
            <Card>
              <CardHeader><CardTitle>{t("Date et lieu")}</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <p className="text-sm font-semibold">{t("Où ?")}</p>
                <RadioGroup value={form.format} onValueChange={(v) => set("format", v)} aria-label={t("Format")} className="grid-cols-3 gap-2 sm:gap-3">
                  {FORMAT_OPTIONS.map((o) => (
                    <CompactChoice key={o.value} {...o} checked={form.format === o.value} />
                  ))}
                </RadioGroup>
                <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                  <Field name="startDate" label={t("Date *")} error={errors.startDate}>
                    <Input {...aria("startDate", errors.startDate)} type="date" value={form.startDate} onChange={onText} />
                  </Field>
                  <Field name="time" label={hasOnline ? t("Heure de début *") : t("Heure de début")} error={errors.time}>
                    <Input {...aria("time", errors.time)} type="time" value={form.time} onChange={onText} />
                  </Field>
                </div>
                <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                  <Field name="endDate" label={t("Date de fin (plusieurs jours)")} error={errors.endDate}>
                    <Input {...aria("endDate", errors.endDate)} type="date" min={form.startDate || undefined} value={form.endDate} onChange={onText} />
                  </Field>
                  <Field name="endTime" label={t("Heure de fin")} error={errors.endTime} hint={hasOnline ? t("Le bouton « Rejoindre » reste actif jusqu'à cette heure.") : undefined}>
                    <Input {...aria("endTime", errors.endTime)} type="time" value={form.endTime} onChange={onText} />
                  </Field>
                </div>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Info className="h-3.5 w-3.5" />{" "}{t("Heures du Cameroun. Les participants à l'étranger voient aussi leur heure locale.")}</p>
                {online ? null : (
                  <div className="grid grid-cols-2 gap-3">
                    <Field name="city" label={t("Ville *")} error={errors.city}>
                      <Input {...aria("city", errors.city)} list="cities" value={form.city} onChange={onText} placeholder={t("Douala")} autoComplete="off" />
                      <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
                    </Field>
                    <Field name="neighborhood" label={t("Quartier / lieu")}>
                      <Input {...aria("neighborhood")} value={form.neighborhood} onChange={onText} placeholder={t("Akwa")} />
                    </Field>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* En ligne */}
            {hasOnline && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><MonitorPlay className="h-5 w-5 text-coral" />{" "}{t("Connexion en ligne")}</CardTitle>
                  <CardDescription>{t("Le lien n'est jamais public : seuls les inscrits le reçoivent, 15 minutes avant le début.")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <Field
                    name="onlineLink"
                    label={t("Lien de connexion (Zoom, Meet, Teams, YouTube, WhatsApp…)")}
                    error={errors.onlineLink}
                    hint={platform ? t("Plateforme reconnue : {0}", platform) : undefined}
                  >
                    <Input
                      {...aria("onlineLink", errors.onlineLink)}
                      type="url"
                      inputMode="url"
                      value={form.onlineLink}
                      onChange={onText}
                      disabled={form.linkLater}
                      placeholder="https://zoom.us/j/…"
                    />
                  </Field>
                  <label className="flex cursor-pointer items-center gap-3 text-sm">
                    <input type="checkbox" checked={form.linkLater} onChange={(e) => set("linkLater", e.target.checked)} className="h-4 w-4 accent-coral" />
                    {t("Je l'ajouterai plus tard (vous recevrez un rappel la veille ; les inscrits seront prévenus dès qu'il sera ajouté)")}
                  </label>
                  <Field name="onlineInstructions" label={t("Instructions (facultatif)")} hint={t("Ex. « Code d'accès : 4521 » ou « Ayez Excel ouvert ». Visible seulement par les inscrits.")}>
                    <Textarea {...aria("onlineInstructions")} rows={2} value={form.onlineInstructions} onChange={onText} maxLength={1000} />
                  </Field>
                  {isEdit && (
                    <Field name="replayUrl" label={t("Lien de rediffusion (après l'événement)")} error={errors.replayUrl} hint={t("Les inscrits sont prévenus automatiquement dès que vous l'ajoutez.")}>
                      <div className="relative">
                        <Clapperboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input {...aria("replayUrl", errors.replayUrl)} className="pl-9" type="url" value={form.replayUrl} onChange={onText} placeholder="https://youtube.com/…" />
                      </div>
                    </Field>
                  )}
                  <p className="rounded-2xl bg-secondary p-4 text-xs leading-relaxed text-muted-foreground">
                    {t("Conseil : un inscrit peut transférer le lien. Activez la")}{" "}<strong>{t("salle d'attente")}</strong>{" "}{t("ou un")}{" "}<strong>{t("mot de passe")}</strong>{" "}{t("dans Zoom ou Meet. Zoom gratuit est limité à 100 participants : fixez un nombre de places ci-dessous si besoin.")}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Billetterie */}
            <Card>
              <CardHeader><CardTitle>{t("Billetterie")}</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <Field name="price" label={t("Prix (F CFA)")} error={errors.price} hint={t("0 pour un événement gratuit.")}>
                  <Input {...aria("price", errors.price)} type="number" min="0" step="500" inputMode="numeric" value={form.price} onChange={onText} />
                </Field>
                {isPaidEvent && (
                  <div className="space-y-3">
                    <p className="text-sm font-semibold">{t("Comment les participants vous paient-ils ?")}</p>
                    <RadioGroup value={form.paymentMode} onValueChange={(v) => set("paymentMode", v)} aria-label={t("Mode de paiement")}>
                      <ChoiceCard
                        value="whatsapp"
                        icon={MessageCircle}
                        title={t("Via WhatsApp : vous validez")}
                        text={t("L'acheteur envoie une demande et vous écrit sur WhatsApp. Vous convenez du paiement (MoMo, Orange Money, espèces…), puis vous validez : son billet lui est envoyé.")}
                        checked={form.paymentMode === "whatsapp"}
                      />
                      <ChoiceCard
                        value="online"
                        icon={CreditCard}
                        title={t("En ligne, automatique")}
                        text={
                          onlinePaymentReady
                            ? t("MTN MoMo, Orange Money ou carte via Notch Pay. Le billet est envoyé dès que le paiement est confirmé.")
                            : t("Bientôt disponible : s'activera quand le paiement en ligne de QR-Event sera ouvert.")
                        }
                        checked={form.paymentMode === "online"}
                        disabled={!onlinePaymentReady}
                      />
                    </RadioGroup>
                    {form.paymentMode !== "online" && (
                      <Field name="whatsappNumber" label={t("Votre numéro WhatsApp")} error={errors.whatsappNumber} hint={t("Visible seulement par les personnes qui demandent un billet.")}>
                        <div className="relative">
                          <MessageCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input {...aria("whatsappNumber", errors.whatsappNumber)} className="pl-9" type="tel" inputMode="tel" value={form.whatsappNumber} onChange={onText} placeholder="6 90 12 34 56" />
                        </div>
                      </Field>
                    )}
                  </div>
                )}
                <Field name="capacity" label={t("Nombre de places")} error={errors.capacity} hint={t("Laissez vide pour un nombre illimité. Une fois plein, l'événement affiche « Complet ».")}>
                  <div className="relative">
                    <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input {...aria("capacity", errors.capacity)} className="pl-9" type="number" min="1" step="1" inputMode="numeric" value={form.capacity} onChange={onText} placeholder={t("Illimité")} />
                  </div>
                </Field>
                {online ? (
                  <p className="rounded-2xl border border-input p-4 text-sm text-muted-foreground">
                    {t("Pas de QR code pour un événement en ligne : chaque inscrit reçoit un bouton « Rejoindre ».")}
                  </p>
                ) : (
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-input p-4">
                  <Label htmlFor="field-qrOption" className="flex cursor-pointer items-start gap-3">
                    <QrCode className="mt-0.5 h-5 w-5 text-coral" />
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{t("Billets QR code")}</span>
                      <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{t("Chaque inscrit reçoit un QR code à scanner à l'entrée.")}</span>
                    </span>
                  </Label>
                  <Switch id="field-qrOption" checked={form.qrOption} onCheckedChange={(v) => set("qrOption", v)} />
                </div>
                )}
              </CardContent>
            </Card>

            {/* Apparence du billet (facultatif) */}
            <Card>
              <CardHeader>
                <CardTitle>{t("Apparence du billet (facultatif)")}</CardTitle>
                <CardDescription>{t("Par défaut, le billet reprend l'affiche de l'événement. Vous pouvez choisir une autre image, une couleur et une courte mention.")}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-[1fr_auto]">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="field-ticketImage">{t("Image du billet")}</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => document.getElementById("field-ticketImage")?.click()} disabled={compressingTicket}>
                        {compressingTicket ? <Loader2 className="animate-spin" /> : <ImagePlus />} {ticketPreview ? t("Changer l'image") : t("Choisir une image")}
                      </Button>
                      {ticketPreview && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => { set("ticketImage", null); set("removeTicketImage", true); }}>
                          {t("Revenir à l'affiche")}
                        </Button>
                      )}
                    </div>
                    <input
                      id="field-ticketImage"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setCompressingTicket(true);
                        try {
                          set("ticketImage", await compressImage(file));
                          set("removeTicketImage", false);
                        } finally {
                          setCompressingTicket(false);
                        }
                      }}
                    />
                    <p className="text-xs text-muted-foreground">{t("Ex. photo des mariés, logo de l'entreprise, visuel du concert.")}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Couleur")}</Label>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Couleur du billet")}>
                      {TICKET_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={(form.ticketColor || DEFAULT_TICKET_COLOR) === c}
                          aria-label={t("Couleur {0}", c)}
                          onClick={() => set("ticketColor", c)}
                          className={cn("h-9 w-9 rounded-full ring-offset-2 transition", (form.ticketColor || DEFAULT_TICKET_COLOR) === c ? "ring-2 ring-ink-900" : "hover:scale-110")}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <Field name="ticketNote" label={t("Mention sur le billet")} hint={t("Ex. « Tenue : blanc et or », « Table 4 », « Entrée côté jardin » (80 caractères).")}>
                    <Input {...aria("ticketNote")} value={form.ticketNote} onChange={onText} maxLength={80} placeholder={t("Tenue : blanc et or")} />
                  </Field>
                </div>
                <div className="flex flex-col items-center">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Aperçu")}</p>
                  <TicketVisual
                    className="max-w-[260px]"
                    event={{ ...form, name: form.name || t("Nom de l'événement"), city: online ? "" : form.city }}
                    design={{ background: ticketPreview || preview || null }}
                    qrImage={online ? null : SAMPLE_QR}
                    holder={t("Nom de l'invité")}
                    label={t("Invité")}
                  />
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
            {form.visibility === "private" ? t("Sur invitation") : t("Public : visible par tous")}
          </span>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>{t("Annuler")}</Button>
            <Button type="submit" form="event-form" disabled={isSubmitting || isLoading} className="min-w-[160px]">
              {isSubmitting ? <Loader2 className="animate-spin" /> : isEdit ? t("Enregistrer") : form.visibility === "private" ? t("Créer l'événement privé") : t("Publier l'événement")}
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
