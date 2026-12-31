# 🔔 Notifications push — mise en place

Guide pas à pas pour brancher les notifications push de Crazer sur **Apple (APNs)**, **Google (FCM)**, **Expo** et **Supabase**. Le code est déjà en place ; ce document liste uniquement ce qu'il reste à faire de ton côté (comptes, clés, secrets, builds).

Documentation du code : [`src/features/notifications/README.md`](../src/features/notifications/README.md).

---

## 1. Comment ça marche

```
 action de l'utilisateur            Postgres                         Edge Function               Expo           téléphone
 ───────────────────────   ─────────────────────────   ─────────────────────────────────   ──────────────   ───────────
 demande d'ami / invitation → trigger → INSERT dans      pg_net.http_post (secrets Vault) →  send-push →     API Expo Push → APNs (iPhone)
                              `notifications`                                                lit les jetons                  FCM  (Android)
```

1. Au lancement (après connexion), l'app demande la permission, récupère un **jeton Expo** (`ExponentPushToken[…]`) et l'enregistre dans `push_tokens` via la RPC `register_push_token`.
2. Quand quelqu'un t'envoie une demande d'ami, l'accepte, ou t'invite à une sortie, un **trigger SQL** crée une ligne dans `notifications` (sauf si tu as désactivé la catégorie dans *Profil → Notifications*).
3. Un second trigger appelle l'**Edge Function `send-push`** avec `pg_net`.
4. La fonction envoie le message à l'**API Expo Push**, qui le transmet à **APNs** (iOS) ou **FCM** (Android).
5. Au toucher de la notification, l'app ouvre l'écran indiqué dans `data.route` (ex. `/outing/<id>`).

Événements couverts : `friend_request`, `friend_accepted`, `outing_invite`, `outing_reminder`, `outing_answer`, `outing_date`, `outing_change`, `outing_deleted` (détail et destinataires : [README de la feature](../src/features/notifications/README.md)).

`outing_reminder` : quelqu'un qui vient relance un invité sans réponse (RPC `remind_outing_guest`), une fois par 24 h au plus. Il suit la préférence des invitations.

### Ce qui ne marche pas partout

| Environnement | Push distant |
| :--- | :--- |
| Téléphone réel, **development build** ou build EAS | ✅ |
| **Expo Go** | ❌ (non supporté depuis SDK 53) |
| Simulateur iOS / émulateur Android sans Google Play | ❌ (pas de jeton ; l'écran Profil l'explique) |
| Web | ❌ |

---

## 2. Ce que tu dois fournir (checklist)

- [ ] **Apple** : une clé APNs (`.p8`) — générée automatiquement par EAS, ou à la main.
- [ ] **Google/Firebase** : un projet Firebase avec l'app Android `com.crazer.app`, le fichier `google-services.json` et une clé de compte de service (FCM V1).
- [ ] **Expo** : être connecté à EAS (le `projectId` est déjà dans `app.json`).
- [ ] **Supabase** : un secret partagé, la fonction déployée, deux secrets Vault, la migration poussée.

> Le compte **Google Play** sert à *publier* l'app, pas à envoyer les push : les notifications Android passent par **Firebase Cloud Messaging**, qui est gratuit et se configure dans la console Firebase.

---

## 3. iOS (compte Apple Developer)

### 3.1 Clé APNs — méthode recommandée (automatique via EAS)

```bash
npm install -g eas-cli   # si besoin
eas login
eas credentials --platform ios
```

1. Choisis le profil de build (`development`, `preview` ou `production`).
2. Connecte-toi avec ton identifiant Apple quand EAS le demande.
3. Va dans **Push Notifications: Manage your Apple Push Notifications Auth Key** et choisis **Set up a new key** (EAS crée la clé chez Apple et la stocke).

> Les libellés exacts des menus peuvent varier selon la version d'EAS CLI.

Une seule clé APNs sert pour **sandbox et production** et pour toutes tes apps : tu n'as pas à en créer une par profil.

### 3.2 Clé APNs — méthode manuelle

