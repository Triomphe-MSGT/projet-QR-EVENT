/**
 * Confiance : devenir organisateur, badge « Vérifié », signalement des événements, suspension.
 *
 * Devenir organisateur : un formulaire complet, puis un code reçu par e-mail.
 *  - lancement (ORGANIZER_RULES_FROM vide ou dans le futur) : gratuit, accepté dès que l'e-mail est confirmé ;
 *  - ensuite : frais uniques (ORGANIZER_FEE), l'administrateur accepte après avoir vérifié le paiement,
 *    et 3 signalements masquent un événement jusqu'à sa décision.
 * Badge « Vérifié » et suspension : décidés par l'administrateur seul, à tout moment.
 */
const crypto = require("crypto");
const Event = require("../models/event");
const User = require("../models/user");
const Report = require("../models/report");
const { notifyUser, runInBackground } = require("./notificationService");
const access = require("./accessService");
const { HttpError, badRequest, forbidden, notFound, conflict } = require("../utils/httpError");
const { normalizePhone, normalizeUrl } = require("../utils/contact");
const logger = require("../utils/logger");
const config = require("../utils/config");
const { sendEmail } = require("./emailService");
const { buildSimpleEmail } = require("../templates/simpleEmail");
const { siteUrl } = require("../utils/publicUrl");

const ROLE_ADMIN = "Administrateur";
const ROLE_ORGANIZER = "Organisateur";
const PAGE = "/devenir-organisateur";
const REPORTS_TO_HIDE = 3;
const REASONS = ["fake", "scam", "wrong_info", "inappropriate", "other"];
const SOCIAL_HOSTS = /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|tiktok\.com)$/i;

const text = (value, max) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const USER_NOT_FOUND = "Utilisateur non trouvé.";
const EVENT_NOT_FOUND = "Événement non trouvé.";
const MIN_AGE = 18;
const CONFIRM_TTL_MINUTES = 30;
const CONFIRM_MAX_ATTEMPTS = 5;
const CONFIRM_COOLDOWN_SECONDS = 60;
const BAD_ID = "ID invalide.";
const BAD_DECISION = "Décision invalide.";
const isAdmin = (user) => user?.role === ROLE_ADMIN;
const isOrganizerRole = (user) => user?.role === ROLE_ORGANIZER || isAdmin(user);
const isObjectId = (id) => /^[a-f0-9]{24}$/i.test(String(id));

// --- Règles -----------------------------------------------------------------------

/** Règles en vigueur. Une date mal écrite ne bloque personne. */
const getRules = (now = new Date()) => {
  const from = new Date(process.env.ORGANIZER_RULES_FROM || NaN);
  const valid = !Number.isNaN(from.getTime());
  const fee = Number(process.env.ORGANIZER_FEE ?? 500);
  const enforced = valid && now >= from;
  return {
    enforced,
    from: valid ? from.toISOString() : null,
    fee: enforced && Number.isInteger(fee) && fee > 0 ? fee : 0,
    feeNumber: text(process.env.ORGANIZER_FEE_NUMBER, 60) || null,
    whatsapp: normalizePhone(process.env.SUPPORT_WHATSAPP),
  };
};

/** Refuse la création ou la modification d'un événement par un organisateur suspendu. */
const assertNotSuspended = (user) => {
  if (user?.suspended) throw forbidden("Votre compte organisateur est suspendu. Contactez QR-Event.");
};

/** Il faut avoir 18 ans pour organiser. L'âge est celui déclaré par l'organisateur (inconnu : ancien compte, laissé passer). */
const assertAdult = (user) => {
  if (!isAdmin(user) && Number.isFinite(user?.age) && user.age < MIN_AGE) throw forbidden(`Il faut avoir ${MIN_AGE} ans au moins pour organiser un événement.`);
};

// --- Devenir organisateur --------------------------------------------------

const newCode = () => `QR-${crypto.randomInt(100000, 1000000)}`;

// --- Confirmation de la demande par e-mail ------------------------------------------
// Code à 6 chiffres (30 min, 5 essais, renvoi toutes les 60 s). Seule une empreinte est stockée.

