/**
 * Tests d'API (Supertest) du module Événements / Inscriptions / Billets QR.
 *
 * Ces tests ont été écrits AVANT le refactoring (tests de caractérisation) :
 * ils décrivent le comportement attendu des routes /api/events et sont
 * exécutés à l'identique sur la version initiale et sur la version refactorée.
 * Les modèles Mongoose sont remplacés par des doubles : aucune base n'est requise.
 */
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
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue() }));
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
const Inscription = require("../models/inscription");
const Notification = require("../models/Notification");
const Invitation = require("../models/invitation");
const { sendEmail } = require("../services/emailService");
const { query, idArray } = require("./helpers/mockModels");
const { sealTicket } = require("../services/ticketCrypto");

const api = supertest(app);

// --- Jeu de données -----------------------------------------------------------
const IDS = {
  organizer: "64b000000000000000000001",
  other: "64b000000000000000000002",
  admin: "64b000000000000000000003",
  participant: "64b000000000000000000004",
  event: "64b0000000000000000000e1",
  category: "64b0000000000000000000c1",
  category2: "64b0000000000000000000c2",
};

const makeUser = (id, role, extra = {}) => ({
  _id: id,
  id,
  nom: "Jean Dupont",
  email: `${role.toLowerCase()}@test.cm`,
  role,
  profession: "Étudiant",
  participatedEvents: idArray(),
  save: jest.fn().mockResolvedValue(true),
  ...extra,
});

let users;
const tokenFor = (id) => `Bearer ${jwt.sign({ id }, config.JWT_SECRET)}`;

const makeEvent = (extra = {}) => ({
  _id: IDS.event,
  name: "Festival Ngondo",
  city: "Douala",
  startDate: new Date("2030-01-10"),
  organizer: { toString: () => IDS.organizer },
  category: { toString: () => IDS.category, name: "Culture" },
  participants: idArray(),
  likes: idArray(),
  qrOption: true,
  createdAt: new Date(),
  save: jest.fn().mockResolvedValue(true),
  ...extra,
});

const flushBackgroundTasks = () => new Promise((r) => setTimeout(r, 30));

beforeEach(() => {
  [Event, User, Category, Inscription, Notification].forEach((M) => M.reset());
  sendEmail.mockClear();
  users = {
    [IDS.organizer]: makeUser(IDS.organizer, "Organisateur"),
    [IDS.other]: makeUser(IDS.other, "Organisateur"),
    [IDS.admin]: makeUser(IDS.admin, "Administrateur"),
    [IDS.participant]: makeUser(IDS.participant, "Participant"),
  };
  User.findById.mockImplementation((id) => query(users[String(id)] || null));
});

// --- Consultation -------------------------------------------------------------
describe("GET /api/events", () => {
  test("renvoie uniquement les événements publics à venir", async () => {
    Event.find.mockReturnValue(query([{ name: "A" }, { name: "B" }]));
    const res = await api.get("/api/events").expect(200);
    expect(res.body).toHaveLength(2);
    const filter = Event.find.mock.calls[0][0];
    expect(filter.visibility).toEqual({ $ne: "private" });
    // À venir OU en cours (événement sur plusieurs jours déjà commencé)
    expect(filter.$or[0].startDate.$gte).toBeInstanceOf(Date);
    expect(filter.$or[1].endDate.$gte).toBeInstanceOf(Date);
  });

  test("GET /api/events/cities renvoie les villes non vides", async () => {
    Event.distinct.mockResolvedValue(["Douala", "", null, "Yaoundé"]);
    const res = await api.get("/api/events/cities").expect(200);
    expect(res.body).toEqual(["Douala", "Yaoundé"]);
  });

  test("GET /api/events/cities fusionne les doublons (espaces, casse)", async () => {
    Event.distinct.mockResolvedValue(["Dschang", "Dschang ", "dschang", "Bafia"]);
    const res = await api.get("/api/events/cities").expect(200);
    expect(res.body).toEqual(["Bafia", "Dschang"]);
  });

  test("GET /api/events/past renvoie les événements terminés, du plus récent au plus ancien", async () => {
    Event.find.mockReturnValue(query([{ name: "Ancien" }]));
    const res = await api.get("/api/events/past").expect(200);
    expect(res.body).toHaveLength(1);
    const filter = Event.find.mock.calls.at(-1)[0];
    expect(filter.visibility).toEqual({ $ne: "private" });
    expect(filter.startDate.$lt).toBeInstanceOf(Date);
  });
});

