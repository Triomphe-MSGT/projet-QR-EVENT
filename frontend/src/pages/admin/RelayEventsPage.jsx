import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, ExternalLink, FileUp, Globe, Loader2, Megaphone, RefreshCw, Search } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCategories } from "@/hooks/useCategories";
import { readEventFile, EVENT_TEMPLATE_CSV } from "@/features/relay/importEvents";
import { discoverEvents, extractEventsFromText, getRelayStatus, publishEvents, reviewEvents } from "@/services/relayService";
import { t } from "@/i18n";

const CITIES = ["Douala", "Yaoundé", "Bafoussam", "Dschang", "Kribi", "Limbé", "Buea", "Garoua", "Bamenda"];
const errorText = (err) => err?.response?.data?.error || err?.message || t("Erreur inattendue.");

/** Une ligne est cochée d'office si elle est complète et pas déjà sur QR-Event. */
const withSelection = (list) => list.map((c, i) => ({ ...c, _key: `${Date.now()}-${i}`, _selected: !c.errors?.length && !c.duplicateOf }));

const Field = ({ label, value, onChange, type = "text", className = "" }) => (
  <label className={`block text-xs text-ink-500 ${className}`}>
    {label}
    <Input type={type} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="mt-0.5 h-9 text-sm text-ink-900" />
  </label>
);

