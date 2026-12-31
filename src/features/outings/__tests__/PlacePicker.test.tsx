import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { MapViewComponentProps } from '@/features/carte/components/MapViewComponent';
import { PlaceInfoSheetProps } from '@/features/carte/components/PlaceInfoSheet';
import { locateUser } from '@/features/carte/services/locationService';
import { ensurePlaceExists, fetchNearbyPlaces } from '@/features/carte/services/placeService';
import { useMapStore } from '@/features/carte/store/useMapStore';
import { PlaceItem } from '@/features/carte/types/carte';
import { OutingRow } from '@/shared/types';
import { IdeaSheet } from '../components/thread/IdeaSheet';
import { PlacePicker } from '../components/thread/PlacePicker';
import { ThreadSheets } from '../components/thread/ThreadSheets';
import { UseOutingThreadResult } from '../hooks/useOutingThread';
import { OutingPlace, ThreadStep } from '../types/thread';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'alice' } }) }));
jest.mock('@/features/carte/services/placeService', () => ({
  ensurePlaceExists: jest.fn(),
  fetchNearbyPlaces: jest.fn(),
}));
jest.mock('@/features/carte/services/locationService', () => ({ locateUser: jest.fn() }));
let mockFound: PlaceItem[] = [];
jest.mock('../hooks/usePlaceIdeas', () => ({
  usePlaceIdeas: () => ({ places: mockFound, isSearching: false }),
}));
let mockShown: PlaceInfoSheetProps['place'] | null = null;
jest.mock('@/features/carte/components/PlaceInfoSheet', () => ({
  PlaceInfoSheet: ({ place, actions }: PlaceInfoSheetProps) => {
    mockShown = place;
    return actions;
  },
}));
let mockMap: MapViewComponentProps = {};
jest.mock('@/features/carte/components/MapViewComponent', () => ({
  MapViewComponent: (props: MapViewComponentProps) => {
    mockMap = props;
    return null;
  },
}));

const item = (id: string, title: string): PlaceItem => ({
  id,
  title,
  category: 'resto',
  latitude: 45.75,
  longitude: 4.85,
  address: '1 rue X',
  rating: 0,
  reviewsCount: 0,
});
const RAMEN: OutingPlace = {
  id: 'p1',
  name: 'Ramen Ya',
  address: '2 rue Y',
  category: 'resto',
  googlePlaceId: null,
  latitude: 45.76,
  longitude: 4.84,
  isPublic: true,
  isMine: false,
};

const onSubmit = jest.fn();
const onClose = jest.fn();
const onDone = jest.fn();
const renderPicker = (places: OutingPlace[]) =>
  render(
    <PlacePicker
      title="On mange où ?"
      around={places}
      proposed={places}
      onClose={onClose}
      onSubmit={onSubmit}
      onDone={onDone}
    />,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockFound = [];
  onSubmit.mockResolvedValue(true);
  jest.mocked(ensurePlaceExists).mockImplementation(async (place) => `saved-${place.id}`);
  jest.mocked(fetchNearbyPlaces).mockResolvedValue([]);
  jest.mocked(locateUser).mockResolvedValue(null);
  useMapStore.setState({ userLocation: null });
});

