import React from 'react';
import { EmptyState, Loader } from '@/shared/components';
import { FriendsStatus } from '../../hooks/useCreateOuting';

export interface FriendsPlaceholderProps {
  status: FriendsStatus;
  onRetry: () => void;
  /** Said when there is nobody to choose. */
  title: string;
  description: string;
}

/** In place of the friends: they are loading, could not be loaded, or there is none. */
export const FriendsPlaceholder: React.FC<FriendsPlaceholderProps> = ({
  status,
  onRetry,
  title,
  description,
}) => {
  if (status === 'loading') return <Loader message="Chargement des amis..." />;
  return status === 'error' ? (
    <EmptyState
      icon="cloud-offline-outline"
      title="Impossible de charger tes amis"
      description="Réessaie, ou invite-les plus tard."
      actionLabel="Réessayer"
      onAction={onRetry}
    />
  ) : (
    <EmptyState icon="people-outline" title={title} description={description} />
  );
};
