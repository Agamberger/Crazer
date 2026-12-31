import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { AppModal, InlineAlert, SectionHeader } from '@/shared/components';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { useProgrammePlacement } from '../../hooks/useProgrammePlacement';
import { PlannedOutingsTimeline } from '../PlannedOutingsTimeline';
import { ProgrammeDragProvider } from './what/ProgrammeDragContext';
import { ProgrammeDragScrollView } from './what/ProgrammeDragParts';
import { WhatActivitiesSection } from './what/WhatActivitiesSection';
import { WhatDetailsSection } from './what/WhatDetailsSection';
import { WhatQuestionsSection } from './what/WhatQuestionsSection';
import { WhatStepsSection } from './what/WhatStepsSection';

export interface WhatPanelProps {
  visible: boolean;
  onClose: () => void;
  /** Closes the panel to open another screen, which leads back to it. */
  onLeave: () => void;
  outing: OutingRow;
  userId: string | null;
  isOrganizer: boolean;
  /** The programme can be changed by the user: else, only the steps they added. */
  canEdit: boolean;
  onOpenPlanning: () => void;
}

/**
 * « Quoi ? » panel of the hub: type and guided questions, description and status, activity
 * votes, steps of the outing. Once the outing is over: its details, and its steps to read.
 */
export const WhatPanel: React.FC<WhatPanelProps> = ({
  visible,
  onClose,
  onLeave,
  outing,
  userId,
  isOrganizer,
  canEdit,
  onOpenPlanning,
}) => {
  const router = useRouter();
  const placement = useProgrammePlacement(outing);

  /** A screen pushed under a modal stays hidden: close the panel first. */
  const leave = (navigate: () => void) => {
    onLeave();
    navigate();
  };

  // What the group did, or called off, does not change any more.
  if (outing.status === 'done' || outing.status === 'cancelled') {
    return (
      <AppModal
        visible={visible}
        onClose={onClose}
        variant="slideOver"
        title="Quoi ?"
        testID="hub-what-panel"
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionHeader title="Détails" />
          <WhatDetailsSection outing={outing} isOrganizer={isOrganizer} />
          <SectionHeader title="Programme" />
          <PlannedOutingsTimeline plannedOutings={placement.steps} canEdit={false} />
        </ScrollView>
      </AppModal>
    );
  }

  return (
    <AppModal
      visible={visible}
      onClose={onClose}
      variant="slideOver"
      title="Quoi ?"
      testID="hub-what-panel"
    >
      <ProgrammeDragProvider
        onDrop={(activityId, index) => void placement.placeAt(activityId, index)}
      >
        <ProgrammeDragScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <SectionHeader title="Type et questions" />
          <WhatQuestionsSection outingId={outing.id} />

          <SectionHeader title="Détails" />
          <WhatDetailsSection outing={outing} isOrganizer={isOrganizer} />

          <SectionHeader title="Activités" />
          {placement.error ? (
            <InlineAlert tone="error" message={placement.error} testID="what-placement-error" />
          ) : null}
          <WhatActivitiesSection
            outingId={outing.id}
            userId={userId}
            onSearchOnMap={() =>
              leave(() => {
                useMapStore.getState().setTargetOutingId(outing.id, 'activity');
                router.push('/(tabs)/carte');
              })
            }
            onPlace={(activityId) => void placement.placeAtEnd(activityId)}
          />

          <SectionHeader title="Programme" />
          <WhatStepsSection
            outingId={outing.id}
            outingTitle={outing.title}
            userId={userId}
            canEdit={canEdit}
            onLeave={leave}
            onOpenPlanning={onOpenPlanning}
          />
        </ProgrammeDragScrollView>
      </ProgrammeDragProvider>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
});
