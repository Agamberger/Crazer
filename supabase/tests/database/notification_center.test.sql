-- ============================================================
-- pgTAP tests: notification centre (unread, author, events of an outing)
-- Alice organizes, Bob comes, Charlie is invited by Bob.
-- ============================================================
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET search_path = public, extensions;

SELECT plan(70);

CREATE FUNCTION pg_temp.login(p_user UUID) RETURNS VOID LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  SELECT set_config('role', 'authenticated', true);
$$;
CREATE FUNCTION pg_temp.alice() RETURNS UUID LANGUAGE sql AS
  $$ SELECT '11111111-1111-1111-1111-111111111111'::UUID $$;
CREATE FUNCTION pg_temp.bob() RETURNS UUID LANGUAGE sql AS
  $$ SELECT '22222222-2222-2222-2222-222222222222'::UUID $$;
CREATE FUNCTION pg_temp.charlie() RETURNS UUID LANGUAGE sql AS
  $$ SELECT '33333333-3333-3333-3333-333333333333'::UUID $$;
CREATE FUNCTION pg_temp.outing() RETURNS UUID LANGUAGE sql AS
  $$ SELECT 'aaaaaaaa-0000-4000-8000-00000000ffff'::UUID $$;
-- What a user was told, without the name of the author; the oldest rows are cleared between steps.
CREATE FUNCTION pg_temp.told(p_user UUID, p_actor UUID) RETURNS TEXT
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT string_agg(substr(n.body, length(public.display_name_of(p_actor)) + 2), ' | ' ORDER BY n.body)
  FROM public.notifications n WHERE n.user_id = p_user AND n.actor_id = p_actor;
$$;
CREATE FUNCTION pg_temp.told_at(p_user UUID) RETURNS TIMESTAMPTZ
LANGUAGE sql SECURITY DEFINER AS $$
  SELECT (data ->> 'at')::TIMESTAMPTZ FROM public.notifications WHERE user_id = p_user;
$$;
-- A push only leaves with a new row, never with one that is updated.
CREATE TEMP TABLE pushed (id UUID);
GRANT ALL ON pushed TO authenticated;
CREATE FUNCTION pg_temp.is_pushed_again(p_user UUID) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER AS $$
  WITH seen AS (SELECT array_agg(id) AS ids FROM pushed),
    latest AS (SELECT id FROM public.notifications WHERE user_id = p_user),
    kept AS (INSERT INTO pushed SELECT id FROM latest)
  SELECT count(*) = 1 AND bool_and(latest.id <> ALL (COALESCE(seen.ids, '{}'))) FROM latest, seen;
$$;
CREATE FUNCTION pg_temp.clear() RETURNS VOID LANGUAGE sql SECURITY DEFINER AS
  $$ DELETE FROM public.notifications $$;
CREATE FUNCTION pg_temp.move(VARIADIC p_steps TEXT[]) RETURNS VOID LANGUAGE sql AS $$
  SELECT public.reschedule_outing_steps(pg_temp.outing(), (
    SELECT jsonb_agg(jsonb_build_object(
      'id', 'bbbbbbbb-0000-4000-8000-00000000fff' || split_part(s, '@', 1),
      'scheduled_for', '2099-06-01T' || split_part(s, '@', 2) || ':00Z', 'duration_min', NULL))
    FROM unnest(p_steps) AS s));
$$;

DELETE FROM public.notification_preferences;
INSERT INTO public.outings (id, title, created_by, status)
VALUES (pg_temp.outing(), 'Bowling', pg_temp.alice(), 'draft');
INSERT INTO public.outing_participants (outing_id, user_id, status, invited_by) VALUES
  (pg_temp.outing(), pg_temp.alice(), 'accepted', NULL),
  (pg_temp.outing(), pg_temp.bob(), 'invited', NULL),
  (pg_temp.outing(), pg_temp.charlie(), 'invited', pg_temp.bob())
