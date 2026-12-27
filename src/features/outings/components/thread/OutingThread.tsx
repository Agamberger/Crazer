import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useDayChoice } from '../../hooks/useDayChoice';
import { UseOutingHubResult } from '../../hooks/useOutingHub';
import { useOutingLive } from '../../hooks/useOutingLive';
import { useOutingThread } from '../../hooks/useOutingThread';
import { HubSection } from '../../types/hub';
import { ParticipantAvatars } from '../scheduling/ParticipantAvatars';
import { CancelledCard, EndCard, LiveExit, StartCard } from './LiveCards';
import { NextCard } from './NextCard';
import { OutingMap } from './OutingMap';
import { ThreadSheet, ThreadSheets } from './ThreadSheets';
import { ThreadSteps } from './ThreadSteps';
import { WhenCard } from './WhenCard';
import { WishesCard } from './WishesCard';

export interface OutingThreadProps {
  outing: OutingRow;
  hub: UseOutingHubResult;
  onOpenSection: (section: HubSection) => void;
}

/**
 * Everything about an outing in one thread, in the order it happens: who comes, where, when,
 * what, each step, then what could follow. On the day, the same thread shows what is done, in
 * progress and to come. Nothing blocks anything: each card can be answered,
 * decided or left open at any time.
 */
export const OutingThread: React.FC<OutingThreadProps> = ({ outing, hub, onOpenSection }) => {
  const { isOrganizer, userId, recaps, pendingCount, scheduling } = hub;
  const thread = useOutingThread(outing, scheduling, userId);
  const { steps, wishes, members, canTakePart, isSaving } = thread;
  const live = useOutingLive(outing, members, userId);
  const isCancelled = outing.status === 'cancelled';
  const isClosed = live.isOver || isCancelled;
  /** The programme can still change. */
  const isOpen = canTakePart && !isClosed;
  // The people who have not answered are shown in the sheet: no second confirmation.
  const { chooseDay } = useDayChoice(outing.id, 0, () => undefined);
  const [sheet, setSheet] = useState<ThreadSheet | null>(null);

  return (
    <View style={styles.thread}>
      <View style={styles.people}>
        <ParticipantAvatars members={members} testID="hub-who-avatars" />
        <Button
          title={isOrganizer ? 'Inviter' : 'Qui vient ?'}
          leftIcon="people-outline"
          variant="outline"
          size="sm"
          onPress={() => onOpenSection('who')}
          testID="hub-row-who"
        />
      </View>

      <OutingMap places={thread.places} />

      {live.canStart && canTakePart ? <StartCard live={live} steps={steps} /> : null}
      {live.isOver ? <EndCard live={live} steps={steps} /> : null}

      {isCancelled ? <CancelledCard startDate={outing.start_date} /> : null}

      {live.isLive || isClosed ? null : (
        <WhenCard
          outing={outing}
          recaps={recaps}
          myDays={thread.myDays}
          isOrganizer={isOrganizer}
          canTakePart={canTakePart}
          disabled={thread.isSavingDays}
          onToggleDay={(day) => void thread.toggleDay(day)}
          onOpenDetails={() => onOpenSection('when')}
          onDecide={() => setSheet({ kind: 'decide-day' })}
        />
      )}

      {steps.length === 0 && !isClosed ? (
        <WishesCard
          wishes={wishes}
          members={members}
          isOrganizer={isOrganizer}
          canTakePart={canTakePart}
          disabled={isSaving}
          onToggle={(id) => void thread.toggleWish(id)}
          onAdd={() => setSheet({ kind: 'add-wish' })}
          onDecide={() => setSheet({ kind: 'decide-wishes' })}
        />
      ) : null}

      <ThreadSteps
        thread={isCancelled ? { ...thread, canTakePart: false } : thread}
        live={live}
        userId={userId}
        isOrganizer={isOrganizer && !isCancelled}
        startDate={outing.start_date}
        onOpenSheet={setSheet}
      />

      {(steps.length > 0 || live.isLive) && isOpen ? (
        <NextCard
          wishes={wishes}
          placedTitles={steps.map(({ step }) => step.question_title ?? step.title)}
          disabled={isSaving}
          onAddWish={(id) => void thread.addSteps([id])}
          onAddIdea={(title) => void thread.addNext(title, null)}
          onOther={() => setSheet({ kind: 'add-next' })}
        />
      ) : null}

      {isOpen || isClosed ? (
        <Button
          title={
            isClosed
              ? 'Détails de la sortie'
              : steps.length > 0
                ? 'Changer le programme'
                : 'Envies et programme en détail'
          }
          variant="ghost"
          onPress={() => onOpenSection('what')}
          testID="hub-row-what"
        />
      ) : null}

      {live.isLive ? <LiveExit live={live} /> : null}

      <ThreadSheets
        sheet={sheet}
        thread={thread}
        recaps={recaps}
        pendingCount={pendingCount}
        onChooseDay={chooseDay}
        onClose={() => setSheet(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  people: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  thread: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
});
