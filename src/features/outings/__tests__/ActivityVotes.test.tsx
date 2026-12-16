import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { WhatActivitiesSection } from '../components/hub/what/WhatActivitiesSection';
import { activityVotesService } from '../services/activityVotesService';
import { outingSchedulingService } from '../services/outingSchedulingService';
import { useActivityVotesStore } from '../store/useActivityVotesStore';
import { useOutingSchedulingStore } from '../store/useOutingSchedulingStore';
import { useOutingsStore } from '../store/useOutingsStore';
import { ActivityVoteEntry, OutingActivity } from '../types/activities';
import { OutingMember } from '../types/scheduling';

jest.setTimeout(20000);

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

let mockUserId = 'alice';
jest.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: mockUserId } }),
}));

const mockSuggest = jest.fn();
jest.mock('@/features/carte/services/placeSearch', () => ({
  ...jest.requireActual('@/features/carte/services/placeSearch'),
  getPlaceSearchProvider: () => ({
    id: 'test',
    search: jest.fn(),
    suggest: (...args: unknown[]) => mockSuggest(...args),
  }),
}));

const mockEnsurePlaceExists = jest.fn();
jest.mock('@/features/carte/services/placeService', () => ({
  ...jest.requireActual('@/features/carte/services/placeService'),
  ensurePlaceExists: (...args: unknown[]) => mockEnsurePlaceExists(...args),
}));

jest.mock('../services/activityVotesService', () => ({
  activityVotesService: {
    fetchActivities: jest.fn(),
    fetchVotes: jest.fn(),
    proposeActivity: jest.fn(),
    deleteActivity: jest.fn(),
    castVote: jest.fn(),
    removeVote: jest.fn(),
    chooseActivity: jest.fn(),
    drawActivity: jest.fn(),
    reopenActivities: jest.fn(),
    subscribeToActivities: jest.fn(),
  },
}));
jest.mock('../services/outingSchedulingService', () => ({
  outingSchedulingService: {
    fetchOutingDays: jest.fn(),
    fetchAvailabilities: jest.fn(),
    fetchMembers: jest.fn(),
  },
}));

const service = activityVotesService as jest.Mocked<typeof activityVotesService>;
const scheduling = outingSchedulingService as jest.Mocked<typeof outingSchedulingService>;

const DAY = '2026-11-10';
const OUTING: OutingRow = {
  id: 'o1',
  title: 'Glouglou',
  description: null,
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  outing_type: 'precise',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const member = (
  userId: string,
  displayName: string,
  status: OutingMember['status'],
): OutingMember => ({
  userId,
  displayName,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
});

const activity = (
  id: string,
  title: string,
  overrides: Partial<OutingActivity> = {},
): OutingActivity => ({
  id,
  outingId: 'o1',
  title,
  note: null,
  proposedBy: 'alice',
  place: null,
  createdAt: `2026-11-01T10:00:0${id.length}Z`,
  ...overrides,
});

let activities: OutingActivity[];
let votes: ActivityVoteEntry[];

const setup = () => {
  service.fetchActivities.mockImplementation(async () => activities);
  service.fetchVotes.mockImplementation(async () => votes);
  service.subscribeToActivities.mockReturnValue(jest.fn());
  scheduling.fetchOutingDays.mockResolvedValue([DAY]);
  scheduling.fetchAvailabilities.mockResolvedValue([]);
  scheduling.fetchMembers.mockResolvedValue([
    member('alice', 'Alice', 'accepted'),
    member('bob', 'Bob', 'accepted'),
    member('charlie', 'Charlie', 'invited'),
  ]);
};

const callbacks = {
  onClose: jest.fn(),
  onSearchOnMap: jest.fn(),
  onPlace: jest.fn(),
  onShowOnMap: jest.fn(),
};

const STRIKE_PLACE = {
  id: 'p1',
  name: 'Strike',
  address: '1 rue X',
  googlePlaceId: null,
  latitude: 48.85,
  longitude: 2.35,
};

const ADDRESS_SUGGESTION = {
  key: 'node/42',
  place: {
    id: 'address-node/42',
    title: '12 Rue de la Paix',
    category: 'all' as const,
    latitude: 48.8688,
    longitude: 2.3318,
    address: '12 Rue de la Paix, 75002 Paris',
    rating: 0,
    reviewsCount: 0,
  },
};

const renderVotes = () =>
  render(
    <WhatActivitiesSection
      outingId="o1"
      userId={mockUserId}
      onSearchOnMap={callbacks.onSearchOnMap}
      onPlace={callbacks.onPlace}
      onShowOnMap={callbacks.onShowOnMap}
    />,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = 'alice';
  activities = [activity('a', 'Bowling'), activity('bb', 'Cinéma')];
  votes = [];
  useToastStore.getState().clear();
  useActivityVotesStore.setState(useActivityVotesStore.getInitialState(), true);
  useOutingSchedulingStore.setState(useOutingSchedulingStore.getInitialState(), true);
  useOutingsStore.setState({ outings: [OUTING], plannedOutings: [], fetchOutingById: jest.fn() });
  setup();
});

