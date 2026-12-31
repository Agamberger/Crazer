import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PendingInvitationsSection } from '../components/scheduling/PendingInvitationsSection';
import { OutingInvitation } from '../types/scheduling';

const invitationTo = (id: string, title: string): OutingInvitation => ({
  outing: {
    id,
    title,
    description: null,
    start_date: new Date(2026, 10, 10, 12).toISOString(),
    created_by: 'alice',
    status: 'draft',
    cover_image: null,
    guests_can_edit: true,
    guests_can_choose_day: false,
    guests_can_invite: false,
    outing_type: null,
    created_at: '2026-11-01T00:00:00Z',
    updated_at: '2026-11-01T00:00:00Z',
  },
  invitedBy: { id: 'alice', name: 'Alice Dupont', avatarUrl: null },
  proposedDays: [],
  invitedAt: '2026-11-01T00:00:00Z',
});

describe('PendingInvitationsSection', () => {
  it('renders nothing without an invitation', () => {
    const { toJSON } = render(
      <PendingInvitationsSection invitations={[]} onOpenInvitation={jest.fn()} />,
    );
    expect(toJSON()).toBeNull();
  });

  it('says on each ticket who invites, to what and when, and opens it', () => {
    const onOpen = jest.fn();
    const invitation = invitationTo('o1', 'Glouglou');
    const { getByText, getByRole } = render(
      <PendingInvitationsSection invitations={[invitation]} onOpenInvitation={onOpen} />,
    );
    expect(getByText('Invitation')).toBeTruthy();
    expect(getByText('Alice t’invite')).toBeTruthy();
    expect(getByText('Glouglou')).toBeTruthy();
    expect(getByText('Mar. 10 nov. · 12:00')).toBeTruthy();

    fireEvent.press(
      getByRole('button', { name: 'Alice t’invite : Glouglou, Mar. 10 nov. · 12:00. Répondre' }),
    );
    expect(onOpen).toHaveBeenCalledWith(invitation);
  });

  it('puts several tickets side by side and counts them', () => {
    const { getByText, getByTestId } = render(
      <PendingInvitationsSection
        invitations={[invitationTo('o1', 'Glouglou'), invitationTo('o2', 'Bowling')]}
        onOpenInvitation={jest.fn()}
      />,
    );
    expect(getByText('2 invitations')).toBeTruthy();
    expect(getByTestId('invitation-o1')).toBeTruthy();
    expect(getByTestId('invitation-o2')).toBeTruthy();
  });
});
