const app = require("./app");
const config = require("./utils/config");
const logger = require("./utils/logger");
const http = require("http");
const { Server } = require("socket.io");

// 3. Création du serveur HTTP
const server = http.createServer(app);

// 4. Initialisation de Socket.IO et l'attacher au serveur http
const io = new Server(server, {
  cors: {
    // https://localhost et capacitor://localhost = l'application mobile (Capacitor Android / iOS)
    origin: [process.env.FRONTEND_URL, "http://localhost:5173", "https://localhost", "capacitor://localhost"].filter(Boolean),
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("io", io);

// 6. logique de gestion des connexions socket
const { socketHandler } = require("./socket/socketHandler");
socketHandler(io);

// Rappels automatiques (veille, 15 min avant les événements en ligne, lien manquant)
const { startReminders } = require("./services/reminderService");
startReminders(io);

// Événements terminés depuis 2 jours : fiche d'historique, puis suppression des données
const { startEventArchiver } = require("./services/eventCleanupService");
startEventArchiver();

// Offre gratuite Render : évite la mise en veille après 15 min
require("./services/keepAliveService").startKeepAlive();

server.listen(config.PORT, () => {
  logger.info(`✅ Serveur (HTTP + Sockets) démarré sur le port ${config.PORT}`);
});