describe("GET /api/events paginé", () => {
  test("?page&limit : renvoie la page demandée, le total et hasMore", async () => {
    Event.countDocuments.mockResolvedValue(25);
    const q = query([{ name: "A" }, { name: "B" }]);
    Event.find.mockReturnValue(q);
    const res = await api.get("/api/events?page=2&limit=12").expect(200);
    expect(res.body).toMatchObject({ total: 25, page: 2, limit: 12, hasMore: true });
    expect(res.body.items.map((e) => e.name)).toEqual(["A", "B"]);
    expect(q.skip).toHaveBeenCalledWith(12);
    expect(q.limit).toHaveBeenCalledWith(12);
  });

  test("la limite est plafonnée à 60 et les filtres sont envoyés à la base", async () => {
    Event.countDocuments.mockResolvedValue(0);
    const q = query([]);
    Event.find.mockReturnValue(q);
    const res = await api.get("/api/events?limit=5000&types=free&cities=Douala&query=jazz").expect(200);
    expect(res.body.hasMore).toBe(false);
    expect(q.limit).toHaveBeenCalledWith(60);
    const filter = JSON.stringify(Event.find.mock.calls.at(-1)[0]);
    expect(filter).toContain('"visibility":{"$ne":"private"}');
    expect(filter).toContain('"price":0');
  });

  test("sans page ni limite : ancienne réponse (tableau complet)", async () => {
    Event.find.mockReturnValue(query([{ name: "A" }]));
    const res = await api.get("/api/events").expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

describe("GET /api/events/:id", () => {
  test("400 si l'identifiant est invalide", async () => {
    const res = await api.get("/api/events/abc").expect(400);
    expect(res.body.error).toBe("ID d'événement invalide.");
  });

  test("404 si l'événement n'existe pas", async () => {
    await api.get(`/api/events/${IDS.event}`).expect(404);
  });

  test("200 avec l'événement", async () => {
    Event.findById.mockReturnValue(query({ _id: IDS.event, name: "Festival Ngondo" }));
    const res = await api.get(`/api/events/${IDS.event}`).expect(200);
    expect(res.body.name).toBe("Festival Ngondo");
  });

  test("200 avec l'adresse lisible", async () => {
    Event.findOne.mockReturnValue(query({ _id: IDS.event }));
    Event.findById.mockReturnValue(query({ _id: IDS.event, name: "Festival Ngondo", slug: "festival-ngondo-douala" }));
    const res = await api.get("/api/events/festival-ngondo-douala").expect(200);
    expect(Event.findOne).toHaveBeenCalledWith({ slug: "festival-ngondo-douala" });
    expect(Event.findById).toHaveBeenCalledWith(IDS.event);
    expect(res.body.slug).toBe("festival-ngondo-douala");
  });
});

// --- Création -----------------------------------------------------------------
describe("POST /api/events", () => {
  const body = { name: "Concert", category: IDS.category, city: "Douala", startDate: "2030-02-01", format: "Présentiel" };

  test("401 sans authentification", async () => {
    await api.post("/api/events").send(body).expect(401);
  });

  test("403 pour un simple participant", async () => {
    await api.post("/api/events").set("Authorization", tokenFor(IDS.participant)).send(body).expect(403);
  });

  test("400 si la catégorie est invalide", async () => {
    const res = await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer))
      .send({ ...body, category: "xyz" }).expect(400);
    expect(res.body.error).toBe("Catégorie invalide.");
  });

  test("400 si la catégorie est introuvable", async () => {
    const res = await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer)).send(body).expect(400);
    expect(res.body.error).toBe("Catégorie introuvable.");
  });

  test("201 : crée l'événement et l'ajoute à sa catégorie", async () => {
    const category = { name: "Musique", events: [], save: jest.fn().mockResolvedValue(true) };
    Category.findById.mockReturnValue(query(category));
    const res = await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer)).send(body).expect(201);
    expect(res.body.name).toBe("Concert");
    expect(res.body.organizer).toBe(IDS.organizer);
    expect(res.body.type).toBe("Présentiel");
    expect(category.events).toHaveLength(1);
    expect(category.save).toHaveBeenCalled();
  });
});

