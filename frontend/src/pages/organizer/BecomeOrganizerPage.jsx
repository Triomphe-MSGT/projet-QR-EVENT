import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { login } from "@/slices/authSlice";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleCheck, Clock, Loader2, MessageCircle } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { EmptyState, Loading } from "@/components/ui/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import OptionSelect from "@/components/forms/OptionSelect";
import { confirmVerificationEmail, errorText, getMyVerification, requestVerification, resendVerificationCode } from "@/services/trustService";
import { t } from "@/i18n";

const Form = ({ rules, check }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ profession: check.profession, age: check.age, sexe: check.sexe, city: check.city, neighborhood: check.neighborhood, motivation: check.motivation, phone: check.phone, socialUrl: check.socialUrl, paymentRef: "", commitment: false });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const mutation = useMutation({
    mutationFn: () => requestVerification(form),
    onSuccess: (data) => queryClient.setQueryData(["myVerification"], data),
  });
  const missingSexe = !form.sexe;
  const whatsappUrl = rules.whatsapp && `https://wa.me/${rules.whatsapp}?text=${encodeURIComponent(t("Bonjour QR-Event, voici mon code de vérification : {0}", check.code))}`;

  return (
    <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); mutation.mutate(); }}>
      {check.status === "refused" && (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{t("Votre demande précédente a été refusée")}{check.note ? ` : ${check.note}` : "."}{" "}{t("Corrigez puis renvoyez-la.")}</p>
      )}
      <fieldset className="space-y-4">
        <legend className="mb-1 font-semibold">{t("Qui êtes-vous ?")}</legend>
        <div>
          <Label htmlFor="v-email">{t("E-mail")}</Label>
          <Input id="v-email" value={check.email} readOnly disabled />
        </div>
        <div>
          <Label htmlFor="v-job">{t("Métier")}</Label>
          <Input id="v-job" required maxLength={80} value={form.profession} onChange={set("profession")} placeholder={t("Ex. photographe, étudiante, DJ")} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="v-age">{t("Âge (18 ans minimum)")}</Label>
            <Input id="v-age" type="number" inputMode="numeric" min={18} max={99} required value={form.age} onChange={set("age")} />
          </div>
          <div>
            <Label htmlFor="v-sexe">{t("Sexe")}</Label>
            <OptionSelect id="v-sexe" value={form.sexe} onChange={(sexe) => setForm((f) => ({ ...f, sexe }))} invalid={missingSexe && mutation.isError} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="v-city">{t("Ville où vous habitez")}</Label>
            <Input id="v-city" required maxLength={60} autoComplete="address-level2" value={form.city} onChange={set("city")} placeholder={t("Douala")} />
          </div>
          <div>
            <Label htmlFor="v-quartier">{t("Quartier (facultatif)")}</Label>
            <Input id="v-quartier" maxLength={60} value={form.neighborhood} onChange={set("neighborhood")} placeholder={t("Akwa")} />
          </div>
        </div>
      </fieldset>
      <div>
        <Label htmlFor="v-why">{t("Pourquoi voulez-vous organiser des événements ?")}</Label>
        <Textarea id="v-why" required maxLength={600} value={form.motivation} onChange={set("motivation")} placeholder={t("Quels événements, pour qui, depuis quand vous organisez…")} />
        <p className="mt-1 text-xs text-muted-foreground">{form.motivation.trim().length} / 30 caractères minimum. Ces informations ne sont vues que par QR-Event.</p>
      </div>
      <div>
        <Label htmlFor="v-phone">{t("Numéro de téléphone (WhatsApp)")}</Label>
        <Input id="v-phone" type="tel" autoComplete="tel" required value={form.phone} onChange={set("phone")} placeholder={t("6XX XX XX XX")} />
        {whatsappUrl && (
          <Button asChild variant="outline" size="sm" className="mt-2">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle />{" "}{t("Envoyer mon code")}{" "}{check.code}{" "}{t("sur WhatsApp")}</a>
          </Button>
        )}
      </div>
      <div>
        <Label htmlFor="v-social">{t("Lien de votre page ou profil Facebook (facultatif)")}</Label>
        <Input id="v-social" inputMode="url" autoCapitalize="none" value={form.socialUrl} onChange={set("socialUrl")} placeholder="facebook.com/votre.page" />
        <p className="mt-1 text-xs text-muted-foreground">{t("Instagram ou TikTok acceptés aussi. Cela aide à vous connaître, mais n'est pas obligatoire.")}</p>
      </div>
      {rules.fee > 0 && (
        <div className="rounded-2xl bg-secondary p-4">
          <p className="font-semibold">{t("Inscription organisateur :")}{" "}{rules.fee}{" "}{t("F, une seule fois")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {rules.feeNumber ? <>{t("À envoyer à :")}{" "}<strong className="text-foreground">{rules.feeNumber}</strong>. </> : t("Contactez QR-Event pour savoir où les envoyer. ")}
            {t("Remboursés si votre demande est refusée.")}
          </p>
          <Label htmlFor="v-ref" className="mt-3 block">{t("Numéro de transaction")}</Label>
          <Input id="v-ref" required value={form.paymentRef} onChange={set("paymentRef")} placeholder={t("Reçu dans le SMS de confirmation")} />
        </div>
      )}
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-coral" checked={form.commitment} onChange={set("commitment")} />
        {t("Je m'engage à organiser mes événements comme annoncé, et à rembourser les participants si j'en annule un.")}
      </label>
      {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorText(mutation.error)}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? <Loader2 className="animate-spin" /> : <CircleCheck />}{" "}{t("Continuer")}
      </Button>
    </form>
  );
};