/** Une proposition : case à cocher, champs modifiables, erreurs, lien vers l'annonce. */
const CandidateCard = ({ item, categories, onChange }) => {
  const set = (field) => (value) => onChange({ ...item, [field]: value });
  const blocked = item.errors?.length > 0;
  return (
    <li className={`card p-4 ${item._selected ? "ring-1 ring-coral" : ""}`}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 h-5 w-5 accent-[#FF4D3D]"
          checked={item._selected}
          disabled={blocked}
          onChange={(e) => onChange({ ...item, _selected: e.target.checked })}
          aria-label={t("Publier « {0} »", item.name || "sans nom")}
        />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_0.7fr]">
            <Field label={t("Nom")} value={item.name} onChange={set("name")} />
            <Field label={t("Date")} value={item.startDate} onChange={set("startDate")} />
            <Field label={t("Fin (facultatif)")} value={item.endDate} onChange={set("endDate")} />
            <Field label={t("Heure")} value={item.time} onChange={set("time")} />
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <Field label={t("Ville")} value={item.city} onChange={set("city")} />
            <Field label={t("Lieu")} value={item.venue} onChange={set("venue")} />
            <Field label={t("Prix (tel qu'annoncé)")} value={item.price} onChange={set("price")} />
            <label className="block text-xs text-ink-500">
              {t("Catégorie")}
              <select value={item.category || ""} onChange={(e) => set("category")(e.target.value)} className="mt-0.5 h-9 w-full rounded-md border border-input bg-surface px-2 text-sm text-ink-900">
                <option value="">{t("Automatique")}</option>
                {(categories || []).map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label={t("Organisateur")} value={item.organizerName} onChange={set("organizerName")} />
            <Field label={t("E-mail de l'organisateur")} value={item.organizerEmail} onChange={set("organizerEmail")} type="email" />
            <Field label={t("WhatsApp de l'organisateur")} value={item.organizerWhatsapp} onChange={set("organizerWhatsapp")} />
          </div>
          <Field label={t("Lien de l'annonce (où le bouton « Je suis intéressé » envoie)")} value={item.externalUrl} onChange={set("externalUrl")} />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            {(item.sourceUrl || item.externalUrl) && (
              <a href={item.sourceUrl || item.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-coral underline">
                <ExternalLink className="h-3.5 w-3.5" />{" "}{t("Vérifier sur l'annonce d'origine")}
              </a>
            )}
            {item.duplicateOf && (
              <Link to={`/events/${item.duplicateOf}`} className="font-semibold text-amber-700 underline">{t("Déjà sur QR-Event")}</Link>
            )}
            {item.social && <span className="text-ink-500">{t("Lien Facebook/Instagram : vérifiez-le vous-même.")}</span>}
          </div>
          {blocked && (
            <p className="flex items-start gap-1.5 text-sm text-red-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{" "}{t("À corriger :")}{" "}{item.errors.join(", ")}</p>
          )}
          {!blocked && item.warnings?.length > 0 && <p className="text-xs text-ink-500">{item.warnings.join(" · ")}</p>}
        </div>
      </div>
    </li>
  );
};

/**
 * Événements relayés (administrateur) : chercher en ligne ou importer un fichier,
 * vérifier et cocher, puis publier.
 */
const RelayEventsPage = () => {
  const { data: status } = useQuery({ queryKey: ["relayStatus"], queryFn: getRelayStatus });
  const { data: categories } = useCategories();
  const [city, setCity] = useState("");
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [contactVerified, setContactVerified] = useState(false);
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);
  const searchReady = Boolean(status?.search && status?.ai);
  const selected = useMemo(() => items.filter((i) => i._selected), [items]);
  const withContacts = selected.filter((i) => i.organizerEmail || i.organizerWhatsapp).length;

  const run = async (label, fn) => {
    setBusy(label);
    setMessage(null);
    setResult(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ tone: "error", text: errorText(err) });
    } finally {
      setBusy("");
    }
  };

  const search = () =>
    run("search", async () => {
      const data = await discoverEvents({ city: city || undefined, query: keyword || undefined });
      setItems(withSelection(data.candidates));
      setMessage({
        tone: "info",
        text: t("{0} événement{1} trouvé{2} sur {3} page{4} lue{5} ({6} s). Vérifiez chaque ligne avant de publier.", data.candidates.length, data.candidates.length > 1 ? "s" : "", data.candidates.length > 1 ? "s" : "", data.stats.pagesRead, data.stats.pagesRead > 1 ? "s" : "", data.stats.pagesRead > 1 ? "s" : "", data.stats.seconds),
      });
    });

  const importFile = (file) =>
    run("file", async () => {
      const read = await readEventFile(file);
      let candidates = read.candidates;
      if (!candidates && read.pdfText) {
        if (!status?.ai) throw new Error(t("Pour lire un PDF libre, la clé IA doit être configurée. Sinon, utilisez le modèle Excel/CSV, ou un PDF en tableau avec les mêmes colonnes."));
        candidates = (await extractEventsFromText(read.pdfText)).candidates;
      } else {
        candidates = (await reviewEvents(candidates)).candidates;
      }
      setItems(withSelection(candidates));
      setMessage({ tone: "info", text: t("{0} ligne{1} lue{2} dans « {3} ».", candidates.length, candidates.length > 1 ? "s" : "", candidates.length > 1 ? "s" : "", file.name) });
    });

  const recheck = () =>
    run("review", async () => {
      const keep = new Map(items.map((i) => [i._key, i._selected]));
      const { candidates } = await reviewEvents(items.map(({ _key, _selected, ...rest }) => rest));
      setItems(candidates.map((c, idx) => ({ ...c, _key: items[idx]._key, _selected: !c.errors?.length && keep.get(items[idx]._key) !== false && !c.duplicateOf })));
    });

  const publish = () =>
    run("publish", async () => {
      const data = await publishEvents({ candidates: selected.map(({ _key, _selected, ...rest }) => rest), contactVerified });
      setResult(data);
      const done = new Set(data.created.map((c) => c.name));
      setItems((list) => list.filter((i) => !(i._selected && done.has(i.name))));
    });

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${EVENT_TEMPLATE_CSV}`], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "modele-evenements-relayes.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <MainLayout title={t("Événements relayés")}>
      <div className="mx-auto max-w-5xl">
        <Button asChild variant="ghost" className="-ml-3 mb-2"><Link to="/admin"><ArrowLeft />{" "}{t("Administration")}</Link></Button>
        <h1 className="page-title flex items-center gap-2"><Megaphone className="h-7 w-7 text-coral" />{" "}{t("Événements relayés")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-500">
          {t("Publiez des événements réels dont l'organisateur n'est pas encore sur QR-Event. Les visiteurs touchent « Je suis intéressé(e) » : l'annonce d'origine s'ouvre et l'organisateur reçoit un e-mail (au plus un par jour, avec un lien pour se désinscrire ou retirer l'événement).")}
        </p>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <section className="card space-y-3 p-5">
            <p className="flex items-center gap-2 font-semibold"><Globe className="h-5 w-5 text-coral" />{" "}{t("Chercher en ligne")}</p>
            {!searchReady && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {t("Pas encore configuré : ajoutez sur Render")}{" "}{!status?.search && <code>{t("BRAVE_SEARCH_API_KEY")}</code>}
                {!status?.search && !status?.ai && " et "}
                {!status?.ai && <code>{t("GEMINI_API_KEY")}</code>}{" "}{t("(voir RELAIS.md). En attendant, importez un fichier.")}
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block text-xs text-ink-500">
                {t("Ville")}
                <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-0.5 h-10 w-full rounded-md border border-input bg-surface px-2 text-sm text-ink-900">
                  <option value="">{t("Tout le Cameroun")}</option>
                  {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block text-xs text-ink-500">
                {t("Mot-clé (facultatif)")}
                <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder={t("ex. jazz, salon de l'auto")} className="mt-0.5" />
              </label>
            </div>
            <Button type="button" onClick={search} disabled={!searchReady || Boolean(busy)} className="w-full">
              {busy === "search" ? <Loader2 className="animate-spin" /> : <Search />} {busy === "search" ? t("Recherche en cours (jusqu'à 1 min 30)…") : t("Chercher des événements")}
            </Button>
            <p className="text-xs text-ink-400">{t("Facebook et Instagram ne peuvent pas être lus automatiquement : la recherche porte sur les sites web (agendas, billetteries, presse…).")}</p>
          </section>

          <section className="card space-y-3 p-5">
            <p className="flex items-center gap-2 font-semibold"><FileUp className="h-5 w-5 text-coral" />{" "}{t("Importer un fichier")}</p>
            <p className="text-sm text-ink-600">
              {t("Excel (.xlsx) ou CSV : une ligne par événement, avec au moins les colonnes")}{" "}<strong>{t("Nom")}</strong>, <strong>{t("Date")}</strong>, <strong>{t("Ville")}</strong>,
              <strong>{" "}{t("Organisateur")}</strong> et <strong>{t("Lien")}</strong>{t(". PDF : lu par l'IA (ou comme un tableau s'il a les mêmes colonnes).")}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv,.tsv,.txt,.pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) importFile(file);
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => fileRef.current?.click()} disabled={Boolean(busy)}>
                {busy === "file" ? <Loader2 className="animate-spin" /> : <FileUp />}{" "}{t("Choisir un fichier")}
              </Button>
              <Button type="button" variant="outline" onClick={downloadTemplate}><Download />{" "}{t("Modèle CSV")}</Button>
            </div>
          </section>
        </div>

        {message && (
          <p role="status" className={`mt-6 rounded-2xl p-3 text-sm ${message.tone === "error" ? "bg-red-50 text-red-800" : "bg-ink-50 text-ink-700"}`}>{message.text}</p>
        )}

        {result && (
          <section className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-950">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-5 w-5" /> {result.created.length}{" "}{t("événement")}{result.created.length > 1 ? "s" : ""}{" "}{t("publié")}{result.created.length > 1 ? "s" : ""}</p>
            {result.created.length > 0 && (
              <ul className="mt-2 list-inside list-disc">
                {result.created.slice(0, 10).map((c) => <li key={c.id}><Link to={`/events/${c.id}`} className="underline">{c.name}</Link></li>)}
                {result.created.length > 10 && <li>{t("… et")}{" "}{result.created.length - 10} autres</li>}
              </ul>
            )}
            {result.skipped.length > 0 && (
              <p className="mt-2 text-amber-900">{t("Non publiés :")}{" "}{result.skipped.map((s) => `${s.name} (${s.reason})`).join(" ; ")}</p>
            )}
          </section>
        )}

        {items.length > 0 && (
          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-title">{t("À vérifier (")}{items.length})</h2>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setItems((l) => l.map((i) => ({ ...i, _selected: !i.errors?.length && !i.duplicateOf })))}>{t("Tout cocher")}</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setItems((l) => l.map((i) => ({ ...i, _selected: false })))}>{t("Tout décocher")}</Button>
                <Button type="button" variant="outline" size="sm" onClick={recheck} disabled={Boolean(busy)}>
                  {busy === "review" ? <Loader2 className="animate-spin" /> : <RefreshCw />}{" "}{t("Revérifier après correction")}
                </Button>
              </div>
            </div>
            <ul className="mt-4 space-y-3">
              {items.map((item) => (
                <CandidateCard key={item._key} item={item} categories={categories} onChange={(next) => setItems((l) => l.map((i) => (i._key === item._key ? next : i)))} />
              ))}
            </ul>

            <div className="sticky bottom-4 mt-6 rounded-3xl border border-ink-100 bg-surface/95 p-4 shadow-lift backdrop-blur">
              {withContacts > 0 && (
                <label className="mb-3 flex items-start gap-2 text-sm text-ink-700">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#FF4D3D]" checked={contactVerified} onChange={(e) => setContactVerified(e.target.checked)} />
                  {t("J'ai vérifié que les e-mails et numéros WhatsApp (")}{withContacts}{t(") ont été publiés par les organisateurs eux-mêmes. Sans cette case, les événements sont publiés mais aucun e-mail n'est envoyé aux organisateurs.")}
                </label>
              )}
              <Button type="button" size="lg" className="w-full" disabled={!selected.length || Boolean(busy)} onClick={publish}>
                {busy === "publish" ? <Loader2 className="animate-spin" /> : <Megaphone />}{" "}{t("Publier")}{" "}{selected.length}{" "}{t("événement")}{selected.length > 1 ? "s" : ""}
              </Button>
            </div>
          </section>
        )}
      </div>
    </MainLayout>
  );
};

export default RelayEventsPage;