ON CONFLICT (outing_id, user_id) DO UPDATE
  SET status = EXCLUDED.status, invited_by = EXCLUDED.invited_by;

-- Privileges and author -------------------------------------------------------------------
SELECT ok(NOT has_function_privilege('anon',
  'public.mark_notifications_read(timestamptz)', 'EXECUTE'), 'anonymous visitors mark nothing');
SELECT ok(NOT has_function_privilege('authenticated',
  'public.notify_outing_attendees(public.outings, text, text, text, text, text, timestamptz)',
  'EXECUTE'), 'clients cannot notify the attendees themselves');
SELECT ok(NOT has_table_privilege('authenticated', 'public.notifications', 'UPDATE'),
  'clients still cannot rewrite a notification');
SELECT is((SELECT actor_id FROM public.notifications
  WHERE user_id = pg_temp.charlie() AND outing_id = pg_temp.outing()), pg_temp.bob(),
  'an invitation comes from the guest who sent it');
SELECT is((SELECT actor_id FROM public.notifications
  WHERE user_id = pg_temp.bob() AND outing_id = pg_temp.outing()), pg_temp.alice(),
  'or from the organizer');

-- Answers ---------------------------------------------------------------------------------
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.charlie());
SELECT public.respond_to_outing_invitation(pg_temp.outing(), 'accepted', '[]');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.charlie()), 'vient à « Bowling ».',
  'the organizer learns who comes');
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.charlie()), 'vient à « Bowling ».',
  'and so does the guest who invited them');
SELECT public.respond_to_outing_invitation(pg_temp.outing(), 'accepted', '[]');
SELECT public.respond_to_outing_invitation(pg_temp.outing(), 'declined', '[]');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.charlie()), 'ne vient pas à « Bowling ».',
  'only the last answer stays');
RESET ROLE;

SELECT pg_temp.clear();
UPDATE public.outing_participants SET status = 'invited'
WHERE outing_id = pg_temp.outing() AND user_id = pg_temp.charlie();
SELECT is(pg_temp.told(pg_temp.charlie(), pg_temp.bob()), 't''invite à « Bowling ».',
  'somebody who declined and is invited again is told');
SELECT pg_temp.login(pg_temp.bob());
SELECT public.respond_to_outing_invitation(pg_temp.outing(), 'accepted', '[]');
RESET ROLE;

-- The day ---------------------------------------------------------------------------------
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.alice());
SELECT public.set_outing_date(pg_temp.outing(), '2099-06-01T17:00:00Z');
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a choisi le jour de « Bowling ».',
  'the attendees learn the day');
SELECT is(pg_temp.told(pg_temp.charlie(), pg_temp.alice()), NULL,
  'not somebody who has not answered');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.alice()), NULL, 'nor its author');
RESET ROLE;
SELECT is((SELECT (data ->> 'at')::TIMESTAMPTZ FROM public.notifications
  WHERE user_id = pg_temp.bob() AND type = 'outing_date'), '2099-06-01T17:00:00Z'::TIMESTAMPTZ,
  'the hour is sent as data, for the time zone of the reader');
SELECT pg_temp.login(pg_temp.alice());
SELECT public.set_outing_date(pg_temp.outing(), '2099-06-01T17:00:00Z');
SELECT public.set_outing_date(pg_temp.outing(), '2099-06-02T17:00:00Z');
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a changé la date de « Bowling ».',
  'a new day takes the place of the first one');
SELECT public.set_outing_date(pg_temp.outing());
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a retiré le jour de « Bowling ».',
  'and so does a day taken back');
SELECT public.set_outing_date(pg_temp.outing(), '2099-06-01T17:00:00Z');

