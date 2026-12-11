/**
 * Recherche automatique d'événements réels au Cameroun, pour l'administrateur.
 *
 *  1. Brave Search API : quelques recherches (« concert Douala décembre 2026 », …).
 *  2. Lecture des pages trouvées (texte seulement, réseaux sociaux exclus : ils interdisent la collecte).
 *  3. IA (Gemini gratuit, ou Claude) : extraction des événements à venir, uniquement à partir du texte de la page
 *     (rien d'inventé ; e-mail et WhatsApp seulement s'ils y figurent).
 * Le résultat n'est qu'une liste de propositions : l'administrateur vérifie et choisit avant de publier.
 *
 * Variables d'environnement : BRAVE_SEARCH_API_KEY, et GEMINI_API_KEY (gratuit) ou ANTHROPIC_API_KEY ;
 * facultatif : GEMINI_MODEL, ANTHROPIC_MODEL.
 */
const axios = require("axios");
const logger = require("../utils/logger");
const { HttpError } = require("../utils/httpError");
const { SOCIAL_HOSTS } = require("./relayService");

const BRAVE_URL = "https://api.search.brave.com/res/v1/web/search";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-haiku-5-5";
// Gemini (Google AI Studio) : offre gratuite, utilisé en priorité si sa clé est présente
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";
const RATE_LIMIT_RETRIES = 2;
const MAX_PAGES = 12;
const PAGE_TEXT_CHARS = 14000;
const TIME_BUDGET_MS = 85 * 1000;
const CITIES = ["Douala", "Yaoundé", "Bafoussam", "Dschang", "Kribi", "Limbé", "Buea", "Garoua", "Bamenda"];
const MONTHS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const aiReady = () => Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY);

const status = () => ({
  search: Boolean(process.env.BRAVE_SEARCH_API_KEY),
  ai: aiReady(),
  model: process.env.GEMINI_API_KEY ? process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL : process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
});

const notConfigured = (what) =>
  new HttpError(503, `${what} n'est pas configurée sur le serveur. Ajoutez la clé sur Render (voir RELAIS.md), ou importez un fichier.`);

/** Exécute des tâches avec au plus `size` en parallèle. */
const pool = async (items, size, worker) => {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          results[i] = await worker(items[i], i);
        } catch (err) {
          results[i] = { error: err.message };
        }
      }
    })
  );
  return results;
};

/** Requêtes de recherche pour une ville (ou tout le pays) et un mois. */
const buildQueries = ({ city, query, now = new Date() }) => {
  const month = MONTHS_FR[now.getUTCMonth()];
  const nextMonth = MONTHS_FR[(now.getUTCMonth() + 1) % 12];
  const year = now.getUTCFullYear();
  const places = city ? [city] : ["Douala", "Yaoundé", "Cameroun"];
  const kinds = ["concert", "festival", "salon OR foire", "spectacle OR humour", "conférence OR forum"];
  const list = [];
  if (query) list.push(`${query} ${city || "Cameroun"} ${year}`);
  for (const place of places) {
    for (const kind of kinds) list.push(`${kind} ${place} ${month} ${year}`);
    list.push(`événement ${place} ${nextMonth} ${year}`);
    list.push(`agenda culturel ${place}`);
  }
  return [...new Set(list)].slice(0, city ? 8 : 14);
};