1. [developer.apple.com](https://developer.apple.com/account) → **Certificates, Identifiers & Profiles** → **Keys** → **+**.
2. Nomme la clé, coche **Apple Push Notifications service (APNs)**, valide, puis **télécharge le `.p8`** (téléchargeable **une seule fois**).
3. Note le **Key ID** (affiché sur la clé) et ton **Team ID** (en haut à droite du compte).
4. `eas credentials --platform ios` → **Push Notifications** → fournis le `.p8`, le Key ID et le Team ID.

### 3.3 Capacité « Push Notifications » de l'App ID

Le plugin `expo-notifications` (déclaré dans `app.json`) ajoute l'entitlement `aps-environment`. Au premier `eas build`, EAS active la capacité **Push Notifications** sur l'identifiant `com.crazer.app` et régénère le profil de provisioning. Si tu l'as déjà fait à la main, il n'y a rien à faire.

### 3.4 Installer sur un iPhone

Les builds `internal` (profils `development` et `preview`) ne s'installent que sur des appareils enregistrés :

```bash
eas device:create          # suis le lien / QR code depuis l'iPhone
eas build --platform ios --profile development
```

Pour l'App Store / TestFlight : `eas build --platform ios --profile production` puis `eas submit` (déjà configuré avec `ascAppId`).

---

## 4. Android (Firebase + Google Play)

L'app Android étant versionnée dans `android/`, EAS la traite comme un projet natif : **les plugins d'`app.json` ne s'appliquent pas à Android**. Le branchement de Firebase a donc été fait directement dans les fichiers Gradle (voir `android/build.gradle` et `android/app/build.gradle`). Il reste à fournir les fichiers Firebase.

### 4.1 Créer le projet Firebase

1. [console.firebase.google.com](https://console.firebase.google.com) → **Ajouter un projet** (Google Analytics n'est pas nécessaire).
2. Dans le projet : **Ajouter une application → Android**.
3. **Nom du package Android** : `com.crazer.app` (exactement). Le surnom est libre ; le certificat SHA-1 n'est pas requis pour les notifications.
4. **Télécharge `google-services.json`**.

### 4.2 Placer `google-services.json`

Copie le fichier ici et **commite-le** (c'est une configuration client, pas un secret ; EAS ne l'envoie que s'il est dans git) :

```
android/app/google-services.json
```

Tant que ce fichier est absent, l'app compile normalement mais ne peut pas recevoir de notifications Android (le plugin Gradle `google-services` n'est appliqué que si le fichier existe).

### 4.3 Clé de compte de service FCM V1 (pour qu'Expo envoie les push)

1. Firebase → ⚙️ **Paramètres du projet** → onglet **Comptes de service**.
2. **Générer une nouvelle clé privée** → un fichier `.json` est téléchargé. **Ne le commite jamais** (c'est un secret).
3. Envoie-le à Expo :

```bash
eas credentials --platform android
```

   Choisis le profil de build, puis **Google Service Account → Manage your Google Service Account Key for Push Notifications (FCM V1)** → **Upload a new service account key**.
   Tu peux aussi le faire dans le tableau de bord expo.dev → ton projet → **Credentials** → Android.

> ⚠️ Ne confonds pas avec la clé de compte de service **Google Play** (utilisée par `eas submit` pour publier sur le Play Store). Ce sont deux clés différentes.

### 4.4 Construire et installer

```bash
eas build --platform android --profile development   # APK installable directement
```

Sur Android 13+, la permission de notification est demandée au premier lancement (l'app la déclare via `expo-notifications`).

---

## 5. Expo (optionnel : sécurité renforcée)

Par défaut, n'importe qui connaissant un jeton Expo peut lui envoyer un push. Pour exiger un jeton d'accès :

1. expo.dev → **Account settings → Access tokens** → crée un jeton.
2. expo.dev → ton projet → **Notifications** → active **Enhanced Security for Push Notifications**.
3. Ajoute le jeton aux secrets de la fonction (voir 6.2) : `EXPO_ACCESS_TOKEN`.

---

## 6. Supabase (projet distant `pqczmkchxhfufaufljxr`)

> Rappel du projet : la base distante n'est modifiée qu'avec ton accord explicite. Tout ce qui suit se fait **après** avoir testé en local.

### 6.1 Se connecter et lier le projet

```bash
npx supabase login
npx supabase link --project-ref pqczmkchxhfufaufljxr
```

### 6.2 Secrets de la fonction

Génère un secret partagé (garde-le, il sert aussi à l'étape 6.4) :

```bash
openssl rand -hex 32
```

```bash
npx supabase secrets set PUSH_WEBHOOK_SECRET=<le-secret-généré>
# optionnel, seulement si tu as activé la sécurité renforcée d'Expo (étape 5) :
npx supabase secrets set EXPO_ACCESS_TOKEN=<jeton-expo>
```

`SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont injectés automatiquement.

### 6.3 Déployer la fonction

```bash
npx supabase functions deploy send-push
```

La fonction est appelée par la base (pas par un utilisateur connecté) : `verify_jwt = false` est déjà réglé dans `supabase/config.toml` ; c'est le secret `x-webhook-secret` qui la protège.

### 6.4 Pousser la migration

```bash
npm run db:push
```

Cela crée `push_tokens`, `notification_preferences`, `notifications`, les triggers et la RPC `register_push_token` (migration `20261216201728_notifications_push`). Pense à régénérer les types si le schéma change : `npm run db:types`.

### 6.5 Secrets Vault (dans le *SQL Editor* du tableau de bord)

La base a besoin de l'URL de la fonction et du même secret. Remplace les deux valeurs :

```sql
select vault.create_secret(
  'https://pqczmkchxhfufaufljxr.supabase.co/functions/v1/send-push',
  'push_function_url'
);
select vault.create_secret('<le-secret-généré>', 'push_webhook_secret');
```

Sans ces deux secrets, les notifications sont **créées mais jamais envoyées** (c'est voulu en local et dans les tests). Pour changer un secret plus tard : `select vault.update_secret(id, 'nouvelle-valeur')` (l'`id` est dans `vault.secrets`).

> L'extension `pg_net` est activée par la migration. Si elle échoue, active-la dans **Database → Extensions**.

---

## 7. Tester

1. Construis l'app (étapes 3.4 / 4.4) et installe-la sur **deux téléphones**, ou sur un téléphone et un compte de test.
2. Connecte-toi : accepte la permission. Dans **Profil → Notifications**, « Notifications push » doit être activé.
3. Depuis l'autre compte : envoie une demande d'ami ou invite à une sortie. Le premier téléphone reçoit la notification ; un toucher ouvre l'écran concerné.

### Test direct depuis le SQL Editor

```sql
insert into public.notifications (user_id, type, title, body, data)
values ('<uuid-de-ton-compte>', 'outing_invite', 'Test', 'Ça marche !', '{"route": "/(tabs)"}');
```

### Test direct avec l'outil Expo

Récupère ton jeton (`select token from public.push_tokens;`) et colle-le dans [expo.dev/notifications](https://expo.dev/notifications) : cela vérifie APNs/FCM indépendamment de Supabase.

### Diagnostiquer

| Symptôme | Où regarder |
| :--- | :--- |
| Aucune ligne dans `notifications` | La catégorie est désactivée dans les préférences, ou le trigger n'a pas été appliqué. |
| Ligne créée mais `sent_at` vide | `select status_code, content, error_msg from net._http_response order by created desc limit 10;` — 401 : secrets Vault ≠ `PUSH_WEBHOOK_SECRET` ; 404 : fonction non déployée ; pas de ligne : secrets Vault absents. |
| `delivered: 0` dans la réponse | L'utilisateur n'a aucun appareil enregistré, ou Expo rejette le jeton (`DeviceNotRegistered` : il est alors supprimé automatiquement). |
| Rien sur iPhone | Clé APNs absente (3.1), appareil non enregistré (3.4), ou build installé sans l'entitlement push. |
| Rien sur Android | `google-services.json` absent (4.2) ou clé FCM V1 non envoyée à Expo (4.3). |
| Logs de la fonction | Tableau de bord → **Edge Functions → send-push → Logs**. |
| `Profil` indique « simulateur » | Normal : il faut un vrai téléphone. |

---

## 8. Tester en local (sans Apple ni Google)

La chaîne base → fonction → API Expo se teste sans identifiants :

```bash
npm run db:start
echo "PUSH_WEBHOOK_SECRET=local-secret" > /tmp/push.env   # hors du dépôt
npx supabase functions serve send-push --no-verify-jwt --env-file /tmp/push.env
```

Puis, dans Studio (`http://127.0.0.1:54323`, SQL Editor), crée les secrets Vault pointant vers la fonction locale :

```sql
select vault.create_secret('http://host.docker.internal:54321/functions/v1/send-push', 'push_function_url');
select vault.create_secret('local-secret', 'push_webhook_secret');
```

Insère un faux jeton (`ExponentPushToken[abc123]`) pour un compte de test, puis crée une demande d'ami : `net._http_response` montre la réponse de la fonction. Un faux jeton est rejeté par Expo et supprimé (`removedTokens: 1`) — preuve que toute la chaîne fonctionne. Supprime ensuite les secrets Vault locaux.

Les tests automatisés : `npm test` (Jest : app, helpers de la fonction) et `npm run db:test` (pgTAP : schéma, RLS, triggers, `supabase/tests/database/notifications_push.test.sql`).

---

## 9. Sécurité et confidentialité

- `push_tokens` : lecture et suppression de **ses propres** jetons uniquement ; l'écriture passe par `register_push_token`, qui déplace un jeton vers le compte connecté (un téléphone partagé ne reçoit plus les notifications de l'ancien compte).
- À la déconnexion, l'app détache d'abord le jeton de l'appareil, puis ferme la session.
- `notifications` : un utilisateur ne voit que les siennes ; aucun client ne peut en créer.
- La fonction n'accepte que les appels portant le secret partagé (comparaison en temps constant) et un `notification_id` au format UUID.
- Les routes de navigation reçues dans une notification sont limitées aux chemins internes (`/…`) : jamais d'URL externe.
