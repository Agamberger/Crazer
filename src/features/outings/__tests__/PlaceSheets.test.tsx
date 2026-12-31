import React from 'react';
import { Linking } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { placeInfoService } from '@/features/carte/services/placeInfoService';
import { PlaceItem } from '@/features/carte/types/carte';
import { VoteList, VoteListProps } from '../components/group/VoteList';
import { VoteRowData } from '../components/group/VoteRow';
import { PlaceActions } from '../components/live/PlaceActions';
import { PlaceResults } from '../components/thread/PlaceResults';
import { OutingPlace } from '../types/thread';
import { choiceActionTitle, choiceSheetOf } from '../utils/placeSheetUtils';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/carte/services/placeInfoService');
jest.mock('@/features/carte/components/PlaceDetailsBody', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    PlaceDetailsBody: ({ place }: { place: PlaceItem }) => (
      <Text testID="sheet-body">{`${place.title}, ${place.address}`}</Text>
    ),
  };
});

const info = jest.mocked(placeInfoService);

const ITEM: PlaceItem = {
  id: 'p1',
  title: 'Le Zinc',
  category: 'bar',
  latitude: 48.85,
  longitude: 2.35,
  address: '2 rue Y',
  rating: 0,
  reviewsCount: 0,
};
const PLACE: OutingPlace = {
  id: 'p1',
  name: 'Le Zinc',
  address: '2 rue Y',
  category: 'bar',
  googlePlaceId: null,
  latitude: 48.85,
  longitude: 2.35,
  isPublic: true,
  isMine: false,
};
const PRIVATE_PLACE: OutingPlace = { ...PLACE, category: 'autre', isPublic: false };

const row = (overrides: Partial<VoteRowData> = {}): VoteRowData => ({
  id: 'zinc',
  title: 'Le Zinc',
  spokenTitle: 'Le Zinc',
  illustration: { icon: 'beer', color: '#FFC857' },
  voters: [],
  total: 2,
  isChecked: false,
  onPress: jest.fn(),
  sheet: choiceSheetOf(PLACE, 'Voter'),
  testID: 'option-zinc',
  ...overrides,
});

const renderList = (data: VoteRowData, props: Partial<VoteListProps> = {}) =>
  render(<VoteList rows={[data]} disabled={false} {...props} />);

const press = (element: Parameters<typeof fireEvent.press>[0]) =>
  act(async () => fireEvent.press(element));

beforeEach(() => {
  jest.clearAllMocks();
  info.load.mockResolvedValue(ITEM);
  info.complete.mockImplementation(async (place) => place);
});

describe('The sheet of a place to vote for', () => {
  it('opens from its line without voting, then votes from the sheet', async () => {
    const data = row();
    const { getByTestId, getByLabelText, queryByTestId } = renderList(data);
    await press(getByLabelText('Voir la fiche de Le Zinc'));
    expect(info.load).toHaveBeenCalledWith(PLACE);
    expect(getByTestId('sheet-body')).toHaveTextContent('Le Zinc, 2 rue Y');
    expect(data.onPress).not.toHaveBeenCalled();

    expect(getByTestId('btn-place-action')).toHaveTextContent('Voter');
    await press(getByTestId('btn-place-action'));
    expect(data.onPress).toHaveBeenCalledTimes(1);
    expect(queryByTestId('sheet-body')).toBeNull();
  });

  it('is next to the name, and a tap on either side of it votes', async () => {
    const data = row();
    const { getAllByRole, getByTestId } = renderList(data);
    await press(getByTestId('option-zinc'));
    await press(getByTestId('option-zinc-votes', { includeHiddenElements: true }));
    expect(data.onPress).toHaveBeenCalledTimes(2);
    expect(getAllByRole('checkbox')).toHaveLength(1);
  });

  it('shows the place at once, then its other details', async () => {
    let addDetails: (place: PlaceItem) => void = () => undefined;
    info.complete.mockReturnValue(new Promise((resolve) => (addDetails = resolve)));
    const { getByTestId } = renderList(row());
    await press(getByTestId('option-zinc-info'));
    expect(getByTestId('sheet-body')).toHaveTextContent('Le Zinc, 2 rue Y');
    await act(async () => addDetails({ ...ITEM, address: '2 rue Y, 75001 Paris' }));
    expect(getByTestId('sheet-body')).toHaveTextContent('Le Zinc, 2 rue Y, 75001 Paris');
  });

  it('says so when the place cannot be shown', async () => {
    info.load.mockRejectedValue(new Error('offline'));
    const { getByTestId, getByText } = renderList(row());
    await press(getByTestId('option-zinc-info'));
    expect(getByText('Impossible d’afficher la fiche de ce lieu.')).toBeTruthy();
  });

  it('is only read by those who cannot vote', async () => {
    const { getByTestId, queryByTestId } = renderList(row(), { isReadOnly: true });
    await press(getByTestId('option-zinc-info'));
    expect(getByTestId('sheet-body')).toBeTruthy();
    expect(queryByTestId('btn-place-action')).toBeNull();
  });

  it('does not exist for a private address, nor for an idea without a place', () => {
    expect(choiceSheetOf(PRIVATE_PLACE, null)).toBeUndefined();
    expect(choiceSheetOf(null, null)).toBeUndefined();
    const { queryByTestId } = renderList(row({ sheet: choiceSheetOf(PRIVATE_PLACE, null) }));
    expect(queryByTestId('option-zinc-info')).toBeNull();
  });

  it('names what a tap on the line does', () => {
    expect(choiceActionTitle(false, false)).toBe('Voter');
    expect(choiceActionTitle(false, true)).toBe('Retirer mon vote');
    expect(choiceActionTitle(true, false)).toBe('Choisir ce lieu');
    expect(choiceActionTitle(true, true)).toBeNull();
  });
});

describe('The sheet of the place of a step', () => {
  it('opens next to the directions, which it offers too', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { getByTestId } = render(<PlaceActions place={PLACE} directions="https://maps" />);
    expect(getByTestId('btn-directions')).toBeTruthy();
    await press(getByTestId('btn-place-info'));
    expect(getByTestId('sheet-body')).toBeTruthy();
    await press(getByTestId('btn-place-directions'));
    expect(openURL).toHaveBeenCalledWith('https://maps');
  });

  it('a private address keeps its directions only', () => {
    const { getByTestId, queryByTestId } = render(
      <PlaceActions place={PRIVATE_PLACE} directions="https://maps" />,
    );
    expect(getByTestId('btn-directions')).toBeTruthy();
    expect(queryByTestId('btn-place-info')).toBeNull();
  });
});

describe('The sheet of a place found by its name', () => {
  it('is read before the place is proposed', async () => {
    const onPropose = jest.fn();
    const { getByTestId, queryByTestId } = render(
      <PlaceResults places={[ITEM]} disabled={false} onPropose={onPropose} />,
    );
    await press(getByTestId('idea-info-p1'));
    expect(info.load).toHaveBeenCalledWith(ITEM);
    expect(onPropose).not.toHaveBeenCalled();
    await press(getByTestId('btn-place-action'));
    expect(onPropose).toHaveBeenCalledWith(ITEM);
    expect(queryByTestId('sheet-body')).toBeNull();
  });
});
