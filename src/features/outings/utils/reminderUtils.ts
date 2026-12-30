import { OutingMember } from '../types/scheduling';

const REMINDER_INTERVAL_MS = 24 * 60 * 60 * 1000;

/** `ready`: can be reminded; `sent`: already was within a day; `null`: nothing to ask. */
export type ReminderStatus = 'ready' | 'sent' | null;

/** Whether the organizer can ask a guest for their answer: once a day, until they give one. */
export const reminderStatus = (
  { status, remindedAt }: Pick<OutingMember, 'status' | 'remindedAt'>,
  now: Date,
): ReminderStatus => {
  if (status !== 'invited') return null;
  const isRecent =
    remindedAt !== undefined &&
    now.getTime() - new Date(remindedAt).getTime() < REMINDER_INTERVAL_MS;
  return isRecent ? 'sent' : 'ready';
};
