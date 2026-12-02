# Scripts qualité — QR-Event

Un script par partie du rapport. Chaque membre du groupe obtient les mêmes
résultats en lançant les mêmes scripts (mêmes outils, mêmes règles, mêmes tests).

## Prérequis

- Node.js 18 ou plus, Git, un terminal bash (Linux, macOS ou Git Bash sous Windows)
- Les deux branches du dépôt : `baseline-ref` (version d'origine) et `refactoring-qualite`
- Facultatif : Graphviz (`dot`) pour les images des graphes de dépendances

## Correspondance avec l'étude de cas

| Section de l'étude de cas | Script |
|---|---|
| 3.1 Récupération et mise en place | `00-installer.sh` |
| 3.2 Architecture et 3.3 Audit initial | `partie1-audit-initial.sh` |
| 3.4 Refactoring (backend puis frontend) | `partie2-refactoring-backend.sh`, `partie3-refactoring-frontend.sh` |
| 3.5 Tests et non-régression | `partie4-tests.sh` |
| 3.6 Sécurité (OWASP ZAP, nécessite Docker) | `securite-zap.sh` |
| 3.7 Intégration continue | `partie5-integration-continue.sh` |
| 3.8 Comparaison des résultats | `partie6-bilan.sh` |

## Ordre d'exécution (depuis la racine du dépôt)

| Partie du rapport | Script | Ce qu'il fait | Résultats |
|---|---|---|---|
| — | `qualite/00-installer.sh` | Installe les dépendances (backend, frontend, Chromium) | — |
| 1. Audit initial | `qualite/partie1-audit-initial.sh` | Mesure la version d'origine : ESLint, complexité, taille, duplication, graphes | `resultats/partie1/` |
| 2. Refactoring backend | `qualite/partie2-refactoring-backend.sh` | Mesure le backend refactoré, tableau avant/après, graphes | `resultats/partie2/` |
| 3. Refactoring frontend | `qualite/partie3-refactoring-frontend.sh` | Idem pour le frontend + compilation + captures d'écran | `resultats/partie3/` |
| 4. Tests | `qualite/partie4-tests.sh` | Jest/Supertest, Vitest, Playwright sur l'avant et l'après | `resultats/partie4/` |
| 5. Intégration continue | `qualite/partie5-integration-continue.sh` | Rejoue en local le pipeline GitHub Actions | `resultats/partie5/` |
| 6. Bilan | `qualite/partie6-bilan.sh` | Rassemble tous les tableaux | `resultats/bilan.md` |

Tout d'un coup : `./qualite/tout-lancer.sh` (ou `--sans-installation` si déjà installé).

## Fonctionnement

- La version d'origine est extraite automatiquement de la branche `baseline-ref`
  dans `qualite/.reference/` (dossier ignoré par Git).
- Les tests de caractérisation, écrits avant le refactoring, y sont copiés pour
  que les deux versions soient testées sur exactement les mêmes scénarios.
- Les règles d'audit sont dans `qualite/config/` (frontend) et
  `qrevent-backend/qualite/` (backend) ; les outils d'agrégation dans `qualite/outils/`.
