# Paiement des billets (MTN MoMo, Orange Money, carte)

QR-Event vend les billets des événements payants via **Notch Pay**, une plateforme camerounaise.
Un compte Notch Pay peut être ouvert **au nom d'une personne** (pas besoin d'entreprise pour démarrer).
CinetPay reste disponible en option (`PAYMENT_PROVIDER=cinetpay`).

## Deux modes, au choix de l'organisateur pour chaque événement

| | Via WhatsApp (par défaut) | En ligne (Notch Pay) |
|---|---|---|
| Compte de paiement nécessaire | Non | Oui (voir ci-dessous) |
| Qui encaisse | L'organisateur, directement (MoMo, OM, espèces…) | Notch Pay, puis virement |
| Billet émis | Quand l'organisateur touche « Valider » | Automatiquement après paiement |
| Commission possible pour QR-Event | Non (l'argent ne passe pas par la plateforme) | Oui |

Le choix « En ligne » n'est proposé dans le formulaire que lorsque `NOTCHPAY_PUBLIC_KEY` est configurée
(`GET /api/payments/options`). Les événements payants existants passent en mode WhatsApp : l'organisateur
doit indiquer son numéro WhatsApp en modifiant l'événement (sinon celui de son profil est utilisé).

API du mode WhatsApp : `POST /api/payments/checkout/:eventId` (crée la demande), `GET /api/payments/mine`,
`POST /api/payments/:tx/cancel` (acheteur), `GET /api/payments/event/:eventId/requests`,
`POST /api/payments/:tx/decision` `{ action: "approve" | "refuse", note }` (organisateur).

## Ouvrir le compte Notch Pay (à faire par vous)

1. S'inscrire sur **business.notchpay.co/register**.
2. Vérification d'identité : pièce d'identité (CNI ou passeport), justificatif de domicile, selfie.
   Comptez en général 1 à 2 jours ouvrés.
3. Dans **Settings > API Keys**, copier la **clé publique de TEST**.
4. Dans les réglages des webhooks, indiquer l'adresse
   `https://VOTRE-SITE/api/payments/webhook/notchpay` et copier le **secret du webhook**.
5. Sur Render > Environment, ajouter :
   - `NOTCHPAY_PUBLIC_KEY` (clé de test pour commencer)
   - `NOTCHPAY_WEBHOOK_SECRET`
   - `PUBLIC_URL` = adresse du site (ex. `https://projet-qr-event-uzrp.onrender.com`)
6. Redéployer et faire un achat de test (aucun argent réel avec la clé de test).
7. Quand tout fonctionne : remplacer par la **clé publique LIVE**, puis faire un vrai achat de 100 F.

Ne jamais mettre les clés dans le code ni dans Git : uniquement dans les variables d'environnement.
Tant que la clé est absente, « Réserver » affiche « Le paiement en ligne n'est pas encore activé ».

## Parcours

1. Le participant ouvre un événement payant et touche **Réserver**, remplit le formulaire, puis **Payer**.
2. Le serveur crée un paiement `PENDING` et l'envoie sur le guichet Notch Pay.
3. Le participant paie (MTN MoMo, Orange Money ou carte) et valide sur son téléphone.
4. Notch Pay prévient le serveur (webhook signé) **et** ramène le participant sur `/paiement/retour`.
5. Le serveur **revérifie le statut auprès de Notch Pay**, contrôle le montant, puis émet le billet QR **une seule fois**.

## Sécurité

- Le prix est lu en base : la requête du navigateur ne peut pas le modifier.
- `POST /api/events/:id/register` refuse les événements payants (402) : pas de billet payant sans paiement.
- Webhook refusé sans signature valide (`X-Notch-Signature`, HMAC-SHA256).
- Verrou en base : jamais deux billets pour un même paiement.
- Montant encaissé inférieur au prix : paiement refusé.
- Un événement avec des billets payés ne peut pas être supprimé.

## API

| Méthode | Route | Rôle |
| --- | --- | --- |
| POST | `/api/payments/checkout/:eventId` | Ouvre le guichet (connecté) |
| POST | `/api/payments/webhook/notchpay` | Webhook Notch Pay (signé) |
| GET/POST | `/api/payments/notify` | Notification CinetPay (option) |
| GET | `/api/payments/:transactionId` | Statut + billet pour l'acheteur |
| GET | `/api/payments/event/:eventId/revenue` | Billets vendus et total (organisateur, admin) |

## Changer de fournisseur

Chaque fournisseur tient dans un fichier de `qrevent-backend/services/payments/`
(`notchpay.js`, `cinetpay.js`). Réglez `PAYMENT_PROVIDER` pour choisir.

## Développement local

`npm run dev:mock` dans `frontend/` simule un paiement accepté : aucune clé, aucun argent réel.
