# Refonte de l'interface (branche `refonte-ui`)

Interface web et mobile refaite dans un style actuel : dégradé de marque orange → corail → framboise, titres en Bricolage Grotesque, affiches photo immersives, effets verre dépoli, barre d'onglets flottante, nouveau logo.
Les données, les appels à l'API, Redux, React Query et le backend n'ont pas changé.

## Lancer en local avec les données fictives

    cd frontend
    npm install
    npm run dev:mock        # http://localhost:5173 — mot de passe des comptes : Demo1234!

Comptes : participant@demo.cm, organisateur@demo.cm, admin@demo.cm.

## Ce qui change

| Écran | Avant | Après |
|---|---|---|
| Navigation mobile | menu latéral (burger) | barre d'onglets en bas : Accueil, Explorer, Billets, Profil (organisateur : Gérer, Scanner) |
| Accueil | grand bandeau, actualités tech, carrousel automatique | recherche, catégories, « À la une », « Prochainement », « Gratuits » |
| Explorer | page de filtres séparée | recherche collante, pastilles de période, panneau de filtres ; filtres dans l'URL |
| Détail | colonne d'action en bas de page sur mobile | image plein écran, barre « Réserver » fixée en bas (mobile), carte collante (web) |
| Billets | liste | billets façon portefeuille, onglets À venir / Passés, QR plein écran |
| Organisateur | tableau de bord avec courbe fictive | chiffres réels, taux de présence, actions par événement ; formulaire en sections ; scan avec résultat plein écran et saisie manuelle |
| Admin | actions visibles seulement au survol (inutilisables au doigt) | actions toujours visibles |

## Logo

Un « Q » formé d'un repère de QR code arrondi, sur un carré au dégradé de marque ; nom en minuscules « qrevent ».
Fichiers : `public/logo.svg` (favicon), `public/logo.png` (icône 512 px), composant `src/components/ui/Logo.jsx`.
L'icône de l'application Android (dossier `android/`) reste à régénérer à partir de `logo.png`.

## Système de design

- `tailwind.config.js` : couleurs `coral`, `berry`, `ink` (gris), dégradé `bg-sunset`, polices `font-display` (Bricolage Grotesque) et `font-sans` (Inter), servies localement via @fontsource (aucun appel à Google Fonts).
- `src/index.css` : classes `btn` (pilules, `btn-primary` en dégradé), `card`, `input`, `chip`, `badge-glass`, `glass-icon`, `aurora`, `text-gradient`.
- `src/components/ui/` : `EventTile` (affiche, carte ou ligne), `Logo`, `EventCover`, `Sheet` (feuille mobile / fenêtre web), `Avatar`, `States` (chargement, vide, squelettes).
- `src/components/layout/` : `Navbar`, `BottomTabBar`, `useNavigation` (liens par rôle).

## Qualité

- Code mort retiré (13 composants et 3 hooks inutilisés) ; `recharts` supprimé.
- Pages secondaires et carte Leaflet chargées à la demande : bundle principal 548 kB → 392 kB.
- Tests : 34 Vitest (règles de filtres, formatage, droits de suppression, mot de passe, accueil) et 6 Playwright (ordinateur et mobile).

## shadcn/ui

Les composants d'interface suivent shadcn/ui (Radix UI + Tailwind + `class-variance-authority`) : `src/components/ui/`
(`button`, `badge`, `card`, `input`, `label`, `textarea`, `switch`, `tabs`, `dialog`, `dropdown-menu`, `radio-group`, `select`).
Le thème shadcn (variables CSS dans `src/index.css`) reprend les couleurs de QR-Event. `components.json` et l'alias `@/`
permettent d'ajouter d'autres composants avec `npx shadcn@latest add <composant>`.
Apports : focus piégé et Échap dans les fenêtres, menus et listes utilisables au clavier, rôles ARIA corrects.

## Icônes au lieu des emoji

Plus aucun emoji dans l'interface : les catégories utilisent le champ `icon` (nom d'icône Lucide) déjà prévu par le backend
(`src/features/categories/`). Organisateurs et administrateurs choisissent l'icône dans une grille (`IconPicker`).

## Événements publics et privés

- Le choix Public / Privé se fait dans le formulaire (plus de fenêtre intermédiaire) ; il reste modifiable.
- Privé = absent de l'accueil et d'Explorer (le backend les filtre déjà), accessible et réservable par lien.
- Après création : fenêtre de confirmation avec le lien d'invitation, boutons Copier et Partager.
- Tableau de bord : badge Public / Privé, action « Copier le lien d'invitation ».
- Page de l'événement : badge « Privé · sur invitation ».
- Validation (`src/features/organizer/eventValidation.js`, testée) : longueurs minimales, date non passée, fin après début,
  ville seulement sur place, prix entier positif, image (type, 5 Mo maximum).
