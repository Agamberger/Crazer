import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppModal, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { isActiveOuting } from '@/shared/utils/outingUtils';
import { DeleteOutingButton } from '../hub/DeleteOutingButton';
import { GuestRights } from '../hub/GuestRights';
import { OutingHubTitle } from '../hub/OutingHubTitle';

export interface GroupMenuProps {
  outing: OutingRow;
  isOrganizer: boolean;
  onRename: (title: string) => Promise<boolean>;
  /** Opens the details of the wishes and of the programme. */
  onOpenDetails: () => void;
  onDeleted: () => void;
  onClose: () => void;
  /** Actions of the moment, before the others. */
  children?: React.ReactNode;
}

/** What is not needed at each visit: renaming, details, what the guests may change, deletion. */
export const GroupMenu: React.FC<GroupMenuProps> = ({
  outing,
  isOrganizer,
  onRename,
  onOpenDetails,
  onDeleted,
  onClose,
  children,
}) => {
  const [isOnRights, setIsOnRights] = useState(false);

  if (isOnRights) {
    return (
      <AppModal
        visible
        onClose={() => setIsOnRights(false)}
        variant="sheet"
        title="Les droits des invités"
        closeIcon="arrow-back"
        closeAccessibilityLabel="Retour"
        testID="group-menu-rights"
      >
        <GuestRights outing={outing} />
      </AppModal>
    );
  }

  return (
    <AppModal visible onClose={onClose} variant="sheet" title="La sortie" testID="group-menu">
      <View style={styles.content}>
        {children}
        {isOrganizer ? <OutingHubTitle title={outing.title} editable onRename={onRename} /> : null}
        <Button
          title="Envies et programme en détail"
          variant="outline"
          fullWidth
          onPress={onOpenDetails}
          testID="hub-row-what"
        />
        {isOrganizer && isActiveOuting(outing) ? (
          <Button
            title="Les droits des invités"
            leftIcon="options-outline"
            variant="outline"
            fullWidth
            onPress={() => setIsOnRights(true)}
            testID="hub-row-rights"
          />
        ) : null}
        {isOrganizer ? <DeleteOutingButton outing={outing} onDeleted={onDeleted} /> : null}
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
});