const confirmHash = (userId, code) => crypto.createHmac("sha256", config.JWT_SECRET).update(`organizer-check:${userId}:${code}`).digest("hex");
const sameHash = (a, b) => {
  const left = Buffer.from(String(a), "hex");
  const right = Buffer.from(String(b), "hex");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};
const secondsBeforeResend = (check, now = Date.now()) =>
  check?.codeSentAt ? Math.max(0, Math.ceil((new Date(check.codeSentAt).getTime() + CONFIRM_COOLDOWN_SECONDS * 1000 - now) / 1000)) : 0;

/** Nouveau code, enregistré puis envoyé à l'adresse du compte. */
const sendConfirmationCode = async (user, now = Date.now()) => {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  Object.assign(user.organizerCheck, {
    codeHash: confirmHash(user._id, code),
    codeExpiresAt: new Date(now + CONFIRM_TTL_MINUTES * 60 * 1000),
    codeAttempts: 0,
    codeSentAt: new Date(now),
  });
  user.markModified?.("organizerCheck");
  await user.save();
  const mail = buildSimpleEmail({
    title: "Confirmez votre demande d'organisateur",
    lines: [
      `Bonjour ${user.nom},`,
      `Votre code de confirmation : ${code}`,
      `Saisissez-le dans l'application QR-Event pour envoyer votre demande. Il est valable ${CONFIRM_TTL_MINUTES} minutes.`,
      "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
    ],
    buttonText: "Ouvrir QR-Event",
    buttonUrl: `${siteUrl()}${PAGE}`,
    lang: user.lang,
  });
  try {
    await sendEmail(user.email, `Votre code QR-Event : ${code}`, mail.text, mail.html, { lang: user.lang });
  } catch (err) {
    logger.error("E-mail de confirmation organisateur :", err.message);
    throw new HttpError(502, "L'e-mail de confirmation n'a pas pu être envoyé. Appuyez sur « Renvoyer le code » dans un instant.");
  }
};

const publicCheck = (user) => {
  const c = user.organizerCheck || {};
  return {
    status: isOrganizerRole(user) ? "accepted" : c.status || "none",
    role: user.role,
    verified: Boolean(user.organizerVerified),
    email: user.email,
    profession: c.profession || user.profession || "",
    age: c.age || user.age || "",
    sexe: c.sexe || user.sexe || "",
    city: c.city || "",
    neighborhood: c.neighborhood || "",
    motivation: c.motivation || "",
    phone: c.phone || user.phone || "",
    socialUrl: c.socialUrl || "",
    paymentRef: c.paymentRef || "",
    note: c.note || "",
    code: c.code,
    retryIn: c.status === "confirm" ? secondsBeforeResend(c) : 0,
    suspended: Boolean(user.suspended),
  };
};

const loadWithCheck = async (userId) => {
  const user = await User.findById(userId).select("+organizerCheck");
  if (!user) throw notFound(USER_NOT_FOUND);
  return user;
};

/** État de mon dossier + règles. Crée le code à envoyer par WhatsApp la première fois. */
const myVerification = async (userId) => {
  const user = await loadWithCheck(userId);
  if (!user.organizerCheck?.code) {
    user.organizerCheck = { status: "none", code: newCode() };
    await user.save();
  }
  return { rules: getRules(), check: publicCheck(user) };
};

const notifyAdmins = (io, sender, message) =>
  runInBackground("prévenir les administrateurs", async () => {
    const admins = await User.find({ role: ROLE_ADMIN }).select("_id").lean();
    for (const admin of admins || []) await notifyUser(io, { recipient: admin._id, sender, message, link: "/admin?tab=trust" });
  });

const SEXES = ["Homme", "Femme", "Autre"];
const MIN_MOTIVATION = 30;

/** Qui est cette personne et pourquoi veut-elle organiser ? Tout est obligatoire sauf le quartier. */
const readProfile = (body = {}) => {
  const profession = text(body.profession, 80);
  const age = Number(body.age);
  const city = text(body.city, 60);
  const motivation = text(body.motivation, 600);
  if (profession.length < 2) throw badRequest("Indiquez votre métier.");
  if (!Number.isInteger(age) || age > 99) throw badRequest("Indiquez votre âge (en chiffres).");
  if (age < MIN_AGE) throw badRequest(`Il faut avoir ${MIN_AGE} ans au moins pour devenir organisateur.`);
  if (!SEXES.includes(body.sexe)) throw badRequest("Indiquez votre sexe.");
  if (city.length < 2) throw badRequest("Indiquez la ville où vous habitez.");
  if (motivation.length < MIN_MOTIVATION) throw badRequest(`Expliquez en quelques phrases pourquoi vous voulez organiser des événements (${MIN_MOTIVATION} caractères au moins).`);
  return { profession, age, sexe: body.sexe, city, neighborhood: text(body.neighborhood, 60), motivation };
};

