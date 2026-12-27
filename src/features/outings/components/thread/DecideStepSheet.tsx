import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppModal, AppText, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingMember } from '../../types/scheduling';
import { OptionView } from '../../types/thread';
import { buildGroups, joinNames, rankOptions } from '../../utils/threadUtils';
import { PlaceLine } from './PlaceLine';
import { SelectRow } from './SelectRow';

export interface DecideStepSheetProps {
  question: string;
  options: OptionView[];
  /** People coming, spread between the groups. */
  attending: OutingMember[];
  onClose: () => void;
  /** Everybody at this option, or one group per chosen option when `null`. */
  onConfirm: (optionId: string | null) => void;
}

const SPLIT = 'split';

/** The organizer ends a question: the same place for everybody, or several groups. */
export const DecideStepSheet: React.FC<DecideStepSheetProps> = ({
  question,
  options,
  attending,
  onClose,
  onConfirm,
}) => {
  const ranked = rankOptions(options);
  const groups = buildGroups(options, attending);
  const [picked, setPicked] = useState<string>(ranked[0]?.option.id ?? SPLIT);

  return (
    <AppModal
      visible
      onClose={onClose}
      variant="sheet"
      title={question}
      footer={
        <Button
          title={picked === SPLIT ? 'Former les groupes' : 'C’est décidé'}
          onPress={() => onConfirm(picked === SPLIT ? null : picked)}
          style={styles.flex}
          testID="btn-confirm-step"
        />
      }
      testID="decide-step"
    >
      <ScrollView style={styles.list} contentContainerStyle={styles.content}>
        {ranked.map(({ option, place, voters }) => (
          <SelectRow
            key={option.id}
            title={`Tous à : ${option.title}`}
            detail={`${voters.length} voix sur ${attending.length}`}
            mark="✓"
            selected={picked === option.id}
            onPress={() => setPicked(option.id)}
            testID={`decide-${option.id}`}
          >
            {place ? <PlaceLine title={option.title} place={place} /> : null}
          </SelectRow>
        ))}
        {groups.length > 1 ? (
          <SelectRow
            title={`On se sépare en ${groups.length} groupes`}
            detail="Chacun son choix, on se retrouve après"
            mark="✓"
            selected={picked === SPLIT}
            onPress={() => setPicked(SPLIT)}
            testID="decide-split"
          />
        ) : null}
        {picked === SPLIT ? (
          <View style={styles.groups} testID="split-preview">
            {groups.map(({ option, members }) => (
              <AppText key={option.id}>
                {option.title} : {joinNames(members.map((member) => member.displayName))}
              </AppText>
            ))}
            <AppText variant="bodySmall" color="secondary">
              Ceux qui n’ont pas choisi suivent le plus grand groupe. Chacun peut changer ensuite.
            </AppText>
          </View>
        ) : null}
      </ScrollView>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  groups: {
    gap: spacing.xs,
  },
  list: {
    maxHeight: 420,
  },
});
