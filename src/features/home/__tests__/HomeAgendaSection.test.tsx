import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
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

const entries: HomeAgendaEntry[] = [
  { outing: outing('a'), subtitle: '18:00' },
  { outing: outing('u', { start_date: null, status: 'draft' }), subtitle: 'Date à définir' },
];

const setup = () => {
  const handlers = { onOpenOuting: jest.fn(), onSeeAll: jest.fn() };
  return { handlers, ...render(<HomeAgendaSection entries={entries} {...handlers} />) };
};

describe('HomeAgendaSection', () => {
  it('ne montre rien sans entrée', () => {
    const { toJSON } = render(
      <HomeAgendaSection entries={[]} onOpenOuting={jest.fn()} onSeeAll={jest.fn()} />,
    );
    expect(toJSON()).toBeNull();
  });

  it('affiche la tuile de date, le détail et le statut', () => {
    const { getByText } = setup();
    expect(getByText('DIM')).toBeTruthy();
    expect(getByText('18:00')).toBeTruthy();
    expect(getByText('Planifiée')).toBeTruthy();
    expect(getByText('?')).toBeTruthy(); // outing without a date
  });

  it('ouvre la sortie ou la liste complète', () => {
    const { getByTestId, getByText, handlers } = setup();
    fireEvent.press(getByTestId('home-agenda-a'));
    expect(handlers.onOpenOuting).toHaveBeenCalledWith(entries[0].outing);
    fireEvent.press(getByText('Tout voir'));
    expect(handlers.onSeeAll).toHaveBeenCalled();
  });
});
