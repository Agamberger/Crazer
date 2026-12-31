import React, { useState } from 'react';
import { View } from 'react-native';
import {
  FRIEND_GROUP_NAME_MAX_LENGTH,
  getUserDisplayName,
  UserSearchResult,
  useFriendGroupsStore,
} from '@/features/profil';
import { AppModal, AppText, Button, ConfirmDialog, TextField } from '@/shared/components';
import { makeStyles, spacing } from '@/shared/theme';
import { toast } from '@/shared/store/useToastStore';
import { getFirstName } from '@/shared/utils/nameUtils';
import { joinNames } from '../../utils/threadUtils';

/** What the editor is opened on: friends to save together, or a group already saved. */
export interface EditedGroup {
  /** `null` for a group to create. */
  id: string | null;
  name: string;
  members: ReadonlyArray<UserSearchResult>;
}

export interface GroupEditorProps {
  group: EditedGroup;
  onClose: () => void;
}

/** Names a group of friends, or renames and deletes it once saved. */
export const GroupEditor: React.FC<GroupEditorProps> = ({ group, onClose }) => {
  const styles = useStyles();
  const { createGroup, renameGroup, deleteGroup } = useFriendGroupsStore.getState();
  const [name, setName] = useState(group.name);
  const [isBusy, setIsBusy] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const { id, members } = group;
  const trimmed = name.trim();

  const run = async (action: () => Promise<boolean>, failure: string) => {
    if (isBusy) return;
    setIsBusy(true);
    const isDone = await action();
    setIsBusy(false);
    setIsConfirming(false);
    if (isDone) onClose();
    else toast.error(failure, { title: 'Erreur' });
  };

  const save = () => {
    if (!trimmed) return;
    if (trimmed === group.name) {
      onClose();
      return;
    }
    const memberIds = members.map((member) => member.id);
    void run(
      () => (id ? renameGroup(id, trimmed) : createGroup(trimmed, memberIds)),
      'Impossible d’enregistrer le groupe. Réessaie dans un instant.',
    );
  };

  return (
    <AppModal
      visible
      onClose={onClose}
      title={id ? 'Modifier le groupe' : 'Nouveau groupe'}
      dismissOnBackdrop={!isBusy}
      testID="group-editor"
    >
      <View style={styles.content}>
        <AppText variant="bodySmall" style={styles.members}>
          {joinNames(members.map((member) => getFirstName(getUserDisplayName(member))))}
        </AppText>
        <TextField
          value={name}
          onChangeText={setName}
          onSubmitEditing={save}
          returnKeyType="done"
          maxLength={FRIEND_GROUP_NAME_MAX_LENGTH}
          placeholder="Les colocs, Foot du jeudi…"
          accessibilityLabel="Nom du groupe"
          autoFocus={id === null}
          testID="input-group-name"
        />
        <Button
          title="Enregistrer"
          fullWidth
          onPress={save}
          disabled={!trimmed}
          loading={isBusy && !isConfirming}
          testID="btn-save-group"
        />
        {id ? (
          <Button
            title="Supprimer le groupe"
            variant="ghost"
            leftIcon="trash-outline"
            fullWidth
            onPress={() => setIsConfirming(true)}
            disabled={isBusy}
            testID="btn-delete-group"
          />
        ) : null}
      </View>
      {id ? (
        <ConfirmDialog
          visible={isConfirming}
          title="Supprimer le groupe"
          message={`« ${group.name} » disparaît de ta liste. Vous restez amis.`}
          confirmLabel="Supprimer"
          destructive
          loading={isBusy}
          onConfirm={() =>
            void run(
              () => deleteGroup(id),
              'Impossible de supprimer le groupe. Réessaie dans un instant.',
            )
          }
          onCancel={() => setIsConfirming(false)}
          testID="confirm-delete-group"
        />
      ) : null}
    </AppModal>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  content: {
    gap: spacing.md,
  },
  members: {
    color: colors.textSecondary,
  },
}));
