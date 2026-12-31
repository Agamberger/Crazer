import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { OutingRow } from '@/shared/types';
import { OutingCard } from '../components/card/OutingCard';
import { OutingSummary } from '../types/outingSummary';

const NOW = new Date(2027, 0, 1, 12);
const OUTING: OutingRow = {
  id: 'out-1',
  title: 'Week-end entre amis',
  description: 'On fête les vacances',
  start_date: new Date(2027, 0, 2, 18).toISOString(),
  created_by: 'alice',
  status: 'planned',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};
const SUMMARY: OutingSummary = {
  themes: ['Bar', 'Sport'],
  proposedDays: ['2027-01-07', '2027-01-14'],
  coming: [{ id: 'bob', name: 'Bob Martin', avatarUrl: null }],
  waitingCount: 1,
};

const renderCard = (outing: Partial<OutingRow> = {}, summary?: OutingSummary) => {
  const onPress = jest.fn();
  const card = render(
    <OutingCard
      outing={{ ...OUTING, ...outing }}
      summary={summary}
      now={NOW}
      onPress={onPress}
      testID="card"
    />,
  );
  return { ...card, onPress };
};

describe('OutingCard', () => {
  it('shows the day, what the group does and who comes', () => {
    const { getByTestId, getByText } = renderCard({}, SUMMARY);
    for (const text of ['sam.', '2', 'janv.', '18:00', 'Bar · Sport', 'Avec Bob · 1 en attente']) {
      expect(getByText(text)).toBeTruthy();
    }
    expect(getByTestId('card')).toHaveProp(
      'accessibilityLabel',
      'Ouvrir la sortie Week-end entre amis, sam. 2 janv. · 18:00, Bar et Sport, Avec Bob · 1 en attente',
    );
  });

  it('without a date, shows a drawing and the days to choose from', () => {
    const { getByTestId, getByText } = renderCard({ start_date: null, status: 'draft' }, SUMMARY);
    expect(getByTestId('outing-stub-drawing')).toBeTruthy();
    expect(getByText('Jeu. 7 ou jeu. 14')).toBeTruthy();
  });

  it('without a date nor days, says that it is still to choose', () => {
    const { getByText } = renderCard({ start_date: null }, { ...SUMMARY, proposedDays: [] });
    expect(getByText('Date à définir')).toBeTruthy();
  });

  it('is readable before its details are loaded, with the word of the organizer', () => {
    const { getByText, queryByTestId } = renderCard();
    expect(getByText('Week-end entre amis')).toBeTruthy();
    expect(getByText('On fête les vacances')).toBeTruthy();
    expect(queryByTestId('outing-company')).toBeNull();
  });

  it.each([
    [{ status: 'ongoing' }, 'En cours'],
    [{ status: 'done' }, 'Terminée'],
    [{ status: 'cancelled' }, 'Annulée'],
    [{ start_date: new Date(2026, 11, 15, 11).toISOString() }, 'Passée'],
  ] as const)('says what the day does not: %p', (outing, tag) => {
    expect(renderCard(outing, SUMMARY).getByText(tag)).toBeTruthy();
  });

  it('waits for nobody once it is over', () => {
    const nobody = { ...SUMMARY, coming: [] };
    expect(renderCard({}, nobody).getByText('1 réponse attendue')).toBeTruthy();
    expect(renderCard({ status: 'done' }, nobody).queryByTestId('outing-company')).toBeNull();
  });

  it('a very long title does not push the rest out', () => {
    const title =
      'Un titre très long qui ne doit pas pousser le jour ni le statut hors de la carte';
    expect(renderCard({ title }).getByText(title)).toHaveProp('numberOfLines', 2);
  });

  it('opens the outing', () => {
    const { getByTestId, onPress } = renderCard();
    fireEvent.press(getByTestId('card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
