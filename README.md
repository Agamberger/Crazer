# 🚀 Crazer

**Crazer** est une application mobile conçue pour aider les jeunes (étudiants, actifs) à organiser des sorties entre amis, découvrir des activités, décider ensemble quoi faire, et conserver un journal de leurs souvenirs.

L'objectif produit est de lutter contre l'isolement social en simplifiant la planification (choix d'activités par swipe et vote de groupe, itinéraires, finances partagées type Tricount, "journal d'aventure" avec photos/notes, badges/achievements et rewind annuel).

---

## 🛠️ Stack Technique

- **Framework Mobile** : [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 58)
- **Langage** : [TypeScript](https://www.typescriptlang.org/) (Mode strict activé)
- **Base de données & Auth** : [Supabase](https://supabase.com/) (`@supabase/supabase-js` avec persistance `AsyncStorage`)
- **Navigation** : [Expo Router v3+](https://docs.expo.dev/router/introduction/) (Navigation basée sur le système de fichiers, routage fortement typé, deep linking natif)
- **Cartographie & Maps** : [MapLibre React Native](https://github.com/maplibre/maplibre-react-native) + OpenStreetMap vector tiles from [OpenFreeMap](https://openfreemap.org) (styles Dark / Liberty / Positron, no API key)
- **Gestion d'État Global** : [Zustand](https://github.com/pmndrs/zustand) (Découplage léger par feature)
- **Tests** : [Jest](https://jestjs.io/) + [React Native Testing Library](https://callstack.github.io/react-native-testing-library/)
- **Linter & Formatage** : [ESLint](https://eslint.org/) + [Prettier](https://prettier.io/)

---

## 📂 Arborescence du Projet (Feature-First)

```
Crazer/
├── app/                        # Écrans et routes (Expo Router)
│   ├── (auth)/                 # Écrans d'authentification (login, register)
│   ├── (tabs)/                 # Navigation principale par onglets
│   │   ├── _layout.tsx         # Barre d'onglets (Accueil, Sorties, Carte, Profil)
│   │   ├── index.tsx           # Accueil : salutation, prochaine sortie, raccourcis
│   │   ├── sorties.tsx         # Mes Sorties : liste, édition et étapes
│   │   ├── carte.tsx           # Écran Carte interactive OpenStreetMap (MapLibre)
│   │   ├── finances.tsx        # Écran Gestion des dépenses de groupe (Tricount)
│   │   ├── journal.tsx         # Écran Journal d'aventure
│   │   └── profil.tsx          # Écran Profil & Badges
│   └── _layout.tsx             # Root layout et redirection d'authentification
├── src/                        # Code source principal
│   ├── features/               # Modules fonctionnels (Feature-First)
│   │   ├── auth/               # Authentification & Inscription Supabase
│   │   ├── sorties/            # Gestion des sorties, invitations, RSVPs
│   │   ├── home/               # Page d'accueil (prochaine sortie, raccourcis)
│   │   ├── carte/              # Carte interactive MapLibre, POIs, thèmes OSM, filtres & recherche
│   │   ├── itineraire/         # Planification d'itinéraires multi-activités
│   │   ├── finances/           # Gestion financière de groupe (Tricount)
│   │   ├── journal/            # Journal d'aventure (souvenirs, photos, notes)
│   │   ├── gamification/       # Badges, achievements & rewind annuel
│   │   ├── notifications/      # Notifications : centre de l'app, push (jeton d'appareil, préférences, navigation au toucher)
│   │   └── profil/             # Profil utilisateur, amis, centres d'intérêt
│   ├── shared/                 # Éléments réutilisables transversaux
│   │   ├── components/         # Kit UI réutilisable (voir src/shared/components/README.md)
│   │   ├── constants/          # Constantes métier partagées
│   │   ├── theme/              # Thèmes, couleurs, polices, tokens (voir src/shared/theme/README.md)
│   │   ├── hooks/              # Hooks personnalisés génériques
│   │   ├── lib/                # Client Supabase singleton (supabase.ts)
│   │   ├── utils/              # Utilitaires et helpers (dates, formatage)
│   │   └── types/              # Types et interfaces du domaine métier & Supabase DB
├── supabase/                   # Migrations et configuration Supabase CLI
│   ├── migrations/             # Migrations DDL SQL versionnées
│   └── functions/              # Edge Functions (send-push : envoi des notifications)
├── CONVENTIONS.md              # Guide des conventions et bonnes pratiques
├── AGENTS.md                   # Directives et règles strictes pour les agents IA
├── package.json
├── tsconfig.json               # Config TypeScript avec alias @/*
├── jest.config.js              # Config Jest
├── .eslintrc.js                # Config ESLint
└── .prettierrc                 # Config Prettier
```

---

## ⚡ Prise en main & Commandes Utiles

### 1. Configuration des variables d'environnement
Copiez le fichier `.env.example` en `.env.local` et renseignez les clés Supabase :
```bash
cp .env.example .env.local
```
Exemple de contenu `.env.local` :
```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 2. Installation des dépendances
```bash
npm install
```

### 3. Lancer l'application en développement (Expo)
```bash
npm start
```
Vous pouvez ensuite appuyer sur :
- `i` pour lancer sur le simulateur **iOS**
- `a` pour lancer sur l'émulateur **Android**
- `w` pour lancer dans le navigateur **Web**

L'app Android contient des modules natifs (carte, notifications) : elle se construit une première fois avec `npm run android` (plateforme Android 37 et `ANDROID_HOME` requis). Le dossier `android/` est versionné : après une montée de version d'Expo, l'aligner sur le modèle livré dans `node_modules/expo/template.tgz` (version de Gradle, `gradle.properties`, `MainApplication.kt`), sinon la construction échoue. La CI ne construit pas l'app Android ; seule la version de Gradle est vérifiée par un test.

### 4. Exécuter les tests unitaires et de composants
```bash
npm test
```
Pour exécuter les tests en mode observation (watch) :
```bash
npm run test:watch
```

### 5. Vérification de la qualité du code (Linting & TypeScript)
```bash
npm run lint         # Vérification ESLint
npm run lint:fix     # Correction automatique ESLint
npm run typecheck    # Vérification des types TypeScript sans émission
npm run format       # Formatage Prettier
```

### 6. Commandes Supabase CLI (Base de données)
```bash
npm run db:types     # Génère les types TypeScript database.types.ts
npm run db:push      # Applique les migrations SQL locales à la base distante
npm run db:migration <nom> # Crée une nouvelle migration SQL
```

#### Supabase en local (Docker)
```bash
npm run db:start     # Démarre la stack locale (migrations + seeds appliqués)
npm run env:local    # Fait pointer l'app vers le local via .env.local (-- --android pour l'émulateur)
npx expo start --clear
npm run db:reset     # Recrée la base locale depuis les migrations + seeds
npm run env:remote   # Revient au projet Supabase distant
npm run db:stop      # Arrête la stack locale
```
Studio local : http://127.0.0.1:54323 · Comptes de test : `alice@crazer.app` / `Password`. Détails dans [docs/SUPABASE.md](docs/SUPABASE.md#-supabase-en-local).

### 7. Assets de l'application (icône, splash, favicon)
Les images référencées par `app.json` (`assets/icon.png`, `adaptive-icon.png`, `splash.png`, `favicon.png`) sont générées par un script Node sans dépendance. Il produit un logo provisoire aux couleurs du thème :
```bash
node scripts/generate-assets.js   # Régénère (et écrase) les PNG de ./assets
```
Pour mettre le logo définitif, remplacer directement ces fichiers en respectant ces contraintes, vérifiées par `scripts/__tests__/assets.test.ts` :
- PNG valides (un PNG corrompu fait échouer la phase *Prebuild* du build EAS iOS) ;
- `icon.png` en **1024×1024 sans canal alpha** (exigence App Store) ;
- `adaptive-icon.png` en 1024×1024, logo dans les 66 % centraux (zone de sécurité Android).

---

## 📜 Guides et Conventions

Avant de contribuer au projet, merci de consulter :
- ⚡ [docs/SUPABASE.md](docs/SUPABASE.md) : Guide Supabase, commandes CLI, migrations SQL et bonnes pratiques.
- 🔔 [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md) : Mise en place des notifications push (Apple, Firebase, Expo, Supabase) et diagnostic.
- 🔒 [docs/PRIVACY.md](docs/PRIVACY.md) : Services tiers et données envoyées (**brouillon, relecture juridique requise**).
- 🧩 [src/shared/components/README.md](src/shared/components/README.md) : Catalogue des composants UI partagés (boutons, champs, listes, modales…).
- 📖 [CONVENTIONS.md](CONVENTIONS.md) : Normes de nommage, architecture, Zustand, tests, accessibilité et commits.
- 🤖 [AGENTS.md](AGENTS.md) : Directives strictes pour les agents IA (TDD bugfix, aucune modification directe sur main, pas de commit/push sans validation humaine).
