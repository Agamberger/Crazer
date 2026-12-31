# 📅 Feature: Outings (Sorties)

Outings between friends in **Crazer**: creation, invitations, availabilities, outing type and guided questions, activity votes, steps and planning of the day. Data lives in Supabase (RPCs + RLS, realtime).

---

## Who may change what

The organizer always does everything. A guest is somebody who comes, or maybe; a pending or declined invitation changes nothing. `outingRights(outing, members, userId)` gives `{ canEdit, canChooseDay, canInvite, canRemind }`, and the database checks the same rules in every RPC.

| Action                                                                | Guests by default | Setting (`outings`)     |
| :-------------------------------------------------------------------- | :---------------- | :---------------------- |
| Vote, propose, add a step, say « J'y suis »                           | yes               | —                       |
| Remind somebody who has not answered (once a day)                     | yes               | —                       |
| Change the hours, keep a place or wishes for everybody, remove a step | yes               | `guests_can_edit`       |
| Choose the day, and the days to choose from                           | no                | `guests_can_choose_day` |
| Invite their own friends                                              | no                | `guests_can_invite`     |
| Name, word, settings, deletion                                        | organizer only    | —                       |

- The organizer sets them before inviting, on the invitation (« Tes invités pourront », `InvitationRights`), then changes them in « ··· » → « Les droits des invités » (`GuestRights`, saved one by one by `useOutingSettings`). Both show the same switches (`GuestRightsFields`, `GUEST_RIGHTS`).
- A guest who may decide does it on purpose, with « Garder un moment pour tous » or « Choisir pour tous »: the stub of the ticket keeps asking them for their own votes first.
- Moving the first step later moves the meeting: `outingPlanningService.postponeOuting`, within the same day. Another day is `setOutingDate`.
- An invitation names who sent it (`outing_participants.invited_by`), which is not always the organizer.

## 🧭 Journey

An outing is prepared in **three pages** (who, when, then the wishes) and its invitation is sent **explicitly**. It is then completed from a single screen, the **outing hub**. Every step can be left empty: nothing blocks the creation.