/** Une recherche Brave → [{ url, title, description }]. */
const searchWeb = async (q) => {
  const { data } = await axios.get(BRAVE_URL, {
    params: { q, count: 10, search_lang: "fr", safesearch: "moderate" },
    headers: { Accept: "application/json", "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY },
    timeout: 12000,
  });
  return (data?.web?.results || []).map((r) => ({ url: r.url, title: r.title, description: r.description }));
};

const decodeEntities = (s) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/** HTML → texte lisible + contacts trouvés dans les liens (mailto:, wa.me, tel:). */
const htmlToText = (html) => {
  const contacts = new Set();
  for (const m of html.matchAll(/href=["'](mailto:[^"'?]+|https?:\/\/(?:wa\.me|api\.whatsapp\.com)\/[^"']+|tel:[^"']+)/gi)) contacts.add(decodeEntities(m[1]));
  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|nav|footer)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section|article)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return { text, contacts: [...contacts].slice(0, 20) };
};

/** Télécharge une page (HTML seulement, 2 Mo max) et renvoie son texte. */
const fetchPage = async (url) => {
  const { data, headers } = await axios.get(url, {
    timeout: 12000,
    maxContentLength: 2 * 1024 * 1024,
    responseType: "text",
    headers: { "User-Agent": "QR-Event-Agenda/1.0 (+https://projet-qr-event-uzrp.onrender.com)", Accept: "text/html" },
  });
  if (!String(headers["content-type"] || "").includes("html")) throw new Error("pas une page HTML");
  const { text, contacts } = htmlToText(String(data));
  const withContacts = contacts.length ? `${text}\n\nLiens de contact présents sur la page : ${contacts.join(" ; ")}` : text;
  return withContacts.slice(0, PAGE_TEXT_CHARS);
};

const SYSTEM_PROMPT = `Tu extrais des événements publics réels à partir du texte d'une page web, pour un agenda d'événements au Cameroun.
Règles strictes :
- N'utilise QUE ce qui est écrit dans le texte fourni. N'invente rien. Si une information manque, mets null.
- Garde uniquement les événements qui ont lieu au Cameroun (ou en ligne, organisés depuis le Cameroun), à partir d'aujourd'hui.
- "startDate" et "endDate" au format AAAA-MM-JJ ; si l'année n'est pas écrite, déduis-la de la date du jour (prochaine occurrence).
- "time" au format HH:MM (24 h) ou null.
- "organizerName" : la structure ou la personne qui organise (pas la salle, sauf si c'est elle qui organise). Mets null si le texte ne le précise pas : n'invente jamais un nom.
- "organizerEmail" et "organizerWhatsapp" : uniquement s'ils figurent dans le texte ou dans les liens de contact, et s'ils appartiennent à l'organisateur.
- "price" : tel qu'écrit ("5 000 F", "Gratuit", "10 000 à 25 000 F") ou null.
- "category" : un mot parmi : Concert, Festival, Conférence, Salon, Spectacle, Sport, Formation, Gastronomie, Religion, Autre.
- "description" : une ou deux phrases neutres, écrites par toi (pas de copie du texte), 300 caractères max.
- "externalUrl" : le lien de l'annonce ou de la billetterie s'il est dans le texte, sinon null (l'URL de la page sera utilisée).
Réponds uniquement avec du JSON : {"events":[{"name":…,"startDate":…,"endDate":…,"time":…,"city":…,"venue":…,"format":"Présentiel"|"En ligne","price":…,"category":…,"organizerName":…,"organizerEmail":…,"organizerWhatsapp":…,"externalUrl":…,"description":…}]}
S'il n'y a aucun événement, réponds {"events":[]}.`;

/** Lit le JSON renvoyé par le modèle, même entouré de texte. */
const parseModelJson = (text) => {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    return Array.isArray(parsed.events) ? parsed.events : [];
  } catch {
    return [];
  }
};

const askClaude = async (content) => {
  const { data } = await axios.post(
    ANTHROPIC_URL,
    { model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL, max_tokens: 4000, system: SYSTEM_PROMPT, messages: [{ role: "user", content }] },
    {
      headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      timeout: 60000,
    }
  );
  return (data?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
};

/** L'offre gratuite limite les requêtes par minute : sur un 429, on patiente puis on réessaie. */
const askGemini = async (content, attempt = 0) => {
  try {
    const { data } = await axios.post(
      GEMINI_URL,
      {
        model: process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content }],
      },
      { headers: { Authorization: `Bearer ${process.env.GEMINI_API_KEY}` }, timeout: 60000 }
    );
    return data?.choices?.[0]?.message?.content || "";
  } catch (err) {
    if (err.response?.status !== 429 || attempt >= RATE_LIMIT_RETRIES) throw err;
    await new Promise((resolve) => setTimeout(resolve, 5000 * (attempt + 1)));
    return askGemini(content, attempt + 1);
  }
};