-- The programme ---------------------------------------------------------------------------
SELECT pg_temp.clear();
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, duration_min, created_by)
VALUES ('bbbbbbbb-0000-4000-8000-00000000fff1', pg_temp.outing(), 'Bar',
  '2099-06-01T17:00:00Z', 60, pg_temp.alice());
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a ajouté « Bar » à « Bowling ».',
  'a step added is named');
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, duration_min, created_by)
VALUES ('bbbbbbbb-0000-4000-8000-00000000fff2', pg_temp.outing(), 'Resto',
  '2099-06-01T19:00:00Z', 60, pg_temp.alice());
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a ajouté des étapes à « Bowling ».',
  'several of them make one notification');

SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('2@19:00');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), NULL, 'the same hour is not a change');
SELECT pg_temp.move('2@20:00');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Resto » dans « Bowling ».', 'a guest changes an hour');
SELECT pg_temp.move('2@20:30');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Resto » dans « Bowling ».', 'twice the same step is still one line');
RESET ROLE;
SELECT is((SELECT (data ->> 'at')::TIMESTAMPTZ FROM public.notifications
  WHERE user_id = pg_temp.alice()), '2099-06-01T20:30:00Z'::TIMESTAMPTZ, 'with the last hour');
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('1@17:30', '2@21:00');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a changé des heures dans « Bowling ».',
  'several steps are summed up');
RESET ROLE;
SELECT is((SELECT data ? 'at' FROM public.notifications WHERE user_id = pg_temp.alice()), false,
  'without a single hour any more');
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT public.postpone_outing(pg_temp.outing(), '2099-06-01T18:00:00Z');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a décalé le rendez-vous de « Bowling ».',
  'the meeting is postponed');

SELECT pg_temp.clear();
SELECT public.propose_step_option('bbbbbbbb-0000-4000-8000-00000000fff2', 'Ramen Ya');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'propose un lieu pour « Resto » dans « Bowling ».', 'a place is proposed');
SELECT public.decide_outing_step('bbbbbbbb-0000-4000-8000-00000000fff2',
  (SELECT id FROM public.outing_step_options
   WHERE step_id = 'bbbbbbbb-0000-4000-8000-00000000fff2'));
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a gardé « Ramen Ya » pour « Bowling ».',
  'then kept, which takes its line');
RESET ROLE;

INSERT INTO public.places (id, name, category, location, is_public, created_by)
SELECT 'cccccccc-0000-4000-8000-00000000ffff', 'Chez Zoé', category, location, false, pg_temp.bob()
FROM public.places LIMIT 1;
UPDATE public.planned_outings
SET place_id = 'cccccccc-0000-4000-8000-00000000ffff', title = 'Chez Zoé', question_title = NULL
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff1';
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('1@18:15');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Adresse privée » dans « Bowling ».', 'a private address is not named');
SELECT pg_temp.clear();
DELETE FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff2';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a retiré « Ramen Ya » de « Bowling ».',
  'a step is removed');

-- The hours and the steps, however they change -------------------------------------------------
RESET ROLE;
INSERT INTO public.planned_outings (id, outing_id, title, scheduled_for, duration_min, created_by)
VALUES ('bbbbbbbb-0000-4000-8000-00000000fff3', pg_temp.outing(), 'Ciné',
  '2099-06-01T21:00:00Z', 60, pg_temp.alice());
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('1@18:15', '3@22:00');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Ciné » dans « Bowling ».', 'only the step that moved is named');
SELECT is(pg_temp.told_at(pg_temp.alice()), '2099-06-01T22:00:00Z'::TIMESTAMPTZ,
  'with its own hour, not the one of the first step');

SELECT pg_temp.clear();
UPDATE public.planned_outings SET notes = 'VO' WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), NULL, 'a note is not told');
UPDATE public.planned_outings SET scheduled_for = '2099-06-01T22:30:00Z'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Ciné » dans « Bowling ».', 'an hour changed in the details of a step is');
SELECT is(pg_temp.told_at(pg_temp.alice()), '2099-06-01T22:30:00Z'::TIMESTAMPTZ, 'with the new hour');

SELECT pg_temp.clear();
UPDATE public.planned_outings SET status = 'cancelled'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a annulé « Ciné » dans « Bowling ».',
  'a step is called off');