| Route                    | Screen               | Purpose                                                                                                                                                                                                                                  |
| :----------------------- | :------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/outing/create` (modal) | `CreateOutingScreen` | Who → when → wishes → invitation, then **replaces** itself with the hub.                                                                                                                                                                 |
| `/outing/[id]`           | `OutingHub`          | The page of the outing: a ticket while it is prepared (an invitee answers on theirs, then the group chooses on the common one), then the ticket of its steps, with their map. Details open in full-page panels (`AppModal` `slideOver`). |
| `/outing/[id]/planning`  | `OutingPlanning`     | Planning of the day; closing it goes back to the hub.                                                                                                                                                                                    |

Entry points:

- « Organiser une sortie » (home quick action, home empty state, Sorties tab) and the map (« + Créer une nouvelle sortie », with a place) open `/outing/create`.
- An outing card (home « Prochaine sortie » / « À venir », Sorties tab list) opens its hub. « Voir tout » opens the Sorties tab list.
- A pending invitation (home, Sorties tab) opens the outing page, where it is answered. Both show each one as a small folded ticket (`InvitationCard`: who invites, the name, the date or the proposed days, « Répondre » on the stub); several are side by side (`PendingInvitationsSection`). `useReceivedInvitations` loads them each time the screen is shown and listens to the new ones meanwhile. An outing that is done or cancelled can no longer be answered: its invitation is left out (`isActiveOuting`).
- « Choisir un lieu sur la carte » (hub › « Quoi ? » › Programme) opens the map in **step** mode; after « Ajouter à la sortie », the app goes back to the hub (`router.navigate`).
- « 🗺️ Chercher sur la carte » (hub › « Quoi ? » › Activités) opens the map in **activity** mode (`useMapStore.setTargetOutingId(id, 'activity')`): the banner reads « 💡 Proposer une activité pour … », the place card button « + Proposer comme activité » saves the place (`ensurePlaceExists`) and opens `ProposePlaceActivityModal` (title prefilled, 📍 place, day, note); once proposed, the app goes back to the hub.

### Creation (`CreateOutingScreen`, `useCreateOuting`)

Everything is a local draft (`useCreateOuting`): nothing is saved nor sent before the last button.

**The ticket** (`components/ticket/`, `CreationTicket`) stays at the bottom of the three pages. Its parts « Avec », « Quand » and « Envies » fill up with each choice and open its page, and a mark shows the current one; its stub is the one main action and names what comes next. Back goes one page back, and closes from the first one. The header (`CreationHeader`) carries a large drawing that follows the last choice (`utils/creationDrawing.ts`).

1. **« Avec qui ? »** (`FriendPicker`): every accepted friend in a grid of four columns (`FriendTile`), under a search without accents (`utils/friendSearch.ts`) that puts the best match first and highlights it. « Done » on the keyboard picks the first match not chosen yet.
   - Before them in the same grid, the **groups** of the user (`GroupTile`, `useFriendSelection`): a tap chooses everyone in it, one after another, a second one takes them all back. The search finds them too. Only members who are still friends are shown.
   - From two friends chosen, « Enregistrer ce groupe » names them (`GroupEditor`). When they are exactly a saved group, the same place offers « Modifier « Le brunch » » (rename, delete), also reached by a long press or a screen reader action.
2. **« Quand ? »** (`WhenPicker`):
   - « Maintenant » (`NowShortcut`) takes the place of the proposed days, and leaves it to the next one tapped (`isNow` in `useDayProposals`). Nothing is left to vote on: when the outing is sent, its date is set before anyone is invited, at the next quarter of an hour (`startingNow`), at any time of the night. If the date cannot be saved, the invitations still leave and a message says to choose the hour;
   - shortcuts « Ce soir », « Demain soir », « Ce week-end » (Saturday afternoon and evening, Sunday afternoon; only Sunday on a Sunday). They add their moments to those already chosen, and only take back their own. What is over is never proposed: from 23:00, neither « Ce soir » nor today (`isDayOver`);
   - four weeks starting with the current one (`utils/proposalCalendarUtils.ts`), up to a year ahead. Tapping a day proposes it with the moments chosen last and opens « Matin / Aprem / Soir » under its week (`DayMomentsPanel`); the day takes the colors of its sky. A second tap closes the day and **keeps** it; « Retirer » or unticking its last moment removes it (`useDayProposals`). The moments of today that are over cannot be proposed.
3. **« Envie de quoi ? »** (`WishesStep`): general ideas (`WISH_SUGGESTIONS`) as colored tiles, and anything typed. These are wishes, not a programme: the group chooses later. A text left in the field is kept as a wish (`resolveTypedWish`: « cine » ticks « Ciné »); when it may only be a search (« Port » in « Sport »), the next screen asks. Unticked wishes stay offered. « Une adresse » gives a wish an address (see « Addresses »), and the addresses already saved are offered as tiles, except one named like a general idea.
4. **« Ton invitation »** / « Ta sortie » without friends (`InvitationStep`): the ticket **unfolds** (`InvitationTicket`, `useUnfold`) into what the friends will read (`InvitationBody`): the name, « Ajouter un mot » (`InvitationNote`, saved as `outings.description`), then who, when and the wishes. Each of these lines leads back to its page. With friends to invite, « Tes invités pourront » says what they may change and opens the switches in a sheet (`InvitationRights`, `useGuestRightsDraft`). It scrolls inside the ticket on a small screen.
   - The name is suggested by `suggestOutingTitle`: « Samedi soir », « Ciné samedi soir » with a single wish, « Week-end entre amis » for a Saturday and its Sunday. Never « Ce week-end »: the name is stored, and would become wrong.
   - The stub sends the invitation (« Inviter Bob », « Inviter 3 amis »); « Créer sans inviter » keeps the outing for the organizer alone (invite later from « Qui ? »).

**The movements** all rest on `usePlayback` (`shared/hooks`), a clock that plays when its trigger changes. What is tapped hops with sparks (`useHop`, `Sparks`), and a copy flies to its part of the ticket, or back when it is taken back (`useTicketFlights` finds what changed and measures both ends, `FlightLayer` draws it). The ticket shows a choice once it has landed, but screen readers hear it at once. The friends already chosen wave at the new one. With reduced motion, nothing moves and everything lands at once.

**The sending** (`components/sending/`, `useSendingAnimation`): the ticket is torn off its stub (`TornTicket`), turns into one small ticket per friend (`SendingCard`), opened as a fan that **waits until everything is saved and sent**. The tickets then fly one by one (`FlyingTicket`) to the faces, which light up with a check (`SendingSeat`), « C'est envoyé ! » appears and the outing opens.

- Two clocks in seconds, `intro` (from the tap) and `flight` (from the confirmation), drive everything through `followKeyframes`; places and times come from `utils/sendingPlan.ts`. Beyond twelve friends, the last face counts the others.
- A tap skips to the outing, never before the confirmation. A failed creation puts the ticket back together with its draft; failed invitations open the outing with a warning, without « C'est envoyé ! ».
- Without anyone to invite, a single ticket stays: « C'est créé ! ». With reduced motion, the scene fades in and nothing moves.

- `submit` creates the outing (`create_outing_with_invites`, without invitee), then saves the word and the rights that differ from the defaults (`updateOuting`), adds the wishes to the activity pool with the organizer's « Partant » vote (`useActivityVotesStore.proposeWishes`), and **invites last** (`invite_to_outing`), so that the guests open a complete outing. Once the outing exists, a failed word, wish or invitation is reported by a warning toast and the hub still opens. When the rights could not be saved, nobody is invited: a guest never gets more than what the organizer chose. The screen cannot be left while saving.
- Only current friends are invited, even if one was ticked before the list was refreshed. A list that could not be loaded offers « Réessayer ».
- The Android back button goes back one step and keeps the draft.
- **Moments are stored as slots** (`utils/momentUtils.ts`): morning 9:00–12:00, afternoon 12:00–18:00, evening 18:00–23:00, and the evening when no moment is chosen (the start of the slot becomes the time of the outing once the day is chosen). The database keeps one slot per member and per day, so the moments of a day always follow each other: « Matin » + « Soir » also selects « Aprem ».
- From a place (`?placeId=&placeName=`, map), the place prefills the name and becomes the first **wish**, linked to the place (no longer a step). It must already be saved (`ensurePlaceExists`, done by the map). `?title=` only prefills the name.

### Sorties tab: list / agenda (`OutingsCalendar`)

- The list shows each outing as a small ticket (`OutingCard` on `FoldedTicket`, shared with the received invitations and the outing picker of the map). The stub has the day and the hour in the color of what the group does (`leadingIllustration`), or its drawing while there is no date; the rest gives the name, the proposed days, the themes drawn and named (`OutingThemes`: the steps, else the wishes) and who comes (`OutingCompany`). An outing that is over is faded; only what the day does not say gets a tag (`outingTag`: « En cours », « Terminée », « Annulée », « Passée »).
- These details are read in one query for all the outings (`outingSummariesService`, `useOutingSummaries`), again each time the screen is shown. Until they arrive, or if they fail, the card has the name, the date and the description.
- The Sorties tab has a « Liste / Agenda » switch (`SegmentedControl`). The agenda shows the user's outings (`useVisibleOutings`) on a calendar with a « Jour / Semaine / Mois » zoom (month by default), previous / next period buttons and « Aujourd’hui ».
- Built on [`react-native-big-calendar`](https://github.com/acro5piano/react-native-big-calendar) (themed with the app palette, French, weeks start on Monday). Look: compact header (title, « Aujourd’hui », arrows) and the zoom switch at the bottom, today as a filled circle, no grid lines (soft rounded tiles in the month view, barely visible hour guides in day / week), colored dots per outing in the month view (primary = planned, secondary = draft, muted = done), rounded blocks with the title (and the time in day view) in the day / week views, opened on 8:00. The pieces are `components/MonthCalendarParts.tsx` (weekday header, day number, dot), `components/TimelineEvent.tsx` (day / week block), `components/createEventRenderer.tsx`, `utils/outingStatusColors.ts` (background and readable text color per status) and `components/OutingsCalendarHeader.tsx` (period title, navigation, refresh) and `components/OutingsCalendarModeSwitch.tsx` (the « Jour / Semaine / Mois » switch, pinned under the calendar); the library palette comes from `hooks/useOutingsCalendarTheme.ts`. Tapping an outing opens its hub; tapping a day header of the month view zooms on that day.
- States of the agenda: the header has a refresh button (`onRefresh` / `refreshing`, same refresh as the list), and `components/OutingsCalendarNotice.tsx` says « Aucune sortie pour le moment » or « N sorties absentes de l’agenda (sans date ou annulées) »; during the first load a small `Loader` replaces that message and the calendar stays mounted (zoom and period are kept). `hooks/useToday.ts` keeps « today » current (midnight timer + app back to foreground): the highlighted day follows, and the shown period moves on with it when it was on the current day.
- `utils/calendarUtils.ts`: `outingsToCalendarEvents` (outings without a date and cancelled ones are left out; an outing is drawn as a 2 h slot that stops at 23:59 of its start day), `shiftCalendarDate`, `formatCalendarTitle` (the week title leaves out the repeated month, and shows both years across New Year), `isSamePeriod`, `isSameDay`, `startOfDay`.

### Outing page (`OutingHub`, `OutingThread`)

#### The ticket of a guest (`components/guest/`, `useGuestAnswer`)

Someone invited to an outing without a programme yet gets the ticket the organizer sent (`GuestInvitation`, `isAtTicketStage`) instead of the ticket of the group: who already comes (opens « Qui ? »), the word of the organizer (the description of the outing), then the days and the wishes as large tiles to tick.

- **One answer**: nothing is saved before « Je viens » (completed with the ticked days, `comeActionLabel`), « Peut-être » or « Je ne peux pas ». Ticking is optional. A ticked day takes the organizer's slot of that day.
- **Order**: the answer and its slots first (`respond_to_outing_invitation`), then the votes, because the database only lets someone who comes vote. If a vote fails, the answer stands and a toast says so.
- **Stamp** (`AnswerStamp`): shown once everything is saved, then the ticket of the group takes over (`STAMP_DURATION_MS`). Meanwhile the ticket is held on screen, even though the realtime refresh already says that the guest answered. With reduced motion the stamp appears without moving.
- **« Je ne peux pas »**: the ticket fades; ticking something or « Finalement, je viens » takes it back.
- Once the date is chosen, it replaces the days.

#### The ticket of the group (`components/group/`, `utils/groupTicketUtils.ts`)

Until the outing has a programme, whoever comes (the organizer included) sees one ticket (`GroupTicket`) whose parts show the answers, and lead to them:

- **« Avec »**: everybody invited with their answer. A member finds « Changer ma réponse » there, which opens « Qui ? » (`GroupPeople`). Who may invite does it from the page itself (`InvitePeople`, the same as in « Qui ? »): the stub becomes « Inviter Bob » as soon as a friend is chosen.
- **Reminder** (`useReminders`, `reminderStatus`): whoever comes taps a guest who has not answered to ask for their answer with a notification, at most once a day each (`remind_outing_guest`).
- **« Quand »** (`GroupDays`, `VoteCalendar`, `useMomentVotes`): the calendar of the creation (`WeekCalendar`, `DayPanel`), with the number of people who can under each day, per moment (`momentVotes`, read from everybody's slots). A ring marks mine, a flame the only moment in the lead (`leadingVote`: at least two people). A day opens on its three moments, with the faces of who can or « + Proposer ».
  - Any attendee votes and **proposes any day to come** until the date is chosen (`vote_outing_slots`). A vote takes the hours of the organizer for that moment, else the whole moment; one's exact hours (« Mes horaires ») are kept, and given back when a vote is taken back then cast again. A day proposed by a vote is withdrawn with its last one; the days of the organizer stay.
  - The organizer keeps the winner from the stub (« On dit vendredi soir ? »), or another one with « Garder un autre moment ». The outing starts at the first hour all its voters can (`MomentVote.slot`), else at the start of the moment.
  - While the page is open, « Malik propose dimanche aprem » tells what somebody else adds (`useProposalNews`).
- **« Envies »** (`GroupWishes`): one full-width line per choice (`VoteRow`, compact enough for a phone), ranked from the most wanted to the least (`rankChoices`: 1, 2, 2, 4), next to the faces of who wants it. A tap adds or removes one's own. The only one in the lead (`leadingId`: at least two people) is larger and crowned. Whoever declined is not counted any more. The lines slide to their new place, with a small arrow, once the votes are quiet for a moment (`useSettledRanking`), so that nothing moves under the finger. The places of a step of the thread use the same list.
- **Fill** of a part: the share of the group that answered. Its colour is quieter until it is complete.
- **Stub** (`groupAction`): the one thing to do next. A member says when they can, then what they like, then reads who decides. The organizer is offered the winner (« On dit samedi ? », then « On garde Resto et Bar ? »), without waiting for anybody.
- **The organizer's choice** (`useGroupDecision`): the moment with the most people; when level, the first day, then its latest moment (`proposedVote`); the most wanted wishes (`proposedWishIds`), none when more than three are level. « Garder un autre moment » / « Choisir autrement » turns the same calendar or lines into the choice, the wishes being numbered in the order they will be done, and is confirmed right next to them (`KeepButton`: « Garder samedi soir », in the panel of the day) while the stub waits; « Revenir aux votes » proposes the winner again.
- **« … »** (`GroupMenu`): renaming, rights of the guests and deletion (organizer), « Qui vient ? », details (« Quoi ? »).
- A programme, or the day of the outing (`canStartOuting`), replaces this ticket with the ticket of the steps.

#### The programme

With a programme, everybody has the ticket of the steps (`LiveTicket`, see « On the day »). An outing called off, or over for somebody who did not come, is a page to read (`OutingThread`). Both share the hook `useOutingThread` and the pure logic of `utils/threadUtils.ts`.

1. **Who**: « Qui vient ? ».
2. **Map** (`OutingMap`): places of the steps, options and wishes. A still preview (the page scrolls over it) and « Voir la carte » in full page. Hidden while no place has a known position: a free text has none, and a Google place only stores its ID.
3. **Each step** (`StepCard`; `LiveStep` and `StepOptions` on the ticket), in chronological order (hours are shown once the outing has a date):
   - `poll`: no place yet, or a question reopened. « On mange où ? » (`stepQuestion`) with **several options in the same step**; everybody ticks all the ones they like, « Proposer un autre lieu » (`IdeaSheet`: a name, the map or an address);
   - `fixed`: its place is known or decided. « Autre idée » turns it into a question whose first option is its current place;
   - `unavailable`: a question whose options are not loaded, with « Réessayer » after a failure (never shown as an empty question: an idea added there would reopen the choice);
   - `split`: **one group per chosen option**; a person is in one group only (`StepChoice.isGroup`), whoever did not choose follows the largest, anybody can join another.
     Those who can edit end a poll under the places (`StepDecision`): « Sélectionner le choix final » turns the list into the choice (`usePlacePick`), with the winner of the votes already ticked (`placeToKeep`), confirmed by « Garder Ramen Ya »; the only place proposed is kept in one tap; « Se séparer » is offered when no option suits everybody (`canSplitUp`): each person goes to the most wanted of their choices, and « Rester ensemble » gives all the votes back. « Rouvrir le choix » undoes it.

- **Invitee**: answers on their ticket (see « The ticket of a guest »). Once the outing has a programme or has begun, they get the ticket of the group (`LiveInvitation`, role `invitee`): « Tu viens ? », who comes, the word of the organizer and, while there is no date, the days to tick (`GuestDays`). They read the steps and the votes without acting; the stub is « Je viens », with « Peut-être » and « Je ne peux pas » under it (`answerActions`, the same as on the ticket of a guest). The answer is stamped, then the ticket becomes theirs. After « Je ne peux pas », « Finalement, je viens » stays available.
- **Hours** (`StepHourSheet`, those who can edit): the hour of a step to come is a button in the programme, and « Changer l’heure » on an opened step. Steps of 15 minutes, or half hours to pick from half a day before to half a day after, midnight included; whoever does not choose the day only gets the hours that keep the outing on it (`keepsOutingDay`: the day in Paris, as in the database, and no limit once the outing is in progress). The sheet says what else moves (`moveStepTo`): the next steps are pushed only as much as the step reaches them, and the outing still starts with its first step. A later start on the same day is saved with `postpone_outing`, which moves the steps in the database by the same rule; anything else goes through `apply_outing_planning`, in one transaction.
- **Map to pick a place** (`PlacePicker`, `usePlacePicker`): « Carte » in `IdeaSheet`. It opens on the places of the outing (else around the user, whose position is only asked for then; the map goes there when it arrives, unless the user has moved it meanwhile) and on the kind of place looked for (`categoryOfTheme`). A place already proposed gets a vote instead of a second option. Its places are its own (`useAreaPlaces`): the map tab does not change.
- **Sheet of a place** (`PlaceSheet`, over `PlaceInfoSheet` of the map): the photos, hours, reviews and contacts the map shows, before choosing. « ⓘ », right after the name, opens it from a voting line (`VoteList`, places and wishes) and from a place found by its name (`PlaceResults`), « Voir la fiche » from the map to pick a place and from a decided step (`PlaceActions`). It has « Itinéraire » and the button that does what a tap on the line does (`choiceActionTitle`: « Voter », « Choisir ce lieu »…). A private address (`OutingPlace.isPublic` off) has no sheet, so opening an outing never looks it up on Google or OpenStreetMap; only « Itinéraire » opens the maps app at its position.
- **Way back**: from an opened step, the arrow (and the Android button) leads to the programme, then out of the outing. The planning and the map tab lead back to the panel they were opened from (`useReturnSection`), and the map tab closes itself (`dismissTo`) rather than opening the outing a second time.
- **Ideas** (`IdeaSheet`, `usePlaceIdeas`): general ideas, free text, or a place found by name (Crazer's places around the user, and the map's search provider, which only gets the centre of the map rounded to about 1 km, never the user's position). While the map shows a whole country, Crazer's places are searched everywhere.
- **Addresses** (`components/address/`, `savedAddressesService`): « Soirée chez Tom » can have a precise address. `AddressSheet`, the same at the creation and in an existing outing, asks for a name and an address picked in a search (`useAddressSearch`, Photon houses and streets; a street whose houses are not on the map keeps the number typed). It is saved at once as a **private place** (`places.is_public = false`, `private_places` migration): the map and the search never show it, and only the members of an outing its owner belongs to, and where it is proposed, read it (not those who declined). « Tes adresses » (`SavedAddresses`) offers them again next time, and deletes them: the proposals stay, without the address.
- **Data** (`outing_step_choices`, `outing_step_several_votes` migrations): `outing_step_options` and `outing_step_votes` are read by the members and written only through RPCs: `propose_step_option`, `choose_step_option` (attendees), `decide_outing_step`, `reopen_outing_step` (those who can edit). `planned_outings.choice_status` is `NULL`, `open`, `decided` or `split`; `place_id` is the place of the decided option, `NULL` while open or split. `outing_map_places` returns the places with their coordinates, and whether they are public (`outing_places_visibility`).
- Live: `stepChoicesService.subscribeToSteps` (outing, steps, options, choices), besides the scheduling and activities subscriptions.
- Known limits: one continuous slot per day and per member.

#### On the day (`useOutingLive`, `utils/liveUtils.ts`, `outing_live` migration)

The ticket lives the outing (`LiveTicket`, `useLiveTicket`, `isAtLiveStage`); nothing starts or ends by itself. The same ticket shows the programme before the day (`liveStage`): its stub leads to the days while there is no date, then to the first place left to vote, then gives the meeting time. Those who have not answered follow it, read only, on the same ticket (`LiveInvitation`).

- **Parts** (`liveTicketParts`, `TicketStrip`): one per step, full once done, filling up with the people there, empty when to come; they scroll when there are too many, and « + » (`NextCard`) adds one. Any step can be opened (`LiveStep`).
- **Programme** (`LivePlan`, `StepSummaryRow`): one line per step. Places proposed are counted (« 3 propositions ») and a badge says what is expected (`proposalTask`): « À choisir » for those who can edit until a place is kept, « À voter » for the others until they did.
- **Stub** (`liveAction`): « C'est parti ! », « J'y suis », « On va au resto »…, then « Finir la sortie » (« Je rentre » for a guest). On another step: « On y va maintenant », or « Revenir à maintenant ». The rest is behind « … » (`LiveMenuActions`).
- **Where to go** (`StepOptions`): « Ensuite, on mange où ? » is voted from the step in progress. When the organizer moves on, the winner is decided (`winningOption`); level, the question stays open. Those who can edit also keep a place for everybody or split the group (`StepDecision`).
- **Who is there** (`PresenceLane`): the faces move from « En route » to « Sur place ».

- **« C'est parti ! »**: offered to any attendee on the day of the outing (and until 12 h after its time, for a late start). `outings.status` becomes `ongoing` and the first step begins.
- **Done, in progress, to come**: from `planned_outings.started_at` / `finished_at` (`stepPhase`). A started step takes the real time as its `scheduled_for`, so the planning, the agenda and the home agree. The hours say how long is left, or how late the group is (`useNow`, every 30 s). The page is also reloaded at that pace and when the app comes back, for a phone that missed live updates in a pocket (`refreshOuting`, silent: a form being edited keeps its state and its error).
- **In progress**: who is there, on the way or gone home (`outing_presences`), « J'y suis » (names the step on screen: refused, then refreshed, when the group has already left it), « Itinéraire » (opens the maps app; the place of the user's own group after a split).
- **To come**: « On y va maintenant » on any step (it finishes the one in progress, everybody is on the way again), « +30 min » (those who can edit; from now when the step is already late; pushes the next steps only as much as needed), another idea, or removing it. « Et après ? » adds a step on the spot, never in the past.
- **« Je rentre » / « Je reviens »** for oneself; **« Finir la sortie »** for everybody: the organizer, or any attendee once the organizer went home or forgot the outing (`isForgottenOuting`: 24 h after the last moment planned, `outings.lasts_until`; the home stops putting it forward too). « En fait, on continue » (from the day of the outing, for the same period: `isLongPast`) goes back to the step it ended with (`planned_outings.ended_outing`), however it was ended: here or from its status.
- **Over** (`SouvenirTicket`, `keptSteps`): the ticket unfolds, stamped « On y était », with what the group did; the steps not started stay in the database. « On remet ça ? » prepares a new outing with the friends who came and what they did, places included except the private addresses of the others, already chosen (`repeatUtils`), nothing being created before it is sent. The places are loaded first when they are not there yet (`loadSteps`); if they cannot be, it says so instead of leaving them out. « … » opens the « Quoi ? » panel: description and status (editable by the organizer), steps to read. Set back to « Planifiée » or « Brouillon », the outing has nothing in progress any more, and gets back its planned date and the planned time of its step (kept aside in `outing_planned_times`, read by the database only). Set « En cours » by hand without a date, it begins now.
- **Cancelled** (`CancelledCard`): « Sortie annulée » with the date it had; the steps are only to read, as in the « Quoi ? » panel.
- A step marked « Passée » is left out of the thread and never started (`isKeptStep`). It takes no room in the planning nor in the programme, its place leaves the map, and its wish can be placed again.
- A step on another day than the one before says its day (« dim. 15 nov. · 11:00 », `stepDayLabel`).
- **« Planifier la journée » during the outing**: what has started stays where it is, only the steps to come are moved, after the one in progress and never in the past (after midnight included, when the suggestion does not wait for the evening); a step added from « Quoi ? » or the map follows the same rule (`notInThePast`).
- Any attendee moves the outing forward, those who can edit it delay a step; writes go through the RPCs `start_outing`, `start_outing_step`, `delay_outing_step`, `set_outing_presence`, `finish_outing`, `resume_outing` (`outingLiveService`, `useOutingLiveStore`). Presences are declared by hand: no position is read or shared.
- Known limits: nobody is notified outside the page; a move tapped by mistake cannot be undone; there is no « on sort maintenant » creation yet.

### Hub shell (`useOutingHub`)

- The organizer renames the outing in place (`OutingHubTitle`, saved on blur), at the top of the page to read or in the menu of the ticket; members see the name.
- The organizer can delete the outing (whatever its status: cancelled, finished…) with « Supprimer la sortie » (`DeleteOutingButton`, at the bottom of the page to read or in the menu of the ticket), behind a `ConfirmDialog`; on success the hub closes, on failure a toast is shown. Without it, finished / cancelled outings stayed in the list forever.
- `useOutingHub(outingId)` combines `useOutingScheduling` (realtime on participants, candidate days and availabilities) with the answers and activities, reloaded each time the hub gets the focus (`useFocusEffect`), and by « Réessayer » after a failure (`reload`: everything, the steps included). While the hub is open, its outing is **selected** in `useOutingsStore` (that store keeps the steps of the selected outing only, and the planning refreshes them for it).
- Panels show the result of their own actions inline (`PanelFeedback` + `InlineAlert`), because a toast is drawn under an open modal. Screens opened from a panel (tie-break, planning, map, new outing) close the panel first, because a screen pushed under a modal stays hidden.
- Known limit: errors reported by toasts from reused hooks (vote, proposal, type change) are drawn under the modal.

### « Quand ? » (`WhenPanel`, `useWhenPanel`)

Opened from the « Quand ? » card. Saved with « Enregistrer »:

- **Jours possibles**: the organizer picks them in a month calendar while no day is chosen (`set_outing_days` through `useOutingSchedulingStore.saveDays`, which applies the days added and removed to the latest ones, so that a day a friend proposed meanwhile stays); an added day is ticked in the organizer's own slots with the default 18:00–23:00. Others see the days as chips.
- **Mes dispos** (`MySlotsEditor`): for each day, available or not, and one or several separate slots (`DaySlotsField`, `set_my_outing_slots` through `saveMySlots`; slots that touch or overlap are saved as one). Organizer and members who said yes / « peut-être » only; a pending invitee is asked to answer the invitation first.
- **Créneaux communs par jour**: live recap (`computeDayRecaps`, `DayRecapRow`). Dates are never voted: the app intersects the slots of `accepted` / `maybe` members per day. The organizer taps « Choisir ce jour » (`useDayChoice`, with « Continuer sans tout le monde ? » while invitees have not answered): `start_date` = day + start of the common slot, the longest one when there are several (the button then names its moment, `keptMoment`), status `planned`. « Changer de jour » clears the date (status back to `draft`) so that the days can be edited again — the database refuses any change of the days while a date is chosen, and the removal of a day whose activity is placed in the planning.
- Drafts follow the saved data until the user edits them (so data loaded after the panel opened is not mistaken for « no day »), and are reset each time the panel opens. A failed « Choisir ce jour » is reported in the panel.

### « Qui vient ? » (`WhoPanel`)

- **Ma réponse** (members only, `useMyAnswer`, `MyAnswerSection`): « Je viens » / « Peut-être » / « Je ne viens pas » through `respond_to_outing_invitation`. The member's current slots are sent again with the answer, because the RPC replaces them (« Je ne viens pas » deletes them). Once the outing is over or cancelled, answers no longer change (`canAnswer`).
- Members by their faces with their answer (`MembersGrid`), faded until they say they come.
- **À inviter** (those who may invite, `useInviteFriends`): chosen as for a new outing (`FriendPicker`: search, groups, grid), then sent by « Inviter Jade » / « Inviter 3 amis ». Groups are used there, not edited, and only show the members left to invite. It offers the accepted friends who are not members yet, or who declined, through `invite_to_outing` (`useOutingSchedulingStore.inviteFriends`).

### « Quoi ? » (`WhatPanel`)

Opened from « Envies et programme en détail » / « Changer le programme ». One scrolling page with four sections (`components/hub/what/`):

- **Type et questions** (`WhatQuestionsSection`, `useOutingQuestions`): see below. `submit` resolves with `'saved' | 'invalid' | 'failed'`.
- **Détails** (`WhatDetailsSection`): description and status, edited by the organizer (« Enregistrer les détails »; the status is only sent when it was changed there), read by the members.
- **Activités** (`WhatActivitiesSection`, `useActivityVotes`, `ActivityVotesContent`): the pool, see below.
- **Programme** (`WhatStepsSection`): the steps timeline (`PlannedOutingsTimeline`, drop zones from `renderDropSlot`; without the right to edit, only the steps added by the user open); a new or tapped step opens `PlannedOutingEditForm` in a nested `slideOver` page, which only sends the fields that were changed (the group may have moved or renamed the step meanwhile); « Planifier la journée » opens the planning.

---

## 🧭 Outing type and guided questions

1. **Type** (organizer only): `precise`, `one_day` or `holidays`, stored in `outings.outing_type` (`OutingTypeStep`). « Changer » resets it to `NULL`; a member sees a waiting message until it is chosen.
2. **Questions** per type, stored per member in `outing_answers` (`OutingQuestionsFields`):

| Type       | Questions                                                                                                 | Required to save        |
| :--------- | :-------------------------------------------------------------------------------------------------------- | :---------------------- |
| `precise`  | Type d'activité · lieu · heure · manger avant ? (« Partant ? » is the invitation answer, not asked again) | nothing                 |
| `one_day`  | Préférences de la journée (matin, après-midi, soirée, dehors, à l'abri, actif, tranquille)                | at least one preference |
| `holidays` | Période · budget · envies                                                                                 | period                  |

Design choices (simplest option, easy to refine later):

- Answers are **per member**: « n / m ont répondu » counts answers saved by accepted or « peut-être » participants. A single-choice answer is cleared by pressing it again; a failed loading shows an error instead of a blank form. There is no aggregation of answers yet.
- « Heure » is a set of preset start times (`PREFERRED_TIME_OPTIONS`), « lieu » a free-text wish (≤ 200 characters). « Période » uses the shared `MultiDateCalendar` (first and last picked days). « Budget » is a 3-level scale.
- Answers of an unused type are kept in the row when the type is changed, but ignored by the UI.
- Saving is update-then-insert (`outingAnswersService.saveMyAnswers`) because `outing_id` / `user_id` are not updatable columns; a unique violation from a concurrent save is retried as an update.

## 🗳️ Activity pool, votes and programme

Data: `activityVotesService`, `useActivityVotesStore`, hook `useActivityVotes`; ranking in `utils/activityUtils.ts` (`rankActivities`); placement in `utils/programmeUtils.ts` and `hooks/useProgrammePlacement.ts`; drag-and-drop in `components/hub/what/ProgrammeDragContext.tsx` / `ProgrammeDragParts.tsx` (geometry in `utils/dragUtils.ts`).

- **The pool**: the activities proposed for the outing, with no day and no « retained » flag (`activity_pool` migration; the `day` / `chosen` columns stay in the database, unused, for already-installed app versions). Any attendee adds one with **« + Activité perso »** (`ProposeActivityForm` in a `slideOver` page: title ≤ 120, optional note ≤ 300) or **« 🗺️ Chercher sur la carte »** (a place picked on the map, see the entry points). The pool lists them best score first; the author or the organizer can delete a proposal.
- **Place of an activity**: only a proposal made from the map is linked to a place (`outing_activities.place_id`, stored through `ensurePlaceExists`; a Google place keeps only its place ID). The card shows « 📍 name · address » through `PlaceNameLabel` (carte): Google places are resolved live and credited « Google Maps ».
- **Votes**: « Partant » (2 points) or « Peut-être » (1 point); pressing the current vote again removes it. Results are live (`subscribeToActivities`). There is no « Retenir », tie-break nor draw any more: the group composes the programme directly.
- **To the programme** (any attendee, `place_outing_activity`): drag the « ⠿ » handle of a pool card onto a drop zone of « Programme » (zones appear between the steps while dragging; the page stops scrolling and scrolls by itself near its top / bottom edge; on web, text selection is off during the drag), or tap **« → Programme »** (after the last step). The new step (60 min, title / note / place of the activity) starts when the closest kept step above it ends (neither cancelled nor skipped) (or at the next step's time when dropped first; on the outing date, else the first candidate day at 18:00, in an empty programme) (`placementAt`). The database moves the steps it overlaps, in cascade and only as much as needed: a step after a free gap keeps its time. The drag handle is injected by the hub (`renderDragHandle`), so `ActivityVotesContent` does not depend on the drag. A placed activity leaves the pool; deleting or cancelling its step puts it back.
- Known limit: errors from reused hooks (vote, proposal) are toasts drawn under the panel; a failed placement is shown in the panel.

## 🕒 Planning of the day

`OutingPlanning` (`useOutingPlanning`, `useOutingPlanningStore`, `outingPlanningService`, pure logic in `utils/planningUtils.ts` for the view of a day, `utils/scheduleUtils.ts` for its changes).

- The planning _is_ the outing's `planned_outings` of the selected day (the « Programme » steps). An activity of the pool becomes a step through `place_outing_activity` (« Placer » lists the pool activities not placed yet); manual steps appear too; cancelled and skipped steps are left out. « ✨ Proposer des horaires » packs the day's steps only, it never adds pool activities.
- Suggested start: the earliest slot start at which more than half of the attendees of the day are available (`suggestStartTime`), leaving out the slots over by the time chosen for the outing; 18:00 when nobody gave a slot.
- Who comes to each step (`computeAttendance`): present, arrives late, leaves early or not available, with a warning per step.
- The organizer orders (« ✨ Proposer des horaires », ↑ / ↓, « Durée », « Placer »); everything is saved in one transaction (`apply_outing_planning`). The guests who can edit do it too, except on a day before the one of the outing, which they only read unless they choose the day (`canPlanDay`).
- Late arrival: each attendee sets « Mes horaires ce jour-là » (`DaySlotsField`, `set_my_outing_slots`).
- Live through realtime on `planned_outings`, `outing_activities`, `outing_availabilities` and `outing_participants`.

## 📆 Outings without a date

`outings.start_date` is `NULL` until a day is chosen (candidate days are in `outing_days`).

- `OutingCard` and the home « À venir » list show « Date à définir »; `fetchMyOutings` lists undated outings first, the last created on top.
- Default date of a new step (`resolveStepBaseDate` / `useStepBaseDate`): the outing's `start_date`; for an undated outing, the first planned step's date, else the first candidate day at 18:00, else now. Never in the past during the outing.

## 👀 Outings the user does not attend

`useOutingSchedulingStore.nonAttendingOutingIds` lists the outings where the user's participation is `invited` or `declined`. `useVisibleOutings()` removes them from every « my outings » list (home, Sorties tab, map outing picker), so a pending invitation only appears in the invitations section.

---

## 🏗️ Structure

```
src/features/outings/
├── components/
│   ├── hub/                       # Outing hub (creation and edition)
│   │   ├── CreateOutingScreen.tsx # Creation: header, footer and current step
│   │   ├── OutingHub.tsx, OutingHubPanels.tsx, OutingHubTitle.tsx
│   │   ├── WhenPanel.tsx, MySlotsEditor.tsx
│   │   ├── WhoPanel.tsx, MyAnswerSection.tsx
│   │   ├── WhatPanel.tsx
│   │   └── what/                  # WhatQuestionsSection, WhatActivitiesSection, WhatDetailsSection, WhatStepsSection,
│   │                              # ProgrammeDragContext / ProgrammeDragParts (pool → programme drag-and-drop)
│   ├── live/                      # Ticket of the steps: LiveTicket (LiveTicketBody, LiveMenu), LiveInvitation, LivePlan, LiveNow,
│   │                              # LiveStep, StepOptions, StepDecision, StepHourSheet, HourStrip, PresenceLane
│   ├── souvenir/                  # Ticket once it is over: SouvenirTicket, SouvenirBody
│   ├── thread/                    # Page to read: OutingThread, ThreadSteps, its cards (StepCard, DoneStepCard, LiveCards);
│   │                              # shared with the ticket: NextCard, ThreadSheets, OutingMap
│   ├── creation/                  # CreationHeader, CreationTicket, CreationPage (FriendPicker, FriendsPlaceholder, FriendTile, GroupTile, GroupEditor, WhenPicker and its
│   │                              # DayShortcuts, DayCell, DayMomentsPanel, MomentButton), FlightLayer, Sparks, WishesStep (WishTile, AddWishTile), InvitationStep (InvitationTicket,
│   │                              # InvitationBody, InvitationRow, InvitationNote, InvitationDetails)
│   ├── sending/                   # SendingScene (SendingSeat, FlyingTicket, SendingCard, SendingCaption), TornTicket
│   ├── group/                     # GroupTicket: GroupPeople, GroupDays (VoteCalendar, VoteDayCell, MomentVoteButton, LeaderBadge) and GroupWishes (VoteList, SlidingLine, VoteRow, VoteMark, VoterFaces, PickSwitch), GroupMenu
│   ├── CheckBadge.tsx             # Round check over something chosen
│   ├── ticket/                    # Ticket (TicketPart, TicketPartMarks), TicketFrame (stub), FoldedTicket (in a list), Perforation (DashedLine), TileGrid, TicketTokens (faces, days, wishes), SkyFill
│   ├── address/                   # AddressSheet (an idea at an address), SavedAddresses
│   ├── scheduling/                # Invitations, days, availabilities
│   │   ├── DayRecapRow.tsx, WeekCalendar.tsx, DayPanel.tsx, DaySlotsField.tsx, InvitePeople.tsx, MembersGrid.tsx, PersonTile.tsx, ParticipantAvatars.tsx
│   │   └── InvitationCard.tsx, PendingInvitationsSection.tsx
│   ├── questions/                 # OutingTypeStep, OutingQuestionsFields, Precise/OneDay/HolidaysQuestions
│   ├── activities/                # ActivityVotesContent (pool), ActivityVoteCard, ProposeActivityForm,
│   │                              # ProposePlaceActivityModal (map)
│   ├── planning/                  # OutingPlanning and its cards
│   ├── card/                      # An outing in a list: OutingCard, OutingStub, OutingThemes, OutingCompany
│   ├── FaceStack.tsx              # Faces over one another
│   ├── PlannedOutingsTimeline.tsx, TimelineStep.tsx
│   └── PlannedOutingEditForm.tsx, PlannedOutingFormActions.tsx, DurationField.tsx
├── hooks/                         # useOutingHub, useCreateOuting, useTicketFlights, useHop, useFriendSelection, useDayProposals, useGuestRightsDraft, useWhenPanel, useDayChoice, useMyAnswer,
│                                  # useAcceptedFriends, useMomentVotes, useProposalNews, useSettledRanking, useStackedLayout, useReminders, useInviteFriends, useOutingScheduling, useOutingThread, useOutingLive, useNow, usePlaceIdeas, useOutingQuestions,
│                                  # useActivityVotes, useProgrammePlacement, useOutingPlanning, useOutingPlannedOutings, …
├── services/                      # outingService, outingSchedulingService, outingAnswersService,
│                                  # activityVotesService, stepChoicesService, outingLiveService, outingPlanningService, outingSummariesService, profileService, stepBaseDate
├── store/                         # useOutingsStore, useOutingSchedulingStore, useOutingAnswersStore,
│                                  # useActivityVotesStore, useStepChoicesStore, useOutingLiveStore, useOutingPlanningStore, useOutingSummariesStore
├── types/                         # creation, flight, sending, hub, scheduling, questions, activities, planning, thread, live, outingSummary
├── utils/                         # attempt, hubSummaryUtils, availabilityUtils, slotUtils, momentVoteUtils, rankingUtils, reminderUtils, timeUtils, answersUtils, activityUtils, planningUtils, scheduleUtils,
│                                  # programmeUtils, dragUtils, momentUtils, wishUtils, proposalCalendarUtils,
│                                  # illustrationUtils (icon and color of a moment, wish, person), creationDrawing, threadUtils, liveUtils, stepMoveUtils, outingSummaryUtils
├── constants.ts, questionOptions.ts
├── __tests__/
└── index.ts                       # Public API (barrel)
```

## 🧩 Shared UI kit

Screens use `@/shared/components`: `AppModal` (`slideOver` for the hub panels, `sheet`, `center`), `TextField`, `ChipGroup`, `MultiDateCalendar`, `TimeRangeField`, `Checkbox`, `InlineAlert`, `ConfirmDialog`, `Card`, `Button`. Deleting a step asks for a confirmation through `ConfirmDialog` (`confirm-delete-planned`).

## 🧪 Tests

```bash
npm test -- --testPathPattern="outings"
npm run db:test   # pgTAP: supabase/tests/database/*.test.sql (local stack)
```

Store actions `updateOuting`, `updatePlannedOuting` and `deletePlannedOuting` do not throw: they return `null` / `false` and keep the message in `error`. Scheduling, answers and votes actions throw on failure.