// --- Modification / suppression -----------------------------------------------
describe("PUT /api/events/:id", () => {
  test("403 si l'utilisateur n'est ni propriétaire ni admin", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.put(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.other)).send({ name: "X" }).expect(403);
  });

  test("200 : met à jour, déplace la catégorie et notifie les participants", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Event.findByIdAndUpdate.mockReturnValue(query({
      _id: IDS.event, name: "Nouveau nom",
      participants: [{ _id: IDS.participant }, { _id: IDS.organizer }],
    }));
    const res = await api.put(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer))
      .send({ name: "Nouveau nom", category: IDS.category2 }).expect(200);
    expect(res.body.name).toBe("Nouveau nom");
    expect(Category.findByIdAndUpdate).toHaveBeenCalledTimes(2);
    await flushBackgroundTasks();
    // l'organisateur (auteur de la modification) n'est pas notifié
    expect(Notification.instances).toHaveLength(1);
    expect(String(Notification.instances[0].user)).toBe(IDS.participant);
    expect(Notification.instances[0].message).toContain("a été modifié");
  });
});

describe("mots pornographiques interdits", () => {
  const body = { name: "Nuit porno", category: IDS.category, city: "Douala", startDate: "2030-02-01", format: "Présentiel" };
  test("à la création : 400 avec le mot en cause", async () => {
    Category.findById.mockReturnValue(query({ _id: IDS.category, events: [], save: jest.fn() }));
    const res = await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer)).send(body).expect(400);
    expect(res.body.error).toMatch(/« porno »/);
    expect(Event).not.toHaveBeenCalled();
  });
  test("à la modification : rien n'est enregistré", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.put(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer)).send({ description: "Un massage érotique" }).expect(400);
    expect(Event.findByIdAndUpdate).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/events/:id", () => {
  const oldDate = new Date(Date.now() - 48 * 3600 * 1000);

  test("204 pour le propriétaire dans les 24 h", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.delete(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer)).expect(204);
    expect(Event.deleteOne).toHaveBeenCalledWith({ _id: IDS.event });
    expect(Inscription.deleteMany).toHaveBeenCalledWith({ event: IDS.event });
    expect(Invitation.deleteMany).toHaveBeenCalledWith({ event: IDS.event });
  });

  test("403 pour le propriétaire après 24 h", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ createdAt: oldDate })));
    const res = await api.delete(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer)).expect(403);
    expect(res.body.error).toMatch(/Délai de suppression dépassé/);
  });

  test("204 pour un administrateur même après 24 h", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ createdAt: oldDate })));
    await api.delete(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.admin)).expect(204);
  });

  test("403 pour un autre organisateur", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.delete(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.other)).expect(403);
  });
});

