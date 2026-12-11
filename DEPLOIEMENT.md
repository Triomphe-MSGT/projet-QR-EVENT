# Mise en ligne : site sur Vercel, serveur sur Render

Le navigateur charge le site depuis Vercel (jamais en veille) ; le site appelle l'API sur Render.

## 1. Render (serveur)
Garder le service actuel. Dans **Environment** :

| Variable | Valeur |
|---|---|
| `FRONTEND_URL` | adresse Vercel, ex. `https://qrevent.vercel.app` (jamais `localhost`) |
| `PUBLIC_URL` | `https://projet-qr-event-uzrp.onrender.com` |
| `GEMINI_API_KEY` | clé gratuite (aistudio.google.com) |

Ne renseigner `FRONTEND_URL` qu'une fois le site Vercel en ligne : les e-mails et retours de paiement l'utilisent.
Ensuite seulement, on peut retirer la construction du site de la commande de build Render : les anciens liens
seront redirigés vers Vercel.

## 2. Vercel (site)
1. vercel.com > **Add New > Project** > importer `Triomphe-MSGT/projet-QR-EVENT`.
2. **Root Directory : `frontend`** (le reste est lu dans `frontend/vercel.json`).
3. **Deploy**. `VITE_API_URL` n'est utile que si l'adresse du serveur change (elle finit par `/api`).

## 3. Google (connexion)
Console Google Cloud > Identifiants > client **Web** > **Origines JavaScript autorisées** : ajouter l'adresse Vercel.

## 4. Android
Construire l'APK avec `VITE_SITE_URL=<adresse Vercel>` pour que les liens partagés mènent au nouveau site.

## 5. Anti-veille
Le serveur s'appelle lui-même toutes les 10 min. En secours (il ne peut pas se réveiller seul), créer sur
UptimeRobot un moniteur HTTP, toutes les 5 min, vers `https://projet-qr-event-uzrp.onrender.com/api/health`.
