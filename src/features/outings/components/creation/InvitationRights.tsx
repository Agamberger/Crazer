import React, { useState } from 'react';
import { AppModal, AppText } from '@/shared/components';
import { makeStyles } from '@/shared/theme';
import { GuestRightsDraft } from '../../hooks/useGuestRightsDraft';
import { openedRights } from '../../utils/outingRightsUtils';
import { GuestRightsFields } from '../hub/GuestRightsFields';
import { InvitationRow } from './InvitationRow';

const ALWAYS_OPEN = 'Voter et proposer';

export interface InvitationRightsProps {
  rights: GuestRightsDraft;
  disabled: boolean;
}

/** Line of the invitation with what the guests may change, and the sheet to set it. */
export const InvitationRights: React.FC<InvitationRightsProps> = ({ rights, disabled }) => {
  const styles = useStyles();
  const [isOpen, setIsOpen] = useState(false);
  const opened = openedRights(rights.settings).join(' · ');
  return (
    <>
      <InvitationRow
        label="Tes invités pourront"
        accessibilityLabel={`Modifier les droits des invités : ${opened || ALWAYS_OPEN}`}
        emptyText={ALWAYS_OPEN}
        isEmpty={opened === ''}
        onPress={() => setIsOpen(true)}
        disabled={disabled}
        testID="invitation-rights"
      >
        <AppText weight="bold" style={styles.opened}>
          {opened}
        </AppText>
      </InvitationRow>
      <AppModal
        visible={isOpen}
        onClose={() => setIsOpen(false)}
        variant="sheet"
        title="Les droits des invités"
        testID="invitation-rights-sheet"
      >
        <GuestRightsFields settings={rights.settings} onChange={rights.change} />
      </AppModal>
    </>
  );
};

const useStyles = makeStyles(({ colors }) => ({
  opened: {
    color: colors.onPrimary,
  },
}));
