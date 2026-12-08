/**
 * Protection contre l'injection d'opérateurs MongoDB (l'équivalent NoSQL de l'injection SQL).
 *
 * Un client malveillant peut envoyer { "email": { "$ne": "" } } au lieu d'un texte :
 * passé tel quel à User.findOne(), ce filtre correspondrait à n'importe quel compte.
 * Ce middleware retire de req.body, req.query et req.params toute clé qui commence
 * par « $ » ou qui contient un « . » (accès à un sous-champ), à toute profondeur.
 */
const MAX_DEPTH = 20;

const isForbiddenKey = (key) => key.startsWith("$") || key.includes(".");

/**
 * Nettoie l'objet sur place et renvoie le nombre de clés retirées.
 * @param {unknown} value
 */
const stripOperators = (value, depth = 0) => {
  if (!value || typeof value !== "object" || depth > MAX_DEPTH) return 0;
  if (Buffer.isBuffer(value)) return 0;
  let removed = 0;
  for (const key of Object.keys(value)) {
    if (isForbiddenKey(key)) {
      delete value[key];
      removed += 1;
    } else {
      removed += stripOperators(value[key], depth + 1);
    }
  }
  return removed;
};

const sanitizeInput = (req, _res, next) => {
  const removed = stripOperators(req.body) + stripOperators(req.query) + stripOperators(req.params);
  if (removed > 0) req.sanitizedKeys = removed;
  next();
};

module.exports = { sanitizeInput, stripOperators };
