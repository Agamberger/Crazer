import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { useToastStore } from '@/shared/store/useToastStore';
import { OutingRow } from '@/shared/types';
import { GroupMenu } from '../components/group/GroupMenu';
import { useOutingsStore } from '../store/useOutingsStore';
import { OutingMember } from '../types/scheduling';
import { invitationFor } from '../utils/guestAnswerUtils';
import {
  changedSettings,
  DEFAULT_OUTING_SETTINGS,
  openedRights,
  outingRights,
} from '../utils/outingRightsUtils';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const OUTING: OutingRow = {
  id: 'o1',
  title: 'Bowling',
  description: null,
  start_date: null,
  created_by: 'alice',
  status: 'draft',
  cover_image: null,
  guests_can_edit: true,
  guests_can_choose_day: false,
  guests_can_invite: false,
  outing_type: null,
  created_at: '2026-11-01T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

const member = (
  userId: string,
  status: OutingMember['status'],
  invitedBy?: string,
): OutingMember => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  status,
  isOrganizer: userId === 'alice',
  invitedBy,
});

const MEMBERS = [
  member('alice', 'accepted'),
  member('bob', 'accepted'),
  member('ines', 'maybe'),
  member('dave', 'invited', 'bob'),
  member('tom', 'declined'),
];

describe('outingRights', () => {
  const CLOSED = { guests_can_edit: false, guests_can_choose_day: false, guests_can_invite: false };
  const OPEN = { guests_can_edit: true, guests_can_choose_day: true, guests_can_invite: true };
  const ALL = { canEdit: true, canChooseDay: true, canInvite: true, canRemind: true };
  const NONE = { canEdit: false, canChooseDay: false, canInvite: false, canRemind: false };

  it('the organizer always does everything', () => {
    expect(outingRights({ ...OUTING, ...CLOSED }, MEMBERS, 'alice')).toEqual(ALL);
    expect(outingRights({ ...OUTING, ...CLOSED }, [], 'alice')).toEqual(ALL);
  });

  it('a guest who comes, or maybe, changes the programme by default', () => {
    const expected = { ...NONE, canEdit: true, canRemind: true };
    expect(outingRights(OUTING, MEMBERS, 'bob')).toEqual(expected);
    expect(outingRights(OUTING, MEMBERS, 'ines')).toEqual(expected);
  });

  it('follows the settings', () => {
    expect(outingRights({ ...OUTING, ...CLOSED }, MEMBERS, 'bob')).toEqual({
      ...NONE,
      canRemind: true,
    });
    expect(outingRights({ ...OUTING, ...OPEN }, MEMBERS, 'bob')).toEqual(ALL);
  });

  it('the day of an outing that began is only changed by its organizer', () => {
    const outing: OutingRow = { ...OUTING, ...OPEN, status: 'ongoing' };
    expect(outingRights(outing, MEMBERS, 'bob').canChooseDay).toBe(false);
    expect(outingRights(outing, MEMBERS, 'alice').canChooseDay).toBe(true);
  });

  it.each(['dave', 'tom', 'nobody', null])('nothing for somebody who does not come: %s', (id) => {
    expect(outingRights({ ...OUTING, ...OPEN }, MEMBERS, id)).toEqual(NONE);
  });

  it('nothing while the outing is loading', () => {
    expect(outingRights(null, MEMBERS, 'alice')).toEqual(NONE);
  });
});

describe('invitationFor', () => {
  const scheduling = { days: [], availabilities: [], members: MEMBERS };

  it('names the guest who sent the invitation', () => {
    const view = invitationFor(scheduling, 'dave', new Date());
    expect(view.invitedBy?.name).toBe('bob');
    expect(view.organizer?.name).toBe('alice');
  });

  it('names the organizer for an invitation without a sender', () => {
    expect(invitationFor(scheduling, 'tom', new Date()).invitedBy?.name).toBe('alice');
  });
});

describe('Settings of a new outing', () => {
  it('names what is open to the guests', () => {
    expect(openedRights(DEFAULT_OUTING_SETTINGS)).toEqual(['Modifier le programme']);
    expect(openedRights({ ...DEFAULT_OUTING_SETTINGS, guests_can_edit: false })).toEqual([]);
  });

  it('only saves what differs from the defaults of the database', () => {
    expect(changedSettings(DEFAULT_OUTING_SETTINGS)).toBeNull();
    expect(changedSettings({ ...DEFAULT_OUTING_SETTINGS, guests_can_choose_day: true })).toEqual({
      guests_can_choose_day: true,
    });
  });
});

describe('Settings of the outing', () => {
  const updateOuting = jest.fn();
  const renderMenu = (isOrganizer = true, outing = OUTING) =>
    render(
      <GroupMenu
        outing={outing}
        isOrganizer={isOrganizer}
        onRename={jest.fn()}
        onOpenDetails={jest.fn()}
        onDeleted={jest.fn()}
        onClose={jest.fn()}
      />,
    );

  beforeEach(() => {
    jest.clearAllMocks();
    useToastStore.setState({ queue: [] });
    useOutingsStore.setState({ updateOuting });
  });

  it('the organizer lets the guests add their friends', async () => {
    updateOuting.mockResolvedValue({ ...OUTING, guests_can_invite: true });
    const view = renderMenu();
    fireEvent.press(view.getByTestId('hub-row-rights'));
    expect(view.getByText(/Ces amis verront le programme et ses adresses/)).toBeTruthy();
    await act(async () =>
      fireEvent(view.getByTestId('toggle-guests-can-invite'), 'valueChange', true),
    );
    expect(updateOuting).toHaveBeenCalledWith('o1', { guests_can_invite: true });
    fireEvent.press(view.getByTestId('group-menu-rights-close'));
    expect(view.getByTestId('hub-row-what')).toBeTruthy();
  });

  it('says that a setting could not be saved, and puts it back', async () => {
    updateOuting.mockResolvedValue(null);
    const view = renderMenu();
    fireEvent.press(view.getByTestId('hub-row-rights'));
    await act(async () =>
      fireEvent(view.getByTestId('toggle-guests-can-edit'), 'valueChange', false),
    );
    expect(useToastStore.getState().queue[0].message).toMatch(/Impossible d’enregistrer/);
    expect(view.getByTestId('toggle-guests-can-edit').props.value).toBe(true);
  });

  it('is only for the organizer, while the outing is not over', () => {
    expect(renderMenu(false).queryByTestId('hub-row-rights')).toBeNull();
    expect(
      renderMenu(true, { ...OUTING, status: 'done' }).queryByTestId('hub-row-rights'),
    ).toBeNull();
  });
});
