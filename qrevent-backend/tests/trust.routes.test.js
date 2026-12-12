/** Confiance : vérification des organisateurs, signalements, suspension. */
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";
const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);

jest.mock("../models/event", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/user", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/category", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/inscription", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/Notification", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/invitation", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/payment", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/relayInterest", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/eventArchive", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/report", () => require("./helpers/mockModels").createMockModel());
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue() }));
jest.mock("../socket/socketHandler", () => Object.assign(jest.fn(), { emitToUser: jest.fn() }));

const supertest = require("supertest");
const jwt = require("jsonwebtoken");
const config = require("../utils/config");
const api = supertest(require("../app"));
const Event = require("../models/event");
const User = require("../models/user");
const Category = require("../models/category");
const Report = require("../models/report");
const { sendEmail } = require("../services/emailService");
const { query, idArray } = require("./helpers/mockModels");

const ORG = "64b000000000000000000001";
const ADMIN = "64b000000000000000000003";
const USER = "64b000000000000000000004";
const EVENT = "64b0000000000000000000e1";
const CATEGORY = "64b0000000000000000000c1";
const auth = (id) => `Bearer ${jwt.sign({ id }, config.JWT_SECRET)}`;
let users;
const makeUser = (id, role, extra = {}) => ({ _id: id, id, nom: "Awa", email: "a@test.cm", role, save: jest.fn().mockResolvedValue(true), ...extra });
const makeEvent = (extra = {}) => ({ _id: EVENT, name: "Gala", organizer: { toString: () => ORG }, participants: [], startDate: new Date("2030-01-10"), price: 0, ...extra });
const FORM = { profession: "Photographe", age: 28, sexe: "Femme", city: "Douala", neighborhood: "Akwa", motivation: "Je veux organiser des concerts et des soirées culturelles dans mon quartier.", phone: "690123456", socialUrl: "facebook.com/awa.events", commitment: true };
const RULES_ON = "2020-01-01";
const codeSent = () => sendEmail.mock.calls.at(-1)[2].match(/\b(\d{6})\b/)[1];
const submit = () => api.post("/api/trust/me").set("Authorization", auth(USER)).send(FORM).expect(201);
const confirm = (code) => api.post("/api/trust/me/confirm").set("Authorization", auth(USER)).send({ code });

beforeEach(() => {
  [Event, User, Category, Report].forEach((M) => M.reset());
  sendEmail.mockClear();
  delete process.env.ORGANIZER_RULES_FROM;
  users = { [ORG]: makeUser(ORG, "Organisateur"), [ADMIN]: makeUser(ADMIN, "Administrateur"), [USER]: makeUser(USER, "Participant") };
  User.findById.mockImplementation((id) => query(users[String(id)] || null));
});
afterAll(() => delete process.env.ORGANIZER_RULES_FROM);

