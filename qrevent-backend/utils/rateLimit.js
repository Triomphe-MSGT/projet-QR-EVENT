/**
 * Limiteur de requêtes en mémoire (sans dépendance), pour les routes sensibles :
 * connexion, inscription, codes de vérification, mot de passe oublié.
 *
 * Fenêtre fixe par adresse IP (et par e-mail si fourni) : au-delà de `max` requêtes
 * pendant `windowMs`, la route répond 429. Suffisant pour une seule instance du serveur ;
 * avec plusieurs instances, passer à un stockage partagé (Redis).
 */
const buckets = new Map();
let lastSweep = Date.now();

const sweep = (now) => {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
};

/**
 * @param {object} options
 * @param {string} options.name       nom de la règle (sépare les compteurs)
 * @param {number} options.windowMs   durée de la fenêtre
 * @param {number} options.max        requêtes autorisées par fenêtre
 * @param {boolean} [options.perEmail] compter aussi par adresse e-mail du corps de requête
 */
const rateLimit = ({ name, windowMs, max, perEmail = false }) => (req, res, next) => {
  if (process.env.NODE_ENV === "test" && !process.env.RATE_LIMIT_IN_TESTS) return next();
  const now = Date.now();
  sweep(now);

  const email = perEmail && typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const key = `${name}|${req.ip}|${email}`;
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;

  if (bucket.count > max) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({ message: "Trop de tentatives. Réessayez dans quelques minutes.", retryAfter });
  }
  return next();
};

const resetRateLimits = () => buckets.clear();

module.exports = { rateLimit, resetRateLimits };
