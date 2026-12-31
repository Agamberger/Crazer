import React, { useState } from 'react';
import { View } from 'react-native';
import { AppModal, AppText, Button, IconButton } from '@/shared/components';
import { makeStyles, radii, spacing } from '@/shared/theme';
import { OutingRow, PlannedOutingRow } from '@/shared/types';
import { useStepMove } from '../../hooks/useStepMove';
import { toDayKey } from '../../utils/availabilityUtils';
import { clockTime } from '../../utils/liveUtils';
import { formatLongDay } from '../../utils/proposalCalendarUtils';
import { hourChoices, keepsOutingDay, moveStepTo, StepMove } from '../../utils/stepMoveUtils';
import { HourStrip } from './HourStrip';

const NUDGE_MIN = 15;

export interface StepHourSheetProps {
  outing: OutingRow;
  /** The programme: the next steps may have to move too. */
  steps: ReadonlyArray<PlannedOutingRow>;
  step: PlannedOutingRow;
  now: Date;
  /** Else, the hours offered keep the outing on its day. */
  canChooseDay: boolean;
  onClose: () => void;
}

/** « Ensuite, Ramen Ya passe à 20:30. » */
const consequences = (
  { schedules, startDate }: StepMove,
  steps: ReadonlyArray<PlannedOutingRow>,
): string[] => {
  const pushed = schedules.slice(1).map(({ id, scheduledFor }) => {
    const title = steps.find((step) => step.id === id)?.title ?? 'La suite';
    return `${title} passe à ${clockTime(new Date(scheduledFor))}.`;
  });
  return startDate
    ? [`Le rendez-vous passe à ${clockTime(new Date(startDate))}.`, ...pushed]
    : pushed;
};

/** Another hour for a step, and what it moves with it. */
export const StepHourSheet: React.FC<StepHourSheetProps> = ({
  outing,
  steps,
  step,
  now,
  canChooseDay,
  onClose,
}) => {
  const styles = useStyles();
  const [initial] = useState(() => new Date(step.scheduled_for));
  const [hour, setHour] = useState(initial);
  const { isSaving, save } = useStepMove(outing);
  const isOffered = (date: Date) =>
    date >= now && (canChooseDay || keepsOutingDay(outing, steps, step.id, date));
  const hours = hourChoices(initial, now).filter(isOffered);
  const latest = hours[hours.length - 1] ?? initial;
  const isChanged = hour.getTime() !== initial.getTime();
  const move = isChanged ? moveStepTo(outing, steps, step.id, hour) : null;
  const nudged = (minutes: number) => new Date(hour.getTime() + minutes * 60_000);

  const nudge = (icon: 'add' | 'remove', minutes: number, label: string) => (
    <IconButton
      icon={icon}
      style={styles.nudge}
      accessibilityLabel={label}
      disabled={isSaving || !isOffered(nudged(minutes)) || nudged(minutes) > latest}
      onPress={() => setHour(nudged(minutes))}
      testID={`btn-hour-${icon}`}
    />
  );

  return (
    <AppModal visible onClose={onClose} variant="sheet" title={step.title} testID="step-hour-sheet">
      <View style={styles.container}>
        <View style={styles.chosen}>
          {nudge('remove', -NUDGE_MIN, `${NUDGE_MIN} minutes plus tôt`)}
          <View style={styles.hour} accessible accessibilityLiveRegion="polite">
            <AppText variant="h1" testID="chosen-hour">
              {clockTime(hour)}
            </AppText>
            <AppText color="secondary">{formatLongDay(toDayKey(hour))}</AppText>
          </View>
          {nudge('add', NUDGE_MIN, `${NUDGE_MIN} minutes plus tard`)}
        </View>
        <HourStrip hours={hours} value={hour} disabled={isSaving} onChange={setHour} />
        {move
          ? consequences(move, steps).map((text) => (
              <AppText key={text} color="secondary">
                {text}
              </AppText>
            ))
          : null}
        <Button
          title={isChanged ? `Mettre à ${clockTime(hour)}` : 'Choisis une autre heure'}
          fullWidth
          disabled={!move}
          loading={isSaving}
          onPress={async () => {
            if (move && (await save(move))) onClose();
          }}
          testID="btn-save-hour"
        />
      </View>
    </AppModal>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  chosen: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  container: {
    gap: spacing.md,
  },
  hour: {
    alignItems: 'center',
  },
  nudge: {
    backgroundColor: colors.surfaceLight,
    borderRadius: radii.full,
  },
}));
