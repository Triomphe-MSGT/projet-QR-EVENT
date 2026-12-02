/**
 * Erreur HTTP métier : porte un code de statut et un message destiné au client.
 * Levée dans les contrôleurs, elle est traduite en réponse par `errorHandler`.
 */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

const badRequest = (message) => new HttpError(400, message);
const unauthorized = (message = "Utilisateur non authentifié") => new HttpError(401, message);
const forbidden = (message = "Action non autorisée.") => new HttpError(403, message);
const notFound = (message) => new HttpError(404, message);
const conflict = (message) => new HttpError(409, message);

module.exports = { HttpError, badRequest, unauthorized, forbidden, notFound, conflict };
