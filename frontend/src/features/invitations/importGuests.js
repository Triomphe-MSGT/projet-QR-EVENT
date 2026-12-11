import { t } from "@/i18n";
/**
 * Import d'une liste d'invités : contacts du téléphone, Excel (.xlsx), CSV, PDF ou texte collé.
 * Tout se passe dans le navigateur ; le résultat est une liste { name, phone, email } à vérifier.
 *
 * - Excel : lu sans bibliothèque (le .xlsx est un zip, décompressé avec DecompressionStream).
 * - PDF   : pdf.js est chargé à la demande depuis un CDN, seulement si l'organisateur choisit un PDF.
 *           Un PDF scanné (photo) ne contient pas de texte : il ne peut pas être lu.
 * - Contacts : API « Contact Picker » (Chrome / Samsung Internet sur Android uniquement).
 */

// --- Coordonnées ------------------------------------------------------------------

/** Même règle que le serveur (utils/contact.js) : 237XXXXXXXXX, ou null. */
export const normalizePhone = (value) => {
  if (value == null) return null;
  let digits = String(value).replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  digits = digits.replace(/\D/g, "");
  if (/^[62]\d{8}$/.test(digits)) return `237${digits}`;
  if (/^237[62]\d{8}$/.test(digits)) return digits;
  if (/^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith("237")) return digits;
  return null;
};

const EMAIL_RE = /[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}/i;
export const normalizeEmail = (value) => {
  const match = String(value || "").trim().toLowerCase().match(EMAIL_RE);
  return match ? match[0] : null;
};