describe("vérification", () => {
  test("lancement : gratuite, sans numéro de transaction ; à examiner une fois l'e-mail confirmé", async () => {
    const res = await api.post("/api/trust/me").set("Authorization", auth(USER)).send(FORM).expect(201);
    expect(res.body.check.status).toBe("confirm");
    expect(sendEmail).toHaveBeenCalledWith("a@test.cm", expect.stringContaining("code"), expect.any(String), expect.any(String), expect.objectContaining({}));
    expect(JSON.stringify(res.body)).not.toContain(codeSent());
    expect(res.body.rules).toMatchObject({ enforced: false, fee: 0 });
    expect(users[USER].organizerCheck).toMatchObject({ phone: "237690123456", status: "confirm", profession: "Photographe", age: 28, city: "Douala", neighborhood: "Akwa" });
    expect(res.body.check).toMatchObject({ email: "a@test.cm", motivation: FORM.motivation });
    expect(users[USER].save).toHaveBeenCalled();
  });

  describe("confirmation par e-mail", () => {
    test("lancement : bon code → organisateur tout de suite, sans badge", async () => {
      await submit();
      expect(users[USER].role).toBe("Participant");
      const res = await confirm(codeSent()).expect(200);
      expect(res.body.check).toMatchObject({ status: "accepted", role: "Organisateur", verified: false });
      expect(users[USER]).toMatchObject({ role: "Organisateur", age: 28, phone: "237690123456" });
      expect(users[USER].organizerCheck.codeHash).toBeUndefined();
      await confirm(codeSent()).expect(409); // déjà confirmée
    });

    test("période payante : participant jusqu'à ce que l'administrateur accepte", async () => {
      process.env.ORGANIZER_RULES_FROM = RULES_ON;
      await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, paymentRef: "MP12345" }).expect(201);
      const res = await confirm(codeSent()).expect(200);
      expect(res.body.check.status).toBe("pending");
      expect(users[USER].role).toBe("Participant");
      const decide = (approve) => api.post(`/api/trust/admin/application/${USER}`).set("Authorization", auth(ADMIN)).send({ approve });
      await decide(true).expect(200);
      expect(users[USER]).toMatchObject({ role: "Organisateur" });
      expect(users[USER].organizerVerified).toBeFalsy();
      await decide(false).expect(409);
    });

    test("faux code, puis code annulé après 5 erreurs, même avec le bon", async () => {
      await submit();
      const good = codeSent();
      const wrong = good === "000000" ? "111111" : "000000";
      for (let i = 0; i < 4; i += 1) expect((await confirm(wrong).expect(400)).body.error).toBe("Code incorrect.");
      expect((await confirm(wrong).expect(400)).body.error).toMatch(/Trop d'essais/);
      await confirm(good).expect(400);
      expect(users[USER].organizerCheck.status).toBe("confirm");
    });

    test("code expiré ou mal écrit", async () => {
      await submit();
      await confirm("12ab56").expect(400);
      users[USER].organizerCheck.codeExpiresAt = new Date(Date.now() - 1000);
      expect((await confirm(codeSent()).expect(400)).body.error).toMatch(/expiré/);
    });

    test("renvoi : attendre 60 s, puis nouveau code (l'ancien ne marche plus)", async () => {
      await submit();
      const first = codeSent();
      await api.post("/api/trust/me/resend").set("Authorization", auth(USER)).expect(429);
      users[USER].organizerCheck.codeSentAt = new Date(Date.now() - 61000);
      await api.post("/api/trust/me/resend").set("Authorization", auth(USER)).expect(200);
      expect(sendEmail).toHaveBeenCalledTimes(2);
      const second = codeSent();
      if (second !== first) await confirm(first).expect(400);
      await confirm(second).expect(200);
    });

    test("un e-mail qui ne part pas : erreur claire, demande gardée", async () => {
      sendEmail.mockRejectedValueOnce(new Error("panne"));
      await api.post("/api/trust/me").set("Authorization", auth(USER)).send(FORM).expect(502);
      expect(users[USER].organizerCheck.status).toBe("confirm");
    });

    test("pas de décision tant que l'e-mail n'est pas confirmé", async () => {
      await submit();
      await api.post(`/api/trust/admin/application/${USER}`).set("Authorization", auth(ADMIN)).send({ approve: true }).expect(409);
    });
  });

  test("18 ans : accepté, 17 ans : message clair", async () => {
    await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, age: 18 }).expect(201);
    users[USER].organizerCheck = undefined;
    const res = await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, age: 17 }).expect(400);
    expect(res.body.error).toBe("Il faut avoir 18 ans au moins pour devenir organisateur.");
  });

  test("le lien Facebook est facultatif", async () => {
    await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, socialUrl: "" }).expect(201);
    expect(users[USER].organizerCheck.socialUrl).toBe("");
  });

  test("règles en vigueur : 500 F, numéro de transaction exigé", async () => {
    process.env.ORGANIZER_RULES_FROM = RULES_ON;
    await api.post("/api/trust/me").set("Authorization", auth(USER)).send(FORM).expect(400);
    const res = await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, paymentRef: "MP12345" }).expect(201);
    expect(res.body.rules.fee).toBe(500);
  });

  test("date mal écrite : personne n'est bloqué", async () => {
    process.env.ORGANIZER_RULES_FROM = "bientôt";
    const res = await api.get("/api/trust/me").set("Authorization", auth(USER)).expect(200);
    expect(res.body.rules.enforced).toBe(false);
  });

  test.each([
    ["téléphone", { phone: "12" }],
    ["lien hors réseaux sociaux", { socialUrl: "https://facebook.com.evil.cm/x" }],
    ["engagement non accepté", { commitment: false }],
    ["métier manquant", { profession: "" }],
    ["âge absurde", { age: 700 }],
    ["mineur", { age: 17 }],
    ["sexe inconnu", { sexe: "?" }],
    ["ville manquante", { city: "" }],
    ["motivation trop courte", { motivation: "Pour gagner." }],
  ])("refuse : %s", async (_n, change) => {
    await api.post("/api/trust/me").set("Authorization", auth(USER)).send({ ...FORM, ...change }).expect(400);
  });

  test("un organisateur n'a pas à refaire la demande ; personne ne se donne le badge", async () => {
    await api.post("/api/trust/me").set("Authorization", auth(ORG)).send(FORM).expect(409);
    for (const path of ["application", "badge", "suspension"]) {
      await api.post(`/api/trust/admin/${path}/${ORG}`).set("Authorization", auth(ORG)).send({ approve: true, verified: true, suspended: false }).expect(403);
    }
    await api.get("/api/trust/admin").set("Authorization", auth(ORG)).expect(403);
  });

  test("badge : donné ou retiré par l'administrateur, aux organisateurs seulement", async () => {
    const badge = (id, verified) => api.post(`/api/trust/admin/badge/${id}`).set("Authorization", auth(ADMIN)).send({ verified });
    await badge(ORG, true).expect(200);
    expect(users[ORG].organizerVerified).toBe(true);
    await badge(ORG, false).expect(200);
    expect(users[ORG].organizerVerified).toBe(false);
    await badge(USER, true).expect(400);
  });

  test("l'ancien passage direct est fermé", async () => {
    await api.post("/api/users/me/upgrade-organizer").set("Authorization", auth(USER)).send({ profession: "DJ", sexe: "Homme", phone: "690000000" }).expect(410);
    expect(users[USER].role).toBe("Participant");
  });
});

