const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const mongoose = require("mongoose");
const { OAuth2Client } = require("google-auth-library");
const User = require("../../models/user");
const Invitation = require("../../models/invitation");
const config = require("../../utils/config");
const { sendEmail } = require("../../services/emailService");
const { siteUrl } = require("../../utils/publicUrl");
const verification = require("../../services/emailVerificationService");
const { PASSWORD_POLICY_MESSAGE, isValidPassword } = require("../../utils/password");
const { langOf } = require("../../utils/i18n");
const { rememberLang } = require("../../utils/middleware");

const client = new OAuth2Client(config.GOOGLE_CLIENT_ID);

const TOKEN_TTL = "7d";
const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
// Recherche d'e-mail insensible à la casse (comptes créés avant la normalisation)
const EMAIL_COLLATION = { locale: "en", strength: 2 };

const MSG = {
  BAD_CREDENTIALS: "Email ou mot de passe incorrect.",
  CODE_SENT: "Un code de vérification a été envoyé à votre adresse e-mail.",
  CODE_RESENT: "Si un compte est en attente de vérification, un nouveau code a été envoyé.",
  NOT_VERIFIED: "Confirmez votre adresse e-mail avec le code reçu par e-mail.",
  CODE_INVALID: "Code incorrect.",
  CODE_EXPIRED: "Ce code a expiré. Demandez un nouveau code.",
  CODE_LOCKED: "Trop d'essais. Demandez un nouveau code.",
  RESET_SENT: "Si un compte existe pour cette adresse, un e-mail de réinitialisation a été envoyé.",
};

// --- Outils -----------------------------------------------------------------

const normalizeEmail = (email) => (typeof email === "string" ? email.trim().toLowerCase() : "");
const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const findByEmail = (email, select = "") => User.findOne({ email }).collation(EMAIL_COLLATION).select(select);

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

/** Compte créé avec la vérification par code et pas encore confirmé. Les anciens comptes (champ absent) passent. */
const isUnverified = (user) => user.emailVerified === false;

/**
 * Rattache au compte les invitations envoyées à son adresse e-mail : un invité qui crée
 * un compte (ou se connecte) retrouve ses billets d'invitation dans « Billets ».
 */
const linkInvitations = (user) => {
  if (mongoose.connection.readyState !== 1 || !user?.email) return;
  Invitation.updateMany({ email: String(user.email).toLowerCase(), user: { $exists: false } }, { $set: { user: user._id } })
    .catch((err) => console.warn("Rattachement des invitations :", err.message));
};

/** Signe le JWT et renvoie l'utilisateur sans aucun champ sensible. */
const sendAuthResponse = (res, status, message, user, extra = {}) => {
  linkInvitations(user);
  const token = jwt.sign({ id: user._id, role: user.role }, config.JWT_SECRET, { expiresIn: TOKEN_TTL });
  const safeUser = user.toObject();
  (User.PRIVATE_FIELDS || ["passwordHash"]).forEach((field) => delete safeUser[field]);
  return res.status(status).json({ message, token, user: safeUser, ...extra });
};

/** Réponse « vérifiez votre e-mail » (inscription, ou connexion d'un compte non vérifié). */
const sendVerificationRequired = (res, status, email, retryIn, message = MSG.NOT_VERIFIED) =>
  res.status(status).json({ message, code: "EMAIL_NOT_VERIFIED", email, retryIn });

// --- Inscription ----------------------------------------------------------------

/**
 * POST /api/auth/register — crée le compte (non vérifié) et envoie un code à 6 chiffres.
 * Aucun jeton de connexion n'est renvoyé : il faut d'abord confirmer l'adresse (verify-email).
 */
