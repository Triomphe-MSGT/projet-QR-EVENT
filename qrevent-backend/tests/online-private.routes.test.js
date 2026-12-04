/**
 * Événements en ligne et privés : confidentialité des inscrits, lien secret, places,
 * bouton « Rejoindre », liste d'invités et invitations sans compte.
 * Modèles remplacés par des doubles : aucune base requise.
 */
process.env.TEST_MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/qrevent-test";

const mongoose = require("mongoose");
jest.spyOn(mongoose, "connect").mockResolvedValue(mongoose);

jest.mock("../models/event", () => {
  const M = require("./helpers/mockModels").createMockModel();
  M.newInviteToken = () => "NOUVEAUCODE";
  return M;
});
jest.mock("../models/user", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/category", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/inscription", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/Notification", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/payment", () => require("./helpers/mockModels").createMockModel());
jest.mock("../models/invitation", () => {
  const M = require("./helpers/mockModels").createMockModel();
  M.newToken = () => `TOK${Math.random().toString(36).slice(2, 12)}`;
  return M;
});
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
const Invitation = require("../models/invitation");
const Notification = require("../models/Notification");
const { sendEmail } = require("../services/emailService");
const { query, idArray } = require("./helpers/mockModels");

const api = supertest(app);

const IDS = {
  organizer: "64b000000000000000000001",
  participant: "64b000000000000000000004",
  visitor: "64b000000000000000000005",
  event: "64b0000000000000000000e1",
  category: "64b0000000000000000000c1",
  invitation: "64b0000000000000000000a1",
};
const tokenFor = (id) => `Bearer ${jwt.sign({ id }, config.JWT_SECRET)}`;
const makeUser = (id, role) => ({
  _id: id,
  id,
  nom: "Awa Ngono",
  email: `${id}@test.cm`,
  role,
  participatedEvents: idArray(),
  save: jest.fn().mockResolvedValue(true),
});
let users;

const inHours = (h) => new Date(Date.now() + h * 3600 * 1000);
// Jour tel qu'on le lit au Cameroun (UTC+1), enregistré à minuit UTC comme le fait le formulaire
const dayOf = (date) => new Date(`${new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10)}T00:00:00Z`);
const hhmm = (date) => {
  const douala = new Date(date.getTime() + 60 * 60 * 1000); // UTC+1
  return `${String(douala.getUTCHours()).padStart(2, "0")}:${String(douala.getUTCMinutes()).padStart(2, "0")}`;
};

const makeEvent = (extra = {}) => ({
  _id: IDS.event,
  name: "Formation Excel",
  city: "Douala",
  startDate: new Date("2030-01-10"),
  time: "10:00",
  endTime: "12:00",
  format: "Présentiel",
  organizer: { toString: () => IDS.organizer, _id: IDS.organizer, nom: "Marie", email: "marie@test.cm" },
  category: { toString: () => IDS.category, name: "Formation" },
  participants: idArray(),
  likes: idArray(),
  qrOption: true,
  visibility: "public",
  inviteToken: "SECRETCODE",
  createdAt: new Date(),
  save: jest.fn().mockResolvedValue(true),
  ...extra,
});

const flush = () => new Promise((r) => setTimeout(r, 30));

beforeEach(() => {
  [Event, User, Category, Inscription, Invitation, Notification].forEach((M) => M.reset());
  sendEmail.mockClear();
  users = {
    [IDS.organizer]: makeUser(IDS.organizer, "Organisateur"),
    [IDS.participant]: makeUser(IDS.participant, "Participant"),
    [IDS.visitor]: makeUser(IDS.visitor, "Participant"),
  };
  User.findById.mockImplementation((id) => query(users[String(id)] || null));
});