describe("publier un événement payant", () => {
  const body = { name: "Gala", category: CATEGORY, city: "Douala", startDate: "2030-02-01", format: "Présentiel", price: 2000, visibility: "private" };
  const create = (extra) => api.post("/api/events").set("Authorization", auth(ORG)).send({ ...body, ...extra });
  beforeEach(() => Category.findById.mockReturnValue(query({ events: idArray(), save: jest.fn() })));

  test("un organisateur simple peut vendre, avant et après le lancement", async () => {
    await create().expect(201);
    process.env.ORGANIZER_RULES_FROM = RULES_ON;
    await create().expect(201);
  });

  test("compte suspendu : même un événement gratuit est refusé", async () => {
    users[ORG].suspended = true;
    await create({ price: 0 }).expect(403);
  });
});

describe("18 ans minimum pour organiser", () => {
  test("un organisateur mineur ne peut ni créer ni modifier un événement", async () => {
    users[ORG].age = 17;
    Category.findById.mockReturnValue(query({ events: idArray(), save: jest.fn() }));
    Event.findById.mockReturnValue(query(makeEvent()));
    const body = { name: "Gala", category: CATEGORY, city: "Douala", startDate: "2030-02-01", format: "Présentiel" };
    await api.post("/api/events").set("Authorization", auth(ORG)).send(body).expect(403);
    await api.put(`/api/events/${EVENT}`).set("Authorization", auth(ORG)).send({ name: "Gala 2" }).expect(403);
    users[ORG].age = 18;
    await api.post("/api/events").set("Authorization", auth(ORG)).send(body).expect(201);
  });
});

