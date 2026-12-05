# Améliorations suite à l'audit (décembre 2026)

## Paiement
- **Paiement via WhatsApp, validé par l'organisateur** (mode par défaut, fonctionne sans compte de paiement) :
  l'acheteur envoie une demande (référence QR-XXXXXX), l'organisateur est prévenu (notification + e-mail),
  l'acheteur lui écrit sur WhatsApp avec un message déjà rédigé, ils conviennent du paiement, l'organisateur
  touche « Valider » et le billet QR est envoyé. Page « Paiements à valider » par événement, refus avec motif,
  demande retirable par l'acheteur, demandes en attente visibles dans « Billets ».
- Vente de billets par **MTN MoMo, Orange Money et carte** via **Notch Pay** (compte possible au nom d'une personne), CinetPay en option (voir `PAIEMENT.md`).
- Page de retour après paiement avec le billet QR ; recettes par événement dans le tableau de bord.
- Inscription gratuite refusée sur un événement payant ; suppression bloquée si des billets sont payés.

## Corrections
- **Page 404** au lieu d'une page blanche pour toute adresse inconnue.
- **Retour à l'événement après connexion** (avant : renvoi vers l'accueil, l'événement était perdu).
  Message explicatif sur la page de connexion ; « Revenir sans me connecter » ramène à l'événement.
- **Mot de passe allégé** : 8 caractères avec au moins une lettre et un chiffre (avant : majuscule +
  chiffre + caractère spécial). Même règle partout, y compris au changement de mot de passe
  (le serveur acceptait 6 caractères alors que l'interface en demandait 8).
- **Événements sur plusieurs jours** : affichés « 20 – 28 déc. », restent à l'affiche, ouverts aux
  inscriptions **et au scan** jusqu'au dernier jour (avant : considérés terminés après le 1er jour,
  le scanner les masquait dès le 2e jour).
- **Événements passés** : la page était toujours vide (elle filtrait la liste des événements à venir).
  Nouvelle route `GET /api/events/past`.
- **Villes** : doublons fusionnés (« Dschang » / « Dschang ») et villes sans événement à venir masquées ;
  les villes sont normalisées à l'enregistrement.
- Bouton Google en français.

## Partage et référencement
- **Aperçus WhatsApp / Facebook** : titre, description, date, prix et affiche de chaque événement
  écrits dans le HTML par le serveur (balises Open Graph). Titre d'onglet propre à chaque page.

## Confiance
- Pages **Mentions légales, Conditions d'utilisation, Confidentialité, Contact** (pied de page et Aide).
  ⚠️ Modèles à faire relire, et coordonnées à compléter dans `frontend/src/config/site.js`.

## Disponibilité
- Route `GET /api/health` et tâche GitHub `.github/workflows/keepalive.yml` qui pingue le site toutes
  les 10 minutes pour éviter la mise en veille Render (renseigner la variable `APP_URL` du dépôt).
  Solution durable : offre Render payante.

## Tests
- Nouveaux tests : paiement (`tests/payments.routes.test.js`), villes, événements passés,
  événements sur plusieurs jours, règle du mot de passe.

## Notifications (2e passe)
- **Suppression** d'une notification (croix) ou de toutes (« Tout effacer ») depuis la cloche :
  le serveur le permettait déjà, mais l'interface n'avait aucun bouton.
- Toucher une notification **ouvre la page concernée** (le lien enregistré n'était jamais utilisé).
- Le point « non lu » disparaît immédiatement (avant : comparaison `_id` / `id` ratée, il restait
  jusqu'au rafraîchissement suivant, 30 s plus tard).
- **Plusieurs appareils** : téléphone et ordinateur reçoivent tous les deux les notifications en direct
  (avant : une seule connexion gardée par compte ; ouvrir puis fermer un 2e onglet coupait le temps réel).
- Date relative (« il y a 5 min ») ; notifications de plus de 90 jours supprimées automatiquement.

## Images
- Les photos sont **réduites dans le navigateur avant l'envoi** (≈ 1600 px, JPEG) : envoi rapide en 3G/4G,
  plus de refus « 5 Mo maximum » pour une photo de téléphone.
- Messages d'erreur clairs (image trop lourde, format HEIC/non accepté, service d'images indisponible)
  au lieu de « Erreur serveur interne ».

## Connexion
- Un refus d'action (403) ne déconnecte plus l'utilisateur ; seule une session expirée (401) le fait.

## Sécurité (urgent)
- **Fuite de données corrigée** : la page d'un événement renvoyait à n'importe quel visiteur la liste
  des inscrits (nom, e-mail, sexe, métier). Les visiteurs ne reçoivent plus qu'un compteur ;
  seuls l'organisateur et l'administrateur voient la liste. L'e-mail de l'organisateur n'est plus public.
- Les champs d'un événement sont désormais filtrés à la création et à la modification
  (avant : on pouvait réécrire la liste des inscrits ou l'organisateur via la requête).
- **Bug corrigé** : créer un événement **en ligne** échouait (le serveur exigeait une ville).

## Événements en ligne (et hybrides « sur place + en ligne »)
- Champs : **lien de connexion** (plateforme reconnue : Zoom, Meet, Teams, YouTube, WhatsApp…),
  « Je l'ajouterai plus tard », **instructions** (code d'accès), **heure de fin**, **lien de rediffusion**.
- Le lien n'est **jamais public** : bouton **« Rejoindre »** pour les inscrits (et après paiement),
  de **15 minutes avant le début jusqu'à la fin**, puis rediffusion. Présence enregistrée à chaque clic.
- **Rappels automatiques** : la veille (tous les événements), 15 min avant (en ligne),
  et rappel à l'organisateur si le lien manque (36 h avant). Notifications + e-mails, sans doublon.
- Inscrits prévenus automatiquement si le lien, la date/heure change, ou quand la rediffusion est ajoutée.
- « **Ajouter à mon agenda** » (Google Agenda ou fichier .ics), heure du Cameroun + heure locale du visiteur.
- Pas de QR code ni de scanner pour un événement uniquement en ligne ; « Billets » affiche l'accès en ligne.
- Tableau de bord : nombre de personnes ayant rejoint ; rapport PDF/CSV avec la présence en ligne.

## Événements privés
- **Lien d'invitation secret** (`?k=…`) au lieu de l'identifiant devinable ; bouton **« Changer le lien »**.
- Trois modes : **Lien d'invitation**, **Avec validation** (demandes acceptées/refusées par l'organisateur),
  **Liste d'invités** (lien personnel par invité, **sans compte requis**).
- **Nombre de places** (tous les événements) : « Plus que X places », « Complet ».
- Écran **« Invités et demandes »** : import depuis les **contacts du téléphone** (Android/Chrome),
  **Excel (.xlsx)**, **CSV**, **PDF** (texte, pas les scans) ou **saisie / liste collée** ; étape de vérification
  (doublons, numéros camerounais normalisés, contacts manquants) ; envoi par **e-mail** automatique et
  bouton **WhatsApp** prérempli par invité ; relance des invités sans réponse ; billet téléchargeable ;
  **entrée par le nom** sans QR.
- Page d'invitation personnelle **/i/<code>** : « Je serai présent » / « Je ne pourrai pas venir »,
  billet QR immédiat (ou bouton « Rejoindre » en ligne), sans compte. Si l'invité crée un compte avec
  le même e-mail, ses billets apparaissent dans « Billets ».
- Le scanner accepte les billets d'invités. Aperçus WhatsApp « Vous êtes invité(e) : … » pour les liens privés.
- « Événements privés en ligne » : toutes les combinaisons fonctionnent (ex. liste d'invités + Zoom).

## Tests
- `tests/online-private.routes.test.js` (confidentialité, privé, places, Rejoindre, invitations, scanner) ;
  tests du formulaire (en ligne, hybride, places, lien privé) ; tests existants adaptés.
- À noter : le serveur simulé (`frontend/mock-server`) ne couvre pas encore les invitations ni « Rejoindre ».

## Accompagnants (« +1 »)
- L'organisateur autorise 0 à 10 accompagnants par invité : à l'ajout (colonne « Accompagnants »
  dans Excel/CSV, « +1 » en fin de ligne dans une liste collée, sélecteur dans la saisie) ou ensuite
  (menu « Accompagnants autorisés »).
- L'invité choisit sur sa page « Je viens seul(e) / avec 1… » et peut nommer ses accompagnants ;
  il peut changer d'avis ensuite. Chaque accompagnant reçoit son propre billet QR, à envoyer par WhatsApp.
- Les accompagnants comptent dans le nombre de places ; le scanner accepte leurs billets
  (« Luc · Accompagnant de Marie ») ; le rapport et les statistiques les incluent.

## Billet personnalisé (facultatif)
- Dans le formulaire : image du billet (sinon l'affiche), couleur (8 choix), mention courte
  (« Tenue : blanc et or »), avec **aperçu en direct**.
- Le même visuel s'affiche partout (page d'invitation, « Billets », après inscription ou paiement)
  et se **télécharge en image** ou se **partage** (WhatsApp) depuis le téléphone.
- L'organisateur peut télécharger les billets illustrés d'un invité et de ses accompagnants
  (pour les imprimer ou les envoyer à quelqu'un sans smartphone).

## Favoris et listes
- **Mes favoris** (`/favoris`) : les événements aimés avec le cœur. Le « J'aime » ne pouvait jamais être retiré
  (comparaison d'identifiants incorrecte) : corrigé.
- **Pagination côté serveur** : `GET /api/events?page=&limit=` (12 par page dans « Explorer », 60 au plus) avec
  les filtres appliqués par la base (recherche, villes, catégories, gratuit/payant, format, période, jour).
  L'accueil ne charge que les 60 prochains événements ; la page d'un événement ne charge plus tout le catalogue.
  Sans `page` ni `limit`, l'ancienne réponse (liste complète) reste disponible pour les anciennes versions de l'appli.
- `GET /api/health` indique l'état de l'envoi des e-mails (Brevo configuré ou non, dernière erreur).

## Événements relayés (voir `RELAIS.md`)
- Page administrateur `/admin/relais` : **recherche en ligne** (Brave Search + Claude) ou **import Excel/CSV/PDF**,
  liste à vérifier et cocher, publication en un clic ; doublons et événements passés écartés.
- Fiche événement : vrai nom de l'organisateur, « Relayé par QR-Event », bouton **« Je suis intéressé(e) »** qui
  ouvre l'annonce d'origine, bouton WhatsApp avec message prêt ; pas d'inscription ni de billet.
- L'organisateur reçoit un **e-mail** (au plus un par jour) avec le nombre d'intéressés et un lien pour arrêter
  les e-mails ou retirer l'événement (`/relais/:code`).
