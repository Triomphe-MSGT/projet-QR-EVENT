const jwt = require("jsonwebtoken");
const User = require("../models/user");
const config = require("../utils/config.js");
const logger = require("./logger.js");
const { HttpError } = require("./httpError");
const { explicitLang } = require("./i18n");
if (!logger.warn) logger.warn = (...args) => logger.info("WARN:", ...args);

/**
 * Mémorise la langue de l'application sur le compte (e-mails et notifications envoyés plus tard).
 * Écrit seulement quand elle change ; une erreur n'empêche jamais la requête.
 */
const rememberLang = (user, req) => {
  const lang = explicitLang(req);
  if (!lang || !user?._id || (user.lang || "fr") === lang) return;
  user.lang = lang;
  Promise.resolve()
    .then(() => User.updateOne({ _id: user._id }, { $set: { lang } }))
    .catch((err) => logger.warn("Langue du compte non enregistrée :", err.message));
};

// Middleware pour extraire l'utilisateur depuis le token JWT
const userExtractor = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      req.user = null;
      return next();
    }

    const token = authHeader.split(" ")[1];

    // Vérifier et décoder le token
    const decoded = jwt.verify(token, config.JWT_SECRET);
    if (!decoded.id) {
      return res.status(401).json({ error: "Token invalide (ID manquant)" });
    }

    // Récupérer l'utilisateur depuis la base
    const user = await User.findById(decoded.id).select("-passwordHash");
    if (!user) {
      return res.status(401).json({ error: "Utilisateur du token non trouvé" });
    }

    req.user = user;
    rememberLang(user, req);
    next();
  } catch (err) {
    logger.error("Erreur lors de la vérification du token :", err.message);

    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Le token a expiré, veuillez vous reconnecter" });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({ error: "Token invalide ou corrompu" });
    }

    return res.status(500).json({ error: "Erreur d'authentification" });
  }
};

// Exige une connexion : sans jeton valide, réponse 401 (au lieu d'une erreur serveur plus loin)
const requireAuth = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: "Utilisateur non authentifié" });

// Middleware pour restreindre l'accès à certains rôles
const authorize = (roles = []) => {
  const allowedRoles = Array.isArray(roles)
    ? roles.map((r) => r.toLowerCase())
    : [roles.toLowerCase()];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Utilisateur non authentifié" });
    }

    if (!allowedRoles.includes(req.user.role.toLowerCase())) {
      logger.warn(`Accès refusé à ${req.user.email}, rôle : ${req.user.role}`);
      return res.status(403).json({ error: "Accès interdit. Droits insuffisants." });
    }

    next();
  };
};

// Middleware pour gérer les endpoints inconnus
const unknownEndpoint = (req, res) => {
  res.status(404).json({ error: "Endpoint inconnu" });
};

// Middleware global de gestion des erreurs
// eslint-disable-next-line no-unused-vars -- Express identifie un gestionnaire d'erreurs par ses 4 paramètres
const errorHandler = (err, req, res, next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...(err.details || {}) });

  // Envoi d'image : messages compréhensibles au lieu de « Erreur serveur interne »
  if (err.name === "MulterError") {
    const message = err.code === "LIMIT_FILE_SIZE" ? "Image trop lourde (5 Mo maximum)." : "Envoi du fichier invalide.";
    return res.status(400).json({ error: message });
  }
  if (err.code === "UNSUPPORTED_IMAGE") return res.status(400).json({ error: err.message });
  if (err.http_code || /cloudinary/i.test(err.message || "")) {
    logger.error("Échec de l'envoi de l'image (Cloudinary) :", err.message || err);
    return res.status(502).json({ error: "L'envoi de l'image a échoué. Réessayez, ou publiez sans image et ajoutez-la ensuite." });
  }

  logger.error("Erreur attrapée :", err);

  if (err.name === "CastError") return res.status(400).json({ error: "ID mal formaté" });
  if (err.name === "ValidationError") return res.status(400).json({ error: err.message });
  if (err.code === 11000) return res.status(400).json({ error: "Cet email est déjà utilisé" });
  if (err.name === "JsonWebTokenError") return res.status(401).json({ error: "Token invalide" });
  if (err.name === "TokenExpiredError") return res.status(401).json({ error: "Token expiré" });

  return res.status(500).json({ error: "Erreur serveur interne" });
};

module.exports = {
  rememberLang,
  userExtractor,
  requireAuth,
  authorize,
  unknownEndpoint,
  errorHandler,
};