SELECT ok(pg_temp.is_pushed_again(pg_temp.alice()), 'which is pushed');
UPDATE public.planned_outings SET scheduled_for = '2099-06-01T23:00:00Z'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a annulé « Ciné » dans « Bowling ».',
  'the hour of a step called off tells nothing');
UPDATE public.planned_outings SET status = 'pending', scheduled_for = '2099-06-01T22:00:00Z'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a remis « Ciné » dans « Bowling ».',
  'and is on again');
SELECT ok(pg_temp.is_pushed_again(pg_temp.alice()), 'which is pushed as well, within the hour');

RESET ROLE;
UPDATE public.outings SET status = 'ongoing' WHERE id = pg_temp.outing();
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT public.delay_outing_step('bbbbbbbb-0000-4000-8000-00000000fff3', 30);
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Ciné » dans « Bowling ».', 'so is a step delayed on the day');
SELECT is(pg_temp.told_at(pg_temp.alice()), '2099-06-01T22:30:00Z'::TIMESTAMPTZ, 'with its new hour');
RESET ROLE;
UPDATE public.outings SET status = 'planned' WHERE id = pg_temp.outing();

-- A private address put back to a vote ---------------------------------------------------------
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT public.propose_step_option('bbbbbbbb-0000-4000-8000-00000000fff1', 'Ramen Ya');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'propose un autre lieu pour « Adresse privée » dans « Bowling ».',
  'a private address put back to a vote is not named');
SELECT pg_temp.clear();
SELECT pg_temp.move('1@18:30');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Adresse privée » dans « Bowling ».', 'nor while the group votes');
SELECT pg_temp.clear();
SELECT public.decide_outing_step('bbbbbbbb-0000-4000-8000-00000000fff1',
  (SELECT id FROM public.outing_step_options
   WHERE step_id = 'bbbbbbbb-0000-4000-8000-00000000fff1' AND place_id IS NOT NULL));
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a gardé « Adresse privée » pour « Bowling ».', 'nor once it is kept');
RESET ROLE;
INSERT INTO public.planned_outings (id, outing_id, title, place_id, scheduled_for, created_by)
VALUES ('bbbbbbbb-0000-4000-8000-00000000fff4', pg_temp.outing(), 'Chez Zoé',
  'cccccccc-0000-4000-8000-00000000ffff', '2099-06-01T23:30:00Z', pg_temp.bob());
SELECT pg_temp.login(pg_temp.bob());
SELECT public.propose_step_option('bbbbbbbb-0000-4000-8000-00000000fff4', 'Karaoké');
SELECT pg_temp.clear();
DELETE FROM public.planned_outings WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff4';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a retiré « Adresse privée » de « Bowling ».', 'nor when the step is removed during the vote');

-- The outing is called off, without being deleted ----------------------------------------------
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.alice());
UPDATE public.outings SET status = 'cancelled' WHERE id = pg_temp.outing();
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a annulé « Bowling ».',
  'the attendees learn that the outing is called off');
RESET ROLE;
SELECT ok(pg_temp.is_pushed_again(pg_temp.bob()), 'with a push');
SELECT is((SELECT title || ' ' || (data ->> 'route') FROM public.notifications
  WHERE user_id = pg_temp.bob()), 'Sortie annulée /outing/' || pg_temp.outing(),
  'which leads to its page');
SELECT is((SELECT count(*)::INT FROM public.notifications WHERE user_id = pg_temp.alice()), 0,
  'its author is not told');
SELECT pg_temp.login(pg_temp.alice());
UPDATE public.outings SET status = 'planned' WHERE id = pg_temp.outing();
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a relancé « Bowling ».',
  'and that it is on again');
SELECT ok(pg_temp.is_pushed_again(pg_temp.bob()),
  'with a push too: nobody stays at home because of the first one');