const requestVerification = async (userId, body) => {
  const user = await loadWithCheck(userId);
  if (user.suspended) throw forbidden("Votre compte organisateur est suspendu. Contactez QR-Event.");
  if (isOrganizerRole(user)) throw conflict("Vous êtes déjà organisateur.");
  if (user.organizerCheck?.status === "pending") throw conflict("Votre demande est déjà en cours d'examen.");

  const { fee } = getRules();
  const profile = readProfile(body);
  const phone = normalizePhone(body?.phone);
  if (!phone) throw badRequest("Numéro de téléphone invalide.");
  // Facebook & co : facultatif (ne prouve rien à lui seul), mais s'il est donné il doit être valide
  const rawSocial = text(body?.socialUrl, 300);
  const socialUrl = rawSocial ? normalizeUrl(rawSocial) : "";
  if (rawSocial && (!socialUrl || !SOCIAL_HOSTS.test(new URL(socialUrl).hostname))) throw badRequest("Ce lien n'est pas celui d'une page Facebook, Instagram ou TikTok. Laissez le champ vide si vous n'en avez pas.");
  const paymentRef = text(body?.paymentRef, 60);
  if (fee && paymentRef.length < 4) throw badRequest("Indiquez le numéro de transaction de vos frais d'inscription.");
  if (body?.commitment !== true) throw badRequest("Acceptez l'engagement pour continuer.");

  user.organizerCheck = {
    status: "confirm", ...profile, phone, socialUrl, paymentRef, fee,
    code: user.organizerCheck?.code || newCode(),
  };
  // La demande n'arrive à l'administrateur qu'une fois l'e-mail confirmé
  await sendConfirmationCode(user);
  return { rules: getRules(), check: publicCheck(user) };
};

/** Donne le rôle d'organisateur et recopie les réponses dans le profil. */
const makeOrganizer = (user) => {
  const { profession, sexe, phone, age } = user.organizerCheck;
  Object.assign(user, { role: ROLE_ORGANIZER, profession, sexe, phone, age });
  user.organizerCheck.status = "accepted";
};

/** Code reçu par e-mail : organisateur tout de suite si c'est gratuit, sinon l'administrateur vérifie le paiement. */
const confirmEmail = async (userId, code, io) => {
  const user = await loadWithCheck(userId);
  const check = user.organizerCheck;
  if (check?.status !== "confirm") throw conflict("Aucune confirmation en attente.");
  if (!check.codeHash) throw badRequest("Ce code n'est plus valable. Demandez-en un nouveau.");
  if (new Date(check.codeExpiresAt).getTime() < Date.now()) throw badRequest("Ce code a expiré. Demandez-en un nouveau.");

  const normalized = String(code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized) || !sameHash(confirmHash(user._id, normalized), check.codeHash)) {
    check.codeAttempts = (check.codeAttempts || 0) + 1;
    const locked = check.codeAttempts >= CONFIRM_MAX_ATTEMPTS;
    if (locked) check.codeHash = undefined; // code annulé : il en faut un autre
    user.markModified?.("organizerCheck");
    await user.save();
    throw badRequest(locked ? "Trop d'essais. Demandez un nouveau code." : "Code incorrect.");
  }

  Object.assign(check, { requestedAt: new Date(), codeHash: undefined, codeExpiresAt: undefined, codeAttempts: undefined });
  const free = !check.fee;
  if (free) makeOrganizer(user);
  else check.status = "pending";
  user.markModified?.("organizerCheck");
  await user.save();
  notifyAdmins(io, user._id, free ? `${user.nom} est devenu organisateur.` : `${user.nom} demande à devenir organisateur : vérifiez son paiement.`);
  return { rules: getRules(), check: publicCheck(user) };
};

