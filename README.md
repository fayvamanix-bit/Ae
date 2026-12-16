# ShopManager — socle de production déployable

Application web de gestion commerciale pour commerçants : **vente (caisse),
produits et stock, dépenses et finance, alertes de sécurité anti-pertes,
journal d'audit, multi-boutiques** et offres **Free / Pro / Business /
Enterprise**. Interface en français, design **bleu de nuit**, responsive.

> Positionnement : le commerçant ne paie pas pour une caisse, il paie pour
> savoir ce qui se passe dans sa boutique sans être présent partout.

## Architecture (une seule base, plusieurs plateformes)

```
Navigateur ──► Next.js (interface + API) ──► Drizzle ORM ──► PostgreSQL central
                                                        (Neon OU Supabase)
```

- **Stack** : Next.js 15 + React 19 + TypeScript + Drizzle ORM + PostgreSQL (100 % JavaScript, aucun binaire natif à télécharger au build).
- **Une seule base de données centrale** : choisissez Neon *ou* Supabase,
  créez **une** base, et utilisez la même `DATABASE_URL` partout. Déployer
  le code sur plusieurs plateformes ne doit jamais créer plusieurs bases
  divergentes : toutes lisent/écrivent dans la même.
- **Mode démonstration** : sans `DATABASE_URL`, l'app démarre avec des
  données d'exemple en mémoire, étiquetées « Mode démonstration » à l'écran,
  perdues au redémarrage. Pratique pour montrer, **jamais pour de vrais clients**.
- **Montants en centimes** dans la base, bénéfice estimé =
  chiffre d'affaires − coût des produits vendus − dépenses.
