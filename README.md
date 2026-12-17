# Cockpit NOYA LIVE

Tableau de bord d'administration : activité en direct, fichier clients, prestataires, signalements, BOOST, NOYA+, coûts, technique, plantages, réglages.

- **Droits** : aucun n'est décidé ici. Chaque fonction serveur (`cockpit_*`, `b2b_admin_*`, `admin_noya_plus_*`) exige un compte administrateur et, pour `cockpit_*`, la double vérification.
- **Variables** : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Aucune clé secrète ne doit jamais être mise ici.
- **Essai local** : `.env.development.local` (non versionné) pointe vers le serveur local ; `npm run dev`.
- **Tests** : `npm test`, `npm run lint`, `npm run build`.
- **Serveur** : migrations `20261217160000` à `160400` et fonction `cockpit-monitor` du dépôt `noya_live`.
- **Autre hôte Supabase** : l'ajouter à `connect-src` dans `vercel.json`, sinon le navigateur bloque les appels.
