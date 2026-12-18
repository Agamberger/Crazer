# 📆 Feature: Device calendar (Agenda de l'appareil)

Connects **Crazer** to the calendars of the phone (Apple Calendar, Google, Exchange… whatever the OS exposes) through [`expo-calendar`](https://docs.expo.dev/versions/latest/sdk/calendar/). Everything happens **on the device**: events are never sent to Supabase nor to any other service.

| Need                          | Where                                                                                                                                          |
| :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| See what is already planned   | `CalendarAssistant`, in the hub › « Quand ? » › « Mes dispos » (organizer and members who can give slots, while no date is chosen)           |
| Find the best moment          | Same block: free slot per day, « Meilleur jour » badge, « Remplir mes dispos avec mon agenda »                                                 |
| Add an outing to the calendar | `AddToCalendarButton`, in « Quand ? » once the date is chosen                                                                                  |

Not available on **web** (no device calendar): the components render nothing and the service reports `unsupported`.

## 📂 Files

| File                                    | Role                                                                                                                                  |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `services/deviceCalendarService.ts`     | Only module that touches `expo-calendar`: permission, calendars, events (`fetchDeviceEvents`), `addEventToCalendar`.                  |
| `store/useDeviceCalendarStore.ts`       | Access state, writable calendars, calendar chosen to receive outings (AsyncStorage, device-local).                                    |
| `utils/busyUtils.ts`                    | Pure logic: busy intervals, free windows, `suggestDaySlot`, `suggestSlots`, `pickBestDay`, `findConflicts`.                           |
| `hooks/useCalendarAssistant.ts`         | Reads the events around the candidate days and returns suggestions + best day. Does nothing until the permission is granted.          |
| `hooks/useAddToCalendar.ts`             | Asks for the permission if needed, adds the event, returns the result (shown inline: a toast would hide under the modal).             |

## 🧠 « Best moment » rules

- Only **timed** events that make the person **busy** count: all-day events (birthdays, holidays) and events marked « free » are ignored; events crossing midnight are clipped to the day.
- A day is looked at between **8:00 and 23:00**. A slot must last at least **2 h** and is capped at **5 h** (the person can trim it).
- The free part of the **evening (18:00–23:00)** is proposed first; otherwise the longest free window of the day; otherwise no slot (the day is then « pas de créneau libre », and the shortcut removes the availability of that day).
- Best day = longest slot, evenings counting double, earliest on a tie.
- The shortcut only fills the **draft**: nothing is saved until « Enregistrer ».

## 🔐 Permissions and privacy

- iOS: `NSCalendarsFullAccessUsageDescription` (plugin `expo-calendar` in `app.json`, French text). Android: `READ_CALENDAR` / `WRITE_CALENDAR`. The permission is requested only when the person taps « Connecter mon agenda » or « Ajouter à mon agenda ».
- Refused: the block points to the system settings (`Linking.openSettings`).
- The event added to the calendar has the outing title, the date (common slot end, else +3 h) and the description as notes.
- Native module: needs a **development build** (`npx expo run:ios` / `run:android`), not Expo Go.

## 🧪 Tests

`npm test -- device-calendar` covers the pure logic, the service (mocked native module), the store, both components and the integration in `WhenPanel` (`outings/__tests__/WhenPanelCalendar.test.tsx`). `expo-calendar` is mocked globally in `jest.setup.js`.
