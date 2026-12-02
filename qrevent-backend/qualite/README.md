# Scripts qualité — QR-Event (backend)

Chaque étape de l'étude de cas a son script, pour que tout le monde puisse
reproduire les mesures du rapport.

| Étape | Script | Ce qu'il fait | Résultats (dans `rapports/<version>/`) |
|---|---|---|---|
| 1 | `01-installer.sh` | Vérifie Node.js ≥ 18, installe les dépendances et les outils d'analyse | — |
| 2 | `02-audit-statique.sh [cible] [sortie]` | Code Smells (ESLint + SonarJS), complexité de chaque fonction, duplication (jscpd) | `eslint.json`, `complexite.json`, `jscpd/html/index.html` |
| 3 | `03-tests.sh [cible] [sortie]` | Tests unitaires (Jest) et d'API (Supertest) avec couverture, sans MongoDB | `jest.json`, `coverage/index.html` |
| 4 | `04-comparer.sh [branche]` | Extrait `baseline-ref`, rejoue les étapes 2 et 3 sur l'avant et l'après, produit le tableau | `rapports/comparaison.md` |
| — | `lancer-tout.sh` | Enchaîne 1 puis 4 | idem |

## Utilisation

Depuis la racine du dépôt (Linux, macOS ou Git Bash sous Windows) :

```bash
./qrevent-backend/qualite/lancer-tout.sh
```

Ou étape par étape :

```bash
./qrevent-backend/qualite/01-installer.sh
./qrevent-backend/qualite/02-audit-statique.sh      # audit de la version actuelle
./qrevent-backend/qualite/03-tests.sh               # tests + couverture
./qrevent-backend/qualite/04-comparer.sh            # tableau avant/après
```

Raccourcis npm (dans `qrevent-backend`) : `npm run qualite:audit`,
`npm run qualite:tests`, `npm run qualite:comparer`.

## Notes

- Les mêmes règles ESLint (`eslint.audit.js`) sont appliquées à l'avant et à
  l'après : la version de référence n'avait pas de configuration ESLint.
- Les tests de caractérisation (`tests/events.routes.test.js`,
  `tests/auth.routes.test.js`) sont copiés tels quels dans la version de
  référence pour comparer les deux versions sur les mêmes scénarios.
- `resume-metriques.js` agrège les résultats bruts en `metriques.json` ;
  `comparer.js` en tire le tableau Markdown.
