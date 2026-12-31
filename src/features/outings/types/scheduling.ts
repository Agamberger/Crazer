import { TimeRange } from '@/shared/components';
import { OutingRow, OutingType, ParticipantStatus } from '@/shared/types';
import { TicketPerson } from './creation';

/** Local calendar day, formatted `YYYY-MM-DD`. */
export type DayKey = string;

/** Candidate days to add (`true`) or to remove (`false`); the others stay as they are. */
export type DayChanges = Readonly<Record<DayKey, boolean>>;

/** Separate slots of each day, in order; no entry for a day without any. */
export type DaySlots = Record<DayKey, TimeRange[]>;

/** One availability slot for one day (`HH:mm` times). */
export interface AvailabilitySlot extends TimeRange {
  day: DayKey;
}

/** One of a member's availability slots, as stored in `outing_availabilities`. */
export interface MemberAvailability extends AvailabilitySlot {
  userId: string;
}

/** A participant of an outing, with the profile data needed by the UI. */
export interface OutingMember {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  status: ParticipantStatus;
  isOrganizer: boolean;
  /** Who invited them, when it was not the organizer. */
  invitedBy?: string;
  /** Last time they were asked for their answer, if ever. */
  remindedAt?: string;
}

/** Live recap of one candidate day: who is available and their common slots. */
export interface DayRecap {
  day: DayKey;
  availableMembers: OutingMember[];
  /** Times when all of them are available, none when their slots do not overlap. */
  commonSlots: TimeRange[];
  /** The common slot kept when the day is chosen: the longest one. */
  commonSlot: TimeRange | null;
}

/** Everything needed to display the scheduling of one outing. */
export interface OutingScheduling {
  days: DayKey[];
  availabilities: MemberAvailability[];
  members: OutingMember[];
}

/** A pending invitation received by the current user. */
export interface OutingInvitation {
  outing: OutingRow;
  /** Who sent it: the organizer, or a guest who may invite. */
  invitedBy: TicketPerson;
  /** Days proposed, in order. */
  proposedDays: DayKey[];
  invitedAt: string;
}

/** Data collected by the creation wizard. */
export interface OutingDraft {
  title: string;
  /** Chosen right after the name; `null` until picked. */
  outingType: OutingType | null;
  days: DayKey[];
  slots: DaySlots;
  inviteeIds: string[];
}
