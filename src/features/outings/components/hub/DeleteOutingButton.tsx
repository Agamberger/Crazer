import React, { useState } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Button, ConfirmDialog } from '@/shared/components';
import { toast } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { useOutingsStore } from '../../store/useOutingsStore';

export interface DeleteOutingButtonProps {
  outing: Pick<OutingRow, 'id' | 'title'>;
  onDeleted: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Deletes the outing after a confirmation; a failure is reported by a toast. */
export const DeleteOutingButton: React.FC<DeleteOutingButtonProps> = ({
  outing,
  onDeleted,
  style,
}) => {
  const deleteOuting = useOutingsStore((state) => state.deleteOuting);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    setIsDeleting(true);
    const isDeleted = await deleteOuting(outing.id);
    setIsDeleting(false);
    setIsConfirming(false);
    if (isDeleted) onDeleted();
    else toast.error('Impossible de supprimer la sortie.', { title: 'Erreur' });
  };

  return (
    <>
      <Button
        title="Supprimer la sortie"
        variant="danger"
        leftIcon="trash-outline"
        fullWidth
        loading={isDeleting}
        onPress={() => setIsConfirming(true)}
        style={style}
        testID="btn-hub-delete"
      />
      <ConfirmDialog
        visible={isConfirming}
        title="Supprimer la sortie"
        message={`Êtes-vous sûr de vouloir supprimer "${outing.title}" ? Cette action est définitive.`}
        confirmLabel="Supprimer"
        destructive
        loading={isDeleting}
        onConfirm={() => void confirm()}
        onCancel={() => setIsConfirming(false)}
        testID="confirm-delete-outing"
      />
    </>
  );
};