describe("Suppression groupée /api/events/bulk-delete", () => {
  const Payment = require("../models/payment");
  const OLD = new Date(Date.now() - 48 * 3600 * 1000);
  const E = (n) => `64b0000000000000000000f${n}`;
  const bulk = (who, body) => api.post("/api/events/bulk-delete").set("Authorization", tokenFor(who)).send(body);
  beforeEach(() => {
    Payment.reset();
    Event.find.mockReturnValue(query([makeEvent({ _id: E(1) }), makeEvent({ _id: E(2), createdAt: OLD }), makeEvent({ _id: E(3) })]));
    Payment.distinct.mockReturnValue(query([E(3)]));
  });

  test("401 anonyme, 403 participant, 403 organisateur qui vise tout", async () => {
    await api.post("/api/events/bulk-delete").send({ confirm: "SUPPRIMER" }).expect(401);
    await bulk(IDS.participant, { confirm: "SUPPRIMER" }).expect(403);
    await bulk(IDS.organizer, { scope: "all", confirm: "SUPPRIMER" }).expect(403);
    expect(Event.deleteOne).not.toHaveBeenCalled();
  });

  test("400 sans confirmation exacte", async () => {
    await bulk(IDS.organizer, { confirm: "oui" }).expect(400);
    expect(Event.deleteOne).not.toHaveBeenCalled();
  });

  test("aperçu : compte sans rien supprimer", async () => {
    const res = await api.get("/api/events/bulk-delete").set("Authorization", tokenFor(IDS.organizer)).expect(200);
    expect(res.body).toEqual({ deletable: 1, keptPaid: 1, keptExpired: 1 });
    expect(Event.deleteOne).not.toHaveBeenCalled();
  });

  test("organisateur : seulement les siens, garde les payés et les plus de 24 h", async () => {
    const res = await bulk(IDS.organizer, { confirm: "SUPPRIMER" }).expect(200);
    expect(Event.find).toHaveBeenCalledWith({ organizer: IDS.organizer });
    expect(res.body).toEqual({ deleted: 1, failed: 0, keptPaid: 1, keptExpired: 1 });
    expect(Event.deleteOne.mock.calls).toEqual([[{ _id: E(1) }]]);
  });

  test("administrateur : tout, sauf les événements payés", async () => {
    const res = await bulk(IDS.admin, { scope: "all", confirm: "SUPPRIMER" }).expect(200);
    expect(Event.find).toHaveBeenCalledWith({});
    expect(res.body).toEqual({ deleted: 2, failed: 0, keptPaid: 1, keptExpired: 0 });
  });

  test("un paiement arrivé entre-temps protège l'événement", async () => {
    Payment.exists.mockReturnValue(query({ _id: "p" }));
    const res = await bulk(IDS.organizer, { confirm: "SUPPRIMER" }).expect(200);
    expect(res.body).toMatchObject({ deleted: 0, keptPaid: 2 });
    expect(Event.deleteOne).not.toHaveBeenCalled();
  });
});

// --- Inscription et billet QR -------------------------------------------------
describe("POST /api/events/:id/register", () => {
  test("401 si l'utilisateur n'est pas connecté", async () => {
    await api.post(`/api/events/${IDS.event}/register`).expect(401);
  });

  test("400 si déjà inscrit", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ participants: idArray([IDS.participant]) })));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.participant)).expect(400);
    expect(res.body.error).toBe("Vous êtes déjà inscrit.");
  });

  test("201 : inscrit, génère le billet QR, envoie l'e-mail et notifie", async () => {
    const event = makeEvent();
    Event.findById.mockReturnValue(query(event));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.participant)).expect(201);

    expect(res.body.message).toBe("Inscription réussie");
    expect(res.body.qrCode).toMatch(/^data:image\/png;base64,/);
    expect(event.participants).toHaveLength(1);
    expect(Inscription.instances).toHaveLength(1);
    expect(Inscription.instances[0].qrCodeToken).toMatch(/^[a-f0-9]{32,}$/);

    await flushBackgroundTasks();
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][1]).toBe("Confirmation: Festival Ngondo");
    expect(Notification.instances).toHaveLength(2); // participant + organisateur
  });

  test("201 sans billet si l'option QR est désactivée (l'inscription est quand même enregistrée)", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ qrOption: false })));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.participant)).expect(201);
    expect(res.body.qrCode).toBeNull();
    expect(Inscription.instances).toHaveLength(1);
    expect(Inscription.instances[0].qrCodeToken).toBeUndefined();
  });

  test("204 : désinscription", async () => {
    await api.delete(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.participant)).expect(204);
    expect(Inscription.findOneAndDelete).toHaveBeenCalledWith({ event: IDS.event, participant: IDS.participant });
  });
});

