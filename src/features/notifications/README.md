# 🔔 Feature Notifications — Documentation Technique

Le module `src/features/notifications` enregistre l'appareil de l'utilisateur pour les notifications push (Expo Push + APNs/FCM), gère ses préférences et ouvre le bon écran au toucher d'une notification. Il contient aussi le **centre de notifications** de l'app, ouvert par la cloche de l'accueil (`/notifications`).

> Mise en place des comptes, clés et secrets (Apple, Firebase, Expo, Supabase) : [docs/NOTIFICATIONS.md](../../../docs/NOTIFICATIONS.md).

Événements envoyés (déclenchés côté base, voir les migrations `notifications_push`, `remind_outing_guest` et `notification_center`) :

| Type | Quand | Destinataire | Catégorie |
| :--- | :--- | :--- | :--- |
| `friend_request` | une demande d'ami est créée | la personne invitée | Amis |
| `friend_accepted` | la demande est acceptée | l'expéditeur | Amis |
| `outing_invite` | on est invité à une sortie (ou réinvité) | l'invité (pas l'organisateur) | Invitations aux sorties |
| `outing_reminder` | quelqu'un relance un invité sans réponse | l'invité | Invitations aux sorties |
| `outing_answer` | un invité répond ou change d'avis | l'organisateur et la personne qui l'a invité | Changements dans les sorties |
| `outing_date` | le jour est choisi, changé ou retiré | ceux qui viennent, sauf l'auteur | Changements dans les sorties |
| `outing_change` | heures (étape modifiée, décalée ou rendez-vous reporté), lieu gardé ou remis au vote, étape ajoutée, retirée, annulée ou remise, sortie annulée ou relancée par son statut | ceux qui viennent, sauf l'auteur | Changements dans les sorties |
| `outing_deleted` | la sortie est supprimée | ceux qui venaient, sauf l'auteur | Changements dans les sorties |

Les changements répétés d'une même personne sur un même sujet (les heures, une étape…) sont regroupés pendant une heure : une seule notification, mise à jour, sans nouvelle alerte sur le téléphone.

---

## 📂 Organisation des Fichiers

```
src/features/notifications/
├── components/
│   ├── NotificationCenter.tsx           # Écran de la cloche : « Nouvelles » puis « Plus tôt »
│   ├── NotificationRow.tsx, NotificationFace.tsx # Une ligne : visage, phrase, nouvelle heure, ancienneté
│   ├── NotificationSettingsView.tsx     # Section « Notifications » du profil (présentation pure)
│   └── NotificationSettingsSection.tsx  # Même section branchée sur le store et l'utilisateur
├── hooks/
│   ├── useNotificationFeed.ts           # À la racine : chargement, direct (realtime), retour dans l'app
│   ├── useNotificationCenter.ts         # Contenu de l'écran ; marque comme lu ce qui est affiché
│   ├── usePushRegistration.ts           # Lie l'appareil à l'utilisateur connecté + charge les préférences
│   └── useNotificationNavigation.ts     # Ouvre `data.route` au toucher d'une notification
├── services/
│   ├── notificationCenterService.ts     # Supabase : historique, RPC mark_notifications_read, realtime
│   ├── pushDeviceService.ts             # expo-notifications / expo-device : permission, jeton, canal Android
│   ├── notificationsService.ts          # Supabase : RPC register_push_token, jetons, préférences
│   └── localFlags.ts                    # Choix propres à l'appareil (AsyncStorage)
├── store/
│   ├── useNotificationCenterStore.ts    # Historique et `useUnreadCount` (compteur de la cloche)
│   └── useNotificationsStore.ts         # État Zustand (permission, jeton, préférences)
├── types/index.ts, notificationCenter.ts
├── utils/
│   ├── notificationRoute.ts             # Validation des routes reçues (chemins internes uniquement)
│   └── notificationUtils.ts             # Icônes, ancienneté, sections
├── constants.ts
└── __tests__/
```

