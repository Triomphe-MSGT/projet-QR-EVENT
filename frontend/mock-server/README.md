# Lancer le frontend en local avec des données fictives

Le frontend appelle `http://localhost:3001/api` quand il est ouvert sur `localhost`.
Ce faux backend répond sur ce port avec les données de `frontend/db.json` :
aucun MongoDB, aucune clé (Cloudinary, Google) n'est nécessaire.

```bash
cd frontend
npm install
npm run dev:mock     # faux backend (port 3001) + frontend (port 5173)
```

Puis ouvrir http://localhost:5173.

## Comptes de démonstration (mot de passe : `Demo1234!`)

| Rôle | E-mail |
|---|---|
| Organisateur | organisateur@demo.cm |
| Organisateur | organisateur2@demo.cm |
| Participant | participant@demo.cm |
| Participant | mireille@demo.cm |
| Administrateur | admin@demo.cm |

## Ce qui fonctionne

Liste et détail des événements, catégories, villes, connexion, inscription d'un compte,
inscription à un événement avec génération d'un vrai billet QR, « Mes billets »,
désinscription, « J'aime », statistiques de l'organisateur, validation d'un billet
(refus d'un billet déjà utilisé).

Non simulé : création/modification d'événements (envoi d'images), connexion Google,
notifications en temps réel (Socket.IO). Ces routes répondent « non disponible en mode démo ».

Les modifications sont gardées en mémoire : redémarrer le serveur revient aux données de
`db.json`. Les dates sont relatives au jour de lancement (`decalageJours`), pour que les
événements soient toujours « à venir » et que les filtres « Aujourd'hui » / « Demain » aient du contenu.