const register = async (req, res, next) => {
  try {
    const nom = typeof req.body.nom === "string" ? req.body.nom.trim() : "";
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!nom || !email || !password) {
      return res.status(400).json({ message: "Nom, email et mot de passe sont requis." });
    }
    if (!isEmail(email)) return res.status(400).json({ message: "Adresse e-mail invalide." });
    if (!isValidPassword(password)) return res.status(400).json({ message: PASSWORD_POLICY_MESSAGE });

    const existing = await findByEmail(email, "+emailVerification");
    if (existing && !isUnverified(existing)) {
      return res.status(400).json({ message: "Email déjà utilisé." });
    }

    // Inscription abandonnée avant vérification : on reprend le compte en attente
    // (sans danger : seul le propriétaire de l'adresse peut le confirmer).
    const user = existing || new User({ email, role: "Participant" });
    Object.assign(user, {
      nom,
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
      emailVerified: false,
      image: req.file ? req.file.path : user.image || null,
      lang: langOf(req),
    });
    await user.save();

    const { retryIn } = await verification.issueCode(user);
    return sendVerificationRequired(res, 201, user.email, retryIn, MSG.CODE_SENT);
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/verify-email — Body : { email, code }. Confirme l'adresse et connecte l'utilisateur. */
const verifyEmail = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { code } = req.body;
    if (!email || !code) return res.status(400).json({ message: "Email et code requis." });

    const user = await findByEmail(email, "+emailVerification");
    // Compte inconnu ou déjà vérifié : même réponse qu'un mauvais code (le code ne connecte jamais un compte vérifié)
    if (!user || !isUnverified(user)) return res.status(400).json({ message: MSG.CODE_INVALID, reason: "invalid" });

    rememberLang(user, req);
    const result = await verification.verifyCode(user, code);
    if (result === "ok") return sendAuthResponse(res, 200, "Adresse e-mail vérifiée.", user);
    if (result === "expired" || result === "missing") return res.status(400).json({ message: MSG.CODE_EXPIRED, reason: "expired" });
    if (result === "locked") return res.status(429).json({ message: MSG.CODE_LOCKED, reason: "locked" });
    return res.status(400).json({ message: MSG.CODE_INVALID, reason: "invalid" });
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/resend-code — Body : { email }. Réponse identique que le compte existe ou non. */
const resendCode = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!email) return res.status(400).json({ message: "Email requis." });

    const user = await findByEmail(email, "+emailVerification");
    let retryIn = verification.RESEND_COOLDOWN_SECONDS;
    if (user && isUnverified(user)) {
      rememberLang(user, req);
      ({ retryIn } = await verification.issueCode(user));
    }
    return res.status(200).json({ message: MSG.CODE_RESENT, retryIn });
  } catch (err) {
    next(err);
  }
};

// --- Connexion ------------------------------------------------------------------

/**
 * POST /api/auth/login
 * Message identique pour un e-mail inconnu et un mauvais mot de passe (pas d'énumération des comptes).
 * Compte non vérifié : 403 EMAIL_NOT_VERIFIED, et un nouveau code est envoyé si le délai est écoulé.
 */
const login = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Email et mot de passe requis." });

    const user = await findByEmail(email, "+emailVerification");
    const isValid = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !isValid) return res.status(401).json({ message: MSG.BAD_CREDENTIALS });
    rememberLang(user, req);

    if (isUnverified(user)) {
      const { retryIn } = await verification.issueCode(user);
      return sendVerificationRequired(res, 403, user.email, retryIn);
    }

    return sendAuthResponse(res, 200, "Connexion réussie", user);
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/google — connexion ou création de compte avec un jeton Google vérifié. */
const googleLogin = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ message: "Token Google requis." });

    const ticket = await client.verifyIdToken({ idToken: token, audience: config.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    const email = normalizeEmail(payload.email);
    if (!email || payload.email_verified === false) {
      return res.status(401).json({ message: "Adresse Google non vérifiée." });
    }

    let user = await findByEmail(email);
    const isNewAccount = !user;
    if (!user) {
      // Mot de passe aléatoire non devinable : le compte se connecte par Google (ou après « mot de passe oublié »)
      const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), BCRYPT_ROUNDS);
      user = new User({ nom: payload.name || email.split("@")[0], email, passwordHash, image: payload.picture, role: "Participant", emailVerified: true, lang: langOf(req) });
      await user.save();
    } else {
      rememberLang(user, req);
    }
    if (!isNewAccount && isUnverified(user)) {
      // Google a déjà vérifié la propriété de l'adresse
      user.emailVerified = true;
      user.emailVerification = undefined;
      await user.save();
    }

    // isNewAccount : l'application propose alors le choix des centres d'intérêt (inscription seulement)
    return sendAuthResponse(res, 200, "Connexion Google réussie", user, { isNewAccount });
  } catch (err) {
    if (err.message?.includes("Invalid token") || err.message?.includes("Wrong number of segments")) {
      return res.status(401).json({ message: "Token Google invalide." });
    }
    next(err);
  }
};

