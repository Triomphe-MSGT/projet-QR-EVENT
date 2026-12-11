/**
 * Tests d'API (Supertest) de l'authentification — exécutés avant et après
 * le refactoring de authController (extraction de sendAuthResponse).
 */
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";

const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);

jest.mock("../models/user", () => require("./helpers/mockModels").createMockModel());
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue() }));
jest.mock("google-auth-library", () => {
  const verifyIdToken = jest.fn();
  return { OAuth2Client: jest.fn(() => ({ verifyIdToken })), __verifyIdToken: verifyIdToken };
});

const supertest = require("supertest");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const config = require("../utils/config");
const app = require("../app");
const User = require("../models/user");
const { __verifyIdToken: verifyIdToken } = require("google-auth-library");
const { query } = require("./helpers/mockModels");
const { sendEmail } = require("../services/emailService");
const verification = require("../services/emailVerificationService");

const api = supertest(app);
const STRONG_PASSWORD = "Secret123!";

beforeEach(() => {
  User.reset();
  verifyIdToken.mockReset();
  sendEmail.mockClear();
});

/** Document utilisateur modifiable (save, markModified) pour les parcours de vérification. */
const liveUser = async (extra = {}) => {
  const doc = await storedUser(extra);
  doc.save = jest.fn().mockResolvedValue(doc);
  doc.markModified = jest.fn();
  doc.toObject = () => ({ ...doc });
  return doc;
};

/** Récupère le code à 6 chiffres dans le dernier e-mail envoyé. */
const lastCode = () => sendEmail.mock.calls.at(-1)[2].match(/\b(\d{6})\b/)[1];

const storedUser = async (extra = {}) => {
  const doc = {
    _id: "64b000000000000000000010",
    nom: "Awa",
    email: "awa@test.cm",
    role: "Participant",
    passwordHash: await bcrypt.hash(STRONG_PASSWORD, 4),
    ...extra,
  };
  return { ...doc, toObject: () => ({ ...doc }) };
};

