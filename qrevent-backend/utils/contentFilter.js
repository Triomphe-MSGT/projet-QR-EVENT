/**
 * Filtre des mots à caractère pornographique dans les événements.
 *
 * Reconnaît aussi les écritures détournées (p0rn, p.o.r.n, « p o r n », pooorn) ; les mots
 * entiers seulement, pour ne pas bloquer « Essex » ou « égalité des sexes ».
 * Mots en plus : variable BANNED_WORDS (séparés par des virgules).
 * Les images ne sont pas analysées : le bouton « Signaler » sert à cela.
 */
const { badRequest } = require("./httpError");

const WORDS = [
  "porn", "porno", "pornos", "pornographie", "pornographique", "pornographiques", "pornstar", "pornstars",
  "pornhub", "xvideos", "xnxx", "xhamster", "youporn", "redtube", "brazzers", "onlyfans",
  "xxx", "hentai", "sextape", "sextapes", "sex tape", "sex tapes", "sexshop", "sex shop",
  "gangbang", "bukkake", "partouze", "partouzes", "orgie", "orgies", "orgy",
  "echangisme", "echangiste", "echangistes", "swinger", "swingers",
  "striptease", "strip tease", "stripteaseuse", "stripteaseuses", "lapdance", "lap dance",
  "escort girl", "escort girls", "escort boy", "escort boys", "call girl", "call girls", "callgirl", "callgirls",
  "fellation", "sodomie", "masturbation", "massage erotique", "massages erotiques", "massage sexuel",
  "soiree erotique", "soirees erotiques", "soiree sexe", "sex party", "sexe party", "nu integral",
];

const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s" };

/** Minuscules, sans accents ni ponctuation, écritures détournées ramenées à des lettres. */
const normalize = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/\s+/)
    .map((word) => (/[a-z]/.test(word) && /[0-9@$]/.test(word) ? word.replace(/[013457@$]/g, (c) => LEET[c]) : word))
    .join(" ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\b[a-z](?: [a-z]){2,}\b/g, (letters) => letters.replace(/ /g, "")); // « p o r n » → « porn »

const extraWords = () => (process.env.BANNED_WORDS || "").split(",").map(normalize).filter(Boolean);

/** Premier mot interdit trouvé dans le texte, ou null. */
const findBannedWord = (text) => {
  const clean = normalize(text);
  const stretched = clean.replace(/([a-z])\1{2,}/g, "$1"); // « pooorn » → « porn »
  const haystacks = [` ${clean} `, ` ${stretched} `];
  return [...WORDS, ...extraWords()].find((word) => haystacks.some((h) => h.includes(` ${word} `))) || null;
};

const CHECKED_FIELDS = ["name", "description", "city", "neighborhood", "onlineInstructions", "onlineLink", "replayUrl", "ticketNote"];

/** Refuse un événement dont un texte contient un mot interdit. */
const assertCleanContent = (fields = {}) => {
  for (const key of CHECKED_FIELDS) {
    const word = findBannedWord(fields[key]);
    if (word) {
      throw badRequest(`Le mot « ${word} » n'est pas autorisé : QR-Event n'accepte pas les événements à caractère pornographique ou sexuel.`);
    }
  }
};

module.exports = { findBannedWord, assertCleanContent, normalize };