/** Étape 2 : le code reçu par e-mail. Rien n'est validé tant qu'il n'est pas confirmé. */
const ConfirmEmail = ({ check }) => {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(check.retryIn || 0);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const confirm = useMutation({ mutationFn: () => confirmVerificationEmail(code), onSuccess: (data) => queryClient.setQueryData(["myVerification"], data) });
  const resend = useMutation({
    mutationFn: resendVerificationCode,
    onSuccess: (data) => {
      setWait(data.check.retryIn);
      setCode("");
      confirm.reset();
    },
    onError: (err) => {
      const seconds = Number(/(\d+) s/.exec(errorText(err))?.[1]);
      if (seconds) setWait(seconds);
    },
  });

  return (
    <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); confirm.mutate(); }}>
      <p className="rounded-2xl bg-secondary p-4 text-sm">
        {t("Dernière étape : nous avons envoyé un code à 6 chiffres à")}{" "}<strong>{check.email}</strong>{t(". Saisissez-le ici pour terminer. Pensez à regarder dans vos courriers indésirables.")}
      </p>
      <div>
        <Label htmlFor="v-code">{t("Code reçu par e-mail")}</Label>
        <Input id="v-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="123456" className="text-center text-xl tracking-[0.4em]" />
      </div>
      {confirm.isError && <p role="alert" className="text-sm text-destructive">{errorText(confirm.error)}</p>}
      {resend.isError && !wait && <p role="alert" className="text-sm text-destructive">{errorText(resend.error)}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={code.length !== 6 || confirm.isPending}>
        {confirm.isPending ? <Loader2 className="animate-spin" /> : <CircleCheck />}{" "}{t("Confirmer mon e-mail")}
      </Button>
      <Button type="button" variant="ghost" className="w-full" disabled={wait > 0 || resend.isPending} onClick={() => resend.mutate()}>
        {wait > 0 ? t("Renvoyer le code ({0} s)", wait) : t("Renvoyer le code")}
      </Button>
    </form>
  );
};

/** Après acceptation : le rôle enregistré sur le téléphone suit celui du serveur, sans se reconnecter. */
const useSyncRole = (role) => {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { user, token } = useSelector((state) => state.auth);
  useEffect(() => {
    if (!role || !user || !token || user.role === role) return;
    dispatch(login({ user: { ...user, role }, token }));
    queryClient.invalidateQueries({ queryKey: ["userProfile"] });
  }, [role, user, token, dispatch, queryClient]);
};

/** Devenir organisateur : formulaire, puis code reçu par e-mail. */
const BecomeOrganizerPage = () => {
  const { data, isLoading, isError } = useQuery({ queryKey: ["myVerification"], queryFn: getMyVerification });
  const { rules, check } = data || {};
  useSyncRole(check?.role);

  return (
    <MainLayout title={t("Devenir organisateur")}>
      <div className="mx-auto max-w-lg">
        <Button asChild variant="ghost" className="-ml-3 mb-2"><Link to="/user-profile"><ArrowLeft />{" "}{t("Profil")}</Link></Button>
        <h1 className="page-title">{t("Devenir organisateur")}</h1>
        {isLoading ? (
          <Loading />
        ) : isError ? (
          <EmptyState title={t("Page indisponible")} text={t("Vérifiez votre connexion, puis rouvrez cette page.")} />
        ) : check.suspended ? (
          <EmptyState title={t("Compte suspendu")} text={t("Contactez QR-Event pour en savoir plus.")} />
        ) : check.status === "accepted" ? (
          <EmptyState
            icon={CircleCheck}
            title={t("Vous êtes organisateur")}
            text={t("Vous pouvez publier vos événements et scanner les billets.")}
            action={<Button asChild><Link to="/createevent">{t("Créer un événement")}</Link></Button>}
          />
        ) : check.status === "confirm" ? (
          <ConfirmEmail check={check} />
        ) : check.status === "pending" ? (
          <EmptyState icon={Clock} title={t("Demande en cours d'examen")} text={t("Nous vérifions votre paiement. Vous recevrez une notification et un e-mail dès que c'est fait.")} />
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Remplissez ce formulaire pour publier vos événements.")}{!rules.fee && t(" C'est gratuit pendant le lancement.")}
            </p>
            <Form rules={rules} check={check} />
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default BecomeOrganizerPage;
