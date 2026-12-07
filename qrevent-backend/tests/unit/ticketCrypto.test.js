/**
 * Chiffrement des QR codes de billets : seul le serveur lit le contenu,
 * et tout QR modifié ou fabriqué ailleurs est rejeté.
 */
const crypto = require("crypto");
const config = require("../../utils/config");
const { sealTicket, openTicket, isSealedTicket, resetKeyCache } = require("../../services/ticketCrypto");

const TICKET = { token: "a".repeat(64), eventId: "507f1f77bcf86cd799439011" };

afterEach(() => {
  delete config.QR_ENCRYPTION_KEY;
  resetKeyCache();
});

describe("ticketCrypto", () => {
  test("aller-retour : le serveur retrouve le jeton et l'événement", () => {
    const sealed = sealTicket(TICKET);
    expect(isSealedTicket(sealed)).toBe(true);
    expect(openTicket(sealed)).toEqual(TICKET);
  });

  test("le contenu du QR ne laisse rien lire en clair", () => {
    const sealed = sealTicket(TICKET);
    expect(sealed).not.toContain(TICKET.token);
    expect(sealed).not.toContain(TICKET.eventId);
  });

  test("deux billets identiques donnent deux chiffrés différents (IV aléatoire)", () => {
    expect(sealTicket(TICKET)).not.toBe(sealTicket(TICKET));
  });

  test("un QR modifié d'un seul caractère est rejeté", () => {
    const sealed = sealTicket(TICKET);
    const i = sealed.length - 5;
    const tampered = sealed.slice(0, i) + (sealed[i] === "A" ? "B" : "A") + sealed.slice(i + 1);
    expect(openTicket(tampered)).toBeNull();
  });

  test("un QR chiffré avec une autre clé est rejeté", () => {
    config.QR_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
    resetKeyCache();
    const foreign = sealTicket(TICKET);
    config.QR_ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
    resetKeyCache();
    expect(openTicket(foreign)).toBeNull();
  });

  test("ancien format en clair, texte quelconque ou vide : rejetés", () => {
    expect(openTicket(JSON.stringify({ token: TICKET.token }))).toBeNull();
    expect(openTicket("QRE1.pasdubase64valide")).toBeNull();
    expect(openTicket("")).toBeNull();
    expect(openTicket(undefined)).toBeNull();
  });

  test("clé mal formée : erreur explicite", () => {
    config.QR_ENCRYPTION_KEY = "trop-courte";
    resetKeyCache();
    expect(() => sealTicket(TICKET)).toThrow(/32 octets/);
  });
});
