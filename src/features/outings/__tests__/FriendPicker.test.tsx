import React, { useState } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useFriendGroupsStore, UserSearchResult } from '@/features/profil';
import { useToastStore } from '@/shared/store/useToastStore';
import { FriendPicker } from '../components/creation/FriendPicker';
import { TicketFlights } from '../hooks/useTicketFlights';
import { toggleAll } from '../utils/inviteeUtils';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));

const friends = ['Bob', 'Charlie', 'Inès', 'Malik'].map<UserSearchResult>((fullName) => ({
  id: fullName,
  fullName,
  email: null,
  avatarUrl: null,
  friendshipStatus: 'accepted',
}));
const flights: TicketFlights = {
  flights: [],
  layerRef: { current: null },
  originRef: () => () => undefined,
  targetRef: () => () => undefined,
  isArriving: () => false,
  landings: { who: 0, when: 0, wishes: 0 },
  arrivals: { who: 0, when: 0, wishes: 0 },
};

describe('FriendPicker groups', () => {
  const createGroup = jest.fn();
  const renameGroup = jest.fn();
  const deleteGroup = jest.fn();
  let chosen: string[] = [];

  const Page: React.FC<{ initial: string[] }> = ({ initial }) => {
    const [selectedIds, setSelectedIds] = useState(initial);
    chosen = selectedIds;
    return (
      <FriendPicker
        friends={friends}
        selectedIds={selectedIds}
        onToggle={(ids) => setSelectedIds((current) => toggleAll(current, ids))}
        flights={flights}
        status="ready"
        onRetry={jest.fn()}
      />
    );
  };
  const open = async (...initial: string[]) => {
    const page = render(<Page initial={initial} />);
    await act(async () => undefined);
    return page;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useToastStore.getState().clear();
    [createGroup, renameGroup, deleteGroup].forEach((action) => action.mockResolvedValue(true));
    useFriendGroupsStore.setState({
      groups: [
        { id: 'brunch', name: 'Le brunch', memberIds: ['Inès', 'Bob', 'Charlie'] },
        { id: 'old', name: 'Anciens', memberIds: ['someone-else'] },
      ],
      fetchGroups: jest.fn(async () => undefined),
      createGroup,
      renameGroup,
      deleteGroup,
    });
  });

  it('chooses everyone of a group, then takes them all back', async () => {
    const { getByLabelText, queryByTestId } = await open('Bob');
    expect(queryByTestId('friend-group-old')).toBeNull();
    const group = () => getByLabelText('Le brunch : Bob, Charlie et Inès');
    expect(group().props.accessibilityState).toEqual({ checked: false });
    fireEvent.press(group());
    expect(chosen).toEqual(['Bob', 'Charlie', 'Inès']);
    expect(group().props.accessibilityState).toEqual({ checked: true });
    fireEvent.press(group());
    expect(chosen).toEqual([]);
  });

  it('finds a group by its name, and « done » picks it when no friend matches', async () => {
    const { getByTestId, queryByTestId, getByText } = await open();
    const input = getByTestId('input-friend-search');
    fireEvent.changeText(input, 'brun');
    expect(getByTestId('friend-group-brunch')).toBeTruthy();
    expect(queryByTestId('friend-Bob')).toBeNull();
    fireEvent(input, 'submitEditing');
    expect(chosen).toEqual(['Bob', 'Charlie', 'Inès']);
    fireEvent.changeText(input, 'zzz');
    expect(getByText('Aucun ami à ce nom')).toBeTruthy();
  });

  it('saves the chosen friends as a group, from two on', async () => {
    const { getByTestId, queryByTestId } = await open('Malik');
    expect(queryByTestId('btn-new-group')).toBeNull();
    fireEvent.press(getByTestId('friend-Bob'));
    fireEvent.press(getByTestId('btn-new-group'));
    expect(getByTestId('btn-save-group').props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(getByTestId('input-group-name'), ' Foot ');
    fireEvent.press(getByTestId('btn-save-group'));
    await act(async () => undefined);
    expect(createGroup).toHaveBeenCalledWith('Foot', ['Bob', 'Malik']);
    expect(queryByTestId('input-group-name')).toBeNull();
  });

  it('keeps the name typed when the group could not be saved', async () => {
    createGroup.mockResolvedValue(false);
    const { getByTestId } = await open('Malik', 'Bob');
    fireEvent.press(getByTestId('btn-new-group'));
    fireEvent.changeText(getByTestId('input-group-name'), 'Foot');
    fireEvent.press(getByTestId('btn-save-group'));
    await waitFor(() => expect(useToastStore.getState().queue).toHaveLength(1));
    expect(getByTestId('input-group-name').props.value).toBe('Foot');
  });

  it('renames a group once it is the one chosen', async () => {
    const { getByTestId, getByText, queryByTestId } = await open();
    fireEvent.press(getByTestId('friend-group-brunch'));
    expect(queryByTestId('btn-new-group')).toBeNull();
    fireEvent.press(getByText('Modifier « Le brunch »'));
    fireEvent.changeText(getByTestId('input-group-name'), 'Le goûter');
    fireEvent.press(getByTestId('btn-save-group'));
    await waitFor(() => expect(renameGroup).toHaveBeenCalledWith('brunch', 'Le goûter'));
  });

  it('deletes a group after a confirmation, from a long press or a screen reader', async () => {
    const { getByTestId } = await open();
    const group = getByTestId('friend-group-brunch');
    fireEvent(group, 'longPress');
    expect(getByTestId('input-group-name').props.value).toBe('Le brunch');
    fireEvent.press(getByTestId('group-editor-close'));
    fireEvent(group, 'accessibilityAction', { nativeEvent: { actionName: 'edit' } });
    fireEvent.press(getByTestId('btn-delete-group'));
    expect(deleteGroup).not.toHaveBeenCalled();
    fireEvent.press(getByTestId('confirm-delete-group-confirm'));
    await waitFor(() => expect(deleteGroup).toHaveBeenCalledWith('brunch'));
    expect(chosen).toEqual([]);
  });
});