Côté serveur : `supabase/migrations/20261216201728_notifications_push.sql`, `supabase/functions/send-push/` (Edge Function) et `supabase/tests/database/notifications_push.test.sql`, puis `supabase/migrations/20261231200000_notification_center.sql` et `notification_center.test.sql`.

---

## 🔄 Cycle de vie

1. **Après connexion** (`app/_layout.tsx` → `usePushRegistration`) : `syncRegistration` lit la permission.
   - Déjà accordée → le jeton est (ré)enregistré en silence.
   - Jamais demandée → la permission système est demandée **une seule fois par installation** (`PERMISSION_PROMPTED_KEY`).
   - Refusée, ou push désactivé sur cet appareil → rien n'est enregistré.
2. **Profil → Notifications** : l'interrupteur « Notifications push » appelle `enablePush` (demande la permission si besoin, puis enregistre) ou `disablePush` (détache l'appareil et mémorise le choix pour ne pas le réactiver au prochain lancement). Si l'iPhone a déjà refusé, un bouton ouvre les réglages du téléphone.
3. **Préférences par catégorie** (`friends`, `outingInvites`, `outingUpdates`) : enregistrées dans `notification_preferences`, appliquées **côté base** (aucune notification n'est créée pour une catégorie désactivée). Mise à jour optimiste avec retour arrière en cas d'erreur.
4. **Déconnexion** : un handler `registerBeforeLogout` détache le jeton de l'appareil **avant** `signOut` (la RLS ne l'autorise que connecté). Un compte qui se connecte ensuite sur le même téléphone reprend le jeton via `register_push_token`.
5. **Toucher d'une notification** : `useNotificationNavigation` lit `data.route` (validé par `getNotificationRoute`) et navigue, que l'app soit ouverte, en arrière-plan ou lancée par la notification. Tant que l'utilisateur n'est pas connecté, le toucher est conservé.

### Centre de notifications

- La cloche compte les notifications **non lues** et se balance quand ce nombre change (mouvement réduit respecté).
- Ouvrir l'écran marque comme lu ce qui est affiché, mais les lignes restent sous « Nouvelles » jusqu'à ce qu'on quitte l'écran.
- Une demande d'ami encore en attente s'accepte depuis sa ligne ; les autres lignes ouvrent leur écran (`data.route`).
- La nouvelle heure ou le nouveau jour (`data.at`) est mis en forme sur l'appareil, dans son fuseau horaire.
- Les 50 dernières notifications sont affichées. Une catégorie désactivée n'y apparaît pas non plus : rien n'est créé.

Quand l'appareil ne peut pas recevoir de push (simulateur, web, Expo Go, échec Expo), `unavailableReason` l'explique dans le profil au lieu d'échouer silencieusement.

---

## ➕ Ajouter un type de notification

1. Ajouter la valeur au `CHECK` de `notifications.type` et à la catégorie correspondante dans `enqueue_notification` (nouvelle migration).
2. Créer le trigger qui appelle `public.enqueue_notification(user, type, titre, corps, jsonb_build_object('route', '/…'), auteur, sortie)`, ou `public.notify_outing_attendees(…)` pour prévenir tous ceux qui viennent à une sortie. Ajouter le type à `NOTIFICATION_TYPES` et son icône dans `notificationUtils.ts`.
3. Si c'est une nouvelle catégorie : colonne dans `notification_preferences`, champ dans `NotificationPreferences`, interrupteur dans `NotificationSettingsView`.
4. Étendre `supabase/tests/database/notifications_push.test.sql` ou `notification_center.test.sql`, puis `npm run db:types`.

---

## 🧪 Tests

`npm test -- notifications` : service Supabase, service d'appareil (permission, jeton, canal Android), store (synchronisation, activation, désactivation, préférences, déconnexion), composant, hooks, validation des routes.
Helpers de l'Edge Function : `supabase/functions/send-push/push.test.ts`.
Base de données : `npm run db:test`.
