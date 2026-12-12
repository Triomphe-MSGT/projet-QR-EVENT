/**
 * Vérification de l'adresse e-mail par code à 6 chiffres.
 *
 * Sécurité :
 *  - le code est tiré avec un générateur cryptographique ;
 *  - seule une empreinte HMAC (liée au compte) est stockée, jamais le code ;
 *  - le code expire après CODE_TTL_MINUTES ;
 *  - au-delà de MAX_ATTEMPTS erreurs, le code est annulé (il faut en demander un autre) ;
 *  - un nouvel envoi n'est possible qu'après RESEND_COOLDOWN_SECONDS.
 */
const crypto = require("crypto");
const config = require("../utils/config");
const { sendEmail } = require("./emailService");
const { buildVerificationCodeEmail } = require("../templates/verificationCodeEmail");

const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;

const generateCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

const hashCode = (userId, code) =>
  crypto.createHmac("sha256", config.JWT_SECRET).update(`email-verification:${userId}:${code}`).digest("hex");

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a), "hex");
  const right = Buffer.from(String(b), "hex");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

/** Secondes à attendre avant de pouvoir renvoyer un code (0 si possible maintenant). */
const secondsBeforeResend = (user, now = Date.now()) => {
  const sentAt = user.emailVerification?.sentAt;
  if (!sentAt) return 0;
  return Math.max(0, Math.ceil((new Date(sentAt).getTime() + RESEND_COOLDOWN_SECONDS * 1000 - now) / 1000));
};

/**
 * Génère, enregistre et envoie un nouveau code.
 * L'utilisateur doit avoir été chargé avec `.select("+emailVerification")`.
 * @returns {Promise<{ sent: boolean, retryIn: number }>}
 */
const issueCode = async (user, { now = Date.now() } = {}) => {
  const wait = secondsBeforeResend(user, now);
  if (wait > 0) return { sent: false, retryIn: wait };

  const code = generateCode();
  user.emailVerification = {
    codeHash: hashCode(user._id, code),
    expiresAt: new Date(now + CODE_TTL_MINUTES * 60 * 1000),
    attempts: 0,
    sentAt: new Date(now),
  };
  await user.save();

  const { subject, text, html } = buildVerificationCodeEmail({ name: user.nom, code, minutes: CODE_TTL_MINUTES, lang: user.lang });
  await sendEmail(user.email, subject, text, html);
  return { sent: true, retryIn: RESEND_COOLDOWN_SECONDS };
};

/**
 * Vérifie un code saisi. Met à jour le compte (succès, tentative, annulation).
 * @returns {Promise<"ok" | "invalid" | "expired" | "locked" | "missing">}
 */
const verifyCode = async (user, code, { now = Date.now() } = {}) => {
  const pending = user.emailVerification;
  if (!pending?.codeHash) return "missing";
  if (new Date(pending.expiresAt).getTime() < now) return "expired";
  if ((pending.attempts || 0) >= MAX_ATTEMPTS) return "locked";

  const normalized = String(code ?? "").replace(/\s/g, "");
  if (/^\d{6}$/.test(normalized) && safeEqual(hashCode(user._id, normalized), pending.codeHash)) {
    user.emailVerified = true;
    user.emailVerification = undefined;
    await user.save();
    return "ok";
  }

  pending.attempts = (pending.attempts || 0) + 1;
  // Après la dernière erreur, le code est annulé ; le délai de renvoi reste appliqué
  if (pending.attempts >= MAX_ATTEMPTS) pending.codeHash = undefined;
  user.markModified?.("emailVerification");
  await user.save();
  return pending.attempts >= MAX_ATTEMPTS ? "locked" : "invalid";
};

module.exports = {
  issueCode,
  verifyCode,
  secondsBeforeResend,
  CODE_TTL_MINUTES,
  MAX_ATTEMPTS,
  RESEND_COOLDOWN_SECONDS,
  // exportés pour les tests
  generateCode,
  hashCode,
};
