const mongoose = require("mongoose");
const crypto = require("crypto");
const { uniqueSlug } = require("../utils/eventSlug");

/** Code secret du lien d'invitation (impossible à deviner, contrairement à l'identifiant). */
const newInviteToken = () => crypto.randomBytes(12).toString("base64url");

const eventSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    minlength: 3,
  },
  // Adresse lisible de la page (/events/concert-jazz-douala)
  slug: { type: String, unique: true, sparse: true },
  type: String,
  startDate: {
    type: Date,
    required: true,
  },
  endDate: Date,
  time: String,
  // Heure de fin "HH:MM" (heure du Cameroun) : sert au bouton « Rejoindre » et à l'état « terminé »
  endTime: String,
  // Obligatoire sauf pour un événement uniquement en ligne (contrôlé dans le contrôleur).
  // Avant : toujours obligatoire, la création d'un événement en ligne échouait.
  city: {
    type: String,
  },
  neighborhood: String,
  country: String,
  description: {
    type: String,
    required: true,
    minlength: 10,
  },
  price: {
    type: Number,
    default: 0,
    min: 0,
    // Prix en F CFA : nombre entier.
    validate: {
      validator: (v) => v == null || Number.isInteger(v),
      message: "Le prix doit être un nombre entier de F CFA.",
    },
  },
  // --- Événement relayé : trouvé en ligne et publié par QR-Event, l'organisateur n'est pas (encore) inscrit ---
  // Pas d'inscription ni de billet : le bouton « Je suis intéressé » ouvre l'annonce d'origine
  // et l'organisateur est prévenu par e-mail (au plus une fois par jour).
  relayed: { type: Boolean, default: false, index: true },
  externalUrl: String, // annonce / billetterie de l'organisateur
  sourceUrl: String, // page où les informations ont été trouvées
  externalOrganizer: {
    name: String,
    email: String, // jamais public
    whatsapp: String, // 237XXXXXXXXX, publié par l'organisateur
  },
  contactVerified: { type: Boolean, default: false }, // coordonnées publiées par l'organisateur lui-même
  priceInfo: String, // prix tel qu'annoncé (« 5 000 à 15 000 F », « Voir l'annonce »), événement relayé
  relayToken: { type: String, index: true, sparse: true }, // lien « ne plus recevoir / retirer » envoyé à l'organisateur
  contactOptOut: { type: Boolean, default: false },
  interest: {
    total: { type: Number, default: 0 },
    pending: { type: Number, default: 0 }, // pas encore signalés à l'organisateur
    lastNotifiedAt: Date,
  },
  // Comment les participants paient un événement payant :
  //  - "whatsapp" : l'acheteur envoie une demande, discute avec l'organisateur sur WhatsApp,
  //    paie directement (MoMo, OM, espèces…), puis l'organisateur valide et le billet est émis ;
  //  - "online"   : paiement automatique par Notch Pay (quand le compte est activé).
  paymentMode: { type: String, enum: ["whatsapp", "online"], default: "whatsapp" },
  // Numéro WhatsApp de l'organisateur pour cet événement (format 237XXXXXXXXX), jamais public
  whatsappNumber: String,
  imageUrl: {
    type: String,
    required: false,
  },
  // Origine de l'image : envoyée par l'organisateur, ou tirée de l'annonce publique (événement relayé)
  imageSource: { type: String, enum: ["upload", "announce"] },
  // Courte vidéo de présentation (facultative, 60 s maximum), lue seulement à la demande
  videoUrl: { type: String },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    required: true,
  },
  qrOption: {
    type: Boolean,
    default: false,
  },
  visibility: {
    type: String,
    enum: ["public", "private"],
    default: "public",
  },
  format: {
    type: String,
    enum: ["Présentiel", "En ligne", "Hybride"],
    default: "Présentiel",
  },

  // --- Événement en ligne / hybride ---
  // Jamais renvoyé aux visiteurs : seulement via GET /events/:id/join (inscrits, pendant l'événement)
  onlineLink: { type: String, trim: true },
  onlineInstructions: { type: String, trim: true, maxlength: 1000 },
  // Lien de rediffusion, donné aux inscrits après l'événement
  replayUrl: { type: String, trim: true },

  // --- Places et accès ---
  // Nombre maximal de participants (vide = illimité)
  capacity: { type: Number, min: 1 },
  // Événement privé : "link" = lien secret, "approval" = demandes validées par l'organisateur,
  // "guestlist" = liste d'invités (lien personnel par invité)
  privateAccess: {
    type: String,
    enum: ["link", "approval", "guestlist"],
    default: "link",
  },
  inviteToken: { type: String, default: newInviteToken, index: true },

  // Apparence du billet (facultatif) : image de fond, couleur, petite mention (« Tenue : blanc »).
  // Sans image, le billet reprend l'affiche de l'événement.
  ticketImageUrl: { type: String },
  ticketColor: { type: String, match: /^#[0-9a-fA-F]{6}$/ },
  ticketNote: { type: String, trim: true, maxlength: 80 },

  // Rappels déjà envoyés (évite les doublons)
  reminders: {
    dayBefore: Date,
    soon: Date,
    missingLink: Date,
  },
  participants: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  // « J'aime » (pouce) : le nombre est public
  likes: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  ],
  // Favoris (signet) : liste privée, jamais envoyée aux clients
  // Masqué du public : signalements, compte suspendu, ou décision de l'administrateur (absent = visible)
  hidden: { type: String, enum: ["reports", "suspended", "admin"] },
  savedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });

// Requêtes fréquentes : prochains événements, par catégorie, favoris d'un utilisateur
eventSchema.index({ startDate: 1 });
eventSchema.index({ category: 1, startDate: 1 });
eventSchema.index({ organizer: 1, startDate: -1 }); // « mes événements », tableau de bord, suspension d'un organisateur
eventSchema.index({ savedBy: 1 });

eventSchema.pre("validate", async function setSlug() {
  if (this.isNew && !this.slug && this.name) this.slug = await uniqueSlug(this, this.constructor);
});

eventSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
  },
});

eventSchema.statics.newInviteToken = newInviteToken;

module.exports = mongoose.model("Event", eventSchema);