describe("Confidentialité de la page d'un événement", () => {
  const withPeople = () =>
    makeEvent({
      participants: [{ _id: IDS.participant, nom: "Paul", email: "paul@test.cm", sexe: "Homme", profession: "Dev" }],
      format: "En ligne",
      onlineLink: "https://zoom.us/j/123",
      onlineInstructions: "Code 4521",
    });

  test("un visiteur ne reçoit ni les inscrits, ni le lien, ni le code d'invitation", async () => {
    Event.findById.mockReturnValue(query(withPeople()));
    const res = await api.get(`/api/events/${IDS.event}`).expect(200);
    expect(res.body.participants).toBeUndefined();
    expect(res.body.onlineLink).toBeUndefined();
    expect(res.body.onlineInstructions).toBeUndefined();
    expect(res.body.inviteToken).toBeUndefined();
    expect(res.body.organizer.email).toBeUndefined();
    expect(res.body.participantsCount).toBe(1);
    expect(res.body.onlinePlatform).toBe("Zoom");
    expect(res.body.viewer.registered).toBe(false);
  });

  test("l'organisateur reçoit tout", async () => {
    Event.findById.mockReturnValue(query(withPeople()));
    const res = await api.get(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer)).expect(200);
    expect(res.body.participants).toHaveLength(1);
    expect(res.body.onlineLink).toBe("https://zoom.us/j/123");
    expect(res.body.viewer.isOrganizer).toBe(true);
  });

  test("un inscrit voit les instructions mais pas le lien (il passe par « Rejoindre »)", async () => {
    Event.findById.mockReturnValue(query(withPeople()));
    const res = await api.get(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.participant)).expect(200);
    expect(res.body.viewer.registered).toBe(true);
    expect(res.body.onlineInstructions).toBe("Code 4521");
    expect(res.body.onlineLink).toBeUndefined();
  });
});

describe("Événement privé", () => {
  test("404 sans le lien secret, 200 avec", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ visibility: "private" })));
    await api.get(`/api/events/${IDS.event}`).expect(404);
    await api.get(`/api/events/${IDS.event}?k=MAUVAIS`).expect(404);
    await api.get(`/api/events/${IDS.event}?k=SECRETCODE`).expect(200);
  });

  test("lien d'invitation : inscription seulement avec le code", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ visibility: "private", privateAccess: "link" })));
    await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.visitor)).send({}).expect(404);
    Event.findById.mockReturnValue(query(makeEvent({ visibility: "private", privateAccess: "link" })));
    await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.visitor)).send({ k: "SECRETCODE" }).expect(201);
  });

  test("liste d'invités : pas d'inscription directe, même avec le code", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ visibility: "private", privateAccess: "guestlist" })));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.visitor)).send({ k: "SECRETCODE" }).expect(403);
    expect(res.body.error).toMatch(/invitation/);
  });

  test("changer le lien d'invitation (organisateur)", async () => {
    const event = makeEvent({ visibility: "private" });
    Event.findById.mockReturnValue(query(event));
    const res = await api.post(`/api/events/${IDS.event}/invite-token`).set("Authorization", tokenFor(IDS.organizer)).expect(200);
    expect(res.body.inviteToken).toBe("NOUVEAUCODE");
    expect(event.save).toHaveBeenCalled();
  });
});

describe("Nombre de places", () => {
  test("409 quand l'événement est complet", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ capacity: 1, participants: idArray([IDS.participant]) })));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.visitor)).send({}).expect(409);
    expect(res.body.error).toMatch(/complet/);
  });
});