- **Sécurité MVP** : si `APP_ADMIN_TOKEN` est défini, les écritures exigent
  ce jeton (champ « Jeton admin » dans l'interface). Chaque vente, produit et
  dépense écrit une entrée dans le journal d'audit ; une baisse de stock au
  seuil crée une alerte. Les annulations sont tracées, rien n'est supprimé.
- **Mobile money** : enregistré **manuellement** comme moyen de paiement.
  Aucune intégration M-Pesa / Airtel Money / Orange Money n'est confirmée ;
  ne la promettez pas aux clients avant validation API, contrat, frais et
  réglementation auprès de chaque opérateur.

## Démarrage local

```bash
npm install
cp .env.example .env        # puis remplissez DATABASE_URL (ou laissez vide = démo)
npm run db:init             # crée les tables (base réelle uniquement)
npm run db:seed             # boutique + produits de départ (optionnel)
npm run dev                 # http://localhost:3000
```

Vérifications : `npm run typecheck`, `npm test`, `npm run build`.
Alternative tout-en-un : `docker compose up --build` (app + PostgreSQL local).

## Variables d'environnement

Voir [`.env.example`](.env.example). En résumé :

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | URL PostgreSQL centrale (Neon/Supabase). Absente = mode démo. |
| `DIRECT_URL` | URL directe (sans pooler) pour la création des tables (db:init). |
| `APP_ADMIN_TOKEN` | Jeton exigé pour les écritures (MVP, avant vraie auth). |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_CURRENCY` | Nom affiché et devise (USD par défaut). |

Ne commitez jamais de secret réel : `.env` est dans `.gitignore`, et chaque
plateforme a son écran « Environment Variables / Secrets ».

## Étape 1 — Créer la base centrale (une seule fois)

**Option Neon (recommandée pour Vercel)** : créez un projet sur neon.tech,
copiez l'URL « pooled » dans `DATABASE_URL` et l'URL directe dans `DIRECT_URL`.

**Option Supabase** : créez un projet sur supabase.com → Settings → Database →
copiez l'URL du pooler (port 6543) dans `DATABASE_URL` (ajoutez
`?pgbouncer=true`) et l'URL directe (port 5432) dans `DIRECT_URL`.

Puis, depuis votre machine : `npm run db:init && npm run db:seed`.

## Étape 2 — Pousser sur GitHub

```bash
git init && git add . && git commit -m "ShopManager : socle de production"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/shopmanager.git
git push -u origin main
```

La CI GitHub Actions (`.github/workflows/ci.yml`) vérifie types, tests et build à chaque push.

## Étape 3 — Déployer (plateforme principale : Vercel)

### 1. Vercel ⭐ (recommandé)
1. vercel.com → **Add New → Project** → importez le dépôt GitHub.
2. Framework détecté : Next.js (config dans `vercel.json`, rien à changer).
3. **Settings → Environment Variables** : `DATABASE_URL`, `DIRECT_URL`,
   `APP_ADMIN_TOKEN` (valeur longue et aléatoire).
4. **Deploy**. Vérifiez `https://votre-projet.vercel.app/api/health`
   → `{"ok":true,"mode":"database"}`.

### 2. Netlify
1. netlify.com → **Add new site → Import an existing project** → dépôt GitHub.
2. La config `netlify.toml` déclare le plugin Next.js officiel.
3. **Site settings → Environment variables** : les 3 variables ci-dessus.
4. Deploy, puis testez `/api/health`.

### 3. Render
1. render.com → **New → Blueprint** → dépôt GitHub (`render.yaml` est lu).
2. Renseignez `DATABASE_URL` et `DIRECT_URL` quand Render le demande
   (`APP_ADMIN_TOKEN` est généré automatiquement).
3. Deploy ; le health check `/api/health` est déjà configuré.
   Note : l'offre gratuite s'endort après inactivité (premier chargement lent).

### 4. Railway
1. railway.com → **New Project → Deploy from GitHub repo**.
2. **Variables** : ajoutez les 3 variables. `railway.json` fixe build,
   démarrage et health check.
3. **Settings → Networking → Generate Domain** pour l'URL publique.

### 5. Fly.io (via Docker)
```bash
fly launch --no-deploy        # choisissez un nom d'app unique dans fly.toml
fly secrets set DATABASE_URL="..." DIRECT_URL="..." APP_ADMIN_TOKEN="..."
fly deploy
```
Le `Dockerfile` produit une image Next.js « standalone » légère.

### 6. Cloudflare Pages (expérimental — à tester avant usage réel)
Next.js sur Cloudflare exige l'adaptateur OpenNext et le flag
`nodejs_compat` (voir `wrangler.toml`). Étapes : `npm i -D @opennextjs/cloudflare`,
`npx opennextjs-cloudflare build`, puis déployez `.open-next` sur Pages avec
les mêmes variables d'environnement. **Validez d'abord en préproduction** :
les limites du runtime Workers (connexions PostgreSQL, taille) peuvent
imposer un proxy type Neon serverless driver. Vercel reste la voie simple.

### 7. Tout serveur Docker (VPS, etc.)
```bash
docker build -t shopmanager .
docker run -p 3000:3000 -e DATABASE_URL="..." -e DIRECT_URL="..." \
  -e APP_ADMIN_TOKEN="..." shopmanager
```

> **Règle d'or multi-plateformes** : un seul dépôt GitHub, **une seule base
> PostgreSQL**, les mêmes variables partout. Choisissez une plateforme
> principale pour les clients ; les autres servent de secours/démonstration.

## Ce qui est implémenté (MVP réel)

- Tableau de bord : CA, coût des produits vendus, dépenses, bénéfice estimé,
  créances, alertes stock, ventes récentes.
- Caisse : panier par boutique, remises, paiement partiel/crédit (créance
  suivie), espèces / mobile money manuel / carte / crédit, stock décrémenté
  en transaction, alerte automatique au seuil.
- Produits & stock : ajout, prix achat/vente, marge, seuils d'alerte.
- Finance : dépenses par catégorie, bénéfice recalculé.
- Sécurité : centre d'alertes + journal d'audit append-only.
- Multi-boutiques : sélecteur de boutique, schéma `organizationId` + `shopId`
  sur toutes les données métier (prêt pour le multi-tenant).
- Offres Free 0 $ / Pro 15 $ / Business 39 $ / Enterprise dès 99 $
  (grille du plan rentable, présentée comme hypothèses à tester).
- API : `GET /api/health`, `GET /api/dashboard`, `POST /api/products`,
  `POST /api/sales`, `POST /api/expenses`.

## Checklist honnête avant vente publique

Ce socle est déployable et démontrable, mais **pas encore un SaaS vendable
en libre-service**. Avant d'encaisser des clients externes :

- [ ] **Authentification multi-tenant complète** : comptes utilisateurs,
      isolation stricte par organisation (le schéma est prêt, les routes
      doivent filtrer par l'utilisateur connecté, pas par « première org »),
      rôles et permissions appliqués côté serveur, réinitialisation de mot
      de passe, 2FA pour les propriétaires.
- [ ] **Paiement des abonnements** : prestataire adapté au marché
      (cartes et/ou mobile money via un agrégateur contracté), webhooks,
      échecs de paiement, factures, limites par offre appliquées en code.
- [ ] **Sauvegardes** : sauvegardes automatiques de la base (Neon/Supabase),
      test de restauration réel, export des données par client.
- [ ] **Domaine et marque** : nom de domaine, HTTPS (fourni par les
      plateformes), e-mails transactionnels (domaine vérifié SPF/DKIM).
- [ ] **Légal** : CGU, politique de confidentialité, mentions sur les
      données des employés/clients, conformité fiscale/comptable locale
      (distinguer indicateurs de gestion et comptabilité officielle).
- [ ] **Sécurité** : audit (injection, XSS, rate-limiting, en-têtes),
      journalisation des accès admin, rotation des secrets.
- [ ] **Tests** : tests d'intégration API + base, tests de charge,
      supervision (erreurs, disponibilité) et alertes.
- [ ] **Produit** : achats/fournisseurs, retours, inventaires, transferts
      entre boutiques, mode hors connexion, assistant IA — selon la vision
      complète, par phases, validées avec de vrais commerçants.
- [ ] **Support** : canal d'assistance, documentation utilisateur en
      français, procédure d'installation/formation (services monétisables
      du plan rentable).

## Sources métier

Vision produit et plan rentable ShopManager (documents du fondateur) :
positionnement gestion/surveillance/pilotage, quatre piliers (vente-stock,
finance, sécurité, IA), offres Free/Pro/Business/Enterprise et feuille de
route en 6 phases.
