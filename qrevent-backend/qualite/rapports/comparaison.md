# Comparaison avant / après

Généré le 22/11/2026 17:35:40 par qualite/04-comparer.sh.

| Indicateur | État initial | Après amélioration |
|---|---|---|
| Tests réussis / échoués | 69 / 3 | 83 / 0 |
| Couverture globale (lignes) | 48,34 % | 55,48 % |
| Couverture controllers/events.js (lignes) | 86,34 % | 94,71 % |
| Erreurs ESLint | 20 | 0 |
| Avertissements ESLint | 65 | 22 |
| Code Smells (hors no-console) | 37 | 1 |
| Fonctions de complexité > 10 | 8 | 0 |
| Complexité cyclomatique max (backend) | 19 | 10 |
| Complexité cyclomatique moyenne (events.js) | 6,14 | 2,71 |
| Complexité cyclomatique max (events.js) | 19 | 10 |
| Plus longue fonction de events.js (lignes) | 168 | 24 |
| Taille de events.js (lignes) | 959 | 439 |
| Duplication (jscpd) | 3,28 % | 1,54 % |
| Lignes dupliquées / clones | 121 / 13 | 50 / 5 |

## Tests en échec

**Avant :** 
- POST /api/events/:id/register 401 si l'utilisateur n'est pas connecté
- GET /api/events/:id/report PDF : document valide d'une page pour peu de participants
- GET /api/events/:id/report PDF : 70 participants tiennent sur 3 pages, sans page blanche

**Après :** aucun

## Fonctions les plus complexes (avant)

- controllers/events.js:696 — CC 19, 168 lignes
- controllers/events.js:181 — CC 14, 64 lignes
- controllers/events.js:848 — CC 12, 32 lignes
- utils/pdfReportGenerator.js:186 — CC 12, 56 lignes
- controllers/events.js:37 — CC 11, 18 lignes

## Fonctions les plus complexes (après)

- controllers/events.js:86 — CC 10, 15 lignes
- controllers/dashboardController.js:191 — CC 9, 30 lignes
- controllers/auth/authController.js:43 — CC 8, 28 lignes
- routes/geocode.js:6 — CC 8, 29 lignes
- utils/middleware.js:9 — CC 8, 29 lignes
