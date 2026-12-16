# 🔔 Feature Notifications push — Documentation Technique

Le module `src/features/notifications` enregistre l'appareil de l'utilisateur pour les notifications push (Expo Push + APNs/FCM), gère ses préférences et ouvre le bon écran au toucher d'une notification.

> Mise en place des comptes, clés et secrets (Apple, Firebase, Expo, Supabase) : [docs/NOTIFICATIONS.md](../../../docs/NOTIFICATIONS.md).

Événements envoyés (déclenchés côté base, voir la migration `notifications_push`) :

| Type              | Quand                       | Destinataire                  | Catégorie               |
| :---------------- | :-------------------------- | :---------------------------- | :---------------------- |
| `friend_request`  | une demande d'ami est créée | la personne invitée           | Amis                    |
| `friend_accepted` | la demande est acceptée     | l'expéditeur                  | Amis                    |
| `outing_invite`   | on est invité à une sortie  | l'invité (pas l'organisateur) | Invitations aux sorties |

---

## 📂 Organisation des Fichiers

```
src/features/notifications/
├── components/
│   ├── NotificationSettingsView.tsx     # Section « Notifications » du profil (présentation pure)
│   └── NotificationSettingsSection.tsx  # Même section branchée sur le store et l'utilisateur
├── hooks/
│   ├── usePushRegistration.ts           # Lie l'appareil à l'utilisateur connecté + charge les préférences
│   └── useNotificationNavigation.ts     # Ouvre `data.route` au toucher d'une notification
├── services/
│   ├── pushDeviceService.ts             # expo-notifications / expo-device : permission, jeton, canal Android
│   ├── notificationsService.ts          # Supabase : RPC register_push_token, jetons, préférences
│   └── localFlags.ts                    # Choix propres à l'appareil (AsyncStorage)
├── store/
│   └── useNotificationsStore.ts         # État Zustand (permission, jeton, préférences)
├── types/index.ts
├── utils/notificationRoute.ts           # Validation des routes reçues (chemins internes uniquement)
├── constants.ts
└── __tests__/
```

Côté serveur : `supabase/migrations/20261216201728_notifications_push.sql`, `supabase/functions/send-push/` (Edge Function) et `supabase/tests/database/notifications_push.test.sql`.

---

## 🔄 Cycle de vie

1. **Après connexion** (`app/_layout.tsx` → `usePushRegistration`) : `syncRegistration` lit la permission.
   - Déjà accordée → le jeton est (ré)enregistré en silence.
   - Jamais demandée → la permission système est demandée **une seule fois par installation** (`PERMISSION_PROMPTED_KEY`).
   - Refusée, ou push désactivé sur cet appareil → rien n'est enregistré.
2. **Profil → Notifications** : l'interrupteur « Notifications push » appelle `enablePush` (demande la permission si besoin, puis enregistre) ou `disablePush` (détache l'appareil et mémorise le choix pour ne pas le réactiver au prochain lancement). Si l'iPhone a déjà refusé, un bouton ouvre les réglages du téléphone.
3. **Préférences par catégorie** (`friends`, `outingInvites`) : enregistrées dans `notification_preferences`, appliquées **côté base** (aucune notification n'est créée pour une catégorie désactivée). Mise à jour optimiste avec retour arrière en cas d'erreur.
4. **Déconnexion** : un handler `registerBeforeLogout` détache le jeton de l'appareil **avant** `signOut` (la RLS ne l'autorise que connecté). Un compte qui se connecte ensuite sur le même téléphone reprend le jeton via `register_push_token`.
5. **Toucher d'une notification** : `useNotificationNavigation` lit `data.route` (validé par `getNotificationRoute`) et navigue, que l'app soit ouverte, en arrière-plan ou lancée par la notification. Tant que l'utilisateur n'est pas connecté, le toucher est conservé. **Sur le web**, le hook ne fait rien : `expo-notifications` n'y fournit pas `getLastNotificationResponse` (l'appel lève `UnavailabilityError` et vide toute l'app), il n'est donc jamais appelé (`Platform.OS === 'web'`, constant, ce qui respecte les règles des hooks).

Quand l'appareil ne peut pas recevoir de push (simulateur, web, Expo Go, échec Expo), `unavailableReason` l'explique dans le profil au lieu d'échouer silencieusement.

---

## ➕ Ajouter un type de notification

1. Ajouter la valeur au `CHECK` de `notifications.type` et à la catégorie correspondante dans `enqueue_notification` (nouvelle migration).
2. Créer le trigger qui appelle `public.enqueue_notification(user, type, titre, corps, jsonb_build_object('route', '/…'))`.
3. Si c'est une nouvelle catégorie : colonne dans `notification_preferences`, champ dans `NotificationPreferences`, interrupteur dans `NotificationSettingsView`.
4. Étendre `supabase/tests/database/notifications_push.test.sql`, puis `npm run db:types`.

---

## 🧪 Tests

`npm test -- notifications` : service Supabase, service d'appareil (permission, jeton, canal Android), store (synchronisation, activation, désactivation, préférences, déconnexion), composant, hooks, validation des routes.
Helpers de l'Edge Function : `supabase/functions/send-push/push.test.ts`.
Base de données : `npm run db:test`.
