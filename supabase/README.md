# ⚡ Supabase & Base de Données — Crazer

Ce dossier contient la configuration Supabase locale, le schéma de base de données PostgreSQL (avec l'extension géospatiale PostGIS), les politiques de sécurité (RLS), ainsi que les jeux de données de test (*seeds*).

---

> 🔔 **Notifications push** : tables `push_tokens`, `notification_preferences`, `notifications`, Edge Function `functions/send-push`. Mise en place : [docs/NOTIFICATIONS.md](../docs/NOTIFICATIONS.md).

---

## 🚀 Prise en main rapide

### 1. Démarrer les services Supabase en local
Prérequis : Docker démarré.
```bash
npm run db:start        # = npx supabase start
npm run env:local       # app Expo → base locale (.env.local) ; -- --android pour l'émulateur
```
*Le Studio Supabase sera accessible à l'adresse : [http://127.0.0.1:54323](http://127.0.0.1:54323)*

### 2. Réinitialiser la DB locale & appliquer les Seeds
Pour repartir d'une base propre (exécute l'ensemble des migrations et peuple les données depuis `supabase/seeds/*.sql`) :
```bash
npm run db:reset        # = npx supabase db reset
```

### 3. Régénérer les types TypeScript
Après toute modification de schéma ou création de migration, régénérez les types TypeScript pour l'application :
```bash
npm run db:types:local  # = npx supabase gen types typescript --local > src/shared/types/database.types.ts
```

