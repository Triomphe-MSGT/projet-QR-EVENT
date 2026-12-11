/**
 * Import d'événements à relayer depuis un fichier préparé par l'administrateur.
 * CSV et Excel : une ligne par événement, colonnes reconnues par leur titre (voir EVENT_TEMPLATE_CSV).
 * PDF : le texte est envoyé au serveur, qui en extrait les événements par IA (si la clé est configurée) ;
 * sinon, un PDF en forme de tableau avec les mêmes titres de colonnes est lu comme un CSV.
 */
import { parseCsv, readPdfLines, readXlsx } from "../invitations/importGuests";
import { t } from "@/i18n";

const strip = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");

// Titres de colonnes acceptés (sans accents, espaces ni ponctuation)
const ALIASES = {
  name: ["nom", "evenement", "titre", "name", "event", "nomdelevenement"],
  startDate: ["date", "datedebut", "datededebut", "debut", "start", "startdate"],
  endDate: ["datefin", "datedefin", "fin", "end", "enddate"],
  time: ["heure", "horaire", "time", "heuredebut"],
  city: ["ville", "city"],
  venue: ["lieu", "salle", "adresse", "venue", "quartier"],
  price: ["prix", "tarif", "price", "entree"],
  category: ["categorie", "category", "type", "genre"],
  organizerName: ["organisateur", "organizer", "organisepar", "organisation"],
  organizerEmail: ["email", "mail", "courriel", "emailorganisateur"],
  organizerWhatsapp: ["whatsapp", "telephone", "tel", "numero", "phone", "contact"],
  externalUrl: ["lien", "url", "site", "annonce", "billetterie", "link", "liendelannonce"],
  sourceUrl: ["source", "sourceurl"],
  description: ["description", "resume", "details"],
  image: ["image", "affiche", "photo", "visuel", "imageurl"],
  format: ["format"],
};

/** Modèle à télécharger (séparateur « ; », lisible par Excel en français). */
export const EVENT_TEMPLATE_CSV = [
  "Nom;Date;Date fin;Heure;Ville;Lieu;Prix;Catégorie;Organisateur;Email;WhatsApp;Lien;Source;Description;Image",
  "Festival Ngondo;20/12/2026;22/12/2026;16:00;Douala;Berges du Wouri;Gratuit;Festival;Assemblée traditionnelle Ngondo;contact@exemple.cm;690000000;https://exemple.cm/ngondo;https://exemple.cm/agenda;Fête traditionnelle sawa au bord du Wouri.;",
].join("\n");

/** Lignes (1re = titres) → propositions d'événements. */
export const rowsToCandidates = (rows) => {
  if (!rows?.length) return [];
  const header = rows[0].map(strip);
  const col = {};
  Object.entries(ALIASES).forEach(([field, names]) => {
    const i = header.findIndex((h) => names.includes(h));
    if (i !== -1) col[field] = i;
  });
  if (col.name === undefined || col.startDate === undefined) return [];
  return rows
    .slice(1)
    .map((row) => {
      const out = {};
      Object.entries(col).forEach(([field, i]) => {
        const value = row[i];
        if (value !== undefined && String(value).trim() !== "") out[field] = String(value).trim();
      });
      return out;
    })
    .filter((c) => c.name);
};

/**
 * @returns {Promise<{ candidates?: object[], pdfText?: string, warning?: string }>}
 *   candidates : lignes lues directement ; pdfText : texte à faire analyser par le serveur.
 */
export const readEventFile = async (file) => {
  const name = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();
  const missing = t("Colonnes « Nom » et « Date » introuvables : partez du modèle à télécharger.");
  if (name.endsWith(".xlsx")) {
    const candidates = rowsToCandidates(await readXlsx(buffer));
    if (!candidates.length) throw new Error(missing);
    return { candidates };
  }
  if (name.endsWith(".xls")) throw new Error(t("Ancien format Excel (.xls) : enregistrez le fichier en .xlsx ou .csv."));
  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    const candidates = rowsToCandidates(parseCsv(new TextDecoder().decode(buffer)));
    if (!candidates.length) throw new Error(missing);
    return { candidates };
  }
  if (name.endsWith(".pdf")) {
    const lines = await readPdfLines(buffer);
    if (!lines.length) throw new Error(t("Ce PDF ne contient pas de texte (photo ou scan) : utilisez un fichier Excel ou CSV."));
    const asTable = rowsToCandidates(lines.map((l) => l.split(" ; ")));
    return { candidates: asTable.length ? asTable : undefined, pdfText: lines.join("\n") };
  }
  throw new Error(t("Format non pris en charge : Excel (.xlsx), CSV ou PDF."));
};