describe('WhatActivitiesSection', () => {
  it('affiche la pool, meilleur score d’abord, avec le score en direct', async () => {
    votes = [{ activityId: 'bb', userId: 'bob', vote: 'accepted' }];
    const { findByTestId, getByTestId, getAllByTestId } = renderVotes();
    await findByTestId('activity-bb');
    expect(getByTestId('activity-score-bb').props.children.join('')).toContain('2 pts');
    expect(getByTestId('activity-voters-bb')).toBeTruthy();
    expect(getAllByTestId(/^activity-(a|bb)$/).map((node) => node.props.testID)).toEqual([
      'activity-bb',
      'activity-a',
    ]);
  });

  it('une activité placée dans le programme quitte la pool', async () => {
    useOutingsStore.setState({
      plannedOutings: [
        {
          id: 's1',
          outing_id: 'o1',
          activity_id: 'a',
          place_id: null,
          title: 'Bowling',
          description: null,
          notes: null,
          scheduled_for: '2026-11-10T17:00:00.000Z',
          duration_min: 60,
          status: 'pending',
          created_by: 'alice',
          created_at: 't',
          updated_at: 't',
        },
      ],
    });
    const { findByTestId, queryByTestId } = renderVotes();
    await findByTestId('activity-bb');
    expect(queryByTestId('activity-a')).toBeNull();
  });

  it('un vote « Partant » est envoyé puis recharge les résultats', async () => {
    service.castVote.mockResolvedValue();
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-vote-accepted-a'));
    await waitFor(() =>
      expect(service.castVote).toHaveBeenCalledWith('o1', 'a', 'alice', 'accepted'),
    );
    expect(service.fetchActivities.mock.calls.length).toBeGreaterThan(1);
  });

  it('toucher à nouveau son vote le retire', async () => {
    votes = [{ activityId: 'a', userId: 'alice', vote: 'accepted' }];
    service.removeVote.mockResolvedValue();
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-vote-accepted-a'));
    await waitFor(() => expect(service.removeVote).toHaveBeenCalledWith('a', 'alice'));
  });

  it('« + Activité perso » ajoute une activité à la pool et vide le formulaire', async () => {
    service.proposeActivity.mockResolvedValue(activity('c', 'Resto'));
    const { findByTestId, getByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-title'), ' Resto ');
    fireEvent.press(getByTestId('btn-propose-activity'));
    await waitFor(() =>
      expect(service.proposeActivity).toHaveBeenCalledWith(
        expect.objectContaining({ outingId: 'o1', userId: 'alice', title: ' Resto ' }),
      ),
    );
    await waitFor(() => expect(getByTestId('input-activity-title').props.value).toBe(''));
  });

  it('« → Programme » envoie l’activité au programme', async () => {
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-place-a'));
    expect(callbacks.onPlace).toHaveBeenCalledWith('a');
  });

  it('« Chercher sur la carte » ouvre la carte', async () => {
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-activity-on-map'));
    expect(callbacks.onSearchOnMap).toHaveBeenCalled();
  });

  it('affiche le lieu d’une activité', async () => {
    activities = [
      activity('a', 'Bowling', {
        place: {
          id: 'p1',
          name: 'Strike',
          address: '1 rue X',
          googlePlaceId: null,
          latitude: 48.85,
          longitude: 2.35,
        },
      }),
    ];
    const { findByTestId } = renderVotes();
    const label = await findByTestId('activity-place-a');
    expect(JSON.stringify(label.props.children)).toContain('Strike');
  });

  it('« Voir sur la carte » sends the place of the activity, and is absent without a place', async () => {
    activities = [activity('a', 'Bowling', { place: STRIKE_PLACE }), activity('bb', 'Cinéma')];
    const { findByTestId, queryByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-show-on-map-a'));
    expect(callbacks.onShowOnMap).toHaveBeenCalledWith(STRIKE_PLACE);
    expect(queryByTestId('btn-show-on-map-bb')).toBeNull();
  });

  it('« + Activité perso »: a picked address is saved then linked to the activity', async () => {
    mockSuggest.mockResolvedValue([ADDRESS_SUGGESTION]);
    mockEnsurePlaceExists.mockResolvedValue('saved-place-id');
    service.proposeActivity.mockResolvedValue(activity('c', 'Dîner'));
    const { findByTestId, getByTestId, queryByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-title'), 'Dîner');
    fireEvent.changeText(getByTestId('input-activity-location'), '12 rue de la paix');

    fireEvent.press(await findByTestId('activity-location-option-node/42'));
    expect(await findByTestId('activity-location-chosen')).toBeTruthy();
    expect(queryByTestId('input-activity-location')).toBeNull();

    fireEvent.press(getByTestId('btn-propose-activity'));
    await waitFor(() =>
      expect(service.proposeActivity).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Dîner', placeId: 'saved-place-id' }),
      ),
    );
    expect(mockEnsurePlaceExists).toHaveBeenCalledWith(ADDRESS_SUGGESTION.place, 'alice');
  });

  it('a picked address can be removed before proposing', async () => {
    mockSuggest.mockResolvedValue([ADDRESS_SUGGESTION]);
    service.proposeActivity.mockResolvedValue(activity('c', 'Balade'));
    const { findByTestId, getByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-location'), '12 rue de la paix');
    fireEvent.press(await findByTestId('activity-location-option-node/42'));
    fireEvent.press(getByTestId('btn-clear-activity-location'));
    fireEvent.changeText(await findByTestId('input-activity-title'), 'Balade');
    fireEvent.press(getByTestId('btn-propose-activity'));
    await waitFor(() =>
      expect(service.proposeActivity).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Balade', placeId: null }),
      ),
    );
    expect(mockEnsurePlaceExists).not.toHaveBeenCalled();
  });

  it('a failure to save the place is reported and nothing is proposed', async () => {
    mockSuggest.mockResolvedValue([ADDRESS_SUGGESTION]);
    mockEnsurePlaceExists.mockRejectedValue(new Error('boom'));
    const { findByTestId, getByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-title'), 'Dîner');
    fireEvent.changeText(getByTestId('input-activity-location'), '12 rue de la paix');
    fireEvent.press(await findByTestId('activity-location-option-node/42'));
    fireEvent.press(getByTestId('btn-propose-activity'));
    await waitFor(() => expect(useToastStore.getState().queue.length).toBe(1));
    expect(service.proposeActivity).not.toHaveBeenCalled();
  });

  it('says so when the address search finds nothing', async () => {
    mockSuggest.mockResolvedValue([]);
    const { findByTestId, getByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-location'), 'zzzzzz');
    expect(await findByTestId('activity-location-empty')).toBeTruthy();
    expect(getByTestId('input-activity-location')).toBeTruthy();
  });

  it('hides the suggestions of the previous text while the new search runs', async () => {
    let resolveSecond: (value: unknown[]) => void = () => undefined;
    mockSuggest.mockResolvedValueOnce([ADDRESS_SUGGESTION]).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSecond = resolve;
        }),
    );
    const { findByTestId, getByTestId, queryByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    fireEvent.changeText(await findByTestId('input-activity-location'), '12 rue de la paix');
    expect(await findByTestId('activity-location-option-node/42')).toBeTruthy();

    fireEvent.changeText(getByTestId('input-activity-location'), '12 rue de la paix lyon');
    await waitFor(() => expect(mockSuggest).toHaveBeenCalledTimes(2));
    expect(queryByTestId('activity-location-option-node/42')).toBeNull();

    await act(async () => resolveSecond([ADDRESS_SUGGESTION]));
    expect(await findByTestId('activity-location-option-node/42')).toBeTruthy();
  });

  it('tells the user what they type is sent to the search service', async () => {
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    expect(await findByTestId('activity-location-privacy')).toBeTruthy();
  });

  it('refuse un titre vide', async () => {
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-custom-activity'));
    const button = await findByTestId('btn-propose-activity');
    fireEvent.press(button);
    expect(service.proposeActivity).not.toHaveBeenCalled();
  });

  it('signale l’échec d’un vote par un toast', async () => {
    service.castVote.mockRejectedValue(new Error('denied'));
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-vote-maybe-a'));
    await waitFor(() => expect(useToastStore.getState().queue.length).toBe(1));
  });

  it('un invité qui n’a pas rejoint ne peut ni voter ni proposer', async () => {
    mockUserId = 'charlie';
    const { findByTestId, queryByTestId } = renderVotes();
    await findByTestId('activities-cannot-vote');
    expect(queryByTestId('btn-vote-accepted-a')).toBeNull();
    expect(queryByTestId('propose-activity-form')).toBeNull();
  });

  it('l’organisateur peut supprimer une proposition', async () => {
    service.deleteActivity.mockResolvedValue();
    const { findByTestId } = renderVotes();
    fireEvent.press(await findByTestId('btn-remove-a'));
    await waitFor(() => expect(service.deleteActivity).toHaveBeenCalledWith('a'));
  });

  it('affiche une erreur quand le chargement échoue', async () => {
    service.fetchActivities.mockRejectedValue(new Error('boom'));
    const { findByTestId } = renderVotes();
    expect(await findByTestId('what-activities-load-failed')).toBeTruthy();
  });
});