/** Demande à l'IA les événements contenus dans un texte. */
const extractEvents = async (text, { sourceUrl = null, now = new Date() } = {}) => {
  if (!aiReady()) throw notConfigured("L'extraction par IA (GEMINI_API_KEY)");
  const ask = process.env.GEMINI_API_KEY ? askGemini : askClaude;
  const answer = await ask(`Date du jour : ${now.toISOString().slice(0, 10)}\nAdresse de la page : ${sourceUrl || "(fichier importé)"}\n\n<texte>\n${text}\n</texte>`);
  return parseModelJson(answer).map((e) => ({ ...e, sourceUrl: sourceUrl || e.externalUrl || null, externalUrl: e.externalUrl || sourceUrl || null }));
};

/** Texte d'un PDF importé (déjà extrait par le navigateur) → propositions. */
const extractFromText = async (text, { now = new Date() } = {}) => {
  const clean = String(text || "").trim();
  if (!clean) return [];
  const chunks = [];
  for (let i = 0; i < clean.length && chunks.length < 6; i += PAGE_TEXT_CHARS) chunks.push(clean.slice(i, i + PAGE_TEXT_CHARS));
  const results = await pool(chunks, 3, (chunk) => extractEvents(chunk, { now }));
  return results.flatMap((r) => (Array.isArray(r) ? r : []));
};

const sameEvent = (a, b) =>
  String(a.name || "").trim().toLowerCase() === String(b.name || "").trim().toLowerCase() && String(a.startDate) === String(b.startDate);

/**
 * Recherche complète.
 * @param {{ city?: string, query?: string }} params
 * @returns {Promise<{ candidates: object[], stats: object }>}
 */
const discover = async ({ city, query, now = new Date() } = {}) => {
  if (!process.env.BRAVE_SEARCH_API_KEY) throw notConfigured("La recherche web (BRAVE_SEARCH_API_KEY)");
  if (!aiReady()) throw notConfigured("L'extraction par IA (GEMINI_API_KEY)");
  const started = Date.now();
  const cleanCity = CITIES.find((c) => c.toLowerCase() === String(city || "").trim().toLowerCase()) || (city ? String(city).trim().slice(0, 40) : null);
  const queries = buildQueries({ city: cleanCity, query: String(query || "").trim().slice(0, 60), now });

  // 1. Recherches (2 à la fois : limite de débit de l'offre gratuite)
  const found = await pool(queries, 2, searchWeb);
  const urls = [];
  const seen = new Set();
  for (const list of found) {
    for (const r of Array.isArray(list) ? list : []) {
      let host;
      try {
        host = new URL(r.url).hostname;
      } catch {
        continue;
      }
      if (SOCIAL_HOSTS.test(host) || seen.has(r.url)) continue;
      seen.add(r.url);
      urls.push(r.url);
    }
  }

  // 2 et 3. Lecture des pages puis extraction, dans le temps imparti
  const pages = urls.slice(0, MAX_PAGES);
  let failedPages = 0;
  const perPage = await pool(pages, process.env.GEMINI_API_KEY ? 2 : 4, async (url) => {
    if (Date.now() - started > TIME_BUDGET_MS) return [];
    try {
      const text = await fetchPage(url);
      if (text.length < 200) return [];
      return await extractEvents(text, { sourceUrl: url, now });
    } catch (err) {
      failedPages += 1;
      logger.warn(`Recherche d'événements : page ignorée (${url}) : ${err.message}`);
      return [];
    }
  });

  const candidates = [];
  for (const list of perPage) for (const e of Array.isArray(list) ? list : []) if (!candidates.some((c) => sameEvent(c, e))) candidates.push(e);
  return {
    candidates,
    stats: { queries: queries.length, pagesFound: urls.length, pagesRead: pages.length - failedPages, seconds: Math.round((Date.now() - started) / 1000) },
  };
};

module.exports = { status, discover, extractFromText, extractEvents, buildQueries, htmlToText, parseModelJson };
