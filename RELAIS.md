# Événements relayés

Faire découvrir sur QR-Event des événements réels dont l'organisateur n'est pas (encore) inscrit.

## Ce que voit le visiteur
- L'événement apparaît dans l'accueil et « Explorer », avec le **vrai nom de l'organisateur** et la mention
  « Relayé par QR-Event ». Le prix affiché est celui de l'annonce (« Gratuit », « 5 000 F », « Voir l'annonce »).
- Pas d'inscription ni de billet QR : le bouton **« Je suis intéressé(e) »** ouvre l'annonce d'origine
  (billetterie, page de l'organisateur).
- Si le WhatsApp de l'organisateur est connu, un bouton **WhatsApp** ouvre un message déjà rédigé
  (« J'ai vu votre événement sur QR-Event… ») que le visiteur envoie lui-même.

## Ce que reçoit l'organisateur
- Un **e-mail** quand des personnes s'intéressent à son événement : le premier tout de suite, puis **au plus un par
  jour** (« 5 personnes ont cliqué depuis hier, 12 au total »), avec une invitation à créer son compte organisateur.
- Chaque e-mail contient un lien `/relais/<code>` : **ne plus recevoir d'e-mails**, ou **retirer l'événement**.
- L'e-mail n'est envoyé que si l'administrateur a confirmé, à la publication, que l'adresse a été **publiée par
  l'organisateur lui-même**.
- WhatsApp automatique : impossible sans l'API WhatsApp Business de Meta (payante, entreprise vérifiée).

## Publier (administrateur) — `/admin/relais`
1. **Chercher en ligne** (ville, mot-clé) ou **importer un fichier**.
2. Vérifier chaque ligne (lien « Vérifier sur l'annonce d'origine »), corriger si besoin, « Revérifier ».
3. Cocher les événements, cocher la confirmation des coordonnées, **Publier**.
Les lignes incomplètes (nom, date, ville, lien) et les événements déjà présents (même nom, même jour)
ne peuvent pas être publiés. Les événements passés sont refusés.

### Fichier à préparer
Excel (.xlsx) ou CSV, une ligne par événement. Modèle téléchargeable sur la page. Colonnes reconnues :

| Colonne | Obligatoire | Exemple |
|---|---|---|
| Nom | oui | Festival Ngondo |
| Date | oui | 20/12/2026 ou 2026-12-20 |
| Date fin | | 22/12/2026 |
| Heure | | 16:00 |
| Ville | oui (sauf « En ligne » dans Format) | Douala |
| Lieu | | Berges du Wouri |
| Prix | | Gratuit / 5 000 F / 5 000 à 15 000 F |
| Catégorie | | nom d'une catégorie QR-Event (sinon « Autre ») |
| Organisateur | (sinon « inconnu ») | Assemblée traditionnelle Ngondo |
| Email | | contact@… (publié par l'organisateur) |
| WhatsApp | | 690000000 |
| Lien | oui | page de l'annonce ou de la billetterie |
| Source | | page où vous avez trouvé l'information |
| Description | | une ou deux phrases, écrites par vous |

PDF : lu par l'IA si `GEMINI_API_KEY` (ou `ANTHROPIC_API_KEY`) est configurée ; sinon, seul un PDF en tableau avec ces titres est lu.
Ne recopiez pas les affiches ni les textes des organisateurs : seulement les faits.

## Recherche automatique : clés à ajouter sur Render (Environment)
| Variable | Où l'obtenir | Coût indicatif |
|---|---|---|
| `BRAVE_SEARCH_API_KEY` | api-dashboard.search.brave.com (carte bancaire demandée) | crédits gratuits mensuels ; une recherche ≈ 7 à 14 requêtes |
| `GEMINI_API_KEY` (recommandé) | aistudio.google.com → Get API key | gratuit, avec des limites de requêtes |
| `GEMINI_MODEL` (facultatif) | | `gemini-3.5-flash-lite` par défaut |
| `ANTHROPIC_API_KEY` (option, si pas de Gemini) | console.anthropic.com → API Keys (paiement à l'usage) | quelques centimes de dollar par recherche |
| `ANTHROPIC_MODEL` (facultatif) | | `claude-haiku-5-5` par défaut |

La recherche lit les sites web (agendas, billetteries, presse…). Facebook et Instagram ne sont pas lus : ils
interdisent la collecte automatique. Durée : jusqu'à ~1 min 30.

## API
- `GET /api/relay/admin/status`, `POST /api/relay/admin/discover`, `POST /api/relay/admin/extract-text`,
  `POST /api/relay/admin/review`, `POST /api/relay/admin/publish` (rôle Administrateur)
- `POST /api/events/:id/interest` → `{ url, counted, interestCount }`
- `GET|POST /api/relay/:token` (`action`: `stop`, `resume`, `remove`)