UPDATE public.outings SET status = 'done' WHERE id = pg_temp.outing();
SELECT pg_temp.clear();
UPDATE public.outings SET status = 'cancelled' WHERE id = pg_temp.outing();
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), NULL,
  'an outing that is over is not called off');
UPDATE public.outings SET status = 'planned' WHERE id = pg_temp.outing();

-- A private address deleted by its owner ---------------------------------------------------------
RESET ROLE;
UPDATE public.planned_outings
SET place_id = 'cccccccc-0000-4000-8000-00000000ffff', title = 'Chez Zoé', question_title = NULL,
    choice_status = NULL, decided_option_id = NULL
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff1';
INSERT INTO public.outing_activities (id, outing_id, title, place_id, proposed_by)
VALUES ('dddddddd-0000-4000-8000-00000000fff1', pg_temp.outing(), 'Soirée jeux chez Zoé',
  'cccccccc-0000-4000-8000-00000000ffff', pg_temp.bob());
SELECT pg_temp.login(pg_temp.bob());
DELETE FROM public.places WHERE id = 'cccccccc-0000-4000-8000-00000000ffff';
RESET ROLE;
SELECT is((SELECT place_id FROM public.planned_outings
  WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff1'), NULL, 'the owner of an address deletes it');
SELECT pg_temp.clear();
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('1@18:40');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a changé l''heure de « Adresse privée » dans « Bowling ».',
  'the name it leaves on a step is still not sent');
SELECT pg_temp.clear();
SELECT public.place_outing_activity('dddddddd-0000-4000-8000-00000000fff1',
  '2099-06-01T23:15:00Z', 60);
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()),
  'a ajouté « Adresse privée » à « Bowling ».', 'nor the one it leaves on a wish');
SELECT pg_temp.clear();
UPDATE public.planned_outings SET status = 'cancelled'
WHERE id = 'bbbbbbbb-0000-4000-8000-00000000fff3';
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), 'a annulé « Ciné » dans « Bowling ».',
  'the other steps keep their name');
SELECT ok(NOT has_table_privilege('authenticated', 'public.deleted_private_names', 'SELECT'),
  'and nobody reads what is kept to recognise it');

-- Preferences -----------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.clear();
INSERT INTO public.notification_preferences (user_id, outing_updates)
VALUES (pg_temp.alice(), false);
SELECT pg_temp.login(pg_temp.bob());
SELECT pg_temp.move('1@18:45');
SELECT is(pg_temp.told(pg_temp.alice(), pg_temp.bob()), NULL, 'the changes can be switched off');
RESET ROLE;
DELETE FROM public.notification_preferences;

-- Reading ---------------------------------------------------------------------------------
SELECT pg_temp.clear();
INSERT INTO public.notifications (user_id, type, title, body, created_at) VALUES
  (pg_temp.alice(), 'outing_change', 'seen', 'x', now() - INTERVAL '1 minute'),
  (pg_temp.alice(), 'outing_change', 'arrived since', 'x', now()),
  (pg_temp.bob(), 'outing_change', 'somebody else''s', 'x', now() - INTERVAL '1 minute');
SELECT pg_temp.login(pg_temp.alice());
SELECT lives_ok(format('SELECT public.mark_notifications_read(%L)', now() - INTERVAL '30 seconds'),
  'a user marks what they saw as read');
RESET ROLE;
SELECT results_eq(
  $$ SELECT title FROM public.notifications WHERE read_at IS NULL ORDER BY title $$,
  $$ VALUES ('arrived since'::TEXT), ('somebody else''s') $$,
  'neither what arrived since, nor the notifications of the others');
SELECT set_config('request.jwt.claims', '{"role":"authenticated"}', true);
SELECT throws_ok($$ SELECT public.mark_notifications_read(now()) $$, '42501', NULL,
  'reading needs a user');

