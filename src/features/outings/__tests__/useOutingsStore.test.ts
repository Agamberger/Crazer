import { useOutingsStore } from '../store/useOutingsStore';
import { outingService } from '../services/outingService';
import { resolveStepBaseDate } from '../services/stepBaseDate';
import {
  OutingRow,
  OutingUpdate,
  PlannedOutingInsert,
  PlannedOutingRow,
  PlannedOutingUpdate,
} from '@/shared/types';

jest.mock('../services/stepBaseDate', () => ({ resolveStepBaseDate: jest.fn() }));
jest.mock('../services/outingService', () => ({
  outingService: {
    fetchMyOutings: jest.fn(),
    createOuting: jest.fn(),
    getOutingById: jest.fn(),
    updateOuting: jest.fn(),
    deleteOuting: jest.fn(),
    fetchPlannedOutings: jest.fn(),
    createPlannedOuting: jest.fn(),
    updatePlannedOuting: jest.fn(),
    deletePlannedOuting: jest.fn(),
  },
}));

describe('useOutingsStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveStepBaseDate as jest.Mock).mockImplementation(
      async (o: OutingRow) => new Date(o.start_date ?? Date.now()),
    );
    useOutingsStore.setState({
      outings: [],
      selectedOutingId: null,
      selectedPlannedOutingId: null,
      plannedOutings: [],
      isLoading: false,
      isLoadingPlannedOutings: false,
      error: null,
    });
  });

  it('refreshOuting updates the outing silently, even while a step is edited', async () => {
    const outing = { id: 'o1', title: 'New' } as OutingRow;
    useOutingsStore.setState({
      outings: [{ ...outing, title: 'Old' }],
      selectedOutingId: 'o1',
      error: 'Enregistrement impossible',
    });
    const flags: boolean[] = [];
    const stop = useOutingsStore.subscribe((state) =>
      flags.push(state.isLoading || state.isLoadingPlannedOutings),
    );
    (outingService.getOutingById as jest.Mock).mockResolvedValue(outing);
    (outingService.fetchPlannedOutings as jest.Mock).mockResolvedValue([{ id: 's1' }]);
    await useOutingsStore.getState().refreshOuting('o1');
    expect(useOutingsStore.getState()).toMatchObject({
      outings: [{ title: 'New' }],
      plannedOutings: [{ id: 's1' }],
      error: 'Enregistrement impossible',
    });
    expect(flags).not.toContain(true);

    // Without network: nothing changes, nothing is reported.
    (outingService.getOutingById as jest.Mock).mockRejectedValue(new Error('offline'));
    await useOutingsStore.getState().refreshOuting('o1');
    expect(useOutingsStore.getState().plannedOutings).toEqual([{ id: 's1' }]);
    stop();
  });

  it('fetchOutings populates outings state', async () => {
    const mockOutings: OutingRow[] = [
      {
        id: 'out-1',
        title: 'Sortie Plage',
        description: 'Une belle journée',
        start_date: '2026-08-30T10:00:00Z',
        created_by: 'user-1',
        status: 'planned',
        cover_image: null,
        guests_can_edit: true,
        guests_can_choose_day: false,
        guests_can_invite: false,
        outing_type: null,
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      },
    ];

    (outingService.fetchMyOutings as jest.Mock).mockResolvedValue(mockOutings);

    await useOutingsStore.getState().fetchOutings();

    expect(outingService.fetchMyOutings).toHaveBeenCalled();
    expect(useOutingsStore.getState().outings).toEqual(mockOutings);
    expect(useOutingsStore.getState().isLoading).toBe(false);
    expect(useOutingsStore.getState().error).toBeNull();
  });

  it('fetchOutings sets error state on failure', async () => {
    (outingService.fetchMyOutings as jest.Mock).mockRejectedValue(
      new Error('Erreur de chargement'),
    );

    await useOutingsStore.getState().fetchOutings();

    expect(useOutingsStore.getState().isLoading).toBe(false);
    expect(useOutingsStore.getState().error).toBe('Erreur de chargement');
  });

  it('createOuting adds a new outing to state', async () => {
    const newOutingRow: OutingRow = {
      id: 'out-new',
      title: 'Nouvelle sortie',
      description: null,
      start_date: '2026-08-25T20:00:00Z',
      created_by: 'user-1',
      status: 'draft',
      cover_image: null,
      guests_can_edit: true,
      guests_can_choose_day: false,
      guests_can_invite: false,
      outing_type: null,
      created_at: '2026-08-24T20:00:00Z',
      updated_at: '2026-08-24T20:00:00Z',
    };

    (outingService.createOuting as jest.Mock).mockResolvedValue(newOutingRow);

    await useOutingsStore.getState().createOuting('user-1');

    expect(outingService.createOuting).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Nouvelle sortie',
        created_by: 'user-1',
        status: 'draft',
      }),
    );
    expect(useOutingsStore.getState().outings[0]).toEqual(newOutingRow);
    expect(useOutingsStore.getState().isLoading).toBe(false);
  });

  it('fetchOutingById fetches and returns outing', async () => {
    const mockOuting: OutingRow = {
      id: 'out-456',
      title: 'Soirée Jeux',
      description: 'Jeux de société',
      start_date: '2026-08-29T19:00:00Z',
      created_by: 'user-1',
      status: 'planned',
      cover_image: null,
      guests_can_edit: true,
      guests_can_choose_day: false,
      guests_can_invite: false,
      outing_type: null,
      created_at: '2026-08-24T20:00:00Z',
      updated_at: '2026-08-24T20:00:00Z',
    };

    (outingService.getOutingById as jest.Mock).mockResolvedValue(mockOuting);

    const result = await useOutingsStore.getState().fetchOutingById('out-456');

    expect(outingService.getOutingById).toHaveBeenCalledWith('out-456');
    expect(result).toEqual(mockOuting);
    expect(useOutingsStore.getState().outings).toContainEqual(mockOuting);
    expect(useOutingsStore.getState().isLoading).toBe(false);
  });

  it('fetchOutingById handles error gracefully', async () => {
    (outingService.getOutingById as jest.Mock).mockRejectedValue(new Error('Sortie introuvable'));

    const result = await useOutingsStore.getState().fetchOutingById('out-inexistant');

    expect(result).toBeNull();
    expect(useOutingsStore.getState().error).toBe('Sortie introuvable');
  });

  it('updateOuting updates outing in state and returns updated outing', async () => {
    const existingOuting: OutingRow = {
      id: 'out-789',
      title: 'Ancien Titre',
      description: 'Ancienne description',
      start_date: '2026-08-29T19:00:00Z',
      created_by: 'user-1',
      status: 'draft',
      cover_image: null,
      guests_can_edit: true,
      guests_can_choose_day: false,
      guests_can_invite: false,
      outing_type: null,
      created_at: '2026-08-24T20:00:00Z',
      updated_at: '2026-08-24T20:00:00Z',
    };

    useOutingsStore.setState({ outings: [existingOuting] });

    const updates: OutingUpdate = {
      title: 'Titre Mis à Jour',
      status: 'planned',
    };

    const updatedOuting: OutingRow = {
      ...existingOuting,
      title: 'Titre Mis à Jour',
      status: 'planned',
      updated_at: '2026-08-24T21:00:00Z',
    };

    (outingService.updateOuting as jest.Mock).mockResolvedValue(updatedOuting);

    const result = await useOutingsStore.getState().updateOuting('out-789', updates);

    expect(outingService.updateOuting).toHaveBeenCalledWith('out-789', updates);
    expect(result).toEqual(updatedOuting);
    expect(useOutingsStore.getState().outings[0].title).toBe('Titre Mis à Jour');
    expect(useOutingsStore.getState().outings[0].status).toBe('planned');
    expect(useOutingsStore.getState().isLoading).toBe(false);
  });

  it('updateOuting handles error gracefully', async () => {
    (outingService.updateOuting as jest.Mock).mockRejectedValue(new Error('Erreur de mise à jour'));

    const result = await useOutingsStore.getState().updateOuting('out-789', { title: 'X' });

    expect(result).toBeNull();
    expect(useOutingsStore.getState().error).toBe('Erreur de mise à jour');
  });

  it('deleteOuting calls outingService.deleteOuting and updates state', async () => {
    const existingOuting: OutingRow = {
      id: 'out-del',
      title: 'À supprimer',
      description: null,
      start_date: '2026-08-25T12:00:00Z',
      created_by: 'user-1',
      status: 'draft',
      cover_image: null,
      guests_can_edit: true,
      guests_can_choose_day: false,
      guests_can_invite: false,
      outing_type: null,
      created_at: '2026-08-24T20:00:00Z',
      updated_at: '2026-08-24T20:00:00Z',
    };
    useOutingsStore.setState({
      outings: [existingOuting],
      selectedOutingId: 'out-del',
    });

    (outingService.deleteOuting as jest.Mock).mockResolvedValue(undefined);

    const success = await useOutingsStore.getState().deleteOuting('out-del');

    expect(outingService.deleteOuting).toHaveBeenCalledWith('out-del');
    expect(success).toBe(true);
    expect(useOutingsStore.getState().outings).toEqual([]);
    expect(useOutingsStore.getState().selectedOutingId).toBeNull();
  });

  it('deleteOuting handles error gracefully', async () => {
    (outingService.deleteOuting as jest.Mock).mockRejectedValue(new Error('Erreur suppression'));

    const success = await useOutingsStore.getState().deleteOuting('out-999');

    expect(success).toBe(false);
    expect(useOutingsStore.getState().error).toBe('Erreur suppression');
  });

  it('selectOuting updates selectedOutingId and resets selectedPlannedOutingId', () => {
    useOutingsStore.setState({ selectedPlannedOutingId: 'po-123' });
    useOutingsStore.getState().selectOuting('out-123');
    expect(useOutingsStore.getState().selectedOutingId).toBe('out-123');
    expect(useOutingsStore.getState().selectedPlannedOutingId).toBeNull();
  });

  it('selectPlannedOuting updates selectedPlannedOutingId', () => {
    useOutingsStore.getState().selectPlannedOuting('po-456');
    expect(useOutingsStore.getState().selectedPlannedOutingId).toBe('po-456');
    useOutingsStore.getState().selectPlannedOuting(null);
    expect(useOutingsStore.getState().selectedPlannedOutingId).toBeNull();
  });

  describe('planned outings store methods', () => {
    it('fetchPlannedOutings fetches steps for an outing and sets state', async () => {
      const mockSteps: PlannedOutingRow[] = [
        {
          activity_id: null,
          choice_status: null,
          decided_option_id: null,
          question_title: null,
          started_at: null,
          finished_at: null,
          ended_outing: false,
          id: 'po-1',
          outing_id: 'out-1',
          title: 'Étape 1',
          description: null,
          notes: null,
          scheduled_for: '2026-08-30T18:00:00Z',
          duration_min: 60,
          status: 'pending',
          place_id: null,
          created_by: 'user-1',
          created_at: '2026-08-24T20:00:00Z',
          updated_at: '2026-08-24T20:00:00Z',
        },
      ];

      (outingService.fetchPlannedOutings as jest.Mock).mockResolvedValue(mockSteps);

      const result = await useOutingsStore.getState().fetchPlannedOutings('out-1');

      expect(outingService.fetchPlannedOutings).toHaveBeenCalledWith('out-1');
      expect(result).toEqual(mockSteps);
      expect(useOutingsStore.getState().plannedOutings).toEqual(mockSteps);
    });

    it('fetchPlannedOutings handles error gracefully and sets error state', async () => {
      (outingService.fetchPlannedOutings as jest.Mock).mockRejectedValue(
        new Error('Réseau indisponible'),
      );

      const result = await useOutingsStore.getState().fetchPlannedOutings('out-1');

      expect(result).toEqual([]);
      expect(useOutingsStore.getState().error).toBe('Réseau indisponible');
      expect(useOutingsStore.getState().isLoadingPlannedOutings).toBe(false);
    });

    it('fetchPlannedOutings ignores late response if another outing is selected', async () => {
      let resolveFirstCall: (val: PlannedOutingRow[]) => void = () => {};
      (outingService.fetchPlannedOutings as jest.Mock).mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirstCall = resolve;
          }),
      );

      useOutingsStore.setState({ selectedOutingId: 'out-1', plannedOutings: [] });

      const promise1 = useOutingsStore.getState().fetchPlannedOutings('out-1');
      useOutingsStore.setState({ selectedOutingId: 'out-2', plannedOutings: [] });

      resolveFirstCall([
        {
          activity_id: null,
          choice_status: null,
          decided_option_id: null,
          question_title: null,
          started_at: null,
          finished_at: null,
          ended_outing: false,
          id: 'po-stale',
          outing_id: 'out-1',
          title: 'Étape périmée',
          description: null,
          notes: null,
          scheduled_for: '2026-08-30T18:00:00Z',
          duration_min: 60,
          status: 'pending',
          place_id: null,
          created_by: 'user-1',
          created_at: '2026-08-24T20:00:00Z',
          updated_at: '2026-08-24T20:00:00Z',
        },
      ]);
      await promise1;

      expect(useOutingsStore.getState().plannedOutings).toEqual([]);
    });

    it('createPlannedOuting creates a first step starting at outing start_date', async () => {
      const parentOuting: OutingRow = {
        id: 'out-1',
        title: 'Sortie',
        description: null,
        start_date: '2026-08-30T18:00:00.000Z',
        created_by: 'user-1',
        status: 'draft',
        cover_image: null,
        guests_can_edit: true,
        guests_can_choose_day: false,
        guests_can_invite: false,
        outing_type: null,
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };
      useOutingsStore.setState({ outings: [parentOuting], plannedOutings: [] });

      const createdStep: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-first',
        outing_id: 'out-1',
        title: 'Étape 1',
        description: null,
        notes: null,
        scheduled_for: '2026-08-30T18:00:00.000Z',
        duration_min: 60,
        status: 'pending',
        place_id: null,
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };

      (outingService.createPlannedOuting as jest.Mock).mockResolvedValue(createdStep);

      const result = await useOutingsStore
        .getState()
        .createPlannedOuting('out-1', { userId: 'user-1' });

      expect(outingService.createPlannedOuting).toHaveBeenCalledWith(
        expect.objectContaining({
          outing_id: 'out-1',
          created_by: 'user-1',
          title: 'Étape 1',
          scheduled_for: '2026-08-30T18:00:00.000Z',
          duration_min: 60,
          status: 'pending',
        }),
      );
      expect(result).toEqual(createdStep);
      expect(useOutingsStore.getState().plannedOutings).toEqual([createdStep]);
    });

    it('createPlannedOuting schedules the first step of an undated outing on its base date', async () => {
      (resolveStepBaseDate as jest.Mock).mockResolvedValue(new Date('2026-11-14T18:00:00.000Z'));
      {
        const undated: OutingRow = {
          id: 'out-1',
          title: 'Sortie',
          description: null,
          start_date: null,
          created_by: 'user-1',
          status: 'draft',
          cover_image: null,
          guests_can_edit: true,
          guests_can_choose_day: false,
          guests_can_invite: false,
          outing_type: null,
          created_at: '2026-08-24T20:00:00Z',
          updated_at: '2026-08-24T20:00:00Z',
        };
        useOutingsStore.setState({ outings: [undated], plannedOutings: [] });
        (outingService.createPlannedOuting as jest.Mock).mockResolvedValue({ id: 'po-1' });

        await useOutingsStore.getState().createPlannedOuting('out-1', { userId: 'user-1' });

        expect(outingService.createPlannedOuting).toHaveBeenCalledWith(
          expect.objectContaining({ scheduled_for: '2026-11-14T18:00:00.000Z' }),
        );
      }
    });

    it('addPlannedOuting adds a custom planned outing to store state', async () => {
      const parentOuting: OutingRow = {
        id: 'out-1',
        title: 'Sortie',
        description: null,
        start_date: '2026-08-30T18:00:00.000Z',
        created_by: 'user-1',
        status: 'draft',
        cover_image: null,
        guests_can_edit: true,
        guests_can_choose_day: false,
        guests_can_invite: false,
        outing_type: null,
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };
      useOutingsStore.setState({ outings: [parentOuting], plannedOutings: [] });

      const payload: PlannedOutingInsert = {
        outing_id: 'out-1',
        place_id: 'place-uuid-1',
        title: 'Restaurant Le Marais',
        description: 'Dîner sympa',
        notes: 'Réservé au nom de Thomas',
        scheduled_for: '2026-08-30T20:00:00.000Z',
        duration_min: 120,
        status: 'confirmed',
        created_by: 'user-1',
      };

      const createdStep: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-custom',
        ...payload,
        description: 'Dîner sympa',
        notes: 'Réservé au nom de Thomas',
        duration_min: 120,
        status: 'confirmed',
        place_id: 'place-uuid-1',
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };

      (outingService.createPlannedOuting as jest.Mock).mockResolvedValue(createdStep);

      const result = await useOutingsStore.getState().addPlannedOuting(payload);

      expect(outingService.createPlannedOuting).toHaveBeenCalledWith(payload);
      expect(result).toEqual(createdStep);
      expect(useOutingsStore.getState().plannedOutings).toEqual([createdStep]);
    });

    it('createPlannedOuting does not add a step in the past during the outing', async () => {
      const outing = { id: 'out-1', status: 'ongoing', start_date: '2020-01-01T18:00:00Z' };
      const last = { id: 'po-1', scheduled_for: '2020-01-01T20:00:00Z', duration_min: 60 };
      useOutingsStore.setState({
        outings: [outing as OutingRow],
        plannedOutings: [last as PlannedOutingRow],
      });
      (outingService.createPlannedOuting as jest.Mock).mockResolvedValue({ id: 'po-2' });
      const before = new Date().toISOString();
      await useOutingsStore.getState().createPlannedOuting('out-1', { userId: 'user-1' });
      const [payload] = (outingService.createPlannedOuting as jest.Mock).mock.calls[0];
      expect(payload.scheduled_for >= before).toBe(true);
    });

    it('createPlannedOuting increments time based on previous step', async () => {
      const parentOuting: OutingRow = {
        id: 'out-1',
        title: 'Sortie',
        description: null,
        start_date: '2026-08-30T18:00:00.000Z',
        created_by: 'user-1',
        status: 'draft',
        cover_image: null,
        guests_can_edit: true,
        guests_can_choose_day: false,
        guests_can_invite: false,
        outing_type: null,
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };

      const existingStep1: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-1',
        outing_id: 'out-1',
        title: 'Étape 1',
        description: null,
        notes: null,
        scheduled_for: '2026-08-30T18:00:00.000Z',
        duration_min: 60,
        status: 'confirmed',
        place_id: null,
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };

      useOutingsStore.setState({
        outings: [parentOuting],
        plannedOutings: [existingStep1],
      });

      const createdStep2: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-2',
        outing_id: 'out-1',
        title: 'Étape 2',
        description: null,
        notes: null,
        scheduled_for: '2026-08-30T19:00:00.000Z', // 18:00 + 60 min
        duration_min: 60,
        status: 'pending',
        place_id: null,
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };

      (outingService.createPlannedOuting as jest.Mock).mockResolvedValue(createdStep2);

      const result = await useOutingsStore
        .getState()
        .createPlannedOuting('out-1', { userId: 'user-1' });

      expect(outingService.createPlannedOuting).toHaveBeenCalledWith(
        expect.objectContaining({
          outing_id: 'out-1',
          title: 'Étape 2',
          scheduled_for: '2026-08-30T19:00:00.000Z',
        }),
      );
      expect(result).toEqual(createdStep2);
      expect(useOutingsStore.getState().plannedOutings).toHaveLength(2);
    });

    it('updatePlannedOuting updates step in store', async () => {
      const existingStep: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-1',
        outing_id: 'out-1',
        title: 'Ancien titre',
        description: null,
        notes: null,
        scheduled_for: '2026-08-30T18:00:00.000Z',
        duration_min: 60,
        status: 'pending',
        place_id: null,
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };
      useOutingsStore.setState({ plannedOutings: [existingStep] });

      const updates: PlannedOutingUpdate = { title: 'Nouveau titre' };
      const updatedStep = { ...existingStep, title: 'Nouveau titre' };

      (outingService.updatePlannedOuting as jest.Mock).mockResolvedValue(updatedStep);

      const result = await useOutingsStore.getState().updatePlannedOuting('po-1', updates);

      expect(result).toEqual(updatedStep);
      expect(useOutingsStore.getState().plannedOutings[0].title).toBe('Nouveau titre');
    });

    it('deletePlannedOuting removes step from store and clears selectedPlannedOutingId if matching', async () => {
      const existingStep: PlannedOutingRow = {
        activity_id: null,
        choice_status: null,
        decided_option_id: null,
        question_title: null,
        started_at: null,
        finished_at: null,
        ended_outing: false,
        id: 'po-1',
        outing_id: 'out-1',
        title: 'Étape à supprimer',
        description: null,
        notes: null,
        scheduled_for: '2026-08-30T18:00:00.000Z',
        duration_min: 60,
        status: 'pending',
        place_id: null,
        created_by: 'user-1',
        created_at: '2026-08-24T20:00:00Z',
        updated_at: '2026-08-24T20:00:00Z',
      };
      useOutingsStore.setState({
        plannedOutings: [existingStep],
        selectedPlannedOutingId: 'po-1',
      });

      (outingService.deletePlannedOuting as jest.Mock).mockResolvedValue(undefined);

      const success = await useOutingsStore.getState().deletePlannedOuting('po-1');

      expect(success).toBe(true);
      expect(useOutingsStore.getState().plannedOutings).toEqual([]);
      expect(useOutingsStore.getState().selectedPlannedOutingId).toBeNull();
    });
  });
});