describe("POST /api/auth/register", () => {
  test("400 si un champ manque", async () => {
    await api.post("/api/auth/register").send({ email: "a@b.cm" }).expect(400);
  });

  test("400 si le mot de passe est trop faible", async () => {
    const res = await api.post("/api/auth/register").send({ nom: "A", email: "a@b.cm", password: "faible" }).expect(400);
    expect(res.body.message).toMatch(/au moins 8 caractères/);
  });

  test("400 si l'e-mail est déjà utilisé", async () => {
    User.findOne.mockReturnValue(query(await storedUser()));
    const res = await api.post("/api/auth/register").send({ nom: "A", email: "awa@test.cm", password: STRONG_PASSWORD }).expect(400);
    expect(res.body.message).toBe("Email déjà utilisé.");
  });

  test("201 : crée un compte non vérifié, envoie un code, ne connecte pas", async () => {
    const res = await api.post("/api/auth/register").send({ nom: "Awa", email: " Awa@Test.CM ", password: STRONG_PASSWORD }).expect(201);
    expect(res.body).toMatchObject({ code: "EMAIL_NOT_VERIFIED", email: "awa@test.cm" });
    expect(res.body.token).toBeUndefined();
    const created = User.instances[0];
    expect(created.emailVerified).toBe(false);
    expect(created.emailVerification.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(sendEmail).toHaveBeenCalledWith("awa@test.cm", expect.stringMatching(/code de vérification/), expect.any(String), expect.any(String));
    // Le code n'est jamais stocké en clair
    expect(JSON.stringify(created.emailVerification)).not.toContain(lastCode());
  });

  test("201 : reprend une inscription abandonnée (compte non vérifié)", async () => {
    const pending = await liveUser({ emailVerified: false });
    User.findOne.mockReturnValue(query(pending));
    await api.post("/api/auth/register").send({ nom: "Awa B", email: "awa@test.cm", password: STRONG_PASSWORD }).expect(201);
    expect(pending.nom).toBe("Awa B");
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/auth/verify-email", () => {
  const register = () => api.post("/api/auth/register").send({ nom: "Awa", email: "awa@test.cm", password: STRONG_PASSWORD });
  const pendingUser = () => {
    const user = User.instances[0];
    user.markModified = jest.fn();
    user.toObject = () => ({ _id: user._id, nom: user.nom, email: user.email, role: user.role, passwordHash: user.passwordHash, emailVerification: user.emailVerification });
    User.findOne.mockReturnValue(query(user));
    return user;
  };

  test("200 : le bon code vérifie le compte et renvoie un JWT", async () => {
    await register().expect(201);
    const user = pendingUser();
    const res = await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: lastCode() }).expect(200);
    expect(user.emailVerified).toBe(true);
    expect(user.emailVerification).toBeUndefined();
    expect(jwt.verify(res.body.token, config.JWT_SECRET).id).toBeDefined();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.emailVerification).toBeUndefined();
  });

  test("400 : mauvais code, puis 429 après 5 essais (code annulé)", async () => {
    await register().expect(201);
    const user = pendingUser();
    const wrong = lastCode() === "000000" ? "111111" : "000000";
    for (let i = 0; i < verification.MAX_ATTEMPTS - 1; i += 1) {
      await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: wrong }).expect(400);
    }
    await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: wrong }).expect(429);
    // Même le bon code ne passe plus : il faut en redemander un
    await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: lastCode() }).expect(400);
    expect(user.emailVerified).toBe(false);
  });

  test("400 : code expiré", async () => {
    await register().expect(201);
    const user = pendingUser();
    user.emailVerification.expiresAt = new Date(Date.now() - 1000);
    const res = await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: lastCode() }).expect(400);
    expect(res.body.reason).toBe("expired");
  });

  test("400 : compte inconnu ou déjà vérifié, même réponse qu'un mauvais code", async () => {
    await api.post("/api/auth/verify-email").send({ email: "x@test.cm", code: "123456" }).expect(400);
    User.findOne.mockReturnValue(query(await liveUser()));
    const res = await api.post("/api/auth/verify-email").send({ email: "awa@test.cm", code: "123456" }).expect(400);
    expect(res.body.token).toBeUndefined();
  });
});

