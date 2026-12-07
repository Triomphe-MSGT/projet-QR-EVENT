const qrcode = require("qrcode");
const crypto = require("crypto");
const { sealTicket } = require("./ticketCrypto");

/** Jeton unique et non devinable d'un billet (64 caractères hexadécimaux). */
const generateUniqueToken = () => crypto.randomBytes(32).toString("hex");

/** Image PNG (data URL) d'un QR code. */
const generateQRCodeImage = async (payload) => {
  try {
    return await qrcode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 1 });
  } catch (err) {
    console.error("Erreur lors de la génération du QR code:", err);
    throw new Error("Impossible de générer le QR code.");
  }
};

/**
 * Billet d'une inscription : jeton unique + image du QR code.
 * Le QR ne contient que des données chiffrées (jeton et événement) : aucune donnée
 * personnelle n'y figure, et seul le serveur peut le lire (voir ticketCrypto).
 *
 * @param {object} _participant données du porteur (non encodées dans le QR ; gardé pour compatibilité d'appel)
 * @param {{ _id: any }} event
 * @returns {Promise<{ qrCodeImage: string, token: string }>}
 */
const generateQRCodeForInscription = async (_participant, event) => {
  const token = generateUniqueToken();
  const qrCodeImage = await generateQRCodeImage(sealTicket({ token, eventId: String(event._id) }));
  return { qrCodeImage, token };
};

/** Régénère l'image d'un billet existant (même jeton), au format chiffré. */
const buildTicketImage = (token, eventId) => generateQRCodeImage(sealTicket({ token, eventId: String(eventId) }));

module.exports = {
  generateUniqueToken,
  generateQRCodeImage,
  generateQRCodeForInscription,
  buildTicketImage,
};
