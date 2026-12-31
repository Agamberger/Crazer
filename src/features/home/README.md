# 🏠 Feature `home` — Page d'accueil

Premier onglet de l'app (`app/(tabs)/index.tsx`, route `/`). Elle donne un point d'entrée rapide vers le reste de l'app.

## Contenu de l'écran

| Bloc                 | Composant                               | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| :------------------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| En-tête              | `HomeHeader`                            | La date (« Jeudi 22 octobre »), « Salut {prénom} » et la cloche avec le nombre de notifications non lues (appui : écran **Notifications**).                                                                                                                                                                                                                                                                                                                                                                                                            |
| Sortie mise en avant | `HeroOutingCard` + `AvatarStack`        | Grande carte dont la couleur dépend de l'état et suit le thème actif : **en cours** = `secondary`, **prochaine** = `primary`, **passée** = `surfaceLight` + bordure (`utils/heroOutingTone.ts`). **EN COURS** (sortie `ongoing` ou étape en cours) : « Étape 2 sur 4 », « Maintenant · Bowling · jusqu'à 21h30 » ; sinon **PROCHAINE** : « Dans 3 jours » et la date (ou **PASSÉE** « Il y a 3 jours » pour une sortie active dont la date est dépassée). Participants en pile d'avatars (« +3 »). Sans sortie : état vide + « Organiser une sortie ». |
| Invitations          | `PendingInvitationsSection` (`outings`) | Les invitations sans réponse, avec les mêmes tickets que l'onglet Sorties : un seul prend toute la largeur, plusieurs défilent côte à côte. Sous la sortie mise en avant, ou avant « Aucune sortie prévue » quand il n'y en a pas. Rien n'est affiché sans invitation. Toucher un ticket ouvre la sortie, où l'on répond. À jour en direct (`useReceivedInvitations`).                                                                                                                                                                                 |
| Sorties prévues      | `HomeAgendaSection`                     | Prochaines sorties, la plus proche d'abord (5 max, sans celle mise en avant ni les invitations) : tuile de date, titre, sous-titre, statut. « Tout voir » ouvre l'onglet **Sorties**.                                                                                                                                                                                                                                                                                                                                                                  |
| Création             | bouton « + Organiser une sortie »       | Ouvre `/outing/create` (les onglets n'ont pas de bouton « + »).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Stats                | `HomeStatsRow` + `StatCard`             | Deux cartes valeur / total avec barre : sorties du mois déjà faites, et sorties actives sans date à planifier. Masquées sans sortie.                                                                                                                                                                                                                                                                                                                                                                                                                   |

Les sorties où l'utilisateur est seulement invité ou qu'il a refusées sont exclues (`useVisibleOutings`) : elles n'apparaissent que dans les tickets d'invitation.

Hors maquette volontairement : les cartes « Budget » et « Quête de pas » n'ont pas de données en base, elles sont remplacées par des stats calculées sur les sorties.

## Logique

- `utils/homeUtils.ts` : `getNextOuting` (sortie active la plus proche à venir, sinon `ongoing`, sinon la plus récente passée), `isStillToCome` (à venir, ou commencée depuis moins de 3 h : une sortie faite pour « Maintenant » reste en avant), `getUpcomingOutings`, `formatUpcomingDate`.
- `utils/homeDashboardUtils.ts` : `getFeaturedOuting` (la sortie `ongoing` d'abord, sinon `getNextOuting`), `getOutingProgress` (étape en cours ou suivante, rang, heure de fin ; une étape sans durée compte 1 h ; les étapes annulées sont ignorées), `getMonthStat`, `getUnplannedStat`, `getHomeAgenda`, et les formats `formatLongDate`, `formatClock` (« 21h30 »), `formatRelativeDay`, `getDateTile`.
- `hooks/useOutingSteps.ts` : étapes de la sortie mise en avant (état local, indépendant du store `outings`).

## Navigation

An outing card opens the outing hub: `router.push({ pathname: '/outing/[id]', params: { id } })` (see `src/features/outings/README.md`). « Voir tout » opens the Sorties tab list (`/(tabs)/sorties`).

## Tests

- `__tests__/homeUtils.test.ts`, `__tests__/homeDashboardUtils.test.ts` : logique pure (sortie mise en avant, progression, stats, liste, formats).
- `__tests__/HomeComponents.test.tsx` : en-tête, pile d'avatars, carte principale (en cours / prochaine / sans date), cartes de stats.
- `__tests__/HomeAgendaSection.test.tsx` : liste « Sorties prévues ».
- `app/(tabs)/__tests__/home.test.tsx` : rendu de l'écran, navigation, état vide, invitations (place, direct), participants, sorties masquées, cloche et stats.

## Sorties sans date

`outings.start_date` peut être `null`. `getNextOuting` ne met en avant une sortie sans date que s'il n'existe aucune sortie datée active ; `getUpcomingOutings` les liste après les sorties datées à venir ; `formatUpcomingDate(null)` renvoie « Date à définir ».