describe("signalement et suspension", () => {
  const report = (id = USER) => api.post(`/api/trust/report/${EVENT}`).set("Authorization", auth(id)).send({ reason: "scam", details: "Louche" });
  beforeEach(() => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Report.countDocuments.mockResolvedValue(3);
  });

  test("lancement : enregistré, mais rien n'est masqué", async () => {
    await report().expect(201);
    expect(Report.instances[0]).toMatchObject({ reason: "scam", reporter: USER });
    expect(Event.updateOne).not.toHaveBeenCalled();
  });

  test("règles en vigueur : masqué au 3e signalement", async () => {
    process.env.ORGANIZER_RULES_FROM = RULES_ON;
    Report.countDocuments.mockResolvedValueOnce(2);
    await report().expect(201);
    expect(Event.updateOne).not.toHaveBeenCalled();
    await report().expect(201);
    expect(Event.updateOne).toHaveBeenCalledWith({ _id: EVENT, hidden: null }, { $set: { hidden: "reports" } });
  });

  test("connexion obligatoire, raison connue, pas son propre événement", async () => {
    await api.post(`/api/trust/report/${EVENT}`).send({ reason: "scam" }).expect(401);
    await api.post(`/api/trust/report/${EVENT}`).set("Authorization", auth(USER)).send({ reason: "x" }).expect(400);
    await report(ORG).expect(400);
  });

  test("événement masqué : introuvable pour le public, visible pour l'organisateur, inscription fermée", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ hidden: "admin" })));
    await api.get(`/api/events/${EVENT}`).set("Authorization", auth(USER)).expect(404);
    const res = await api.get(`/api/events/${EVENT}`).set("Authorization", auth(ORG)).expect(200);
    expect(res.body.hidden).toBe("admin");
    await api.post(`/api/events/${EVENT}/register`).set("Authorization", auth(USER)).send({}).expect(403);
  });

  test("suspendre masque les événements, rétablir les affiche ; jamais un administrateur", async () => {
    const suspend = (id, suspended) => api.post(`/api/trust/admin/suspension/${id}`).set("Authorization", auth(ADMIN)).send({ suspended });
    await suspend(ORG, true).expect(200);
    expect(users[ORG].suspended).toBe(true);
    expect(Event.updateMany).toHaveBeenLastCalledWith({ organizer: ORG, hidden: null }, { $set: { hidden: "suspended" } });
    await suspend(ORG, false).expect(200);
    expect(Event.updateMany).toHaveBeenLastCalledWith({ organizer: ORG, hidden: "suspended" }, { $unset: { hidden: 1 } });
    await suspend(ADMIN, true).expect(400);
  });
});

describe("formulaire « Nous contacter »", () => {
  const MSG = { name: "Awa", email: "awa@test.cm", subject: "billet", message: "Je ne trouve pas mon billet." };
  const send = (extra) => api.post("/api/contact").send({ ...MSG, ...extra });
  beforeEach(() => User.find.mockReturnValue(query([{ email: "admin@test.cm" }])));

  test("envoyé aux administrateurs, réponse vers la personne", async () => {
    await send().expect(201);
    expect(sendEmail).toHaveBeenCalledWith("admin@test.cm", "[QR-Event] Un billet : Awa", expect.stringContaining(MSG.message), expect.any(String), { replyTo: "awa@test.cm" });
  });

  test("champs vérifiés ; un robot n'envoie rien", async () => {
    await send({ email: "x" }).expect(400);
    await send({ subject: "toString" }).expect(400);
    await send({ message: "court" }).expect(400);
    await send({ website: "spam" }).expect(201);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  test("personne pour recevoir, ou panne : erreur claire", async () => {
    User.find.mockReturnValue(query([]));
    await send().expect(502);
  });
});
