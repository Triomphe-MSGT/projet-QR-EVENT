// Configuration initiale pour les tests
// Ce fichier est exécuté avant tous les tests.
//
// SÉCURITÉ : certains tests vident les collections (deleteMany({})). Ils ne doivent
// JAMAIS viser la base de production. On n'utilise donc jamais MONGODB_URI du .env :
// seulement TEST_MONGODB_URI (fichier .env.test ou variable d'environnement), ou une
// base locale par défaut. Une adresse distante est refusée.

// .env.test d'abord (ses valeurs priment), puis .env pour les autres variables
require("dotenv").config({ path: ".env.test" });
const testUri = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";

const isLocal = (uri) => {
  try {
    const host = new URL(uri.replace(/^mongodb(\+srv)?:/, "http:")).hostname;
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  } catch {
    return false;
  }
};

if (!isLocal(testUri)) {
  throw new Error(
    `Tests refusés : TEST_MONGODB_URI doit désigner une base locale (localhost), pas « ${testUri.replace(/\/\/[^@]*@/, "//***@")} ». ` +
      "Les tests vident les collections : ne les lancez jamais sur la base de production."
  );
}

// Fixées AVANT que utils/config.js charge le .env : dotenv n'écrase pas une variable déjà définie
process.env.MONGODB_URI = testUri;
process.env.TEST_MONGODB_URI = testUri;
process.env.NODE_ENV = "test";
// Aucun vrai e-mail pendant les tests (dotenv ne remplace pas une variable déjà définie)
for (const k of ["BREVO_API_KEY", "GMAIL_REFRESH_TOKEN"]) process.env[k] = "";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-for-testing";

// Désactiver les logs pendant les tests (optionnel)
if (process.env.SILENT_TESTS === "true") {
  global.console = {
    ...console,
    log: jest.fn(),
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
}

// Augmenter le timeout global si nécessaire
jest.setTimeout(10000);

// Mock pour le logger (optionnel)
jest.mock("./utils/logger", () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
}));
