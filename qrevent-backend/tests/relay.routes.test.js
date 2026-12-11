/**
 * Événements relayés : routes administrateur (recherche, import, publication),
 * « Je suis intéressé » et lien de l'organisateur. Modèles remplacés par des doubles.
 */
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";

const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);

jest.mock("../models/event", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/user", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/category", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/relayInterest", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/inscription", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/Notification", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/payment", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/invitation", () => require("./helpers/mockModels").createMockModel());
// Images des annonces : aucun accès réseau pendant les tests
jest.mock("../services/announceImage", () => ({
  attachAnnounceImage: jest.fn(async () => null),
  enrichFromAnnounce: jest.fn(async () => ({ image: null, description: null })),
}));
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue(), getEmailStatus: () => null }));
jest.mock("../socket/socketHandler", () => {
  const fn = jest.fn();
  fn.emitToUser = jest.fn();
  return fn;
});

const supertest = require("supertest");
const jwt = require("jsonwebtoken");
const config = require("../utils/config");
const app = require("../app");
const Event = require("../models/event");
const User = require("../models/user");
const Category = require("../models/category");
const RelayInterest = require("../models/relayInterest");
const { query } = require("./helpers/mockModels");
const { sendEmail } = require("../services/emailService");

const api = supertest(app);
const ADMIN = "64b000000000000000000009";
const USER = "64b000000000000000000004";
const EVENT = "64b0000000000000000000e1";
const tokenFor = (id) => `Bearer ${jwt.sign({ id }, config.JWT_SECRET)}`;
const inFuture = (days = 20) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const candidate = (extra = {}) => ({
  name: "Festival des arts",
  startDate: inFuture(),
  city: "Douala",
  organizerName: "Association Arts",
  organizerEmail: "contact@arts.cm",
  externalUrl: "https://arts.cm/festival",
  category: "Festival",
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  [Event, User, Category, RelayInterest].forEach((M) => M.reset?.());
  User.findById.mockImplementation((id) =>
    query(String(id) === ADMIN ? { _id: ADMIN, id: ADMIN, role: "Administrateur", email: "admin@qr.cm" } : { _id: USER, id: USER, role: "Participant" })
  );
  Category.find.mockReturnValue(query([{ _id: "64b0000000000000000000c1", name: "Festival" }, { _id: "64b0000000000000000000c9", name: "Autre" }]));
  Event.findOne.mockReturnValue(query(null));
  delete process.env.BRAVE_SEARCH_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.GEMINI_API_KEY;
});

describe("Routes administrateur", () => {
  test("réservées à l'administrateur", async () => {
    await api.get("/api/relay/admin/status").expect(401);
    await api.get("/api/relay/admin/status").set("Authorization", tokenFor(USER)).expect(403);
    const res = await api.get("/api/relay/admin/status").set("Authorization", tokenFor(ADMIN)).expect(200);
    expect(res.body).toMatchObject({ search: false, ai: false });
  });

  test("recherche sans clé : 503 avec un message clair", async () => {
    const res = await api.post("/api/relay/admin/discover").set("Authorization", tokenFor(ADMIN)).send({ city: "Douala" }).expect(503);
    expect(res.body.error).toMatch(/BRAVE_SEARCH_API_KEY/);
  });

  test("contrôle des lignes d'un fichier : erreurs signalées", async () => {
    const res = await api
      .post("/api/relay/admin/review")
      .set("Authorization", tokenFor(ADMIN))
      .send({ candidates: [candidate(), candidate({ name: "Sans lien", externalUrl: "" })] })
      .expect(200);
    expect(res.body.candidates[0].errors).toEqual([]);
    expect(res.body.candidates[1].errors).toContain("lien de l'annonce manquant ou invalide");
  });

  test("publication : crée des événements relayés et ignore les doublons", async () => {
    Event.findOne.mockReturnValueOnce(query(null)).mockReturnValueOnce(query({ _id: EVENT, name: "Festival des arts" }));
    const res = await api
      .post("/api/relay/admin/publish")
      .set("Authorization", tokenFor(ADMIN))
      .send({ candidates: [candidate(), candidate()], contactVerified: true })
      .expect(201);
    expect(res.body.created).toHaveLength(1);
    expect(res.body.skipped[0].reason).toBe("déjà sur QR-Event");
    const saved = Event.instances[0];
    expect(saved).toMatchObject({ relayed: true, contactVerified: true, visibility: "public", organizer: ADMIN });
    expect(saved.externalOrganizer).toEqual({ name: "Association Arts", email: "contact@arts.cm", whatsapp: null });
    expect(saved.relayToken).toEqual(expect.any(String));
  });
});