const resendConfirmation = async (userId) => {
  const user = await loadWithCheck(userId);
  if (user.organizerCheck?.status !== "confirm") throw conflict("Aucune confirmation en attente.");
  const wait = secondsBeforeResend(user.organizerCheck);
  if (wait > 0) throw new HttpError(429, `Patientez ${wait} s avant de demander un nouveau code.`);
  await sendConfirmationCode(user);
  return { rules: getRules(), check: publicCheck(user) };
};

/** Prévient la personne dans l'application et par e-mail. */
const tell = (io, user, admin, { title, message, link }) =>
  runInBackground("décision de l'administrateur", async () => {
    await notifyUser(io, { recipient: user._id, sender: admin.id, message, link });
    const mail = buildSimpleEmail({ title, lines: [`Bonjour ${user.nom},`, message], buttonText: "Ouvrir QR-Event", buttonUrl: `${siteUrl()}${link}`, lang: user.lang });
    await sendEmail(user.email, title, mail.text, mail.html, { lang: user.lang });
  });

/** Demande payante : accepter (le paiement est arrivé) ou refuser. */
const decideApplication = async (userId, { approve, note }, admin, io) => {
  if (!isObjectId(userId)) throw badRequest(BAD_ID);
  if (typeof approve !== "boolean") throw badRequest(BAD_DECISION);
  const user = await loadWithCheck(userId);
  if (user.organizerCheck?.status !== "pending") throw conflict("Cette demande a déjà été traitée.");
  if (approve) makeOrganizer(user);
  else user.organizerCheck.status = "refused";
  const reason = text(note, 300);
  user.organizerCheck.note = reason;
  user.organizerCheck.reviewedAt = new Date();
  user.markModified?.("organizerCheck");
  await user.save();
  tell(io, user, admin, {
    title: approve ? "Vous êtes organisateur" : "Votre demande n'a pas été acceptée",
    message: approve ? "Votre demande est acceptée : vous pouvez maintenant créer des événements." : ["Votre demande pour devenir organisateur n'a pas été acceptée", reason].filter(Boolean).join(" : "),
    link: PAGE,
  });
  return { id: String(user._id), accepted: approve };
};

/** Badge « Vérifié » : l'administrateur seul le donne ou le retire. */
const setVerified = async (userId, verified, admin, io) => {
  if (!isObjectId(userId)) throw badRequest(BAD_ID);
  if (typeof verified !== "boolean") throw badRequest(BAD_DECISION);
  const user = await User.findById(userId);
  if (!user) throw notFound(USER_NOT_FOUND);
  if (!isOrganizerRole(user)) throw badRequest("Cette personne n'est pas organisateur.");
  user.organizerVerified = verified;
  await user.save();
  if (verified) {
    tell(io, user, admin, {
      title: "Vous êtes organisateur vérifié",
      message: "QR-Event vous a donné le badge « Vérifié » : il s'affiche maintenant sur vos événements.",
      link: "/dashboard",
    });
  }
  return { id: String(user._id), verified };
};

// --- Suspension ---------------------------------------------------------------------

/** Suspendre masque tous les événements de l'organisateur ; rétablir les affiche de nouveau. */
const setSuspended = async (userId, suspended, admin) => {
  if (!isObjectId(userId)) throw badRequest(BAD_ID);
  if (typeof suspended !== "boolean") throw badRequest(BAD_DECISION);
  const user = await User.findById(userId);
  if (!user) throw notFound(USER_NOT_FOUND);
  if (isAdmin(user)) throw badRequest("Un administrateur ne peut pas être suspendu.");
  user.suspended = suspended;
  await user.save();
  if (suspended) await Event.updateMany({ organizer: user._id, hidden: null }, { $set: { hidden: "suspended" } });
  else await Event.updateMany({ organizer: user._id, hidden: "suspended" }, { $unset: { hidden: 1 } });
  logger.info(`Compte ${user._id} ${suspended ? "suspendu" : "rétabli"} par ${admin.id}`);
  return { id: String(user._id), suspended };
};

// --- Signalements --------------------------------------------------------------------