describe("Événement en ligne", () => {
  test("création sans ville acceptée en ligne, refusée sur place", async () => {
    Category.findById.mockReturnValue(query({ _id: IDS.category, events: [], save: jest.fn() }));
    const body = { name: "Webinaire", category: IDS.category, startDate: "2030-02-01", time: "10:00", description: "Une formation complète en ligne." };
    await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer)).send({ ...body, format: "Présentiel" }).expect(400);
    const res = await api
      .post("/api/events")
      .set("Authorization", tokenFor(IDS.organizer))
      .send({ ...body, format: "En ligne", onlineLink: "zoom.us/j/99", participants: ["pirate"] })
      .expect(201);
    expect(res.body.onlineLink).toBe("https://zoom.us/j/99");
    expect(res.body.participants).toBeUndefined(); // champ non autorisé ignoré
  });

  test("apparence du billet : couleur et mention enregistrées, couleur invalide refusée", async () => {
    Category.findById.mockReturnValue(query({ _id: IDS.category, events: [], save: jest.fn() }));
    const body = { name: "Gala", category: IDS.category, startDate: "2030-02-01", city: "Douala", format: "Présentiel" };
    await api.post("/api/events").set("Authorization", tokenFor(IDS.organizer)).send({ ...body, ticketColor: "rouge" }).expect(400);
    const res = await api
      .post("/api/events")
      .set("Authorization", tokenFor(IDS.organizer))
      .send({ ...body, ticketColor: "#7C3AED", ticketNote: "Tenue : blanc et or" })
      .expect(201);
    expect(res.body.ticketColor).toBe("#7C3AED");
    expect(res.body.ticketNote).toBe("Tenue : blanc et or");
  });

  test("lien de connexion invalide refusé", async () => {
    Category.findById.mockReturnValue(query({ _id: IDS.category, events: [], save: jest.fn() }));
    await api
      .post("/api/events")
      .set("Authorization", tokenFor(IDS.organizer))
      .send({ name: "Webinaire", category: IDS.category, startDate: "2030-02-01", format: "En ligne", onlineLink: "javascript:alert(1)" })
      .expect(400);
  });

  test("inscription en ligne : pas de QR, mais une inscription pour « Rejoindre »", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ format: "En ligne", city: null })));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", tokenFor(IDS.participant)).send({}).expect(201);
    expect(res.body.qrCode).toBeNull();
    expect(Inscription.instances).toHaveLength(1);
    expect(Inscription.instances[0].qrCodeToken).toBeUndefined();
  });

  const liveEvent = (extra = {}) => {
    const start = inHours(0.1); // commence dans 6 minutes
    return makeEvent({
      format: "En ligne",
      startDate: dayOf(start),
      time: hhmm(start),
      endTime: hhmm(inHours(2)),
      onlineLink: "https://meet.google.com/abc",
      participants: idArray([IDS.participant]),
      ...extra,
    });
  };

  test("Rejoindre : réservé aux inscrits", async () => {
    Event.findById.mockReturnValue(query(liveEvent()));
    await api.get(`/api/events/${IDS.event}/join`).set("Authorization", tokenFor(IDS.visitor)).expect(403);
  });

  test("Rejoindre : lien donné à l'inscrit dans la fenêtre, présence notée", async () => {
    Event.findById.mockReturnValue(query(liveEvent()));
    const res = await api.get(`/api/events/${IDS.event}/join`).set("Authorization", tokenFor(IDS.participant)).expect(200);
    expect(res.body).toEqual({ url: "https://meet.google.com/abc", kind: "live" });
    expect(Inscription.updateOne).toHaveBeenCalled();
  });

  test("Rejoindre : 425 avant l'ouverture, avec la date d'ouverture", async () => {
    const start = inHours(5);
    Event.findById.mockReturnValue(query(liveEvent({ startDate: dayOf(start), time: hhmm(start), endTime: hhmm(inHours(7)) })));
    const res = await api.get(`/api/events/${IDS.event}/join`).set("Authorization", tokenFor(IDS.participant)).expect(425);
    expect(res.body.opensAt).toBeDefined();
  });

  test("changer le lien prévient les inscrits", async () => {
    const event = makeEvent({ format: "En ligne", city: null, onlineLink: "https://zoom.us/j/1", toObject() { return { ...this }; } });
    Event.findById.mockReturnValue(query(event));
    Event.findByIdAndUpdate.mockReturnValue(query({ ...event, onlineLink: "https://zoom.us/j/2", participants: [IDS.participant] }));
    User.find.mockReturnValue(query([{ _id: IDS.participant, nom: "Paul", email: "paul@test.cm" }]));
    Invitation.find.mockReturnValue(query([]));
    await api.put(`/api/events/${IDS.event}`).set("Authorization", tokenFor(IDS.organizer)).send({ onlineLink: "https://zoom.us/j/2" }).expect(200);
    await flush();
    expect(Notification.instances.some((n) => /lien de connexion/.test(n.message))).toBe(true);
  });
});

