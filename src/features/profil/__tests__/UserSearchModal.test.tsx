import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { UserListItem } from '../components/UserListItem';
import { UserSearchModal } from '../components/UserSearchModal';
import { UserProfileDetailModal } from '../components/UserProfileDetailModal';
import { useFriendsStore } from '../store/useFriendsStore';
import { friendsService } from '../services/friendsService';

jest.mock('../services/friendsService');
jest.mock('@/features/auth', () => ({
  useAuth: () => ({
    user: { id: 'current-user-id', email: 'me@crazer.app', fullName: 'Current User' },
    isAuthenticated: true,
  }),
}));

describe('Composants UI - Recherche d utilisateurs et Amis', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useFriendsStore.setState({
      searchResults: [],
      friends: [],
      pendingRequests: [],
      searchQuery: '',
      isSearching: false,
      isLoading: false,
      error: null,
    });
  });

  describe('UserListItem', () => {
    it('doit afficher les initiales, le nom et le bouton Ajouter pour un statut none', () => {
      const onAddFriendMock = jest.fn();
      const user = {
        id: 'user-2',
        email: 'sophie@crazer.app',
        fullName: 'Sophie Bernard',
        avatarUrl: null,
        friendshipStatus: 'none' as const,
      };

      const { getByText, getByTestId } = render(
        <UserListItem user={user} onAddFriend={onAddFriendMock} />,
      );

      expect(getByText('Sophie Bernard')).toBeTruthy();
      expect(getByText('sophie@crazer.app')).toBeTruthy();
      expect(getByText('SB')).toBeTruthy();

      const btn = getByTestId('btn-friend-status-user-2');
      expect(getByText('Ajouter')).toBeTruthy();

      fireEvent.press(btn);
      expect(onAddFriendMock).toHaveBeenCalledWith('user-2');
    });

    it('doit déclencher onPressSelect lors du clic sur la zone profil d un utilisateur', () => {
      const onPressSelectMock = jest.fn();
      const user = {
        id: 'user-2',
        email: 'sophie@crazer.app',
        fullName: 'Sophie Bernard',
        avatarUrl: null,
        friendshipStatus: 'none' as const,
      };

      const { getByTestId } = render(
        <UserListItem user={user} onPressSelect={onPressSelectMock} />,
      );

      fireEvent.press(getByTestId('user-profile-touchable-user-2'));
      expect(onPressSelectMock).toHaveBeenCalledWith(user);
    });

    it('doit afficher Ami ✓ lorsque le statut est accepted', () => {
      const user = {
        id: 'user-2',
        email: 'sophie@crazer.app',
        fullName: 'Sophie Bernard',
        avatarUrl: null,
        friendshipStatus: 'accepted' as const,
        friendshipId: 'f-123',
      };

      const { getByText } = render(<UserListItem user={user} />);
      expect(getByText('Ami ✓')).toBeTruthy();
    });
  });

  describe('UserProfileDetailModal', () => {
    it('doit afficher les détails du profil utilisateur et permettre l ajout d ami', () => {
      const onAddFriendMock = jest.fn();
      const onCloseMock = jest.fn();
      const user = {
        id: 'user-50',
        email: 'claire@crazer.app',
        fullName: 'Claire Petit',
        avatarUrl: null,
        friendshipStatus: 'none' as const,
      };

      const { getByText, getByTestId } = render(
        <UserProfileDetailModal
          user={user}
          visible={true}
          onClose={onCloseMock}
          onAddFriend={onAddFriendMock}
        />,
      );

      expect(getByText('Claire Petit')).toBeTruthy();
      expect(getByText('claire@crazer.app')).toBeTruthy();
      expect(getByText('+ Ajouter en ami')).toBeTruthy();

      fireEvent.press(getByTestId('btn-detail-add-friend'));
      expect(onAddFriendMock).toHaveBeenCalledWith('user-50');

      fireEvent.press(getByTestId('btn-close-profile-detail'));
      expect(onCloseMock).toHaveBeenCalled();
    });
  });

  describe('UserSearchModal', () => {
    it('doit afficher la liste des amis existants lorsque la recherche est vide', () => {
      useFriendsStore.setState({
        friends: [
          {
            id: 'user-99',
            email: 'julien@crazer.app',
            fullName: 'Julien Moreau',
            avatarUrl: null,
            friendshipStatus: 'accepted',
            friendshipId: 'f-999',
          },
        ],
      });

      const { getByTestId, getByText } = render(
        <UserSearchModal visible={true} onClose={jest.fn()} />,
      );

      expect(getByTestId('friends-list-section')).toBeTruthy();
      expect(getByText('Julien Moreau')).toBeTruthy();
      expect(getByText('julien@crazer.app')).toBeTruthy();
      expect(getByText('Ami ✓')).toBeTruthy();
    });

    it('doit afficher la modal et permettre de chercher un utilisateur et d ouvrir son profil', async () => {
      const mockResults = [
        {
          id: 'user-10',
          email: 'luc@crazer.app',
          fullName: 'Luc Thomas',
          avatarUrl: null,
          friendshipStatus: 'none' as const,
        },
      ];
      (friendsService.searchUsers as jest.Mock).mockResolvedValue(mockResults);

      const onCloseMock = jest.fn();

      const { getByTestId, getByText } = render(
        <UserSearchModal visible={true} onClose={onCloseMock} />,
      );

      expect(getByText('Mes Amis & Recherche')).toBeTruthy();

      const input = getByTestId('input-user-search');
      fireEvent.changeText(input, 'Luc');

      await waitFor(() => {
        expect(friendsService.searchUsers).toHaveBeenCalledWith('Luc', 'current-user-id');
        expect(getByText('Luc Thomas')).toBeTruthy();
      });

      // Cliquer sur le profil de Luc
      fireEvent.press(getByTestId('user-profile-touchable-user-10'));

      await waitFor(() => {
        expect(getByText("Profil de l'utilisateur")).toBeTruthy();
      });
    });
    it('ne lance qu une requête après une frappe rapide (debounce)', () => {
      jest.useFakeTimers();
      (friendsService.searchUsers as jest.Mock).mockResolvedValue([]);
      const { getByTestId } = render(<UserSearchModal visible onClose={jest.fn()} />);
      const input = getByTestId('input-user-search');

      fireEvent.changeText(input, 'L');
      fireEvent.changeText(input, 'Lu');
      fireEvent.changeText(input, 'Luc');
      expect(friendsService.searchUsers).not.toHaveBeenCalled();

      act(() => {
        jest.advanceTimersByTime(300);
      });

      expect(friendsService.searchUsers).toHaveBeenCalledTimes(1);
      expect(friendsService.searchUsers).toHaveBeenCalledWith('Luc', 'current-user-id');
      jest.useRealTimers();
    });
  });
});