describe('PlacePicker', () => {
  it('opens on the places of the outing, without asking where the user is', () => {
    renderPicker([RAMEN]);
    expect(mockMap.camera?.center).toMatchObject({ latitude: 45.76, longitude: 4.84 });
    expect(mockMap.places?.map(({ id }) => id)).toEqual(['p1']);
    expect(locateUser).not.toHaveBeenCalled();
  });

  it('asks where the user is when the outing has no place yet', () => {
    renderPicker([]);
    expect(locateUser).toHaveBeenCalledTimes(1);
  });

  it('follows the position of the user until they move the map, never the map tab', async () => {
    const { centerRegion, centerVersion } = useMapStore.getState();
    renderPicker([]);
    const [onLocated] = jest.mocked(locateUser).mock.calls[0];
    act(() => onLocated({ latitude: 45, longitude: 4 }));
    expect(mockMap.camera?.center).toMatchObject({ latitude: 45, longitude: 4 });
    act(() => mockMap.onUserMove?.());
    act(() => onLocated({ latitude: 46, longitude: 5 }));
    expect(mockMap.camera?.center).toMatchObject({ latitude: 45, longitude: 4 });
    expect(useMapStore.getState()).toMatchObject({
      centerRegion,
      centerVersion,
      userLocation: { latitude: 46, longitude: 5 },
    });
  });

  it('stays where it is when the position of the user cannot be read', async () => {
    jest.mocked(locateUser).mockRejectedValue(new Error('timeout'));
    renderPicker([]);
    await act(async () => undefined);
    expect(mockMap.camera?.center).toEqual(useMapStore.getState().centerRegion);
  });

  it('proposes a place touched on the map', async () => {
    const { getByTestId, queryByTestId } = renderPicker([RAMEN]);
    expect(queryByTestId('btn-pick-place')).toBeNull();
    act(() => mockMap.onTilePlaces?.([item('osm-tile/9', 'Pizza Mia')]));
    act(() => mockMap.onSelectPlace?.(item('osm-tile/9', 'Pizza Mia')));
    expect(getByTestId('btn-pick-place')).toHaveTextContent('Proposer ce lieu');
    await act(async () => fireEvent.press(getByTestId('btn-pick-place')));
    expect(onSubmit).toHaveBeenCalledWith('Pizza Mia', 'saved-osm-tile/9');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('opens on the kind of place looked for, always with the places proposed', () => {
    const { getByLabelText } = render(
      <PlacePicker
        title="Quel bar ?"
        around={[RAMEN]}
        proposed={[RAMEN]}
        category="bar"
        onClose={onClose}
        onSubmit={onSubmit}
        onDone={onDone}
      />,
    );
    const drawn = () => mockMap.places?.map(({ id }) => id);
    act(() =>
      mockMap.onTilePlaces?.([
        { ...item('osm-tile/1', 'Le Comptoir'), category: 'bar' },
        item('osm-tile/2', 'Pizza Mia'),
      ]),
    );
    expect(drawn()).toEqual(['p1', 'osm-tile/1']);
    fireEvent.press(getByLabelText('Filtrer par catégorie Tous'));
    expect(drawn()).toEqual(['p1', 'osm-tile/1', 'osm-tile/2']);
  });

  it('shows the sheet of a place before it is proposed', async () => {
    const { getByTestId } = renderPicker([]);
    const pizza = item('osm-tile/9', 'Pizza Mia');
    act(() => mockMap.onTilePlaces?.([pizza]));
    act(() => mockMap.onSelectPlace?.(pizza));
    fireEvent.press(getByTestId('btn-picker-info'));
    expect(mockShown).toEqual(pizza);
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(getByTestId('btn-place-action')));
    expect(onSubmit).toHaveBeenCalledWith('Pizza Mia', 'saved-osm-tile/9');
  });

  it('reads again a place already proposed, of which the outing knows little', () => {
    const { getByTestId } = renderPicker([RAMEN]);
    act(() => mockMap.onSelectPlace?.(item('p1', 'Ramen Ya')));
    fireEvent.press(getByTestId('btn-picker-info'));
    expect(mockShown).toEqual(RAMEN);
  });

  it('never has a sheet for a private address, even once it is withdrawn', () => {
    const home: OutingPlace = { ...RAMEN, name: 'Chez Bob', isPublic: false };
    const picker = (proposed: OutingPlace[]) => (
      <PlacePicker
        title="On va où ?"
        around={proposed}
        proposed={proposed}
        onClose={onClose}
        onSubmit={onSubmit}
        onDone={onDone}
      />
    );
    const { getByTestId, queryByTestId, rerender } = render(picker([home]));
    act(() => mockMap.onSelectPlace?.(item('p1', 'Chez Bob')));
    expect(getByTestId('picker-selected')).toHaveTextContent(/Chez Bob/);
    expect(queryByTestId('btn-picker-info')).toBeNull();
    rerender(picker([]));
    expect(getByTestId('picker-selected')).toHaveTextContent(/Chez Bob/);
    expect(queryByTestId('btn-picker-info')).toBeNull();
  });

  it('offers to choose a place already proposed', () => {
    const { getByTestId } = renderPicker([RAMEN]);
    act(() => mockMap.onSelectPlace?.(item('p1', 'Ramen Ya')));
    expect(getByTestId('btn-pick-place')).toHaveTextContent('Je choisis ce lieu');
  });

  it('moves the map to a place found by its name', () => {
    mockFound = [{ ...item('g1', 'Bouchon'), latitude: 45.7 }];
    const { getByTestId } = renderPicker([RAMEN]);
    fireEvent.changeText(getByTestId('input-picker-search'), 'bouchon');
    fireEvent.press(getByTestId('picker-found-g1'));
    expect(mockMap.camera).toMatchObject({ center: { latitude: 45.7 }, selectedPlaceId: 'g1' });
    expect(getByTestId('picker-selected')).toHaveTextContent(/Bouchon/);
  });

  it('comes back to a place chosen a second time', () => {
    mockFound = [item('g1', 'Bouchon')];
    const { getByTestId } = renderPicker([RAMEN]);
    const choose = () => {
      fireEvent.changeText(getByTestId('input-picker-search'), 'bouchon');
      fireEvent.press(getByTestId('picker-found-g1'));
      return mockMap.camera?.version;
    };
    expect(choose()).not.toBe(choose());
  });

  it('stays open with a message when the place cannot be saved', async () => {
    onSubmit.mockResolvedValue(false);
    const { getByTestId, getByText } = renderPicker([RAMEN]);
    act(() => mockMap.onSelectPlace?.(item('p1', 'Ramen Ya')));
    await act(async () => fireEvent.press(getByTestId('btn-pick-place')));
    expect(getByText(/Impossible d’enregistrer ce lieu/)).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('closing the map opened from an idea goes back to the idea', () => {
    const { getByTestId, queryByTestId } = render(
      <IdeaSheet title="Une envie ?" around={[RAMEN]} onClose={onClose} onSubmit={onSubmit} />,
    );
    fireEvent.press(getByTestId('btn-idea-map'));
    fireEvent.press(getByTestId('place-picker-close'));
    expect(onClose).not.toHaveBeenCalled();
    expect(queryByTestId('idea-sheet')).toBeTruthy();
  });

  it('votes for the option of a place already proposed, instead of proposing it twice', async () => {
    jest.mocked(ensurePlaceExists).mockImplementation(async (place) => place.id);
    const step = { id: 's1', title: 'Resto', question_title: null } as ThreadStep['step'];
    const option = { id: 'o1', stepId: 's1', title: 'Ramen Ya', placeId: 'p1', createdAt: '' };
    const poll: ThreadStep = {
      step,
      number: 1,
      kind: 'poll',
      question: 'On mange où ?',
      options: [{ option, place: RAMEN, voters: [], isMine: false }],
    };
    const chooseOption = jest.fn().mockResolvedValue(true);
    const proposeOption = jest.fn().mockResolvedValue(true);
    const thread: Partial<UseOutingThreadResult> = {
      steps: [poll],
      places: [RAMEN],
      chooseOption,
      proposeOption,
    };
    const { getByTestId } = render(
      <ThreadSheets
        outing={{ id: 'o1' } as OutingRow}
        now={new Date()}
        sheet={{ kind: 'propose-option', stepId: 's1' }}
        thread={thread as UseOutingThreadResult}
        canChooseDay
        onClose={onClose}
      />,
    );
    fireEvent.press(getByTestId('btn-idea-map'));
    act(() => mockMap.onSelectPlace?.(item('p1', 'Ramen Ya')));
    await act(async () => fireEvent.press(getByTestId('btn-pick-place')));
    expect(chooseOption).toHaveBeenCalledWith('o1', true);
    expect(proposeOption).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
