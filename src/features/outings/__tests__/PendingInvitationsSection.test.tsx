import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { OutingRow } from '@/shared/types';
import { PendingInvitationsSection } from '../components/scheduling/PendingInvitationsSection';

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Glouglou',
  description: null,
  start_date: '2026-11-10T11:00:00.000Z',
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  outing_type: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

describe('PendingInvitationsSection', () => {
  it('ne rend rien sans invitation', () => {
    const { toJSON } = render(
      <PendingInvitationsSection invitations={[]} onOpenInvitation={jest.fn()} />,
    );
    expect(toJSON()).toBeNull();
  });

  it('liste les invitations et ouvre celle choisie', () => {
    const onOpen = jest.fn();
    const invitation = { outing: OUTING, organizerName: 'Alice', invitedAt: '' };
    const { getByText, getByTestId } = render(
      <PendingInvitationsSection invitations={[invitation]} onOpenInvitation={onOpen} />,
    );
    expect(getByText('Invitations (1)')).toBeTruthy();
    fireEvent.press(getByTestId('invitation-o1'));
    expect(onOpen).toHaveBeenCalledWith(invitation);
  });
});