// --- Mot de passe oublié -----------------------------------------------------------

const RESET_TEXT = {
  fr: {
    subject: "Réinitialisation de votre mot de passe QR-Event",
    title: "Réinitialisation de mot de passe",
    asked: "Vous avez demandé à réinitialiser votre mot de passe QR-Event.",
    openLink: "Ouvrez ce lien pour choisir un nouveau mot de passe :",
    button: "Choisir un nouveau mot de passe",
    expires: "Ce lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.",
  },
  en: {
    subject: "Reset your QR-Event password",
    title: "Password reset",
    asked: "You asked to reset your QR-Event password.",
    openLink: "Open this link to choose a new password:",
    button: "Choose a new password",
    expires: "This link expires in 1 hour. If you did not make this request, ignore this email.",
  },
};

const buildResetEmail = (resetUrl, lang) => {
  const T = RESET_TEXT[lang] || RESET_TEXT.fr;
  return {
    subject: T.subject,
    text: `${T.asked}\n\n${T.openLink}\n${resetUrl}\n\n${T.expires}`,
    html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>${T.title}</h2>
          <p>${T.asked}</p>
          <p><a href="${resetUrl}" style="background:#FF4D3D;color:#fff;padding:10px 20px;text-decoration:none;border-radius:999px;display:inline-block">${T.button}</a></p>
          <p style="margin-top: 20px;">${T.expires}</p>
        </div>`,
  };
};

/**
 * POST /api/auth/forgot-password
 * Réponse identique que l'adresse existe ou non. Seule l'empreinte du lien est stockée.
 */
const forgotPassword = async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!email) return res.status(400).json({ message: "Email requis." });

    const user = await findByEmail(email);
    if (user) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      user.resetPasswordToken = sha256(resetToken);
      user.resetPasswordExpires = Date.now() + RESET_TOKEN_TTL_MS;
      await user.save();

      const resetUrl = `${siteUrl()}/reset-password/${resetToken}`;
      const { subject, text, html } = buildResetEmail(resetUrl, langOf(req));
      await sendEmail(user.email, subject, text, html);
    }

    return res.status(200).json({ message: MSG.RESET_SENT });
  } catch (err) {
    next(err);
  }
};

/** POST /api/auth/reset-password — Body : { token, newPassword } */
const resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ message: "Token et nouveau mot de passe requis." });
    }
    if (!isValidPassword(newPassword)) return res.status(400).json({ message: PASSWORD_POLICY_MESSAGE });

    const user = await User.findOne({
      resetPasswordToken: sha256(String(token)),
      resetPasswordExpires: { $gt: Date.now() },
    });
    if (!user) return res.status(400).json({ message: "Lien invalide ou expiré." });

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    // Le lien reçu par e-mail prouve aussi la propriété de l'adresse
    if (isUnverified(user)) user.emailVerified = true;
    await user.save();

    return res.status(200).json({ message: "Mot de passe réinitialisé avec succès." });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  verifyEmail,
  resendCode,
  login,
  googleLogin,
  forgotPassword,
  resetPassword,
};
