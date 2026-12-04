/**
 * Tests d'API du paiement des billets (Notch Pay et CinetPay simulés : aucun appel réseau).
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
jest.mock("../utils/multerConfig", () => () => ({ single: () => (req, res, next) => next(), fields: () => (req, res, next) => next() }));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn().mockResolvedValue() }));
jest.mock("../services/payments/notchpay", () => ({
  name: "notchpay",
  AMOUNT_STEP: 1,
  isConfigured: jest.fn(() => true),
  createPayment: jest.fn(),
  checkPayment: jest.fn(),
  verifyWebhook: jest.fn(() => true),
  referencesFromWebhook: jest.fn((event) => [event?.data?.reference].filter(Boolean)),
}));
jest.mock("../services/payments/cinetpay", () => ({
  name: "cinetpay",
  AMOUNT_STEP: 5,
  isConfigured: jest.fn(() => true),
  createPayment: jest.fn(),
  checkPayment: jest.fn(),
}));
jest.mock("../services/registrationService", () => ({
  completeRegistration: jest.fn().mockResolvedValue("data:image/png;base64,QR"),
}));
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
const Payment = require("../models/payment");
const Inscription = require("../models/inscription");
const cinetpay = require("../services/payments/cinetpay");
const notchpay = require("../services/payments/notchpay");
const { completeRegistration } = require("../services/registrationService");
const { query, idArray } = require("./helpers/mockModels");

const api = supertest(app);

const IDS = {
  user: "507f1f77bcf86cd799439011",
  event: "507f1f77bcf86cd799439022",
  payment: "507f1f77bcf86cd799439033",
};
const auth = `Bearer ${jwt.sign({ id: IDS.user }, config.JWT_SECRET)}`;

const makeUser = () => ({
  _id: IDS.user,
  id: IDS.user,
  nom: "Awa",
  email: "awa@test.cm",
  role: "Participant",
  participatedEvents: idArray(),
  save: jest.fn().mockResolvedValue(true),
});

const makeEvent = (extra = {}) => ({
  _id: IDS.event,
  name: "Concert",
  startDate: new Date("2030-01-10"),
  price: 5000,
  organizer: { toString: () => "507f1f77bcf86cd799439099" },
  participants: idArray(),
  save: jest.fn().mockResolvedValue(true),
  ...extra,
});

const makePayment = (extra = {}) => ({
  _id: IDS.payment,
  transactionId: "QRE123ABC",
  provider: "cinetpay",
  event: IDS.event,
  user: { toString: () => IDS.user },
  amount: 5000,
  currency: "XAF",
  status: "PENDING",
  ticketIssued: false,
  participationData: { fullName: "Awa" },
  save: jest.fn().mockResolvedValue(true),
  ...extra,
});

beforeEach(() => {
  [Event, User, Payment, Inscription].forEach((M) => M.reset());
  jest.clearAllMocks();
  User.findById.mockImplementation(() => query(makeUser()));
});

describe("POST /api/events/:id/register sur un événement payant", () => {
  test("402 : le billet payant ne s'obtient pas sans paiement", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    const res = await api.post(`/api/events/${IDS.event}/register`).set("Authorization", auth).send({}).expect(402);
    expect(res.body.error).toMatch(/payant/);
    expect(completeRegistration).not.toHaveBeenCalled();
  });
});

describe("POST /api/payments/checkout/:eventId", () => {
  test("401 sans connexion", async () => {
    await api.post(`/api/payments/checkout/${IDS.event}`).send({}).expect(401);
  });

  test("400 si l'événement est gratuit", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ price: 0 })));
    await api.post(`/api/payments/checkout/${IDS.event}`).set("Authorization", auth).send({}).expect(400);
  });

  test("201 : crée le paiement et renvoie l'URL du guichet", async () => {
    Event.findById.mockReturnValue(query(makeEvent()));
    Payment.findOne.mockReturnValue(query(null));
    notchpay.createPayment.mockResolvedValue({ paymentUrl: "https://pay.notchpay.co/pay_abc", token: "t" });

    const res = await api
      .post(`/api/payments/checkout/${IDS.event}`)
      .set("Authorization", auth)
      .send({ fullName: "Awa Ngono", email: "awa@test.cm", isAdmin: true })
      .expect(201);

    expect(res.body.paymentUrl).toBe("https://pay.notchpay.co/pay_abc");
    expect(res.body.amount).toBe(5000);
    const args = notchpay.createPayment.mock.calls[0][0];
    expect(args.amount).toBe(5000);
    expect(args.currency).toBe("XAF");
    expect(args.notifyUrl).toMatch(/\/api\/payments\/notify$/);
    expect(args.returnUrl).toMatch(/\/paiement\/retour$/);
    expect(args.transactionId).toMatch(/^QRE/);
    // Seuls les champs utiles du formulaire sont enregistrés
    expect(Payment.instances[0].participationData.isAdmin).toBeUndefined();
  });

  test("le prix vient de la base, jamais de la requête", async () => {
    Event.findById.mockReturnValue(query(makeEvent({ price: 5000 })));
    Payment.findOne.mockReturnValue(query(null));
    notchpay.createPayment.mockResolvedValue({ paymentUrl: "https://x", token: "t" });
    await api.post(`/api/payments/checkout/${IDS.event}`).set("Authorization", auth).send({ amount: 5, price: 5 }).expect(201);
    expect(notchpay.createPayment.mock.calls[0][0].amount).toBe(5000);
  });
});

describe("Notification CinetPay", () => {
  test("GET répond 200 (test de disponibilité)", async () => {
    await api.get("/api/payments/notify").expect(200);
  });

  test("POST : vérifie chez CinetPay puis émet le billet une seule fois", async () => {
    const payment = makePayment();
    Payment.findOne.mockReturnValue(query(payment));
    Payment.findOneAndUpdate.mockReturnValue(query({ ...payment, status: "ACCEPTED" }));
    Payment.findByIdAndUpdate.mockReturnValue(query({ ...payment, status: "ACCEPTED", ticketIssued: true }));
    Event.findById.mockReturnValue(query(makeEvent()));
    cinetpay.checkPayment.mockResolvedValue({ status: "ACCEPTED", amount: 5000, currency: "XAF", method: "OMCM" });

    await api.post("/api/payments/notify").type("form").send({ cpm_trans_id: "QRE123ABC", cpm_site_id: "" }).expect(200);

    expect(cinetpay.checkPayment).toHaveBeenCalledWith("QRE123ABC", expect.anything());
    expect(completeRegistration).toHaveBeenCalledTimes(1);
    expect(completeRegistration.mock.calls[0][1].forceQr).toBe(true);
  });

  test("montant encaissé inférieur au prix : paiement refusé, pas de billet", async () => {
    const payment = makePayment();
    Payment.findOne.mockReturnValue(query(payment));
    cinetpay.checkPayment.mockResolvedValue({ status: "ACCEPTED", amount: 100, currency: "XAF" });

    await api.post("/api/payments/notify").type("form").send({ cpm_trans_id: "QRE123ABC" }).expect(200);

    expect(payment.status).toBe("REFUSED");
    expect(completeRegistration).not.toHaveBeenCalled();
  });

  test("billet déjà émis : aucune nouvelle vérification ni second billet", async () => {
    Payment.findOne.mockReturnValue(query(makePayment({ status: "ACCEPTED", ticketIssued: true })));
    await api.post("/api/payments/notify").type("form").send({ cpm_trans_id: "QRE123ABC" }).expect(200);
    expect(cinetpay.checkPayment).not.toHaveBeenCalled();
    expect(completeRegistration).not.toHaveBeenCalled();
  });

  test("verrou pris par un autre appel : pas de second billet", async () => {
    const payment = makePayment();
    Payment.findOne.mockReturnValue(query(payment));
    Payment.findOneAndUpdate.mockReturnValue(query(null));
    Payment.findById.mockReturnValue(query(payment));
    cinetpay.checkPayment.mockResolvedValue({ status: "ACCEPTED", amount: 5000, currency: "XAF" });
    await api.post("/api/payments/notify").type("form").send({ cpm_trans_id: "QRE123ABC" }).expect(200);
    expect(completeRegistration).not.toHaveBeenCalled();
  });
});

describe("Webhook Notch Pay", () => {
  test("401 si la signature est invalide", async () => {
    notchpay.verifyWebhook.mockReturnValueOnce(false);
    await api.post("/api/payments/webhook/notchpay").send({ type: "payment.complete", data: { reference: "QRE123ABC" } }).expect(401);
    expect(notchpay.checkPayment).not.toHaveBeenCalled();
  });

  test("signature valide : vérifie chez Notch Pay puis émet le billet", async () => {
    const payment = makePayment({ provider: "notchpay", providerRef: "pay_abc" });
    Payment.findOne.mockReturnValue(query(payment));
    Payment.findOneAndUpdate.mockReturnValue(query({ ...payment, status: "ACCEPTED" }));
    Payment.findByIdAndUpdate.mockReturnValue(query({ ...payment, status: "ACCEPTED", ticketIssued: true }));
    Event.findById.mockReturnValue(query(makeEvent()));
    notchpay.checkPayment.mockResolvedValue({ status: "ACCEPTED", amount: 5000, currency: "XAF" });

    await api.post("/api/payments/webhook/notchpay").send({ type: "payment.complete", data: { reference: "QRE123ABC" } }).expect(200);

    expect(notchpay.checkPayment).toHaveBeenCalledWith("QRE123ABC", { providerRef: "pay_abc" });
    expect(completeRegistration).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/payments/:transactionId", () => {
  test("404 si le paiement appartient à quelqu'un d'autre", async () => {
    Payment.findOne.mockReturnValue(query(makePayment({ user: { toString: () => "autre" } })));
    await api.get("/api/payments/QRE123ABC").set("Authorization", auth).expect(404);
  });

  test("renvoie le billet une fois émis", async () => {
    Payment.findOne.mockReturnValue(query(makePayment({ status: "ACCEPTED", ticketIssued: true })));
    Inscription.findOne.mockReturnValue(query({ qrCodeImage: "data:image/png;base64,QR" }));
    Event.findById.mockReturnValue(query({ name: "Concert" }));
    const res = await api.get("/api/payments/QRE123ABC").set("Authorization", auth).expect(200);
    expect(res.body.ticketIssued).toBe(true);
    expect(res.body.qrCode).toBe("data:image/png;base64,QR");
    expect(res.body.eventName).toBe("Concert");
  });
});