/** « 237690123456 » → « +237 6 90 12 34 56 » (affichage). */
export const formatPhone = (phone) => {
  if (!phone) return "";
  const m = /^237(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+237 ${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : `+${phone}`;
};

const PHONE_CHUNK_RE = /(\+?\d[\d\s.\-()]{7,}\d)/;
// « +1 », « +2 » en fin de champ = nombre d'accompagnants (un seul chiffre, pour ne pas confondre avec +237…)
const PLUS_ONES_RE = /(?:^|[\s,;(])\+([1-9])\s*\)?\s*(?=$|[,;])/;
export const MAX_PLUS_ONES = 10;
const toPlusOnes = (value) => {
  const n = Number.parseInt(String(value ?? "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_PLUS_ONES) : 0;
};

const cleanName = (value) =>
  String(value || "")
    .replace(PLUS_ONES_RE, " ")
    .replace(EMAIL_RE, " ")
    .replace(PHONE_CHUNK_RE, " ")
    .replace(/^[\s\d.)\-–•*]+/, "") // numérotation « 1. », puces
    .replace(/[,;|\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

/** Une ligne de texte libre → invité (« Jean Mbarga, 690 12 34 56 »). */
export const guestFromText = (line) => {
  const raw = String(line || "");
  const plus = raw.match(PLUS_ONES_RE);
  const plusOnes = plus ? Number(plus[1]) : 0;
  const text = plus ? raw.replace(PLUS_ONES_RE, " ") : raw;
  const email = normalizeEmail(text);
  const phoneMatch = text.replace(EMAIL_RE, " ").match(PHONE_CHUNK_RE);
  const phone = phoneMatch ? normalizePhone(phoneMatch[1]) : null;
  const name = cleanName(text);
  if (!name && !phone && !email) return null;
  return { name, phone, email, rawPhone: phoneMatch ? phoneMatch[1].trim() : "", plusOnes };
};

/** Texte collé (une personne par ligne). */
export const parseText = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map(guestFromText)
    .filter(Boolean);

// --- Tableaux (Excel, CSV) ---------------------------------------------------------

const HEADER_RULES = {
  name: /^(nom|noms|name|full ?name|nom complet|invit[ée]s?|pr[ée]nom et nom|nom et pr[ée]nom|contact)$/i,
  first: /^(pr[ée]nom|first ?name)$/i,
  last: /^(nom de famille|last ?name|surname)$/i,
  phone: /(t[ée]l[ée]phone|^t[ée]l\.?$|phone|mobile|portable|num[ée]ro|whatsapp|contact t[ée]l)/i,
  email: /(e-?mail|courriel|mail)/i,
  plusOnes: /(accompagn|^\+ ?1$|^\+1s?$|invit[ée]s? suppl|places? suppl)/i,
};

const findHeader = (rows) => {
  for (let r = 0; r < Math.min(rows.length, 5); r += 1) {
    const cells = rows[r].map((c) => String(c ?? "").trim());
    const map = {};
    cells.forEach((cell, i) => {
      for (const [key, re] of Object.entries(HEADER_RULES)) {
        if (map[key] === undefined && re.test(cell)) {
          map[key] = i;
          break;
        }
      }
    });
    if ((map.name !== undefined || map.first !== undefined || map.last !== undefined) && (map.phone !== undefined || map.email !== undefined)) {
      return { row: r, map };
    }
  }
  return null;
};

/** Lignes d'un tableau → invités. Repère les colonnes Nom / Téléphone / E-mail, sinon devine. */
export const rowsToGuests = (rows) => {
  const clean = (rows || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? "").trim()));
  const header = findHeader(clean);
  if (!header) return clean.map((r) => guestFromText(r.join(" ; "))).filter(Boolean);

  const { map } = header;
  return clean
    .slice(header.row + 1)
    .map((r) => {
      const get = (key) => (map[key] === undefined ? "" : String(r[map[key]] ?? "").trim());
      const name = get("name") || [get("first"), get("last")].filter(Boolean).join(" ");
      const rawPhone = get("phone");
      return {
        name: cleanName(name) || cleanName(r.join(" ")),
        phone: normalizePhone(rawPhone),
        email: normalizeEmail(get("email")),
        rawPhone,
        plusOnes: toPlusOnes(get("plusOnes")),
      };
    })
    .filter((g) => g.name || g.phone || g.email);
};

/** CSV / TSV (séparateur ; , ou tabulation détecté), guillemets gérés. */
export const parseCsv = (text) => {
  const first = String(text || "").split(/\r?\n/, 1)[0] || "";
  const counts = [";", ",", "\t"].map((d) => [d, first.split(d).length]);
  const delimiter = counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const src = String(text || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

// --- Lecteur .xlsx minimal (zip + XML) ----------------------------------------------

const decodeXml = (s) =>
  String(s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&");

const inflateRaw = async (bytes) => {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Fichiers d'un zip : { nom: Uint8Array } (seulement ceux demandés par `want`). */
const unzip = async (buffer, want) => {
  const bytes = new Uint8Array(buffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(t("Ce fichier n'est pas un fichier Excel valide."));
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const files = {};
  for (let n = 0; n < count; n += 1) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const compSize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const localOffset = dv.getUint32(p + 42, true);
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!want(name)) continue;
    const lNameLen = dv.getUint16(localOffset + 26, true);
    const lExtraLen = dv.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const data = bytes.subarray(start, start + compSize);
    files[name] = method === 0 ? data : await inflateRaw(data);
  }
  return files;
};

const colIndex = (ref) => {
  const letters = /^[A-Z]+/.exec(ref || "")?.[0] || "A";
  return [...letters].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
};

/** Première feuille d'un .xlsx → tableau de lignes. */
export const readXlsx = async (buffer) => {
  const files = await unzip(buffer, (n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const decoder = new TextDecoder();
  const sheetName = Object.keys(files)
    .filter((n) => n.startsWith("xl/worksheets/"))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)[1]) - Number(/(\d+)\.xml$/.exec(b)[1]))[0];
  if (!sheetName) throw new Error(t("Aucune feuille trouvée dans ce fichier Excel."));

  const shared = [];
  if (files["xl/sharedStrings.xml"]) {
    const xml = decoder.decode(files["xl/sharedStrings.xml"]);
    for (const si of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      const text = [...si[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join("");
      shared.push(text);
    }
  }

  const xml = decoder.decode(files[sheetName]);
  const rows = [];
  for (const rowMatch of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const c of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const body = c[2] || "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      let value = "";
      if (type === "s") value = shared[Number(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1])] ?? "";
      else if (type === "inlineStr") value = [...body.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join("");
      else {
        value = decodeXml(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
        // Numéros enregistrés comme nombres : 6.9012345E8 → 690123450
        if (/^-?\d+(\.\d+)?E\+?\d+$/i.test(value)) value = String(Math.round(Number(value)));
        else if (/^\d+\.0+$/.test(value)) value = value.replace(/\.0+$/, "");
      }
      const index = ref ? colIndex(ref) : row.length;
      row[index] = value;
    }
    rows.push(Array.from(row, (v) => v ?? ""));
  }
  return rows;
};

// --- PDF (pdf.js chargé à la demande) -----------------------------------------------

const PDFJS_VERSION = "4.10.38";
const PDFJS_BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build`;

/** Texte d'un PDF, ligne par ligne. Vide si le PDF est une image scannée. */
export const readPdfLines = async (buffer) => {
  const pdfjs = await import(/* @vite-ignore */ `${PDFJS_BASE}/pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const lines = [];
  for (let n = 1; n <= pdf.numPages; n += 1) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    // Regroupe les morceaux de texte par ligne (même position verticale)
    const byY = new Map();
    content.items.forEach((item) => {
      if (!item.str?.trim()) return;
      const y = Math.round(item.transform[5]);
      const key = [...byY.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      byY.set(key, [...(byY.get(key) || []), { x: item.transform[4], s: item.str }]);
    });
    [...byY.entries()]
      .sort((a, b) => b[0] - a[0])
      .forEach(([, parts]) => lines.push(parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(" ; ")));
  }
  return lines;
};

// --- Contacts du téléphone ----------------------------------------------------------

export const canPickContacts = () => typeof navigator !== "undefined" && "contacts" in navigator && "ContactsManager" in window;

/** Ouvre le répertoire du téléphone ; l'organisateur choisit lui-même les contacts partagés. */
export const pickContacts = async () => {
  const contacts = await navigator.contacts.select(["name", "tel", "email"], { multiple: true });
  return contacts.map((c) => {
    const rawPhone = (c.tel || [])[0] || "";
    return { name: cleanName((c.name || [])[0] || ""), phone: normalizePhone(rawPhone), email: normalizeEmail((c.email || [])[0]), rawPhone };
  });
};

// --- Fichier → invités --------------------------------------------------------------

/**
 * @returns {Promise<{ guests: object[], warning?: string }>}
 */
export const readGuestFile = async (file) => {
  const name = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();
  if (name.endsWith(".xlsx")) return { guests: rowsToGuests(await readXlsx(buffer)) };
  if (name.endsWith(".xls")) {
    throw new Error(t("Ancien format Excel (.xls) : dans Excel, faites « Enregistrer sous » au format .xlsx ou .csv."));
  }
  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    const text = new TextDecoder().decode(buffer);
    return { guests: name.endsWith(".txt") ? parseText(text) : rowsToGuests(parseCsv(text)) };
  }
  if (name.endsWith(".pdf")) {
    const lines = await readPdfLines(buffer);
    if (!lines.length) {
      return { guests: [], warning: t("Ce PDF ne contient pas de texte (c'est sans doute une photo ou un scan). Utilisez Excel, la saisie ou vos contacts.") };
    }
    const rows = lines.map((l) => l.split(" ; "));
    const viaHeader = rowsToGuests(rows);
    return { guests: viaHeader.length ? viaHeader : parseText(lines.join("\n")), warning: t("Vérifiez bien la liste : la lecture d'un PDF peut être imparfaite.") };
  }
  throw new Error(t("Format non pris en charge : utilisez un fichier Excel (.xlsx), CSV ou PDF."));
};

// --- Vérification avant enregistrement -----------------------------------------------

/**
 * Marque chaque invité : problème éventuel et doublons (dans la liste ou déjà invités).
 * @param {object[]} guests
 * @param {object[]} existing invitations déjà enregistrées ({ phone, email })
 */
export const reviewGuests = (guests, existing = []) => {
  const seen = new Set(existing.flatMap((i) => [i.phone && `p:${i.phone}`, i.email && `e:${i.email}`]).filter(Boolean));
  return guests.map((g, index) => {
    const phone = g.phone || normalizePhone(g.rawPhone);
    const email = g.email || null;
    let issue = null;
    if (!g.name) issue = t("Nom manquant");
    else if (!phone && !email) issue = g.rawPhone ? t("Numéro invalide") : t("Numéro ou e-mail manquant");
    const keys = [phone && `p:${phone}`, email && `e:${email}`].filter(Boolean);
    const duplicate = !issue && keys.some((k) => seen.has(k));
    if (!issue && !duplicate) keys.forEach((k) => seen.add(k));
    return { ...g, phone, email, key: `${index}-${g.name}-${phone || email || ""}`, issue: issue || (duplicate ? t("Déjà dans la liste") : null), duplicate };
  });
};

/** Message d'invitation prêt pour WhatsApp. */
export const whatsappInviteUrl = ({ phone, name, eventName, when, url }) => {
  const text = t("Bonjour {0}, vous êtes invité(e) à « {1} »{2}. Confirmez votre présence ici : {3}", name, eventName, when ? `, ${when}` : "", url);
  return `https://wa.me/${phone || ""}?text=${encodeURIComponent(text)}`;
};
