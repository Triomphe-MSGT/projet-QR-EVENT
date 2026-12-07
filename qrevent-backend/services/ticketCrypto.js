/**
 * Chiffrement du contenu des QR codes de billets.
 *
 * Le QR code ne contient plus de texte lisible (nom, e-mail, jeton) : seulement
 * une chaîne « QRE1.<données chiffrées> » produite avec AES-256-GCM.
 *  - Confidentialité : sans la clé du serveur, le contenu est illisible.
 *  - Authenticité : GCM ajoute une étiquette d'intégrité ; un QR modifié ou
 *    fabriqué hors de la plateforme est rejeté au déchiffrement.
 *
 * Clé : variable d'environnement QR_ENCRYPTION_KEY (32 octets en base64 ou 64 caractères hex).
 * À défaut, une clé est dérivée de JWT_SECRET (HKDF), pour ne pas bloquer le démarrage ;
 * définir QR_ENCRYPTION_KEY en production permet de changer JWT_SECRET sans invalider les billets.
 */
const crypto = require("crypto");
const config = require("../utils/config");
const logger = require("../utils/logger");

const PREFIX = "QRE1.";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
// Données associées : lient le chiffré à cet usage précis (un autre chiffré de la plateforme ne passe pas pour un billet)
const AAD = Buffer.from("qrevent:ticket:v1");

const parseKey = (raw) => {
  if (!raw) return null;
  const value = raw.trim();
  const key = /^[0-9a-f]{64}$/i.test(value) ? Buffer.from(value, "hex") : Buffer.from(value, "base64");
  if (key.length !== 32) throw new Error("QR_ENCRYPTION_KEY doit faire 32 octets (base64 ou 64 caractères hex).");
  return key;
};

let cachedKey = null;
const getKey = () => {
  if (cachedKey) return cachedKey;
  const fromEnv = parseKey(config.QR_ENCRYPTION_KEY);
  if (fromEnv) {
    cachedKey = fromEnv;
  } else {
    logger.warn("QR_ENCRYPTION_KEY absente : clé des billets dérivée de JWT_SECRET. Définissez QR_ENCRYPTION_KEY en production.");
    cachedKey = Buffer.from(crypto.hkdfSync("sha256", config.JWT_SECRET, "qrevent", "qr-ticket-key-v1", 32));
  }
  return cachedKey;
};

/**
 * Chiffre le contenu d'un billet.
 * @param {{ token: string, eventId: string }} ticket
 * @returns {string} chaîne à encoder dans le QR code
 */
const sealTicket = ({ token, eventId }) => {
  if (!token || !eventId) throw new Error("sealTicket : token et eventId sont requis.");
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  cipher.setAAD(AAD);
  const plaintext = Buffer.from(JSON.stringify({ t: token, e: String(eventId), v: 1 }), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, encrypted, tag]).toString("base64url");
};

/**
 * Déchiffre un QR code de billet.
 * @param {string} sealed chaîne lue par le scanner
 * @returns {{ token: string, eventId: string } | null} null si le QR n'a pas été émis par la plateforme
 */
const openTicket = (sealed) => {
  if (typeof sealed !== "string" || !sealed.startsWith(PREFIX)) return null;
  try {
    const raw = Buffer.from(sealed.slice(PREFIX.length), "base64url");
    if (raw.length <= IV_BYTES + TAG_BYTES) return null;
    const iv = raw.subarray(0, IV_BYTES);
    const tag = raw.subarray(raw.length - TAG_BYTES);
    const encrypted = raw.subarray(IV_BYTES, raw.length - TAG_BYTES);
    const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
    decipher.setAAD(AAD);
    decipher.setAuthTag(tag);
    const data = JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8"));
    if (data?.v !== 1 || typeof data.t !== "string" || typeof data.e !== "string") return null;
    return { token: data.t, eventId: data.e };
  } catch {
    // Étiquette invalide (QR falsifié ou mauvaise clé) ou contenu illisible
    return null;
  }
};

const isSealedTicket = (value) => typeof value === "string" && value.startsWith(PREFIX);

/** Réservé aux tests : oublie la clé en cache (après modification de la configuration). */
const resetKeyCache = () => { cachedKey = null; };

module.exports = { sealTicket, openTicket, isSealedTicket, resetKeyCache };