const reportEvent = async (eventId, user, body, io) => {
  if (!isObjectId(eventId)) throw badRequest("ID d'événement invalide.");
  const event = await Event.findById(eventId).lean();
  if (!event) throw notFound(EVENT_NOT_FOUND);
  await access.resolveAccess(event, user, body?.k);
  if (access.canManage(user, event)) throw badRequest("Vous gérez cet événement.");
  const reason = String(body?.reason || "");
  if (!REASONS.includes(reason)) throw badRequest("Choisissez une raison.");
  try {
    await new Report({ event: event._id, reporter: user.id, reason, details: text(body?.details, 500) || undefined }).save();
  } catch (err) {
    if (err.code === 11000) throw new HttpError(409, "Vous avez déjà signalé cet événement.");
    throw err;
  }

  const count = await Report.countDocuments({ event: event._id, status: "open" });
  let hidden = false;
  if (getRules().enforced && count >= REPORTS_TO_HIDE && !event.hidden) {
    await Event.updateOne({ _id: event._id, hidden: null }, { $set: { hidden: "reports" } });
    hidden = true;
  }
  notifyAdmins(io, user.id, `« ${event.name} » a été signalé (${count})${hidden ? " : il est masqué en attendant votre décision" : ""}.`);
  return { message: "Merci, nous allons vérifier cet événement." };
};

/** Décision de l'administrateur : "hide" (masquer) ou "keep" (afficher). Les signalements sont clos. */
const resolveReports = async (eventId, action) => {
  if (!isObjectId(eventId)) throw badRequest("ID d'événement invalide.");
  if (!["hide", "keep"].includes(action)) throw badRequest(BAD_DECISION);
  const event = await Event.findById(eventId).select("hidden organizer").lean();
  if (!event) throw notFound(EVENT_NOT_FOUND);
  if (action === "hide") await Event.updateOne({ _id: eventId }, { $set: { hidden: "admin" } });
  else {
    // L'événement d'un organisateur suspendu reste masqué : il faut d'abord rétablir le compte
    const owner = await User.findById(event.organizer).select("suspended").lean();
    await Event.updateOne({ _id: eventId }, owner?.suspended ? { $set: { hidden: "suspended" } } : { $unset: { hidden: 1 } });
  }
  await Report.updateMany({ event: eventId, status: "open" }, { $set: { status: "closed" } });
  return { id: eventId, hidden: action === "hide" };
};

// --- Page de l'administrateur ----------------------------------------------------------

const PERSON_FIELDS = "nom email role organizerVerified suspended phone profession sexe age +organizerCheck";
const personRow = (u) => ({ id: u._id, nom: u.nom, requestedAt: u.organizerCheck?.requestedAt, ...publicCheck(u) });

const adminOverview = async () => {
  const [requests, organizers, reports, hiddenEvents] = await Promise.all([
    User.find({ "organizerCheck.status": "pending" }).select(PERSON_FIELDS).lean(),
    User.find({ role: ROLE_ORGANIZER }).select(PERSON_FIELDS).sort({ _id: -1 }).limit(500).lean(),
    Report.find({ status: "open" }).sort({ createdAt: -1 }).limit(300).populate({ path: "event", select: "name slug hidden organizer", populate: { path: "organizer", select: "nom email suspended" } }).lean(),
    Event.find({ hidden: { $ne: null } }).select("name slug hidden organizer").populate("organizer", "nom email suspended").limit(100).lean(),
  ]);
  const byEvent = new Map();
  for (const r of reports || []) {
    if (!r.event) continue; // événement supprimé depuis
    const key = String(r.event._id);
    if (!byEvent.has(key)) byEvent.set(key, { event: r.event, reports: [] });
    byEvent.get(key).reports.push({ reason: r.reason, details: r.details || "", date: r.createdAt });
  }
  return {
    rules: getRules(),
    requests: (requests || []).map(personRow),
    organizers: (organizers || []).map(personRow),
    reported: [...byEvent.values()],
    hidden: hiddenEvents || [],
  };
};

module.exports = {
  MIN_AGE, assertAdult,
  getRules, assertNotSuspended, myVerification, requestVerification, confirmEmail, resendConfirmation, decideApplication, setVerified,
  setSuspended, reportEvent, resolveReports, adminOverview,
};