describe("POST /api/events/validate-qr (contrôle d'accès)", () => {
  const makeInscription = (extra = {}) => ({
    participant: { _id: IDS.participant, nom: "Jean Dupont", email: "p@test.cm", profession: "Étudiant" },
    event: { _id: IDS.event, name: "Festival Ngondo", organizer: { toString: () => IDS.organizer } },
    isValidated: false,
    save: jest.fn().mockResolvedValue(true),
    ...extra,
  });
  const send = (who, body) => api.post("/api/events/validate-qr").set("Authorization", tokenFor(who)).send(body);
  const sealed = (token = "t", eventId = IDS.event) => sealTicket({ token, eventId });

  test("200 : QR chiffré émis par la plateforme", async () => {
    const inscription = makeInscription();
    Inscription.findOne.mockReturnValue(query(inscription));
    await send(IDS.organizer, { qrCode: sealed("tok-1"), eventId: IDS.event }).expect(200);
    expect(Inscription.findOne).toHaveBeenCalledWith({ qrCodeToken: "tok-1" });
    expect(inscription.isValidated).toBe(true);
  });

  test("400 : QR falsifié (contenu modifié)", async () => {
    const qr = sealed();
    const tampered = qr.slice(0, -3) + (qr.endsWith("AAA") ? "BBB" : "AAA");
    const res = await send(IDS.organizer, { qrCode: tampered, eventId: IDS.event }).expect(400);
    expect(res.body.error).toMatch(/pas été émis par QR-Event/);
    expect(Inscription.findOne).not.toHaveBeenCalled();
  });

  test("400 : QR chiffré d'un autre événement", async () => {
    Inscription.findOne.mockReturnValue(query(makeInscription()));
    await send(IDS.organizer, { qrCode: sealed("t", IDS.other), eventId: IDS.event }).expect(400);
  });

  test("400 : ancien QR en clair refusé quand QR_ALLOW_LEGACY est désactivé", async () => {
    config.QR_ALLOW_LEGACY = false;
    try {
      await send(IDS.organizer, { qrCodeToken: "t", eventName: "Festival Ngondo" }).expect(400);
    } finally {
      config.QR_ALLOW_LEGACY = true;
    }
  });

  test("404 si le billet est inconnu", async () => {
    await send(IDS.organizer, { qrCodeToken: "nope", eventName: "Festival Ngondo" }).expect(404);
  });

  test("400 si le billet concerne un autre événement", async () => {
    Inscription.findOne.mockReturnValue(query(makeInscription()));
    await send(IDS.organizer, { qrCodeToken: "t", eventName: "Autre" }).expect(400);
  });

  test("403 si le contrôleur n'est pas l'organisateur", async () => {
    Inscription.findOne.mockReturnValue(query(makeInscription()));
    await send(IDS.other, { qrCodeToken: "t", eventName: "Festival Ngondo" }).expect(403);
  });

  test("200 : valide le billet et horodate la validation", async () => {
    const inscription = makeInscription();
    Inscription.findOne.mockReturnValue(query(inscription));
    const res = await send(IDS.organizer, { qrCodeToken: "t", eventName: "Festival Ngondo" }).expect(200);
    expect(res.body.message).toBe("QR code validé");
    expect(res.body.participant.nom).toBe("Jean Dupont");
    expect(inscription.isValidated).toBe(true);
    expect(inscription.validatedAt).toBeInstanceOf(Date);
    expect(inscription.save).toHaveBeenCalled();
  });

  test("409 : un billet ne peut pas être réutilisé", async () => {
    Inscription.findOne.mockReturnValue(query(makeInscription({ isValidated: true })));
    const res = await send(IDS.organizer, { qrCodeToken: "t", eventName: "Festival Ngondo" }).expect(409);
    expect(res.body.error).toBe("QR code déjà utilisé.");
  });
});

