/**
 * Événements relayés : des événements réels trouvés en ligne (recherche automatique ou fichier
 * importé), publiés par un administrateur, alors que leur organisateur n'est pas sur QR-Event.
 *
 *  - Pas d'inscription ni de billet : « Je suis intéressé » ouvre l'annonce d'origine.
 *  - Chaque intérêt est compté une fois par personne ; l'organisateur en est informé par e-mail,
 *    au plus une fois par jour, et seulement si son e-mail a été publié par lui-même.
 *  - Chaque e-mail contient un lien pour ne plus en recevoir ou retirer l'événement.
 */
const crypto = require("crypto");
const Event = require("../models/event");
const Category = require("../models/category");
const RelayInterest = require("../models/relayInterest");
const { sendEmail } = require("./emailService");
const { runInBackground } = require("./notificationService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { badRequest, notFound } = require("../utils/httpError");
const { normalizeEmail, normalizePhone, normalizeUrl } = require("../utils/contact");
const { findBannedWord } = require("../utils/contentFilter");
const { normalizeCity } = require("../utils/city");
const { parseTime } = require("../utils/eventTime");
const { siteUrl } = require("../utils/publicUrl");
const logger = require("../utils/logger");
const { enrichFromAnnounce } = require("./announceImage");
const User = require("../models/user");
const { HttpError } = require("../utils/httpError");
const { destroyAssets } = require("../utils/cloudinaryAssets");

const DAY_MS = 24 * 3600 * 1000;
const MAX_PUBLISH = 200;
const DEFAULT_DESCRIPTION = "Événement relayé par QR-Event. Informations et billets sur le site de l'organisateur.";
// Réseaux sociaux : liens acceptés comme annonce, mais leurs pages ne sont pas lues automatiquement
const SOCIAL_HOSTS = /(^|\.)(facebook|fb|instagram|tiktok|twitter|x|threads)\.com$/i;

// « Inconnu », « Non précisé », « N/A »… écrits à la place d'un nom
const UNKNOWN_NAME = /^\(?(inconnue?|unknown|non (pr[ée]cis[ée]e?|indiqu[ée]e?|communiqu[ée]e?|renseign[ée]e?)|n\/?a|null|organisateur|-+|\?+)\)?$/i;

const newToken = () => crypto.randomBytes(18).toString("base64url");
const clip = (v, n) => (v == null ? "" : String(v).trim().replace(/\s+/g, " ").slice(0, n));
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MONTHS = {
  janvier: 1, janv: 1, jan: 1, fevrier: 2, février: 2, fevr: 2, févr: 2, fev: 2, fév: 2, mars: 3, mar: 3, avril: 4, avr: 4,
  mai: 5, juin: 6, juillet: 7, juil: 7, aout: 8, août: 8, septembre: 9, sept: 9, sep: 9, octobre: 10, oct: 10,
  novembre: 11, nov: 11, decembre: 12, décembre: 12, dec: 12, déc: 12,
};

/**
 * Date d'un fichier ou de l'IA → Date UTC à minuit, ou null.
 * Accepte 2026-12-20, 20/12/2026, 20-12-26, « 20 décembre 2026 », un numéro de jour Excel.
 */
const parseDate = (value) => {
  if (value == null || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  const s = String(value).trim().toLowerCase();
  let y;
  let m;
  let d;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) [, y, m, d] = match.map(Number);
  else if ((match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) {
    [, d, m, y] = match.map(Number);
    if (y < 100) y += 2000;
  } else if ((match = s.match(/^(?:[a-zéû]+\.?\s+)?(\d{1,2})(?:er)?\s+([a-zéûô.]+)\s+(\d{4})$/))) {
    d = Number(match[1]);
    m = MONTHS[match[2].replace(/\.$/, "")];
    y = Number(match[3]);
  } else if (/^\d{5}(\.\d+)?$/.test(s)) {
    // Numéro de série Excel (jours depuis le 30/12/1899)
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * DAY_MS);
    return date;
  }
  if (!y || !m || !d || m > 12 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCDate() === d ? date : null;
};

/** « 5 000 F », « 5000 », « Gratuit » → { price, priceInfo }. */
const parsePrice = (value) => {
  const text = clip(value, 60);
  if (!text) return { price: null, priceInfo: null };
  if (/gratuit|free|entrée libre|entree libre/i.test(text)) return { price: 0, priceInfo: "Gratuit" };
  const numbers = (text.replace(/(\d)[\s.  ](?=\d{3}\b)/g, "$1").match(/\d+/g) || []).map(Number).filter((n) => n > 0);
  if (numbers.length === 1 && /^[\d\s.,  ]*(f|fcfa|f cfa|xaf|francs?)?\s*$/i.test(text)) return { price: numbers[0], priceInfo: null };
  return { price: numbers.length ? Math.min(...numbers) : null, priceInfo: text };
};

/** Catégorie à partir d'un nom ou d'un identifiant ; sinon « Autre » ou la première. */
const resolveCategory = (value, categories) => {
  const wanted = clip(value, 60).toLowerCase();
  const byId = categories.find((c) => String(c._id) === wanted);
  if (byId) return byId._id;
  const byName = wanted && categories.find((c) => c.name.toLowerCase() === wanted);
  if (byName) return byName._id;
  const partial = wanted && categories.find((c) => wanted.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(wanted));
  if (partial) return partial._id;
  return null;
};

/**
 * Vérifie et met en forme une proposition d'événement (recherche ou fichier).
 * @returns {{ fields: object|null, errors: string[], warnings: string[] }}
 */
const normalizeCandidate = (raw = {}, { categories = [], now = new Date() } = {}) => {
  const errors = [];
  const warnings = [];
  const name = clip(raw.name, 150);
  if (name.length < 3) errors.push("nom manquant");

  const startDate = parseDate(raw.startDate);
  if (!startDate) errors.push("date de début invalide");
  let endDate = parseDate(raw.endDate);
  if (endDate && startDate && endDate < startDate) endDate = null;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (startDate && (endDate || startDate) < today) errors.push("événement déjà passé");

  const time = raw.time && parseTime(clip(raw.time, 5).replace("h", ":")) ? clip(raw.time, 5).replace("h", ":") : null;
  const endTime = raw.endTime && parseTime(clip(raw.endTime, 5).replace("h", ":")) ? clip(raw.endTime, 5).replace("h", ":") : null;

  const online = /en ligne|online|virtuel/i.test(String(raw.format || ""));
  const city = online ? null : normalizeCity(clip(raw.city, 60)) || null;
  if (!online && !city) errors.push("ville manquante");

  const externalUrl = normalizeUrl(raw.externalUrl || raw.url || raw.sourceUrl);
  if (!externalUrl) errors.push("lien de l'annonce manquant ou invalide");
  const sourceUrl = normalizeUrl(raw.sourceUrl) || externalUrl;

  // Organisateur non précisé : publié quand même, affiché « Organisateur (inconnu) »
  const givenName = clip(raw.organizerName ?? raw.organizer, 120);
  const organizerName = UNKNOWN_NAME.test(givenName) ? "" : givenName;
  if (!organizerName) warnings.push("organisateur non précisé : affiché « Organisateur (inconnu) »");
  const email = normalizeEmail(raw.organizerEmail ?? raw.email);
  if ((raw.organizerEmail ?? raw.email) && !email) warnings.push("e-mail ignoré (invalide)");
  const whatsapp = normalizePhone(raw.organizerWhatsapp ?? raw.whatsapp);
  if ((raw.organizerWhatsapp ?? raw.whatsapp) && !whatsapp) warnings.push("WhatsApp ignoré (numéro invalide)");
  if (!email) warnings.push("pas d'e-mail : l'organisateur ne sera pas prévenu automatiquement");

  const category = resolveCategory(raw.category, categories) || resolveCategory("Autre", categories) || categories[0]?._id || null;
  if (!category) errors.push("aucune catégorie disponible");

  const { price, priceInfo } = parsePrice(raw.price);

  return {
    errors,
    warnings,
    fields: errors.length
      ? null
      : {
          name,
          startDate,
          endDate,
          time,
          endTime,
          format: online ? "En ligne" : "Présentiel",
          city,
          neighborhood: clip(raw.venue ?? raw.neighborhood, 120) || null,
          country: "Cameroun",
          price,
          priceInfo: priceInfo || (price == null ? "Voir l'annonce" : null),
          category,
          description: clip(raw.description, 600) || DEFAULT_DESCRIPTION,
          externalUrl,
          sourceUrl,
          externalOrganizer: { name: organizerName || null, email: email || null, whatsapp: whatsapp || null },
        },
  };
};

/**
 * Un événement du même nom, le même jour, existe-t-il déjà ?
 * (Pas de comparaison par lien : une page d'agenda annonce souvent plusieurs événements.)
 */
const findDuplicate = async ({ name, startDate }) => {
  const dayEnd = new Date(startDate.getTime() + DAY_MS);
  return Event.findOne({
    startDate: { $gte: startDate, $lt: dayEnd },
    name: new RegExp(`^\\s*${escapeRegex(name)}\\s*$`, "i"),
  })
    .select("_id name")
    .lean();
};

/** Indique, pour une liste de propositions, celles qui sont déjà sur QR-Event et celles qui sont incomplètes. */
const reviewCandidates = async (candidates = [], { now = new Date() } = {}) => {
  const categories = await Category.find().select("_id name").lean();
  const out = [];
  for (const raw of candidates.slice(0, MAX_PUBLISH)) {
    const { fields, errors, warnings } = normalizeCandidate(raw, { categories, now });
    const duplicate = fields ? await findDuplicate(fields) : null;
    const day = (d) => (d ? d.toISOString().slice(0, 10) : null);
    out.push({
      ...raw,
      // Valeurs remises en forme (ex. date Excel 46376 → 2026-12-20) pour que l'admin voie ce qui sera publié
      ...(fields ? { startDate: day(fields.startDate), endDate: day(fields.endDate), time: fields.time, city: fields.city || raw.city || null } : {}),
      category: fields ? String(fields.category) : raw.category || null,
      errors,
      warnings,
      duplicateOf: duplicate ? String(duplicate._id) : null,
      social: (() => {
        try {
          return SOCIAL_HOSTS.test(new URL(fields?.externalUrl || raw.externalUrl).hostname);
        } catch {
          return false;
        }
      })(),
    });
  }
  return out;
};

/**
 * Publie les propositions validées par l'administrateur.
 * @param {object[]} candidates
 * @param {object}   admin              utilisateur administrateur (devient « organizer » technique)
 * @param {boolean}  contactVerified    l'admin confirme que les coordonnées sont publiées par l'organisateur
 */
const publish = async ({ candidates = [], admin, contactVerified = false, now = new Date() }) => {
  if (!Array.isArray(candidates) || !candidates.length) throw badRequest("Aucun événement à publier.");
  if (candidates.length > MAX_PUBLISH) throw badRequest(`${MAX_PUBLISH} événements au plus par envoi.`);
  const categories = await Category.find().select("_id name").lean();

  const created = [];
  const skipped = [];
  const withImages = [];
  for (const raw of candidates) {
    const label = clip(raw.name, 80) || "(sans nom)";
    const { fields, errors } = normalizeCandidate(raw, { categories, now });
    if (!fields) {
      skipped.push({ name: label, reason: errors.join(", ") });
      continue;
    }
    const banned = findBannedWord(`${fields.name}\n${fields.description || ""}`);
    if (banned) {
      skipped.push({ name: label, reason: `contenu interdit (« ${banned} »)` });
      continue;
    }
    if (await findDuplicate(fields)) {
      skipped.push({ name: label, reason: "déjà sur QR-Event" });
      continue;
    }
    const hasContact = Boolean(fields.externalOrganizer.email || fields.externalOrganizer.whatsapp);
    try {
      const event = await new Event({
        ...fields,
        organizer: admin.id || admin._id,
        visibility: "public",
        qrOption: false,
        relayed: true,
        contactVerified: Boolean(contactVerified) && hasContact,
        relayToken: newToken(),
      }).save();
      created.push({ id: String(event._id), name: event.name });
      withImages.push({ event, image: normalizeUrl(raw.image) || null });
    } catch (err) {
      skipped.push({ name: label, reason: err.message });
    }
  }
  logger.info(`Événements relayés publiés : ${created.length}, ignorés : ${skipped.length}`);
  // Images des annonces : en arrière-plan, une à la fois (la publication répond tout de suite)
  if (withImages.length) {
    runInBackground("images et descriptions des événements relayés", async () => {
      for (const { event, image } of withImages) {
        // Description de l'annonce seulement si l'administrateur n'en a pas saisi (description par défaut)
        await enrichFromAnnounce(event, { image, replaceDescription: (d) => !d || d === DEFAULT_DESCRIPTION });
      }
    });
  }
  return { created, skipped };
};

/** E-mail à l'organisateur : des personnes s'intéressent à son événement. */
const interestEmail = (event, count) => {
  const total = event.interest?.total || count;
  const people = count > 1 ? `${count} personnes ont` : "Une personne a";
  return buildSimpleEmail({
    title: `${people} cliqué « Je suis intéressé » pour ${event.name}`,
    lines: [
      `Bonjour${event.externalOrganizer?.name ? ` ${event.externalOrganizer.name}` : ""},`,
      `QR-Event, plateforme camerounaise de billetterie, fait découvrir votre événement « ${event.name} » à partir des informations que vous avez publiées${event.sourceUrl ? ` (${event.sourceUrl})` : ""}.`,
      `${people} manifesté son intérêt depuis notre dernier message (${total} au total) et ${count > 1 ? "ont été envoyées" : "a été envoyée"} vers votre annonce.`,
      "Vous pouvez gérer vous-même votre événement sur QR-Event, gratuitement : billets QR, paiement, liste des inscrits, scan à l'entrée.",
      `Ne plus recevoir ces messages, ou retirer l'événement de QR-Event : ${siteUrl()}/relais/${event.relayToken}`,
    ],
    buttonText: "Créer mon compte organisateur",
    buttonUrl: `${siteUrl()}/register`,
  });
};

/**
 * Prévient l'organisateur si des intérêts attendent et que le dernier e-mail date d'au moins 24 h.
 * L'envoi est « réservé » en base avant d'écrire : deux appels simultanés n'envoient qu'un e-mail.
 */
const notifyIfDue = async (eventId, now = new Date()) => {
  const before = await Event.findOneAndUpdate(
    {
      _id: eventId,
      relayed: true,
      contactVerified: true,
      contactOptOut: { $ne: true },
      "externalOrganizer.email": { $nin: [null, ""] },
      "interest.pending": { $gt: 0 },
      $or: [{ "interest.lastNotifiedAt": null }, { "interest.lastNotifiedAt": { $lte: new Date(now.getTime() - DAY_MS) } }],
    },
    { $set: { "interest.lastNotifiedAt": now, "interest.pending": 0 } },
    { new: false }
  ).lean();
  if (!before) return false;
  const count = before.interest.pending;
  const mail = interestEmail({ ...before, interest: { ...before.interest } }, count);
  try {
    await sendEmail(before.externalOrganizer.email, `Du public s'intéresse à « ${before.name} »`, mail.text, mail.html);
    return true;
  } catch (err) {
    // Échec : on remet le compteur pour réessayer au prochain cycle
    await Event.updateOne({ _id: eventId }, { $inc: { "interest.pending": count }, $set: { "interest.lastNotifiedAt": before.interest.lastNotifiedAt || null } });
    logger.error(`E-mail d'intérêt pour « ${before.name} » non envoyé :`, err.message);
    return false;
  }
};

/** Cycle périodique : envoie les e-mails en attente (intérêts arrivés pendant les 24 h de pause). */
const flushDue = async (now = new Date()) => {
  const due = await Event.find({
    relayed: true,
    contactVerified: true,
    contactOptOut: { $ne: true },
    "interest.pending": { $gt: 0 },
    $or: [{ "interest.lastNotifiedAt": null }, { "interest.lastNotifiedAt": { $lte: new Date(now.getTime() - DAY_MS) } }],
  })
    .select("_id")
    .limit(50)
    .lean();
  let sent = 0;
  for (const e of due) if (await notifyIfDue(e._id, now)) sent += 1;
  return sent;
};

/** Empreinte anonyme (IP + navigateur), hachée : on ne stocke ni l'IP ni le navigateur. */
const VISITOR_ID = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Clés qui identifient la même personne : son compte, l'identifiant gardé par son navigateur
 * (stable même si l'adresse IP change) et, à défaut, une empreinte IP + navigateur.
 * La première est celle qu'on enregistre ; toutes servent à vérifier qu'elle n'a pas déjà été comptée.
 */
const visitorKeys = ({ user, ip, userAgent, visitorId }) => {
  const keys = [];
  if (user) keys.push(`u:${user.id || user._id}`);
  if (visitorId && VISITOR_ID.test(visitorId)) keys.push(`v:${visitorId}`);
  if (!keys.length) keys.push(`a:${crypto.createHash("sha256").update(`${ip}|${userAgent}`).digest("base64url").slice(0, 24)}`);
  return keys;
};
const visitorKey = (who) => visitorKeys(who)[0];

/**
 * Enregistre l'intérêt d'une personne si aucune de ses clés ne l'a déjà été.
 * Ne dépend pas de l'index unique (upsert) : un double clic ou un index absent ne compte pas deux fois.
 * @returns {Promise<boolean>} true si c'est un nouvel intérêt
 */
const rememberVisitor = async (eventId, keys) => {
  const linkAliases = (list) =>
    Promise.all(
      list.map((key) =>
        RelayInterest.updateOne({ event: eventId, key }, { $setOnInsert: { event: eventId, key, alias: true } }, { upsert: true }).catch(() => {})
      )
    );
  if (await RelayInterest.exists({ event: eventId, key: { $in: keys } })) {
    // Déjà comptée : ses autres clés (ex. son compte, après un premier clic sans être connectée) sont reliées
    if (keys.length > 1) await linkAliases(keys);
    return false;
  }
  try {
    const res = await RelayInterest.updateOne({ event: eventId, key: keys[0] }, { $setOnInsert: { event: eventId, key: keys[0] } }, { upsert: true });
    if (!res?.upsertedCount) return false; // créé entre-temps par un autre clic
  } catch (err) {
    if (err?.code === 11000) return false;
    throw err;
  }
  // Les autres clés de la même personne (navigateur, compte) : pour ne plus la recompter ensuite
  await linkAliases(keys.slice(1));
  return true;
};

/**
 * « Je suis intéressé » : compte l'intérêt (une fois par personne) et renvoie le lien de l'annonce.
 * @returns {Promise<{ url: string, counted: boolean, interestCount: number }>}
 */
const recordInterest = async ({ eventId, user, ip, userAgent, visitorId }) => {
  const event = await Event.findOne({ _id: eventId, relayed: true, visibility: { $ne: "private" }, hidden: null }).select("externalUrl interest").lean();
  if (!event) throw notFound("Événement introuvable.");

  const counted = await rememberVisitor(eventId, visitorKeys({ user, ip, userAgent, visitorId }));
  let total = event.interest?.total || 0;
  if (counted) {
    const updated = await Event.findByIdAndUpdate(eventId, { $inc: { "interest.total": 1, "interest.pending": 1 } }, { new: true })
      .select("interest")
      .lean();
    total = updated?.interest?.total ?? total + 1;
    runInBackground("e-mail d'intérêt", () => notifyIfDue(eventId));
  }
  return { url: event.externalUrl, counted, interestCount: total };
};

/** L'organisateur peut-il recevoir un message direct par e-mail ? (coordonnées publiées par lui, pas de refus) */
const canEmailOrganizer = (event) =>
  Boolean(event?.relayed && event.contactVerified && !event.contactOptOut && event.externalOrganizer?.email);

const formatDay = (d) => {
  try {
    return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Douala" }).format(new Date(d));
  } catch {
    return "";
  }
};

/**
 * « Je suis intéressé » par e-mail : QR-Event écrit à l'organisateur au nom de la personne connectée.
 * Le destinataire répond directement à la personne (Reply-To) ; son e-mail à lui n'est jamais montré.
 * Un seul message par personne et par événement.
 */
const contactOrganizer = async ({ eventId, user, visitorId }) => {
  if (!user) throw new HttpError(401, "Connectez-vous pour contacter l'organisateur.");
  const event = await Event.findOne({ _id: eventId, relayed: true, visibility: { $ne: "private" }, hidden: null })
    .select("name startDate city time externalUrl sourceUrl externalOrganizer contactVerified contactOptOut relayToken relayed")
    .lean();
  if (!event) throw notFound("Événement introuvable.");
  if (!canEmailOrganizer(event)) throw badRequest("L'organisateur ne peut pas être contacté par e-mail.");

  const sender = await User.findById(user.id || user._id).select("nom email phone").lean();
  if (!sender?.email) throw badRequest("Ajoutez une adresse e-mail à votre profil pour contacter l'organisateur.");

  const mailKey = `mail:${user.id || user._id}`;
  let firstMessage = false;
  try {
    const res = await RelayInterest.updateOne({ event: eventId, key: mailKey }, { $setOnInsert: { event: eventId, key: mailKey } }, { upsert: true });
    firstMessage = Boolean(res?.upsertedCount);
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  if (!firstMessage) throw new HttpError(409, "Vous avez déjà écrit à l'organisateur de cet événement.");

  const who = clip(sender.nom, 80) || "Une personne";
  const when = [formatDay(event.startDate), event.time, event.city].filter(Boolean).join(", ");
  const mail = buildSimpleEmail({
    title: `${who} s'intéresse à « ${event.name} »`,
    lines: [
      `Bonjour${event.externalOrganizer?.name ? ` ${event.externalOrganizer.name}` : ""},`,
      `${who} a découvert votre événement « ${event.name} »${when ? ` (${when})` : ""} sur QR-Event et souhaite y participer ou en savoir plus.`,
      `Répondez simplement à ce message : votre réponse lui arrivera directement (${sender.email}${sender.phone ? `, téléphone ${sender.phone}` : ""}).`,
      "QR-Event fait connaître des événements publics du Cameroun à partir des informations publiées par leurs organisateurs. Vous pouvez aussi y gérer votre événement gratuitement : billets QR, paiement, liste des inscrits, scan à l'entrée.",
      `Ne plus recevoir de messages, ou retirer l'événement de QR-Event : ${siteUrl()}/relais/${event.relayToken}`,
    ],
    buttonText: "Découvrir QR-Event",
    buttonUrl: `${siteUrl()}/register`,
  });

  try {
    await sendEmail(event.externalOrganizer.email, `${who} s'intéresse à « ${event.name} »`, mail.text, mail.html, { replyTo: sender.email });
  } catch (err) {
    // Échec d'envoi : la personne pourra réessayer
    await RelayInterest.deleteOne({ event: eventId, key: mailKey }).catch(() => {});
    logger.error(`Message à l'organisateur de « ${event.name} » non envoyé :`, err.message);
    throw new HttpError(502, "Le message n'a pas pu être envoyé. Réessayez dans un instant.");
  }
  // Compté comme un intérêt (une fois par personne), sans relancer le résumé quotidien
  let interestCount;
  try {
    if (!(await rememberVisitor(eventId, visitorKeys({ user, visitorId })))) return { sent: true };
    const updated = await Event.findByIdAndUpdate(eventId, { $inc: { "interest.total": 1 } }, { new: true }).select("interest").lean();
    interestCount = updated?.interest?.total;
  } catch (err) {
    logger.warn(`Intérêt non compté pour « ${event.name} » : ${err.message}`);
  }
  return { sent: true, interestCount };
};

/** Page « Ne plus recevoir / retirer » ouverte par l'organisateur depuis l'e-mail. */
const tokenInfo = async (token) => {
  if (!/^[\w-]{16,64}$/.test(String(token || ""))) throw notFound("Lien invalide.");
  const event = await Event.findOne({ relayToken: token, relayed: true }).select("name startDate city contactOptOut visibility interest").lean();
  if (!event) throw notFound("Lien invalide ou événement déjà supprimé.");
  return {
    name: event.name,
    startDate: event.startDate,
    city: event.city,
    emailsStopped: Boolean(event.contactOptOut),
    removed: event.visibility === "private",
    interestCount: event.interest?.total || 0,
  };
};

/** action : "stop" (plus d'e-mails), "remove" (retirer l'événement du site), "resume" (réactiver les e-mails). */
const tokenAction = async (token, action) => {
  await tokenInfo(token);
  const set = {
    stop: { contactOptOut: true },
    resume: { contactOptOut: false },
    remove: { contactOptOut: true, visibility: "private" },
  }[action];
  if (!set) throw badRequest("Action inconnue.");
  if (action === "remove") {
    // L'image tirée de l'annonce part avec l'événement
    const event = await Event.findOne({ relayToken: token, relayed: true }).select("imageUrl imageSource").lean();
    if (event?.imageSource === "announce") {
      await destroyAssets([event.imageUrl]);
      Object.assign(set, { imageUrl: null, imageSource: null });
    }
  }
  await Event.updateOne({ relayToken: token, relayed: true }, { $set: set });
  logger.info(`Événement relayé : action « ${action} » demandée par l'organisateur.`);
  return tokenInfo(token);
};

module.exports = {
  canEmailOrganizer,
  contactOrganizer,
  parseDate,
  parsePrice,
  normalizeCandidate,
  reviewCandidates,
  publish,
  recordInterest,
  notifyIfDue,
  flushDue,
  visitorKey,
  tokenInfo,
  tokenAction,
  interestEmail,
  SOCIAL_HOSTS,
};
