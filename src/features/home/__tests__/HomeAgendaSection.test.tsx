import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { OutingInvitation } from '@/features/outings/types/scheduling';
import { OutingRow } from '@/shared/types';
import { HomeAgendaSection } from '../components/HomeAgendaSection';
import { HomeAgendaEntry } from '../utils/homeDashboardUtils';

const outing = (id: string, overrides: Partial<OutingRow> = {}): OutingRow => ({
  id,
  title: `Sortie ${id}`,
  description: null,
  start_date: new Date(2026, 9, 25, 18).toISOString(),
  created_by: 'me',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '',
  updated_at: '',
  ...overrides,
});

const invitation: OutingInvitation = {
  outing: outing('inv', { status: 'draft' }),
  invitedBy: { id: 'ines', name: 'Inès', avatarUrl: null },
  proposedDays: [],
  invitedAt: '',
};
const entries: HomeAgendaEntry[] = [
  { outing: outing('a'), invitation: null, subtitle: '18:00' },
  { outing: invitation.outing, invitation, subtitle: 'Invité par Inès' },
  { outing: outing('u', { start_date: null }), invitation: null, subtitle: 'Date à définir' },
];

const setup = () => {
  const handlers = { onOpenOuting: jest.fn(), onOpenInvitation: jest.fn(), onSeeAll: jest.fn() };
  return { handlers, ...render(<HomeAgendaSection entries={entries} {...handlers} />) };
};

describe('HomeAgendaSection', () => {
  it('ne montre rien sans entrée', () => {
    const { toJSON } = render(
      <HomeAgendaSection
        entries={[]}
        onOpenOuting={jest.fn()}
        onOpenInvitation={jest.fn()}
        onSeeAll={jest.fn()}
      />,
    );
    expect(toJSON()).toBeNull();
  });

  it('affiche tuile de date, statut et « Répondre » pour une invitation', () => {
    const { getByText, getAllByText, getByTestId } = setup();
    expect(getAllByText('DIM')).toHaveLength(2); // the two dated entries
    expect(getAllByText('Planifiée')).toHaveLength(2); // the invitation has « Répondre » instead
    expect(getByText('Invité par Inès')).toBeTruthy();
    expect(getByTestId('home-agenda-reply-inv')).toBeTruthy();
    expect(getByText('?')).toBeTruthy(); // outing without a date
  });

  it('ouvre la sortie, l’invitation ou la liste complète', () => {
    const { getByTestId, getByText, handlers } = setup();
    fireEvent.press(getByTestId('home-agenda-a'));
    expect(handlers.onOpenOuting).toHaveBeenCalledWith(entries[0].outing);
    fireEvent.press(getByTestId('home-agenda-inv'));
    expect(handlers.onOpenInvitation).toHaveBeenCalledWith(invitation);
    expect(handlers.onOpenOuting).toHaveBeenCalledTimes(1);
    fireEvent.press(getByText('Tout voir'));
    expect(handlers.onSeeAll).toHaveBeenCalled();
  });
});
