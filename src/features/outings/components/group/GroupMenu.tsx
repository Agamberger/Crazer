import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppModal, Button } from '@/shared/components';
import { spacing } from '@/shared/theme';
import { OutingRow } from '@/shared/types';
import { DeleteOutingButton } from '../hub/DeleteOutingButton';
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

/** What is not needed at each visit: renaming, details, deletion. */
export const GroupMenu: React.FC<GroupMenuProps> = ({
  outing,
  isOrganizer,
  onRename,
  onOpenDetails,
  onDeleted,
  onClose,
  children,
}) => (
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
      {isOrganizer ? <DeleteOutingButton outing={outing} onDeleted={onDeleted} /> : null}
    </View>
  </AppModal>
);

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
  },
});