describe("Je suis intéressé", () => {
  const VISITOR = "nav_0123456789abcdef";

  test("renvoie le lien de l'annonce et compte l'intérêt une fois", async () => {
    Event.findOne.mockReturnValue(query({ _id: EVENT, externalUrl: "https://arts.cm/festival", interest: { total: 2 } }));
    RelayInterest.exists.mockResolvedValue(null);
    RelayInterest.updateOne.mockResolvedValue({ upsertedCount: 1 });
    Event.findByIdAndUpdate.mockReturnValue(query({ interest: { total: 3 } }));
    const res = await api.post(`/api/events/${EVENT}/interest`).set("X-Visitor-Id", VISITOR).expect(200);
    expect(res.body).toEqual({ url: "https://arts.cm/festival", counted: true, interestCount: 3 });
    expect(RelayInterest.exists).toHaveBeenCalledWith({ event: EVENT, key: { $in: [`v:${VISITOR}`] } });
    expect(Event.findByIdAndUpdate).toHaveBeenCalledWith(EVENT, { $inc: { "interest.total": 1, "interest.pending": 1 } }, { new: true });
  });

  test("deuxième clic de la même personne (même navigateur, autre adresse IP) : non compté", async () => {
    Event.findOne.mockReturnValue(query({ _id: EVENT, externalUrl: "https://arts.cm/festival", interest: { total: 3 } }));
    RelayInterest.exists.mockResolvedValue({ _id: "x" });
    const res = await api.post(`/api/events/${EVENT}/interest`).set("X-Visitor-Id", VISITOR).set("X-Forwarded-For", "41.202.1.2").expect(200);
    expect(res.body).toEqual({ url: "https://arts.cm/festival", counted: false, interestCount: 3 });
    expect(RelayInterest.updateOne).not.toHaveBeenCalled();
    expect(Event.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  test("double clic simultané : l'upsert déjà fait par l'autre clic ne recompte pas", async () => {
    Event.findOne.mockReturnValue(query({ _id: EVENT, externalUrl: "https://arts.cm/festival", interest: { total: 3 } }));
    RelayInterest.exists.mockResolvedValue(null);
    RelayInterest.updateOne.mockResolvedValue({ upsertedCount: 0, matchedCount: 1 });
    const res = await api.post(`/api/events/${EVENT}/interest`).set("X-Visitor-Id", VISITOR).expect(200);
    expect(res.body.counted).toBe(false);
    expect(Event.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  test("connecté : vérifie le compte ET le navigateur, le navigateur est gardé comme alias", async () => {
    Event.findOne.mockReturnValue(query({ _id: EVENT, externalUrl: "https://arts.cm/festival", interest: { total: 0 } }));
    RelayInterest.exists.mockResolvedValue(null);
    RelayInterest.updateOne.mockResolvedValue({ upsertedCount: 1 });
    Event.findByIdAndUpdate.mockReturnValue(query({ interest: { total: 1 } }));
    await api.post(`/api/events/${EVENT}/interest`).set("Authorization", tokenFor(USER)).set("X-Visitor-Id", VISITOR).expect(200);
    expect(RelayInterest.exists).toHaveBeenCalledWith({ event: EVENT, key: { $in: [`u:${USER}`, `v:${VISITOR}`] } });
    expect(RelayInterest.updateOne).toHaveBeenCalledWith(
      { event: EVENT, key: `v:${VISITOR}` },
      { $setOnInsert: { event: EVENT, key: `v:${VISITOR}`, alias: true } },
      { upsert: true }
    );
  });

  test("identifiant de navigateur invalide : ignoré (empreinte IP + navigateur)", async () => {
    Event.findOne.mockReturnValue(query({ _id: EVENT, externalUrl: "https://arts.cm/festival", interest: { total: 0 } }));
    RelayInterest.exists.mockResolvedValue({ _id: "x" });
    await api.post(`/api/events/${EVENT}/interest`).set("X-Visitor-Id", "<script>").expect(200);
    const keys = RelayInterest.exists.mock.calls[0][0].key.$in;
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^a:/);
  });

  test("événement non relayé : 404", async () => {
    await api.post(`/api/events/${EVENT}/interest`).expect(404);
  });
});

describe("Contacter l'organisateur par e-mail", () => {
  const relayedEvent = (extra = {}) => ({
    _id: EVENT,
    name: "Festival des arts",
    relayed: true,
    startDate: new Date(inFuture()),
    city: "Douala",
    contactVerified: true,
    contactOptOut: false,
    relayToken: "tok_abcdefghijklmnop",
    externalOrganizer: { name: "Association Arts", email: "contact@arts.cm" },
    ...extra,
  });

  test("401 sans connexion", async () => {
    await api.post(`/api/events/${EVENT}/contact`).expect(401);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test("envoie le message à l'organisateur, réponse directe à la personne (Reply-To)", async () => {
    Event.findOne.mockReturnValue(query(relayedEvent()));
    User.findById.mockImplementation(() => query({ _id: USER, id: USER, role: "Participant", nom: "Awa Ngono", email: "awa@exemple.cm" }));
    RelayInterest.updateOne.mockResolvedValue({ upsertedCount: 1 });
    RelayInterest.exists.mockResolvedValue(null);
    Event.findByIdAndUpdate.mockReturnValue(query({ interest: { total: 5 } }));
    const res = await api.post(`/api/events/${EVENT}/contact`).set("Authorization", tokenFor(USER)).expect(200);
    expect(res.body).toEqual({ sent: true, interestCount: 5 });
    const [to, subject, text, , options] = sendEmail.mock.calls[0];
    expect(to).toBe("contact@arts.cm");
    expect(subject).toContain("Awa Ngono");
    expect(text).toContain("Festival des arts");
    expect(options).toEqual({ replyTo: "awa@exemple.cm" });
    // Le résumé quotidien n'est pas relancé
    expect(Event.findByIdAndUpdate).toHaveBeenCalledWith(EVENT, { $inc: { "interest.total": 1 } }, { new: true });
  });

  test("409 si la personne a déjà écrit", async () => {
    Event.findOne.mockReturnValue(query(relayedEvent()));
    User.findById.mockImplementation(() => query({ _id: USER, id: USER, role: "Participant", nom: "Awa", email: "awa@exemple.cm" }));
    RelayInterest.updateOne.mockResolvedValue({ upsertedCount: 0, matchedCount: 1 });
    await api.post(`/api/events/${EVENT}/contact`).set("Authorization", tokenFor(USER)).expect(409);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test("400 si l'organisateur a refusé les messages ou si l'adresse n'est pas vérifiée", async () => {
    User.findById.mockImplementation(() => query({ _id: USER, id: USER, role: "Participant", nom: "Awa", email: "awa@exemple.cm" }));
    Event.findOne.mockReturnValue(query(relayedEvent({ contactOptOut: true })));
    await api.post(`/api/events/${EVENT}/contact`).set("Authorization", tokenFor(USER)).expect(400);
    Event.findOne.mockReturnValue(query(relayedEvent({ contactVerified: false })));
    await api.post(`/api/events/${EVENT}/contact`).set("Authorization", tokenFor(USER)).expect(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("Lien de l'organisateur", () => {
  test("arrêter les e-mails", async () => {
    const event = { name: "Festival des arts", contactOptOut: false, visibility: "public", interest: { total: 4 } };
    Event.findOne.mockImplementation(() => query({ ...event }));
    Event.updateOne.mockImplementation(async (f, u) => Object.assign(event, u.$set));
    const res = await api.post("/api/relay/abcdefghijklmnopqrstuv").send({ action: "stop" }).expect(200);
    expect(res.body).toMatchObject({ name: "Festival des arts", emailsStopped: true, removed: false, interestCount: 4 });
  });

  test("lien invalide : 404", async () => {
    await api.get("/api/relay/court").expect(404);
  });
});

describe("organisateur non précisé", () => {
  const { normalizeCandidate } = require("../services/relayService");
  const raw = { name: "Nuit du jazz", startDate: "2099-01-15", city: "Douala", externalUrl: "https://exemple.cm/jazz", category: "Concerts" };
  const categories = [{ _id: "64b0000000000000000000c1", name: "Concerts" }];

  test.each([undefined, "", "Inconnu", "non précisé", "N/A"])("« %s » : accepté, sans nom inventé", (organizerName) => {
    const { fields } = normalizeCandidate({ ...raw, organizerName }, { categories, now: new Date() });
    expect(fields.externalOrganizer.name).toBeNull();
  });
});