describe("POST /api/auth/resend-code", () => {
  test("200 identique que le compte existe ou non", async () => {
    const unknown = await api.post("/api/auth/resend-code").send({ email: "x@test.cm" }).expect(200);
    const pending = await liveUser({ emailVerified: false });
    User.findOne.mockReturnValue(query(pending));
    const known = await api.post("/api/auth/resend-code").send({ email: "awa@test.cm" }).expect(200);
    expect(known.body.message).toBe(unknown.body.message);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  test("délai minimal entre deux envois", async () => {
    const pending = await liveUser({ emailVerified: false });
    User.findOne.mockReturnValue(query(pending));
    await api.post("/api/auth/resend-code").send({ email: "awa@test.cm" }).expect(200);
    const res = await api.post("/api/auth/resend-code").send({ email: "awa@test.cm" }).expect(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(res.body.retryIn).toBeGreaterThan(0);
  });
});

describe("POST /api/auth/login", () => {
  test("400 sans identifiants", async () => {
    await api.post("/api/auth/login").send({}).expect(400);
  });

  test("401 si l'utilisateur est inconnu", async () => {
    await api.post("/api/auth/login").send({ email: "x@test.cm", password: STRONG_PASSWORD }).expect(401);
  });

  test("même message pour un e-mail inconnu et un mauvais mot de passe", async () => {
    const unknown = await api.post("/api/auth/login").send({ email: "x@test.cm", password: STRONG_PASSWORD }).expect(401);
    User.findOne.mockReturnValue(query(await storedUser()));
    const wrong = await api.post("/api/auth/login").send({ email: "awa@test.cm", password: "Mauvais123!" }).expect(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  test("403 EMAIL_NOT_VERIFIED pour un compte non vérifié (et un code est renvoyé)", async () => {
    User.findOne.mockReturnValue(query(await liveUser({ emailVerified: false })));
    const res = await api.post("/api/auth/login").send({ email: "awa@test.cm", password: STRONG_PASSWORD }).expect(403);
    expect(res.body.code).toBe("EMAIL_NOT_VERIFIED");
    expect(res.body.token).toBeUndefined();
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  test("401 si le mot de passe est faux", async () => {
    User.findOne.mockReturnValue(query(await storedUser()));
    await api.post("/api/auth/login").send({ email: "awa@test.cm", password: "Mauvais123!" }).expect(401);
  });

  test("200 : JWT contenant l'id et le rôle, hash masqué", async () => {
    User.findOne.mockReturnValue(query(await storedUser()));
    const res = await api.post("/api/auth/login").send({ email: "awa@test.cm", password: STRONG_PASSWORD }).expect(200);
    expect(res.body.message).toBe("Connexion réussie");
    expect(res.body.user.passwordHash).toBeUndefined();
    const payload = jwt.verify(res.body.token, config.JWT_SECRET);
    expect(payload).toMatchObject({ id: "64b000000000000000000010", role: "Participant" });
  });
});

describe("POST /api/auth/forgot-password", () => {
  const ENV = ["FRONTEND_URL", "PUBLIC_URL", "RENDER"];
  const saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
  beforeEach(() => ENV.forEach((k) => delete process.env[k]));
  afterAll(() => ENV.forEach((k) => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]))));

  const resetLink = async () => {
    User.findOne.mockReturnValue(query(await liveUser()));
    await api.post("/api/auth/forgot-password").send({ email: "awa@test.cm" }).expect(200);
    return sendEmail.mock.calls.at(-1)[2].match(/https?:\S+/)[0];
  };

  test("sans configuration : lien vers le site public, jamais localhost", async () => {
    expect(await resetLink()).toMatch(/^https:\/\/projet-qr-event-uzrp\.onrender\.com\/reset-password\/[a-f0-9]{64}$/);
  });

  test("FRONTEND_URL (ex. Vercel) est utilisée", async () => {
    process.env.FRONTEND_URL = "https://qrevent.vercel.app/";
    expect(await resetLink()).toMatch(/^https:\/\/qrevent\.vercel\.app\/reset-password\//);
  });

  test("en ligne, une FRONTEND_URL localhost est ignorée", async () => {
    process.env.RENDER = "true";
    process.env.FRONTEND_URL = "http://localhost:5173";
    expect(await resetLink()).not.toMatch(/localhost/);
  });
});

describe("POST /api/auth/google", () => {
  test("400 sans token Google", async () => {
    await api.post("/api/auth/google").send({}).expect(400);
  });

  test("200 : crée le compte au premier login Google", async () => {
    verifyIdToken.mockResolvedValue({ getPayload: () => ({ email: "g@test.cm", email_verified: true, name: "Gaby", picture: "p.png" }) });
    const res = await api.post("/api/auth/google").send({ token: "google-token" }).expect(200);
    expect(res.body.message).toBe("Connexion Google réussie");
    expect(res.body.isNewAccount).toBe(true);
    expect(User.instances).toHaveLength(1);
    expect(User.instances[0].role).toBe("Participant");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(User.instances[0].emailVerified).toBe(true);
  });

  test("401 si Google n'a pas vérifié l'adresse", async () => {
    verifyIdToken.mockResolvedValue({ getPayload: () => ({ email: "g@test.cm", email_verified: false }) });
    await api.post("/api/auth/google").send({ token: "google-token" }).expect(401);
  });

  test("401 si le token Google est invalide", async () => {
    verifyIdToken.mockRejectedValue(new Error("Invalid token signature"));
    await api.post("/api/auth/google").send({ token: "bad" }).expect(401);
  });
});
