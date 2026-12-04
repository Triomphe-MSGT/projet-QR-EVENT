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

const api = supertest(app);
const STRONG_PASSWORD = "Secret123!";

beforeEach(() => {
  User.reset();
  verifyIdToken.mockReset();
});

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

  test("201 : renvoie un JWT et l'utilisateur sans hash", async () => {
    const res = await api.post("/api/auth/register").send({ nom: "Awa", email: "awa@test.cm", password: STRONG_PASSWORD }).expect(201);
    expect(res.body.message).toBe("Inscription réussie");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.email).toBe("awa@test.cm");
    expect(jwt.verify(res.body.token, config.JWT_SECRET).id).toBeDefined();
  });
});

describe("POST /api/auth/login", () => {
  test("400 sans identifiants", async () => {
    await api.post("/api/auth/login").send({}).expect(400);
  });

  test("401 si l'utilisateur est inconnu", async () => {
    await api.post("/api/auth/login").send({ email: "x@test.cm", password: STRONG_PASSWORD }).expect(401);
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

describe("POST /api/auth/google", () => {
  test("400 sans token Google", async () => {
    await api.post("/api/auth/google").send({}).expect(400);
  });

  test("200 : crée le compte au premier login Google", async () => {
    verifyIdToken.mockResolvedValue({ getPayload: () => ({ email: "g@test.cm", name: "Gaby", picture: "p.png" }) });
    const res = await api.post("/api/auth/google").send({ token: "google-token" }).expect(200);
    expect(res.body.message).toBe("Connexion Google réussie");
    expect(User.instances).toHaveLength(1);
    expect(User.instances[0].role).toBe("Participant");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test("401 si le token Google est invalide", async () => {
    verifyIdToken.mockRejectedValue(new Error("Invalid token signature"));
    await api.post("/api/auth/google").send({ token: "bad" }).expect(401);
  });
});
