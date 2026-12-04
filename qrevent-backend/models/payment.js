const mongoose = require("mongoose");

/**
 * Paiement d'un billet. Créé AVANT d'envoyer l'acheteur chez le fournisseur
 * (CinetPay), puis mis à jour par la notification et la vérification serveur.
 * Le billet n'est émis qu'une fois le statut ACCEPTED confirmé par le fournisseur.
 */
const paymentSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true },
    provider: { type: String, required: true, default: "notchpay" },
    providerRef: { type: String, index: true }, // identifiant du paiement chez le fournisseur (ex. pay_…)
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "XAF" },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REFUSED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },
    paymentUrl: String,
    paymentMethod: String, // moyen utilisé, tel que renvoyé par le fournisseur
    // Informations du formulaire d'inscription, utilisées pour le billet après paiement
    participationData: { type: mongoose.Schema.Types.Mixed, default: {} },
    ticketIssued: { type: Boolean, default: false },
    // Verrou : empêche d'émettre deux billets si la notification et le suivi arrivent en même temps
    issuing: { type: Boolean, default: false },
    paidAt: Date,
    lastCheckAt: Date,
    providerMessage: String,
  },
  { timestamps: true }
);

paymentSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = mongoose.model("Payment", paymentSchema);
