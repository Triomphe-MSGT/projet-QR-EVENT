const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  nom: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ["Participant", "visiteur", "Organisateur", "Administrateur"],
    default: "Participant",
  },
  sexe: {
    type: String,
    enum: ["Homme", "Femme", "Autre"],
  },
  profession: {
    type: String,
  },
  phone: { type: String },
  // Déclaré par l'organisateur (18 ans minimum pour organiser)
  age: { type: Number },
  // Langue de l'application (notifications et e-mails), mise à jour à chaque connexion
  lang: { type: String, enum: ["fr", "en"], default: "fr" },
  image: {
    type: String,
    default: "",
  },
  participatedEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: "Event" }],
  // Réinitialisation du mot de passe : seule l'empreinte SHA-256 du lien est stockée
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpires: { type: Date, select: false },
  // Centres d'intérêt choisis au premier lancement (au moins 3), pour les suggestions
  preferences: {
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: "Category" }],
    updatedAt: Date,
  },
  // false : compte créé, e-mail pas encore confirmé (connexion refusée).
  // Absent : compte créé avant la vérification par code, considéré comme vérifié.
  emailVerified: { type: Boolean },
  // --- Confiance (services/trustService.js) ---
  organizerVerified: { type: Boolean, default: false }, // badge « Vérifié », accordé par un administrateur
  suspended: { type: Boolean, default: false },
  organizerCheck: {
    type: new mongoose.Schema(
      {
        status: { type: String, enum: ["none", "confirm", "pending", "accepted", "refused"], default: "none" },
        // Pour connaître l'organisateur et comprendre sa motivation
        profession: String,
        age: Number,
        sexe: String,
        city: String,
        neighborhood: String,
        motivation: String,
        // Confirmation par e-mail (code à 6 chiffres) : la demande n'arrive à l'administrateur qu'ensuite
        codeHash: String,
        codeExpiresAt: Date,
        codeAttempts: Number,
        codeSentAt: Date,
        code: String, // à envoyer par WhatsApp : prouve que le numéro est bien le sien
        phone: String,
        socialUrl: String,
        paymentRef: String,
        fee: Number,
        note: String,
        requestedAt: Date,
        reviewedAt: Date,
      },
      { _id: false }
    ),
    select: false,
  },
  // Code de vérification en cours (empreinte uniquement, jamais le code en clair)
  emailVerification: {
    type: new mongoose.Schema(
      {
        codeHash: String,
        expiresAt: Date,
        attempts: { type: Number, default: 0 },
        sentAt: Date,
      },
      { _id: false }
    ),
    select: false,
  },
});

/** Champs qui ne doivent jamais quitter le serveur. */
const PRIVATE_FIELDS = ["passwordHash", "resetPasswordToken", "resetPasswordExpires", "emailVerification", "organizerCheck"];

userSchema.set("toJSON", {
  transform: (document, returnedObject) => {
    returnedObject.id = returnedObject._id.toString();
    delete returnedObject._id;
    delete returnedObject.__v;
    PRIVATE_FIELDS.forEach((field) => delete returnedObject[field]);
  },
});

userSchema.statics.PRIVATE_FIELDS = PRIVATE_FIELDS;

const User = mongoose.model("User", userSchema);

module.exports = User;
