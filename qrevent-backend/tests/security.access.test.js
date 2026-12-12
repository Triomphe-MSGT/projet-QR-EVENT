/**
 * Accès aux données : chaque route de l'API est appelée sans connexion, avec de faux jetons,
 * puis avec un simple compte « Participant ». Aucune route protégée ne doit répondre.
 *
 * Les routes publiques sont listées une par une (PUBLIC) : une nouvelle route publique
 * oubliée dans cette liste fait échouer le test, ce qui oblige à la relire.
 */
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";
const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);

[
  "event", "user", "category", "inscription", "Notification", "invitation", "payment", "relayInterest", "eventArchive", "report",
].forEach((name) => jest.doMock(`../models/${name}`, () => require("./helpers/mockModels").createMockModel()));
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue(), getEmailStatus: () => null }));
jest.mock("../socket/socketHandler", () => Object.assign(jest.fn(), { emitToUser: jest.fn() }));

const supertest = require("supertest");
const jwt = require("jsonwebtoken");
const config = require("../utils/config");
const app = require("../app");
const User = require("../models/user");
const Event = require("../models/event");
const Payment = require("../models/payment");
const Inscription = require("../models/inscription");
const { query, idArray } = require("./helpers/mockModels");

const api = supertest(app);
const ID = "64b000000000000000000004";
const PARTICIPANT = "64b000000000000000000009";
const OWNER = "64b000000000000000000001";
const OTHER_ORG = "64b000000000000000000002";
const ADMIN = "64b000000000000000000003";
const EVENT = "64b0000000000000000000e1";
const token = (id, secret = config.JWT_SECRET, options = {}) => `Bearer ${jwt.sign({ id }, secret, options)}`;

/** Routes ouvertes à tous, volontairement (méthode + chemin). Toute autre route exige une connexion. */
const PUBLIC = new Set([
  "GET /api/health",
  "POST /api/auth/register", "POST /api/auth/verify-email", "POST /api/auth/resend-code", "POST /api/auth/login",
  "POST /api/auth/google", "POST /api/auth/forgot-password", "POST /api/auth/reset-password",
  "POST /api/contact",
  "GET /api/events/cities", "GET /api/events/past",
  "GET /api/geocode",
  "GET /api/invitations/:token/join",
  "GET /api/payments/notify", "POST /api/payments/notify", "POST /api/payments/webhook/notchpay", "GET /api/payments/options",
  "GET /api/relay/:token", "POST /api/relay/:token",
  // Lecture publique du catalogue (la connexion est facultative : elle ajoute « mes » informations)
  "GET /api/events", "GET /api/events/feed", "GET /api/events/:id", "GET /api/events/:id/related", "GET /api/categories",
  "GET /api/categories/:id", "GET /api/categories/id/:id", "GET /api/categories/name/:name", "GET /api/events/slug/:slug",
  // Visiteur : « moi » répond « visiteur », invitations par lien secret, intérêt pour un événement relayé
  "GET /api/users/me",
  "GET /api/invitations/:token", "POST /api/invitations/:token/respond",
  "POST /api/events/:id/requests", "POST /api/events/:id/interest",
]);

/** Routes réservées aux administrateurs : un participant doit recevoir 403. */
const ADMIN_ONLY = [/^(GET|POST|PUT|DELETE) \/api\/trust\/admin/, /^GET \/api\/relay\/(?!:token)/, /^POST \/api\/relay\/(?!:token)/];

