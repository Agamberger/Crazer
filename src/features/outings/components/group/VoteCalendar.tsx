import React, { useState } from 'react';
import { MomentChoice, MomentVote } from '../../types/groupTicket';
import { DayKey } from '../../types/scheduling';
import { DAY_MOMENTS, isMomentPast } from '../../utils/momentUtils';
import { choiceId, findVote, isSameChoice, leadingVote } from '../../utils/momentVoteUtils';
import { weekOffsetOf } from '../../utils/proposalCalendarUtils';
import { DayPanel, DayPanelProps } from '../scheduling/DayPanel';
import { WeekCalendar } from '../scheduling/WeekCalendar';
import { MomentVoteButton } from './MomentVoteButton';
import { VoteDayCell } from './VoteDayCell';

export interface VoteCalendarProps {
  votes: ReadonlyArray<MomentVote>;
  /** Number of people the voters are counted against. */
  total: number;
  now: Date;
  /** Mine, or the one being kept. */
  isMarked: (vote: MomentVote) => boolean;
  /**
   * The organizer keeps a moment for everybody: only those somebody can may be tapped, and the
   * choice is confirmed under them. `null` while the group votes.
   */
  keeping: { choice: MomentChoice | null; button: React.ReactElement } | null;
  disabled: boolean;
  onPressMoment: (choice: MomentChoice) => void;
  onPanelShown: DayPanelProps['onShown'];
}

/** The weeks to come with the votes of the group; a day opens on its three moments. */
export const VoteCalendar: React.FC<VoteCalendarProps> = ({
  votes,
  total,
  now,
  isMarked,
  keeping,
  disabled,
  onPressMoment,
  onPanelShown,
}) => {
  const leader = leadingVote(votes);
  const [activeDay, setActiveDay] = useState<DayKey | null>((leader ?? votes[0])?.day ?? null);
  const [weekOffset, setWeekOffset] = useState(() =>
    activeDay ? weekOffsetOf(now, activeDay) : 0,
  );

  const openDay = activeDay ?? keeping?.choice?.day ?? null;

  return (
    <WeekCalendar
      today={now}
      weekOffset={weekOffset}
      onChangeWeekOffset={setWeekOffset}
      activeDay={openDay}
      testID="vote-calendar"
      renderDay={(day, position) => {
        const dayVotes = votes.filter((vote) => vote.day === day);
        return (
          <VoteDayCell
            day={day}
            votes={dayVotes}
            isMarked={dayVotes.some(isMarked)}
            isLeading={leader?.day === day}
            {...position}
            onPress={() => setActiveDay(position.isActive && !keeping ? null : day)}
          />
        );
      }}
      renderPanel={(day, column) => (
        <DayPanel
          day={day}
          now={now}
          column={column}
          onShown={onPanelShown}
          footer={keeping?.button}
        >
          {DAY_MOMENTS.map(({ value: moment, label }) => {
            const choice = { day, moment };
            const vote = findVote(votes, choice);
            return (
              <MomentVoteButton
                key={choiceId(choice)}
                choice={choice}
                label={label}
                voters={vote?.voters ?? []}
                total={total}
                isMarked={vote !== undefined && isMarked(vote)}
                isLeading={isSameChoice(leader, choice)}
                isPast={isMomentPast(day, moment, now)}
                disabled={disabled || (keeping !== null && !vote)}
                onPress={() => onPressMoment(choice)}
              />
            );
          })}
        </DayPanel>
      )}
    />
  );
};