Guide complet (Android, appareil physique, retour au distant, dépannage) : [docs/SUPABASE.md](../docs/SUPABASE.md#-supabase-en-local).

---

## 👥 Jeux de Données Modulaires (*Seeds*)

Les données de test sont découpées de manière modulaire dans le dossier `supabase/seeds/` et configurées dans `config.toml` via `sql_paths = ["./seeds/*.sql"]` :

- `01_users.sql` : Création des comptes de test (`auth.users`, `auth.identities` et `profiles`).
- `02_friendships.sql` : Relations d'amitié entre utilisateurs.
- `05_place_contributions.sql` : avis (Alice et Bob sur le Burger Gourmet, Charlie sur la Tour Eiffel) et horaires confirmés du Bowling (proposés par Alice, validés par Bob et Charlie). Pas de photo (fichiers Storage nécessaires).
- `03_places.sql` : Lieux et POIs de test (coordonnées PostGIS) et un lieu Google (Tour Eiffel) stocké par son seul place ID, lié à l'activité « Pique-nique au Champ-de-Mars ».
- `06_osm_place_details.sql`: OSM tags of the Brasserie Vieilledent (Toulouse, node 1856738753), stored 40 days ago: the app shows them and refreshes them from Overpass.
- `04_outings.sql` : Sorties, participants et étapes planifiées. Also seeds the scheduling workflow: candidate days and Alice's availability for the rooftop outing (`c2222…`), with a pending invitation for Bob.

### Comptes de Test par Défaut

| Email | Mot de passe | Nom complet | Rôle |
| :--- | :--- | :--- | :--- |
| `alice@crazer.app` | `Password` | Alice Dupont | Organisateur principal |
| `bob@crazer.app` | `Password` | Bob Martin | Ami / Participant |
| `charlie@crazer.app` | `Password` | Charlie Moreau | Demande d'ami en attente |

---

## 🗄️ Structure du Schéma

### Tables principales

1. **`profiles`** : Profils utilisateurs (synchronisés automatiquement via trigger avec `auth.users`).
2. **`friendships`** : Relations d'amitié entre profils (`pending`, `accepted`, `rejected`).
3. **`places`** : Lieux Crazer / OSM (restaurants, bars, activités, nature) stockés avec coordonnées PostGIS `GEOGRAPHY(POINT, 4326)`, et lieux Google réduits à leur **place ID** (`source = 'google'`, `source_id`, `source_id_refreshed_at` ; nom, position et catégorie `NULL`). Écriture des lieux Google : RPC `ensure_google_place(p_google_place_id)`. `search_places` ne renvoie que les lieux Crazer / OSM. Règle complète : `docs/SUPABASE.md` › « Lieux Google ». Une **adresse privée** (`is_public = false`, migration `private_places`) n'est jamais renvoyée par `search_places` : seuls la lisent son propriétaire et les membres (hors refus) d'une sortie où elle est proposée et où il vient lui-même, ou peut-être (`is_place_shared_with_me`). Seul son propriétaire la fait entrer dans une sortie ; le groupe peut ensuite en faire une étape, la mettre au vote et la garder (triggers `*_check_private_place`, migration `outing_safeguards`). Elle est supprimée avec le compte de son propriétaire.
4. **`outings`** : Sorties organisées entre amis (`draft`, `planned`, `ongoing`, `done`, `cancelled`).
5. **`outing_participants`** : Participants invités/inscrits aux sorties (`invited`, `accepted`, `declined`, `maybe`).
6. **`planned_outings`** : Étapes planifiées au sein d'une sortie, liées à des lieux et triées par heure.
7. **`outing_days`**: candidate days of an outing (unique per outing), proposed by the organizer, or by a vote on the calendar (`from_vote`: withdrawn with its last vote).
8. **`outing_availabilities`**: time slots (`start_time` < `end_time`) of each member per candidate day, several when they are separate (« matin et soir »); those of a member never overlap (`outing_availabilities_no_overlap`, `btree_gist`); a composite FK guarantees the day is one of the outing's `outing_days`.
9. **`outing_answers`**: guided answers (step 4), one row per member and outing (`UNIQUE (outing_id, user_id)`) with typed columns; which columns are used depends on `outings.outing_type`.
10. **`outing_activities`** / **`outing_activity_votes`**: activity proposals and their votes (step 5, see below).
11. **`planned_outings.activity_id`**: links a step to the retained activity it comes from (step 6, planning of the day, see below).

### Google place ID of a place (`place_google_links`)

- **`place_google_links`**: link of an OSM element (`source = 'osm'`, `source_ref = 'node/1856738753'`) or of a Crazer place (`source = 'crazer'`, UUID) to its **Google place ID** (the only Google value Google lets us store), with `status` (`matched` / `no_match`) and `checked_at`. A place Google does not know is `no_match`, looked up again after 30 days; an ID older than 12 months is checked again.
- Read: any signed-in user. Write: only `link_google_place(p_source, p_source_ref, p_google_place_id)` (SECURITY DEFINER; a NULL ID stores `no_match`; a row checked less than an hour ago is kept). Tests: `tests/database/place_google_links.test.sql`.

### OpenStreetMap details (`osm_place_details`)

- **`osm_place_details`**: shared cache of the useful OSM tags of map places (`osm_type` + `osm_id` primary key, `tags` JSONB, `city` from Overpass `is_in`, `fetched_at`). The app reads it first and calls Overpass only when a row is missing or older than 30 days.
- Read: any signed-in user. Write: only `upsert_osm_place_details(p_osm_type, p_osm_id, p_tags, p_city)` (SECURITY DEFINER): allowed keys only (`osm_place_detail_tag_keys()`), text values of 1–255 characters, a row stored less than an hour ago is kept.
- ODbL data, kept apart from Crazer's own tables (no foreign key): see `docs/SUPABASE.md` › « Données OpenStreetMap ». Tests: `tests/database/osm_place_details.test.sql`.

### Place contributions (roadmap phase 2, `place_contributions`)

- **`place_photos`** / **`place_photo_reports`**: photos added by users, files in the private bucket `place-photos` (`<place_id>/<photo_id>.jpg` + `_thumb.jpg`), registered by `add_place_photo` (10 / user / day, counted in the append-only `place_photo_upload_log` so deletions do not give uploads back; 20 visible / place), hidden at the 3rd report (`report_place_photo`, visible places only), deleted by their uploader (`delete_place_photo`).
- **`place_hours_proposals`** / **`place_hours_votes`**: weekly opening hours (`periods` JSONB checked by `is_valid_opening_periods`), `propose_place_hours`, `vote_place_hours` → `pending` / `confirmed` / `rejected`.
- **`place_reviews`**: one review per user and place (1–5, comment ≤ 500).
- **`get_place_contribution_summaries(place_ids)`**: photo count, review count, average rating, confirmed hours (completeness score).
- Tests: `tests/database/place_contributions.test.sql`.

### Outing type and guided questions (step 4)

- **`outings.outing_type`** (`outing_type` enum: `precise`, `one_day`, `holidays`): nullable, `NULL` until the organizer picks it (the organizer can reset it to `NULL` to choose again). Only the organizer can update `outings`, so no dedicated RPC.
- **`outing_answers`** columns: `precise` → `activity_type` (`outing_activity_type` enum), `place_wish` (free text, ≤ 200), `preferred_time`, `eat_before`; `one_day` → `day_preferences` (text array); `holidays` → `period_start` / `period_end` (end ≥ start), `budget` (`outing_budget` enum), `wishes` (text array). Answers of an unused type are kept when the type changes.
- RLS: members read every answer of the outing; each member inserts / updates / deletes only their own row, and a member who declined the outing can no longer write. `day_preferences` and `wishes` are restricted to the known values by CHECK constraints. `outing_id` and `user_id` are not updatable (hence the app does update-then-insert instead of `upsert`). `outing_answers` is not in the realtime publication (the app loads the group's answers on screen open).
- Seeds: the rooftop outing (`c2222…`) is `precise` and Alice has answered; Bob has not. Tests: `supabase/tests/database/outing_type_questions.test.sql`.

### Activity pool and votes (step 5, `activity_pool`)

- **`outing_activities`**: the outing's **pool** of proposed activities: `title` (1–120), `note` (≤ 300), `proposed_by`, `place_id` (optional FK to `places`, `ON DELETE SET NULL`: Crazer places and places imported from Google Maps). Since `activity_pool` the app ignores `day` and `chosen`: an activity is « in the programme » when a non-cancelled `planned_outings` step links it (`activity_id`). **Transition**: `day`, `chosen`, their indexes / FK and the choose / draw / reopen RPCs are kept, unused, so that already-installed app versions keep working; a later migration drops them once those versions are no longer supported.
- **`outing_activity_votes`**: one vote (`activity_vote` enum: `accepted` / `maybe`) per member and activity (`UNIQUE (activity_id, user_id)`; no row = no vote). `outing_id` is denormalized and enforced by the composite FK `(activity_id, outing_id)` → `outing_activities (id, outing_id)` so RLS and realtime filters need no join.
- Helper `is_outing_attendee(outing_id)` (SECURITY DEFINER): organizer, or participant `accepted` / `maybe` (an invited or declined member cannot propose nor vote).
- RLS: members read; attendees insert (`proposed_by` / `user_id` = caller); the author or the organizer updates (**only** `title`, `note`) and deletes activities; members insert / update (`vote` only) / delete their own votes. The choose / draw / reopen RPCs of step 5 are only kept for already-installed app versions (see the transition above).
- Realtime: both tables are in the `supabase_realtime` publication with `REPLICA IDENTITY FULL` (so DELETE events carry `outing_id` and match the filter).
- Seeds: two proposals in the rooftop outing's pool (`f1111…`, `f2222…`), Alice voted « Partant » on the first. Tests: `supabase/tests/database/activity_votes.test.sql`.

### Options of a step (`outing_step_choices`, `outing_step_several_votes`)

- A step can be a question with several options. `planned_outings.choice_status`: `NULL` (no question), `open`, `decided` (`decided_option_id`; `title` and `place_id` become those of the option, so every screen shows where the group goes, and `question_title` keeps the step's own name until it is reopened) or `split` (one group per chosen option). These columns are not writable by the clients.
- **`outing_step_options`**: `title` (1–120), optional `place_id`, `proposed_by` (`NULL` once the account is deleted). **`outing_step_votes`**: the options each member wants, several per step (`PRIMARY KEY (option_id, user_id)`); once the group is split, `is_group` marks the one they go to (one per member and step). Members read them (RLS); every write goes through the RPCs:
  - `propose_step_option(p_step_id, p_title, p_place_id)`: attendees; adds and chooses the option (the same title at the same place is only chosen; two places of the same name are two options). Reopening a step that has its place is limited to its author and those who can edit the outing, and its place becomes the first option.
  - `choose_step_option(p_option_id, p_chosen)`: attendees, while the step is not decided; it adds to the other choices of the member, and once split it changes their group.
  - All of them refuse a step that is over: finished, cancelled or skipped (`lock_outing_step`).
  - `decide_outing_step(p_step_id, p_option_id)`: those who can edit the outing; `NULL` splits the group: each member goes to the most wanted of their choices (the first proposed when level), which must make two groups at least. `reopen_outing_step(p_step_id)`: back to the question, with all the choices.
- `outing_map_places(p_outing_id)` (`SECURITY INVOKER`): places of the steps, options and wishes with their coordinates (cancelled and skipped steps left out). `is_public` is false for a private address: the app never looks it up outside Crazer. `is_mine` is true for the places of the caller: « On remet ça ? » leaves the private addresses of the others behind.
- Realtime: both tables and `outings` (date and name shown live on the outing page).

### Outing in progress (`outing_live`)

- `outings.status`: `ongoing` once started, `done` once finished. `planned_outings.started_at` / `finished_at`: done (both), in progress (started only, one per outing), to come. Not writable by the clients.
- **`outing_presences`**: `on_the_way`, `here` or `left`, one row per attendee (`PRIMARY KEY (outing_id, user_id)`), read by the members (RLS), live through realtime. Declared by hand: no position is stored.
- RPCs, for the attendees: `start_outing`, `start_outing_step` (finishes the step in progress), `delay_outing_step(p_step_id, p_minutes)` (a step still to come, for those who can edit the outing), `set_outing_presence(p_outing_id, p_status, p_step_id)` (refused when `p_step_id` is no longer in progress). For the organizer, or any attendee once the organizer has `left` or the outing is long past: `finish_outing`, and `resume_outing` until then only.
- **`lasts_until`** (computed field of `outings`, only returned when selected: `select=*,lasts_until`): the last moment planned for an outing. The latest of its start, the end of its last kept step, the days proposed in a row after the first one (a week-end; the days after a gap were alternatives) and 13 days later for `holidays`. An outing is **long past** a day after it (`is_outing_long_past`, `isLongPast` in the app).
- The trigger `outings_follow_status` finishes the step in progress when the outing becomes `done` or `cancelled`, however it does (`planned_outings.ended_outing`), and reopens that same step when it is `ongoing` again; back to `planned` or `draft`, that step is to come again and the presences are cleared. Set `ongoing` without a date, the outing begins now.
- **`outing_planned_times`** (internal, RLS without policy, no grant): the date of the outing and the time of a step before the real ones replaced them. Given back when the outing returns to `planned` or `draft`, unless a step was really done or another date is chosen in the same update.
- Locks: always the outing first, then its steps (`lock_live_outing`, `lock_outing_step`, `place_outing_activity`, `reschedule_outing_steps`).
- The steps already started keep their time, whatever moves the others: `reschedule_outing_steps`, `place_outing_activity`, or a new date of the outing (`outings_align_planned_outings`). `check_planned_outing_scheduled_for` only checks a time that changes. `lower_outing_start_date` makes room for an earlier step without moving the others.

### Rights of the guests (`outing_rights`)

- Settings on `outings`, written by the organizer: `guests_can_edit` (on), `guests_can_choose_day` (off), `guests_can_invite` (off). They only count for an attendee (`accepted` / `maybe`), and the organizer never needs them: `can_edit_outing`, `can_choose_outing_day`, `can_invite_to_outing`.
- `outing_participants.invited_by`: who sent the invitation (`NULL`: the organizer). A client cannot name somebody else.
- `set_outing_date(p_outing_id, p_start_date)`: chooses the day (`planned`) or takes it back (`NULL`: `draft`). A guest only does it before the outing begins.
- `postpone_outing(p_outing_id, p_start_date)`: a later start, at most 23 hours, for those who can edit the outing; the steps it reaches are pushed.
- Whoever cannot choose the day keeps the outing on it: `postpone_outing`, and an earlier step (`lower_outing_start_date`), are refused when the start would be on another day (`outing_day`: Paris time, as `lasts_until`). The end of an evening still goes on after midnight. An outing in progress is not concerned.
- Tests: `supabase/tests/database/outing_rights.test.sql`.

### Notification centre (`notification_center`)

- `notifications`: `read_at` (`NULL` = unread), `actor_id` (who did it), `outing_id`, `subject` (what changed). Deleting an account or an outing deletes the notifications about it. Read by their user only; `mark_notifications_read(p_until)` is the only write open to the clients.
- Events of an outing, sent by `notify_outing_attendees` to the people who come except the author: `outing_date`, `outing_change` (hours, place kept or reopened, group split, step added, removed, called off or on again, outing called off or on again), `outing_deleted`. `outing_answer` goes to the organizer and to who invited. Nothing is sent for an outing that is over, nor for what the server does (no `auth.uid()`).
- `enqueue_notification` applies the preferences (`outing_updates` for these four types). The same person changing the same subject again within an hour updates their notification instead of sending another push. An answer, a day, or an outing or a step called off or on again (subjects `status` and `status:<step>`) takes the place of the previous one, and is pushed.
- Hours are sent as data (`data.at`), never in the text: the database does not know the time zone of the reader. The name of a private place is not sent either (`notified_step_name`), even once the step is put back to a vote, or once the place is deleted: the hash of the names it leaves on an outing is kept in `deleted_private_names` (internal, RLS without policy, no grant).
- The RPCs tell the hours they change (`notify_moved_steps`: one step is named, with its own hour). A step edited without any RPC is told by the trigger `planned_outings_notify_edited`, which only runs for the role `authenticated`: nothing is told twice.
- Realtime: `notifications` is in the `supabase_realtime` publication. Tests: `supabase/tests/database/notification_center.test.sql`.

### Planning of the day (step 6)

- **`planned_outings`** stays the single model of the day's steps (no parallel table): the order is `scheduled_for`, the length `duration_min`. New column **`activity_id`** (nullable): composite FK `(activity_id, outing_id)` → `outing_activities (id, outing_id)` `ON DELETE SET NULL (activity_id)` (deleting the activity keeps the step, unlinked), partial unique index (an activity is placed once; a `cancelled` or `skipped` step frees it). Clients cannot write `activity_id` (column-level `INSERT` grant without it, no `UPDATE` grant); members still insert manual steps.
- RPCs (SECURITY DEFINER, `authenticated` only):
  - `place_outing_activity(p_activity_id, p_scheduled_for, p_duration_min)` (**any attendee** and any activity of the pool since `activity_pool`; duration 1–1440; the activity is placed once): creates the step (title, note → `notes`, `place_id` copied, status `pending`) and returns its id. The server moves the steps the new one overlaps, in cascade and only as much as needed (a step that is not overlapped keeps its time); the client never chooses which steps move.
  - `reschedule_outing_steps(p_outing_id, p_steps)` (those who can edit the outing): `p_steps` = `[{"id", "scheduled_for", "duration_min"}]`, every id must belong to the outing; saves all times atomically (reorder, durations, suggested schedule).
  - `apply_outing_planning(p_outing_id, p_steps, p_placements)` (those who can edit the outing): runs both in **one transaction** (`p_placements` = `[{"activity_id", "scheduled_for", "duration_min"}]`, activities of the outing only). This is the RPC the app calls.
  - Both move `outings.start_date` back to the earliest step when it is later (internal `lower_outing_start_date`), so a planning can start before the common slot (e.g. a late arrival made the common slot start at 20:00).
- Realtime: `planned_outings` is in the `supabase_realtime` publication with `REPLICA IDENTITY FULL`, so every member sees the planning live (the app debounces the refetch, so a re-pack of N steps triggers one reload).
- Seeds: « Samedi entre potes » (`c4444…`, Alice, one day = today + 3, start 14:00 Paris): Bob available 14:00–22:00, **Charlie only from 20:00**; retained activities Karting (`f5555…`, placed as step `e3333…` at 14:00, 90 min) and Restaurant (`f6666…`, « any day », not placed). Tests: `supabase/tests/database/outing_planning.test.sql`.

### Scheduling RPCs (outing creation workflow)

- **`create_outing_with_invites(p_title, p_days, p_slots, p_invitee_ids, p_outing_type DEFAULT NULL)`**: atomically creates an **undated** `draft` outing (`outings.start_date` is nullable since `outing_without_date`; the candidate days live in `outing_days`), stores the `outing_type` chosen in the wizard (atomically), adds the organizer as an `accepted` participant, its candidate days, the organizer's slots and the invitations. Only accepted friends can be invited; any error rolls everything back. Since `outing_hub`, `p_days` may be empty: the outing hub creates the outing from its name only.
- **Undated outings**: `outings.start_date` is `NULL` until a day is chosen. The trigger `check_planned_outing_scheduled_for` only enforces `scheduled_for >= start_date` when the outing has a date; `planned_outings.scheduled_for` stays required (the app defaults it to the outing date, else the first planned step's date, else the first candidate day). Choosing the date shifts the whole programme so that it begins with the outing, order and gaps kept (unless it already begins within the next 24 hours); moving the date by a few hours only pushes the steps it reaches (trigger `outings_align_planned_outings`, `outing_steps_follow_start_date` migration).
- **`respond_to_outing_invitation(p_outing_id, p_status, p_slots)`**: an invitee accepts (`accepted` / `maybe`) with their slots, or declines (slots are deleted).
- **`set_outing_days(p_outing_id, p_days)`** (those who choose the day, `outing_hub`, guards from `outing_days_guards`): replaces the candidate days. A new day cannot be in the past; the days cannot change at all while a day is chosen (`start_date` set: the app clears the date first); slots of a removed day are deleted. The app no longer uses the days of the activities (`activity_pool`).
- **`invite_to_outing(p_outing_id, p_invitee_ids)`** (those who may invite, `outing_hub`): invites the caller's accepted friends after creation and returns the number of newly invited friends. A friend who declined is invited again; other members are untouched. The friendship check is shared with `create_outing_with_invites` (internal `invite_friends_to_outing`).
- **`set_my_outing_slots(p_outing_id, p_slots)`** (attendees only, `outing_hub`): replaces all the caller's slots at once (a pending invitee answers with `respond_to_outing_invitation` instead).
- **`set_my_outing_availability(p_outing_id, p_day, p_start, p_end)`** (attendees only): replaces the caller's slots of one day by a single one. Kept for the versions of the app installed before the separate slots; the current one does not call it.
- **`vote_outing_slots(p_outing_id, p_slots)`** (attendees only): replaces all the caller's slots, and proposes the days that were not yet candidates (from today to a year ahead). Refused once the date is chosen. A day proposed by a vote is removed with its last one; a day proposed by the organizer stays, unless the organizer takes back its last vote. Tests: `supabase/tests/database/outing_votes.test.sql`.
- **`remind_outing_guest(p_outing_id, p_user_id)`** (any attendee): notifies a guest who has not answered (`outing_reminder`), at most once every 24 hours (`outing_participants.reminded_at`, which clients cannot update). Refused once the outing is done or cancelled. Tests: `supabase/tests/database/outing_reminders.test.sql`.
- `p_slots` format: `[{"day": "YYYY-MM-DD", "start": "HH:MM", "end": "HH:MM"}]`.
- Tests: `supabase/tests/database/outing_scheduling.test.sql`, `supabase/tests/database/outing_hub.test.sql`.
- Realtime: `outing_participants`, `outing_days` and `outing_availabilities` are in the `supabase_realtime` publication (RLS applies to `postgres_changes`).

---

## 🔒 Row Level Security (RLS)

- **RLS activé** sur toutes les tables de l'application.
- Les fonctions auxiliaires `is_outing_organizer` et `is_outing_participant` en `SECURITY DEFINER` préviennent toute récursion infinie de sécurité entre `outings` et `outing_participants`.
- Outing members (organizer and every participant, whatever their status) can read the outing's participants, days and availabilities; each member only writes their own availabilities. Tests: `supabase/tests/database/outing_scheduling.test.sql`.

---

## 🛠️ Workflow de Migration CLI (Non négociable)

Toute modification de schéma doit obligatoirement passer par une migration CLI Supabase :

1. **Créer une nouvelle migration** :
   ```bash
   npx supabase migration new <nom_explicite>
   ```
2. **Écrire le SQL** dans le fichier généré dans `supabase/migrations/`.
3. **Tester localement** :
   ```bash
   npx supabase db reset
   ```
4. **Mettre à jour les types TypeScript** :
   ```bash
   npx supabase gen types typescript --local > src/shared/types/database.types.ts
   npm run typecheck
   ```
