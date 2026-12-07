require("dotenv").config();

// --- Variables critiques ---
// En test, TEST_MONGODB_URI est prioritaire ; à défaut on retombe sur MONGODB_URI
// (celle que définit jest.setup.js). Auparavant, l'absence de TEST_MONGODB_URI
// provoquait un process.exit(1) qui empêchait toute la suite de tests de démarrer.
const MONGODB_URI =
  process.env.NODE_ENV === "test"
    ? process.env.TEST_MONGODB_URI || process.env.MONGODB_URI
    : process.env.MONGODB_URI;

// Utilise la clé 'JWT_SECRET' du.env
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;

// --- Variables Cloudinary ---
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY;
const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET;

// --- Sécurité des billets ---
// Clé de chiffrement des QR codes (32 octets, base64 ou hex). Voir services/ticketCrypto.js.
const QR_ENCRYPTION_KEY = process.env.QR_ENCRYPTION_KEY;
// Accepte encore les billets émis avant le chiffrement (QR en clair). À passer à "false"
// une fois le script scripts/migrate-qr-encryption.js exécuté.
const QR_ALLOW_LEGACY = process.env.QR_ALLOW_LEGACY !== "false";

// --- Autres ---
const PORT = process.env.PORT || 3001;
const GEOAPIFY_KEY = process.env.GEOAPIFY_KEY;


if (!MONGODB_URI) {
  console.error("ERREUR CRITIQUE: MONGODB_URI n'est pas défini dans .env");
  process.exit(1);
}
if (!JWT_SECRET) {
 
  console.error("ERREUR CRITIQUE: JWT_SECRET n'est pas défini dans .env");
  process.exit(1);
}
if (!GOOGLE_CLIENT_ID) {
  console.warn(
    "ATTENTION: GOOGLE_CLIENT_ID n'est pas défini. Google Login échouera."
  );
}
if (!CLOUDINARY_API_KEY) {
  console.warn(
    "ATTENTION: Clés Cloudinary non définies. L'upload d'images échouera."
  );
}

module.exports = {
  MONGODB_URI,
  PORT,
  JWT_SECRET, 
  GOOGLE_CLIENT_ID,
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET,
  GEOAPIFY_KEY,
  QR_ENCRYPTION_KEY,
  QR_ALLOW_LEGACY,
};