describe("Invitations (liste d'invités)", () => {
  const guestlistEvent = (extra = {}) => makeEvent({ visibility: "private", privateAccess: "guestlist", ...extra });

  test("ajout : doublons et lignes incomplètes ignorés", async () => {
    Event.findById.mockReturnValue(query(guestlistEvent()));
    Invitation.find.mockReturnValue(query([{ phone: "237690123456" }]));
    Invitation.insertMany.mockImplementation(async (docs) => docs);
    const res = await api
      .post(`/api/events/${IDS.event}/invitations`)
      .set("Authorization", tokenFor(IDS.organizer))
      .send({
        guests: [
          { name: "Jean", phone: "690 12 34 56" },
          { name: "Marie", email: "marie@gmail.com" },
          { name: "Marie bis", email: "MARIE@gmail.com" },
          { name: "Sans contact" },
        ],
      })
      .expect(201);
    expect(res.body.created).toBe(1);
    expect(res.body.skipped).toHaveLength(3);
  });

  test("seul l'organisateur voit la liste", async () => {
    Event.findById.mockReturnValue(query(guestlistEvent()));
    await api.get(`/api/events/${IDS.event}/invitations`).set("Authorization", tokenFor(IDS.visitor)).expect(403);
  });

  test("l'invité confirme sans compte et reçoit son billet QR", async () => {
    const guest = { _id: IDS.invitation, event: IDS.event, name: "Jean", status: "invited", token: "JEANTOKEN12", save: jest.fn().mockResolvedValue(true) };
    Invitation.findOne.mockReturnValue(query(guest));
    Event.findById.mockReturnValue(query(guestlistEvent()));
    const res = await api.post("/api/invitations/JEANTOKEN12/respond").send({ response: "yes" }).expect(200);
    expect(guest.status).toBe("confirmed");
    expect(res.body.invitation.qrCodeImage).toMatch(/^data:image\/png;base64,/);
  });

  test("demande d'invitation : il faut le lien de l'événement", async () => {
    Event.findById.mockReturnValue(query(guestlistEvent()));
    await api.post(`/api/events/${IDS.event}/requests`).send({ name: "Cousin", phone: "690000001" }).expect(404);
    Event.findById.mockReturnValue(query(guestlistEvent()));
    Invitation.findOne.mockReturnValue(query(null));
    const res = await api.post(`/api/events/${IDS.event}/requests`).send({ name: "Cousin", phone: "690000001", k: "SECRETCODE" }).expect(201);
    expect(res.body.status).toBe("requested");
  });

  test("accompagnants : billets en plus, limités par l'organisateur et par les places", async () => {
    const guest = {
      _id: IDS.invitation, event: IDS.event, name: "Marie", status: "invited", token: "MARIETOKEN1", plusOnes: 2,
      save: jest.fn().mockResolvedValue(true),
    };
    Invitation.findOne.mockReturnValue(query(guest));
    Event.findById.mockReturnValue(query(guestlistEvent({ capacity: 2 })));
    Invitation.aggregate.mockReturnValue(query([{ n: 0 }]));
    // 1 invitée + 2 accompagnants = 3 places > 2
    await api.post("/api/invitations/MARIETOKEN1/respond").send({ response: "yes", companions: 2 }).expect(409);

    Event.findById.mockReturnValue(query(guestlistEvent({ capacity: 10 })));
    const res = await api
      .post("/api/invitations/MARIETOKEN1/respond")
      .send({ response: "yes", companions: 5, companionNames: ["Luc"] })
      .expect(200);
    expect(guest.companions).toHaveLength(2); // plafonné au « +2 » autorisé
    expect(res.body.invitation.companions[0].name).toBe("Luc");
    expect(res.body.invitation.companions[1].qrCodeImage).toMatch(/^data:image\/png;base64,/);
  });

  test("le scanner accepte le billet d'un accompagnant", async () => {
    const guest = {
      _id: IDS.invitation,
      name: "Marie",
      status: "confirmed",
      companions: [{ name: "Luc", qrCodeToken: "tok-luc" }],
      event: { _id: IDS.event, name: "Formation Excel", organizer: { toString: () => IDS.organizer } },
      save: jest.fn().mockResolvedValue(true),
    };
    Inscription.findOne.mockReturnValue(query(null));
    Invitation.findOne.mockReturnValue(query(guest));
    const res = await api
      .post("/api/events/validate-qr")
      .set("Authorization", tokenFor(IDS.organizer))
      .send({ qrCodeToken: "tok-luc", eventName: "Formation Excel" })
      .expect(200);
    expect(res.body.participant.nom).toBe("Luc");
    expect(guest.companions[0].checkedInAt).toBeInstanceOf(Date);
    expect(guest.checkedInAt).toBeUndefined();
  });

  test("le scanner accepte le billet d'un invité", async () => {
    const guest = {
      _id: IDS.invitation,
      name: "Jean",
      status: "confirmed",
      event: { _id: IDS.event, name: "Formation Excel", organizer: { toString: () => IDS.organizer } },
      save: jest.fn().mockResolvedValue(true),
    };
    Inscription.findOne.mockReturnValue(query(null));
    Invitation.findOne.mockReturnValue(query(guest));
    const res = await api
      .post("/api/events/validate-qr")
      .set("Authorization", tokenFor(IDS.organizer))
      .send({ qrCodeToken: "abc", eventName: "Formation Excel" })
      .expect(200);
    expect(res.body.participant.nom).toBe("Jean");
    expect(guest.checkedInAt).toBeInstanceOf(Date);
  });
});
