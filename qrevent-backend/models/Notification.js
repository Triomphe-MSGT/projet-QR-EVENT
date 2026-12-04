const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // L'utilisateur qui DOIT recevoir la notification
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // L'utilisateur qui a causé la notification
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    message: {
      type: String,
      required: true,
    },
    // Lien vers lequel la notif doit rediriger
    link: {
      type: String,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Les notifications de plus de 90 jours sont supprimées automatiquement par MongoDB.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
notificationSchema.index({ user: 1, createdAt: -1 });

notificationSchema.set("toJSON", {
  transform: (document, returnedObject) => {
    returnedObject.id = returnedObject._id.toString();
    delete returnedObject._id;
    delete returnedObject.__v;
  },
});

module.exports = mongoose.model("Notification", notificationSchema);