describe("Gestion manuelle des participants", () => {
  test("POST /:id/participants ajoute le participant et crée son billet", async () => {
    const event = makeEvent();
    Event.findById.mockReturnValueOnce(query(event)).mockReturnValueOnce(query({ _id: IDS.event, participants: [{}] }));
    await api.post(`/api/events/${IDS.event}/participants`).set("Authorization", tokenFor(IDS.organizer))
      .send({ participantId: IDS.participant }).expect(200);
    expect(event.participants).toHaveLength(1);
    expect(Inscription.instances).toHaveLength(1);
  });

  test("POST /:id/participants : 400 si déjà inscrit", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ participants: idArray([IDS.participant]) })));
    const res = await api.post(`/api/events/${IDS.event}/participants`).set("Authorization", tokenFor(IDS.organizer))
      .send({ participantId: IDS.participant }).expect(400);
    expect(res.body.error).toBe("Utilisateur déjà inscrit.");
  });

  test("DELETE /:id/participants/:pid retire le participant", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.delete(`/api/events/${IDS.event}/participants/${IDS.participant}`)
      .set("Authorization", tokenFor(IDS.organizer)).expect(204);
    expect(Inscription.findOneAndDelete).toHaveBeenCalled();
  });

  test("GET /:id/validated-attendees renvoie les présents", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Inscription.find.mockReturnValue(query([{ participant: { nom: "A" } }, { participant: { nom: "B" } }]));
    const res = await api.get(`/api/events/${IDS.event}/validated-attendees`)
      .set("Authorization", tokenFor(IDS.organizer)).expect(200);
    expect(res.body.map((p) => p.nom)).toEqual(["A", "B"]);
  });
});

describe("POST /api/events/:id/like", () => {
  test("J'aime puis retrait : le total public suit, par mise à jour atomique", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ likes: [] })));
    const auth = tokenFor(IDS.participant);
    let res = await api.post(`/api/events/${IDS.event}/like`).set("Authorization", auth).expect(200);
    expect(res.body).toEqual({ likesCount: 1, likedByMe: true });
    expect(Event.updateOne).toHaveBeenLastCalledWith({ _id: IDS.event }, { $addToSet: { likes: expect.anything() } });

    Event.findById.mockReturnValue(query(makeEvent({ likes: [IDS.participant] })));
    res = await api.post(`/api/events/${IDS.event}/like`).set("Authorization", auth).expect(200);
    expect(res.body).toEqual({ likesCount: 0, likedByMe: false });
    expect(Event.updateOne.mock.calls.at(-1)[1]).toHaveProperty("$pull.likes.$in");
  });

  test("les J'aime des autres restent comptés (doublons ignorés)", async () => {
    const event = makeEvent({
      likes: [{ toString: () => String(IDS.participant) }, { toString: () => "autre" }, { toString: () => String(IDS.participant) }],
    });
    Event.findById.mockReturnValue(query(event));
    const res = await api.post(`/api/events/${IDS.event}/like`).set("Authorization", tokenFor(IDS.participant)).expect(200);
    expect(res.body.likedByMe).toBe(false);
    expect(res.body.likesCount).toBe(1);
  });

  test("un J'aime ne touche pas aux favoris, et pas de save() (validation complète)", async () => {
    const event = makeEvent({ likes: [], savedBy: [] });
    Event.findById.mockReturnValue(query(event));
    await api.post(`/api/events/${IDS.event}/like`).set("Authorization", tokenFor(IDS.participant)).expect(200);
    expect(JSON.stringify(Event.updateOne.mock.calls.at(-1)[1])).not.toContain("savedBy");
    expect(event.save).not.toHaveBeenCalled();
  });

  test("404 si l'événement n'existe pas", async () => {
    Event.findById.mockReturnValue(query(null));
    await api.post(`/api/events/${IDS.event}/like`).set("Authorization", tokenFor(IDS.participant)).expect(404);
  });
});