/** Liste les routes de l'application : { method, path }. */
const listRoutes = () => {
  const out = [];
  const mountOf = (layer) => layer.regexp.source.replace(/^\^/, "").replace(/\\\/\?\(\?=\\\/\|\$\)$/, "").replace(/\\\//g, "/").replace(/\(\?:\(\[\^\/\]\+\?\)\)/g, ":p");
  const walk = (stack, prefix) => {
    for (const layer of stack) {
      if (layer.route) {
        for (const method of Object.keys(layer.route.methods)) out.push({ method: method.toUpperCase(), path: (prefix + layer.route.path).replace(/(.)\/$/, "$1") });
      } else if (layer.name === "router" && layer.handle.stack) {
        walk(layer.handle.stack, prefix + mountOf(layer));
      }
    }
  };
  walk(app._router.stack, "");
  return out.filter((r) => typeof r.path === "string" && r.path.startsWith("/api") && r.path !== "/api/*");
};
const concrete = (path) => path.replace(/:[A-Za-z]+/g, "64b0000000000000000000e1").replace(/\*/g, "x");
const call = (method, path, authorization) => {
  const req = api[method.toLowerCase()](concrete(path));
  if (authorization) req.set("Authorization", authorization);
  return method === "GET" || method === "DELETE" ? req : req.send({});
};

const ROUTES = listRoutes();

beforeEach(() => {
  User.reset();
  const accounts = {
    [PARTICIPANT]: { _id: PARTICIPANT, id: PARTICIPANT, nom: "Awa", email: "a@t.cm", role: "Participant" },
    [OWNER]: { _id: OWNER, id: OWNER, nom: "Org", email: "o@t.cm", role: "Organisateur" },
    [OTHER_ORG]: { _id: OTHER_ORG, id: OTHER_ORG, nom: "Autre", email: "x@t.cm", role: "Organisateur" },
    [ADMIN]: { _id: ADMIN, id: ADMIN, nom: "Admin", email: "ad@t.cm", role: "Administrateur" },
  };
  User.findById.mockImplementation((id) => query(accounts[String(id)] || null));
});

test("la liste des routes est bien lue (garde-fou du test)", () => {
  expect(ROUTES.length).toBeGreaterThan(60);
  expect(ROUTES.some((r) => r.path === "/api/auth/login")).toBe(true);
});

describe("sans connexion", () => {
  const protectedRoutes = ROUTES.filter((r) => !PUBLIC.has(`${r.method} ${r.path}`));

  test.each(protectedRoutes.map((r) => [`${r.method} ${r.path}`, r]))("%s est refusée (401)", async (label, r) => {
    const res = await call(r.method, r.path);
    // Ancienne route supprimée (410) : répond pareil à tout le monde et ne touche à aucune donnée
    expect(label === "POST /api/users/me/upgrade-organizer" ? [410] : [401, 403]).toContain(res.status);
  });
});

describe("faux jetons", () => {
  const sample = ["GET", "/api/notifications"];
  const forged = {
    "signé avec un autre secret": token(ID, "un-autre-secret"),
    "expiré": token(ID, config.JWT_SECRET, { expiresIn: -10 }),
    "sans signature (alg none)": `Bearer ${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ id: PARTICIPANT })).toString("base64url")}.`,
    "n'importe quoi": "Bearer abc.def.ghi",
    "sans l'identifiant": token(undefined),
  };
  test.each(Object.entries(forged))("jeton %s", async (label, header) => {
    const res = await call(sample[0], sample[1], header);
    expect(res.status).toBe(401);
  });

  test("jeton valide d'un compte supprimé : refusé", async () => {
    const res = await call("GET", "/api/notifications", token("64b0000000000000000000ff"));
    expect(res.status).toBe(401);
  });
});

describe("compte participant", () => {
  const adminRoutes = ROUTES.filter((r) => ADMIN_ONLY.some((re) => re.test(`${r.method} ${r.path}`)));

  test("des routes administrateur sont bien repérées", () => {
    expect(adminRoutes.length).toBeGreaterThan(3);
  });

  test.each(adminRoutes.map((r) => [`${r.method} ${r.path}`, r]))("%s est interdite (403)", async (label, r) => {
    const res = await call(r.method, r.path, token(PARTICIPANT));
    expect(res.status).toBe(403);
  });

  // Gestion des comptes : réservée aux administrateurs (sauf « moi »)
  const userAdmin = [["GET", "/api/users"], ["GET", "/api/users/64b0000000000000000000e1"], ["POST", "/api/users"], ["PUT", "/api/users/64b0000000000000000000e1"], ["DELETE", "/api/users/64b0000000000000000000e1"]];
  test.each(userAdmin)("%s %s est interdite (403)", async (method, path) => {
    expect((await call(method, path, token(PARTICIPANT))).status).toBe(403);
  });

  // Outils d'organisateur : un participant ne scanne pas, ne supprime pas en masse, ne voit pas les inscrits
  const organizerTools = [
    ["GET", "/api/events/64b0000000000000000000e1/attendees"],
    ["POST", "/api/events/bulk-delete"],
    ["GET", "/api/dashboard/stats"],
  ];
  test.each(organizerTools)("%s %s est interdite (403)", async (method, path) => {
    const res = await call(method, path, token(PARTICIPANT));
    expect([401, 403, 404]).toContain(res.status);
    expect(res.status).not.toBeLessThan(400);
  });
});

describe("réponses sans fuite", () => {
  test("une erreur serveur ne montre ni chemin de fichier ni trace", async () => {
    const res = await api.get("/api/events/pas-un-identifiant-valide-@@");
    const text = JSON.stringify(res.body) + res.text;
    expect(text).not.toMatch(/node_modules|\/home\/|at .*\(.*:\d+:\d+\)|MongoServerError/);
  });

  test("l'API n'annonce pas sa technologie", async () => {
    const res = await api.get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("données d'un autre : refusées", () => {
  const event = () => ({ _id: EVENT, name: "Gala", organizer: { toString: () => OWNER, _id: OWNER }, participants: idArray([]), startDate: new Date("2030-01-10"), price: 0, visibility: "public" });
  beforeEach(() => {
    Event.reset();
    Payment.reset();
    Inscription.reset();
    Inscription.find.mockImplementation(() => query([]));
    User.find.mockImplementation(() => query([]));
    Event.findById.mockImplementation(() => query(event()));
  });
  const as = (id) => token(id);

  test.each([
    ["participant", PARTICIPANT],
    ["autre organisateur", OTHER_ORG],
  ])("%s : ne voit pas les inscrits d'un événement qui n'est pas le sien", async (label, id) => {
    const res = await api.get(`/api/events/${EVENT}/attendees`).set("Authorization", as(id));
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toMatch(/email|phone/i);
  });

  test("autre organisateur : ne modifie pas et ne supprime pas l'événement", async () => {
    const put = await api.put(`/api/events/${EVENT}`).set("Authorization", as(OTHER_ORG)).send({ name: "Piraté" });
    const del = await api.delete(`/api/events/${EVENT}`).set("Authorization", as(OTHER_ORG));
    expect(put.status).toBe(403);
    expect(del.status).toBe(403);
  });

  test("autre organisateur : ne voit ni les revenus ni les demandes de billets d'un événement qui n'est pas le sien", async () => {
    const revenue = await api.get(`/api/payments/event/${EVENT}/revenue`).set("Authorization", as(OTHER_ORG));
    const requests = await api.get(`/api/payments/event/${EVENT}/requests`).set("Authorization", as(OTHER_ORG));
    expect(revenue.status).toBe(403);
    expect(requests.status).toBe(403);
  });

  test("l'organisateur de l'événement, lui, y a accès", async () => {
    const res = await api.get(`/api/events/${EVENT}/attendees`).set("Authorization", as(OWNER));
    expect(res.status).toBe(200);
  });

  test("participant : ne voit pas le paiement d'un autre", async () => {
    Payment.findOne.mockImplementation(() => query({ transactionId: "TX123456", user: { toString: () => OWNER }, event: EVENT, status: "ACCEPTED" }));
    const res = await api.post("/api/payments/TX123456/cancel").set("Authorization", as(PARTICIPANT));
    expect([403, 404]).toContain(res.status);
  });

  test("participant : ne peut pas décider d'une demande de billet", async () => {
    Payment.findOne.mockImplementation(() => query({ transactionId: "TX123456", user: { toString: () => OWNER }, event: EVENT, status: "PENDING" }));
    const res = await api.post("/api/payments/TX123456/decision").set("Authorization", as(PARTICIPANT)).send({ action: "approve" });
    expect([403, 404]).toContain(res.status);
  });
});

describe("compte : champs privés", () => {
  test("la fiche utilisateur ne renvoie jamais le mot de passe, les codes ni le dossier organisateur", () => {
    jest.isolateModules(() => {
      jest.unmock("../models/user");
      const RealUser = jest.requireActual("../models/user");
      const user = new RealUser({
        nom: "Awa", email: "a@t.cm", passwordHash: "$2b$10$secret", role: "Participant",
        resetPasswordToken: "abc", resetPasswordExpires: new Date(),
        emailVerification: { codeHash: "h", attempts: 1 }, organizerCheck: { status: "pending", phone: "690000000", motivation: "..." },
      });
      const json = JSON.stringify(user.toJSON());
      ["passwordHash", "secret", "resetPasswordToken", "emailVerification", "codeHash", "organizerCheck", "690000000"].forEach((leak) => expect(json).not.toContain(leak));
    });
  });

  test("la langue du compte ne peut être que fr ou en", () => {
    jest.isolateModules(() => {
      jest.unmock("../models/user");
      const RealUser = jest.requireActual("../models/user");
      const bad = new RealUser({ nom: "A", email: "a@t.cm", passwordHash: "x", lang: "<script>" });
      expect(bad.validateSync().errors.lang).toBeDefined();
    });
  });
});

describe("anciens fichiers de l'appli", () => {
  test.each(["/assets/HomePage-ANCIEN123.js", "/assets/index-ANCIEN.css", "/logo-inexistant.png"])(
    "%s absent : vrai 404, jamais la page HTML (sinon l'appli reste blanche)",
    async (path) => {
      const res = await api.get(path);
      expect(res.status).toBe(404);
      expect(res.headers["content-type"] || "").not.toMatch(/text\/html/);
    }
  );
});