-- By the server, then deletions -------------------------------------------------------------
SELECT set_config('request.jwt.claims', '', true);
SELECT pg_temp.clear();
UPDATE public.outing_participants SET status = 'maybe'
WHERE outing_id = pg_temp.outing() AND user_id = pg_temp.bob();
INSERT INTO public.planned_outings (outing_id, title, scheduled_for, created_by)
VALUES (pg_temp.outing(), 'Seed', '2099-06-01T22:00:00Z', pg_temp.alice());
SELECT is((SELECT count(*)::INT FROM public.notifications), 0, 'the server notifies nobody');

SELECT pg_temp.login(pg_temp.alice());
DELETE FROM public.outings WHERE id = pg_temp.outing();
RESET ROLE;
SELECT is(pg_temp.told(pg_temp.bob(), pg_temp.alice()), 'a annulé « Bowling ».',
  'the attendees learn that the outing is deleted, not that its steps are');
SELECT is((SELECT data ->> 'route' FROM public.notifications WHERE user_id = pg_temp.bob()),
  '/(tabs)/sorties', 'which leads to the list of outings');
SELECT is((SELECT count(*)::INT FROM public.notifications WHERE user_id = pg_temp.charlie()), 0,
  'somebody who had not answered is not told');

-- An account that deletes itself takes its outings away without an error.
INSERT INTO public.outings (id, title, created_by, status)
VALUES (pg_temp.outing(), 'Bowling', pg_temp.charlie(), 'draft');
INSERT INTO public.outing_participants (outing_id, user_id, status) VALUES
  (pg_temp.outing(), pg_temp.bob(), 'accepted')
ON CONFLICT (outing_id, user_id) DO UPDATE SET status = 'accepted';
INSERT INTO public.planned_outings (outing_id, title, scheduled_for, created_by)
VALUES (pg_temp.outing(), 'Bar', '2099-06-01T22:00:00Z', pg_temp.charlie());
SELECT set_config('request.jwt.claims', '', true);
INSERT INTO public.outings (id, title, created_by, status)
VALUES ('aaaaaaaa-0000-4000-8000-00000000fffe', 'Raclette', pg_temp.bob(), 'draft');
INSERT INTO public.places (id, name, category, location, is_public, created_by)
SELECT 'cccccccc-0000-4000-8000-00000000fffe', 'Chez Charlie', category, location, false,
  pg_temp.charlie()
FROM public.places LIMIT 1;
INSERT INTO public.outing_activities (outing_id, title, place_id, proposed_by)
VALUES ('aaaaaaaa-0000-4000-8000-00000000fffe', 'Chez Charlie',
  'cccccccc-0000-4000-8000-00000000fffe', pg_temp.bob());
SELECT set_config('request.jwt.claims',
  json_build_object('sub', pg_temp.charlie(), 'role', 'authenticated')::text, true);
SELECT lives_ok($$ DELETE FROM auth.users WHERE id = pg_temp.charlie() $$,
  'an account can be deleted with its outings');
SELECT results_eq(
  $$ SELECT outing_id FROM public.deleted_private_names
     WHERE name_hash = public.private_name_hash('Chez Charlie') $$,
  $$ VALUES ('aaaaaaaa-0000-4000-8000-00000000fffe'::UUID) $$,
  'and its private address, whose name stays hidden in the outings of the others');
SELECT is((SELECT count(*)::INT FROM public.notifications WHERE actor_id = pg_temp.charlie()), 0,
  'and nothing names it any more');

SELECT ok(EXISTS (SELECT 1 FROM pg_publication_tables
  WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'),
  'the notifications arrive live');
SELECT is((SELECT count(*)::INT FROM pg_trigger
  WHERE tgrelid = 'public.outing_participants'::regclass AND tgname LIKE 'outing_participants_notify%'),
  3, 'an invitation, an invitation sent again, an answer');
SELECT ok((SELECT outing_updates FROM public.notification_preferences LIMIT 1) IS NOT FALSE,
  'the changes are sent by default');

SELECT * FROM finish();
ROLLBACK;
