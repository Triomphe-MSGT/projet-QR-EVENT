import { useRef, useState } from "react";
import { BookUser, ClipboardPaste, FileSpreadsheet, Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { canPickContacts, formatPhone, normalizeEmail, normalizePhone, parseText, pickContacts, readGuestFile, reviewGuests } from "./importGuests";

const TEMPLATE_CSV = "\uFEFFNom;Téléphone;E-mail;Accompagnants\nJean Mbarga;690 12 34 56;;0\nMarie Ngo;;marie@gmail.com;1\n";

/** Sélecteur « Seul(e) / +1 … +5 » (nombre d'accompagnants autorisés). */
const PlusOnesSelect = ({ value, onChange, id }) => (
  <select
    id={id}
    aria-label="Accompagnants autorisés"
    value={value || 0}
    onChange={(e) => onChange(Number(e.target.value))}
    className="h-12 rounded-xl border border-input bg-background px-3 text-sm"
  >
    {[0, 1, 2, 3, 4, 5].map((n) => (
      <option key={n} value={n}>{n === 0 ? "Seul(e)" : `+${n}`}</option>
    ))}
  </select>
);

const downloadTemplate = () => {
  const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "modele-invites.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const SourceButton = ({ icon: Icon, title, text, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="flex items-start gap-3 rounded-2xl border border-input p-4 text-left transition hover:border-coral disabled:opacity-50"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-coral"><Icon className="h-5 w-5" /></span>
    <span>
      <span className="block text-sm font-semibold">{title}</span>
      <span className="block text-xs text-muted-foreground">{text}</span>
    </span>
  </button>
);

/**
 * Ajout d'invités : contacts du téléphone, fichier (Excel, CSV, PDF), liste collée ou saisie.
 * Étape de vérification obligatoire : doublons, numéros invalides, contacts manquants.
 * @param {object[]} existing  invitations déjà enregistrées (pour repérer les doublons)
 * @param {(guests: object[], send: boolean) => Promise} onConfirm
 */
const ImportGuestsPanel = ({ existing = [], onConfirm, saving }) => {
  const fileRef = useRef(null);
  const [mode, setMode] = useState(null); // null | "paste" | "manual"
  const [paste, setPaste] = useState("");
  const [manual, setManual] = useState({ name: "", phone: "", email: "", plusOnes: 0 });
  const [rows, setRows] = useState([]);
  const [warning, setWarning] = useState("");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const [send, setSend] = useState(true);

  const reviewed = reviewGuests(rows, existing);
  const valid = reviewed.filter((g) => !g.issue);

  const addRows = (guests, note = "") => {
    setRows((r) => [...r, ...guests]);
    setWarning(note);
    setError("");
    setMode(null);
  };

  const fromContacts = async () => {
    try {
      const picked = await pickContacts();
      if (picked.length) addRows(picked);
    } catch (err) {
      if (err?.name !== "AbortError") setError("Impossible d'ouvrir vos contacts.");
    }
  };

  const fromFile = async (file) => {
    if (!file) return;
    setReading(true);
    setError("");
    try {
      const { guests, warning: note } = await readGuestFile(file);
      if (!guests.length) setError(note || "Aucun invité trouvé dans ce fichier.");
      else addRows(guests, note);
    } catch (err) {
      setError(err.message || "Lecture du fichier impossible.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const fromPaste = () => {
    const guests = parseText(paste);
    if (!guests.length) return setError("Aucun invité reconnu. Écrivez une personne par ligne : nom, numéro ou e-mail.");
    setPaste("");
    return addRows(guests);
  };

  const fromManual = () => {
    const guest = { name: manual.name.trim(), phone: normalizePhone(manual.phone), email: normalizeEmail(manual.email), rawPhone: manual.phone, plusOnes: manual.plusOnes };
    if (!guest.name) return setError("Indiquez le nom de l'invité.");
    if (!guest.phone && !guest.email) return setError("Indiquez un numéro valide ou un e-mail.");
    setManual({ name: "", phone: "", email: "", plusOnes: 0 });
    setRows((r) => [...r, guest]);
    setError("");
    return undefined;
  };

  const editRow = (index, key, value) =>
    setRows((r) =>
      r.map((g, i) => {
        if (i !== index) return g;
        if (key === "phone") return { ...g, rawPhone: value, phone: normalizePhone(value) };
        if (key === "email") return { ...g, email: normalizeEmail(value), rawEmail: value };
        return { ...g, [key]: value };
      })
    );
  const removeRow = (index) => setRows((r) => r.filter((_, i) => i !== index));

  const confirm = async () => {
    await onConfirm(valid.map(({ name, phone, email, plusOnes }) => ({ name, phone, email, plusOnes: plusOnes || 0 })), send);
    setRows([]);
    setWarning("");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {canPickContacts() && <SourceButton icon={BookUser} title="Mes contacts" text="Cochez vos invités dans le répertoire du téléphone." onClick={fromContacts} />}
        <SourceButton icon={FileSpreadsheet} title={reading ? "Lecture…" : "Fichier Excel, CSV ou PDF"} text="Colonnes Nom, Téléphone, E-mail détectées automatiquement." onClick={() => fileRef.current?.click()} disabled={reading} />
        <SourceButton icon={ClipboardPaste} title="Coller une liste" text="Une personne par ligne : « Jean Mbarga, 690 12 34 56 »." onClick={() => setMode(mode === "paste" ? null : "paste")} />
        <SourceButton icon={UserPlus} title="Ajouter une personne" text="Nom, numéro ou e-mail, et accompagnants (+1…)." onClick={() => setMode(mode === "manual" ? null : "manual")} />
      </div>
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.txt,.pdf" className="hidden" onChange={(e) => fromFile(e.target.files?.[0])} />
      <p className="text-xs text-muted-foreground">
        Pas encore de liste ? <button type="button" onClick={downloadTemplate} className="font-semibold text-coral hover:underline">Télécharger le modèle</button> (s'ouvre dans Excel).
        {!canPickContacts() && " Le choix dans les contacts n'est possible que sur Android (Chrome)."}
      </p>

      {mode === "paste" && (
        <div className="space-y-2 rounded-2xl bg-secondary p-4">
          <Label htmlFor="paste-guests">Collez votre liste</Label>
          <Textarea id="paste-guests" rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"Jean Mbarga, 690 12 34 56\nMarie Ngo, marie@gmail.com, +1"} />
          <p className="text-xs text-muted-foreground">Ajoutez « +1 » ou « +2 » en fin de ligne pour autoriser des accompagnants.</p>
          <Button type="button" onClick={fromPaste}>Lire la liste</Button>
        </div>
      )}

      {mode === "manual" && (
        <div className="grid gap-2 rounded-2xl bg-secondary p-4 sm:grid-cols-[1.2fr_1fr_1fr_auto_auto] sm:items-end">
          <div><Label htmlFor="m-name">Nom</Label><Input id="m-name" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} /></div>
          <div><Label htmlFor="m-phone">Téléphone</Label><Input id="m-phone" type="tel" value={manual.phone} onChange={(e) => setManual({ ...manual, phone: e.target.value })} placeholder="6XX XX XX XX" /></div>
          <div><Label htmlFor="m-email">E-mail</Label><Input id="m-email" type="email" value={manual.email} onChange={(e) => setManual({ ...manual, email: e.target.value })} /></div>
          <div><Label htmlFor="m-plus">Accompagnants</Label><PlusOnesSelect id="m-plus" value={manual.plusOnes} onChange={(n) => setManual({ ...manual, plusOnes: n })} /></div>
          <Button type="button" onClick={fromManual}><Plus /> Ajouter</Button>
        </div>
      )}

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {reviewed.length > 0 && (
        <div className="rounded-2xl border border-input">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-input p-4">
            <p className="font-semibold">
              Vérifiez la liste : {valid.length} invité{valid.length > 1 ? "s" : ""} prêt{valid.length > 1 ? "s" : ""}
              {reviewed.length - valid.length > 0 && <span className="font-normal text-muted-foreground"> · {reviewed.length - valid.length} à corriger ou ignorés</span>}
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => setRows([])}>Tout effacer</Button>
          </div>
          {warning && <p className="border-b border-input bg-orange-50 p-3 text-sm text-orange-900">{warning}</p>}
          <ul className="max-h-[420px] divide-y divide-input overflow-y-auto">
            {reviewed.map((g, i) => (
              <li key={g.key} className={`grid gap-2 p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto_auto] sm:items-center ${g.issue ? "bg-red-50/50" : ""}`}>
                <Input aria-label="Nom" value={g.name} onChange={(e) => editRow(i, "name", e.target.value)} />
                <Input aria-label="Téléphone" value={g.rawPhone ?? (g.phone ? formatPhone(g.phone) : "")} onChange={(e) => editRow(i, "phone", e.target.value)} placeholder="Téléphone" />
                <Input aria-label="E-mail" value={g.rawEmail ?? g.email ?? ""} onChange={(e) => editRow(i, "email", e.target.value)} placeholder="E-mail" />
                <PlusOnesSelect value={g.plusOnes} onChange={(n) => editRow(i, "plusOnes", n)} />
                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  {g.issue && <span className={`text-xs font-medium ${g.duplicate ? "text-ink-500" : "text-red-700"}`}>{g.issue}</span>}
                  <Button type="button" variant="ghost" size="icon" aria-label={`Retirer ${g.name}`} onClick={() => removeRow(i)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-input p-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={send} onChange={(e) => setSend(e.target.checked)} className="h-4 w-4 accent-coral" />
              Envoyer l'invitation par e-mail à ceux qui en ont un
            </label>
            <Button type="button" onClick={confirm} disabled={!valid.length || saving}>
              {saving ? <Loader2 className="animate-spin" /> : `Ajouter ${valid.length} invité${valid.length > 1 ? "s" : ""}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImportGuestsPanel;