describe("POST /api/events/:id/save", () => {
  test("ajoute puis retire des favoris, sans toucher aux J'aime", async () => {
    const event = makeEvent({ savedBy: [] });
    Event.findById.mockReturnValue(query(event));
    const auth = tokenFor(IDS.participant);
    let res = await api.post(`/api/events/${IDS.event}/save`).set("Authorization", auth).expect(200);
    expect(res.body).toEqual({ savedByMe: true });
    expect(JSON.stringify(Event.updateOne.mock.calls.at(-1)[1])).not.toContain("likes");
    Event.findById.mockReturnValue(query(makeEvent({ savedBy: [IDS.participant] })));
    res = await api.post(`/api/events/${IDS.event}/save`).set("Authorization", auth).expect(200);
    expect(res.body).toEqual({ savedByMe: false });
  });

  test("401 sans connexion", async () => {
    await api.post(`/api/events/${IDS.event}/save`).expect(401);
  });
});

describe("GET /api/events/favorites", () => {
  test("401 sans connexion", async () => {
    await api.get("/api/events/favorites").expect(401);
  });

  test("renvoie les événements enregistrés, sans aucune liste d'utilisateurs", async () => {
    Event.find.mockReturnValue(query([{ name: "Concert", likes: [IDS.participant, "x"], savedBy: [IDS.participant] }]));
    const res = await api.get("/api/events/favorites").set("Authorization", tokenFor(IDS.participant)).expect(200);
    expect(Event.find.mock.calls.at(-1)[0]).toEqual({ savedBy: String(IDS.participant) });
    expect(res.body[0]).toMatchObject({ name: "Concert", savedByMe: true, likedByMe: true, likesCount: 2 });
    expect(res.body[0].likes).toBeUndefined();
    expect(res.body[0].savedBy).toBeUndefined();
  });
});

// --- Rapports -----------------------------------------------------------------
describe("GET /api/events/:id/report", () => {
  const inscriptions = (n) => Array.from({ length: n }, (_, i) => ({
    participant: { nom: `Nom${i} Prénom Composé`, email: `p${i}@test.cm`, sexe: "F", profession: "Dev", phone: "690000000" },
    isValidated: i % 2 === 0,
    validatedAt: i % 2 === 0 ? new Date("2030-01-10T10:00:00Z") : null,
  }));

  const countPdfPages = (buffer) => (buffer.toString("latin1").match(/\/Type \/Page\b/g) || []).length;

  test("CSV : en-tête, BOM UTF-8, découpage nom/prénom et statut", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Inscription.find.mockReturnValue(query(inscriptions(2)));
    const res = await api.get(`/api/events/${IDS.event}/report?format=csv`).set("Authorization", tokenFor(IDS.organizer)).expect(200);
    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    expect(res.headers["content-disposition"]).toContain("rapport-Festival_Ngondo.csv");
    const lines = res.text.replace(/^\uFEFF/, "").split("\n");
    expect(res.text.charCodeAt(0)).toBe(0xfeff);
    expect(lines[0]).toBe("Nom,Prénom,Email,Sexe,Profession,Téléphone,Statut,Date Validation");
    expect(lines[1]).toMatch(/^"Nom0","Prénom Composé","p0@test.cm","F","Dev","690000000","Présent","/);
    expect(lines[2]).toContain('"Inscrit",""');
  });

  test("PDF : document valide d'une page pour peu de participants", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Inscription.find.mockReturnValue(query(inscriptions(3)));
    const res = await api.get(`/api/events/${IDS.event}/report`).set("Authorization", tokenFor(IDS.organizer))
      .buffer(true).parse((r, cb) => { const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => cb(null, Buffer.concat(c))); })
      .expect(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(res.body.subarray(0, 4).toString()).toBe("%PDF");
    expect(countPdfPages(res.body)).toBe(1);
  });

  test("PDF : 70 participants tiennent sur 3 pages, sans page blanche", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Inscription.find.mockReturnValue(query(inscriptions(70)));
    const res = await api.get(`/api/events/${IDS.event}/report?format=pdf`).set("Authorization", tokenFor(IDS.organizer))
      .buffer(true).parse((r, cb) => { const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => cb(null, Buffer.concat(c))); })
      .expect(200);
    expect(countPdfPages(res.body)).toBe(3);
  });

  test("403 si l'utilisateur n'est pas l'organisateur", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    await api.get(`/api/events/${IDS.event}/report`).set("Authorization", tokenFor(IDS.other)).expect(403);
  });
});
