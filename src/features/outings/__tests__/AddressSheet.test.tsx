import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { getPlaceSearchProvider } from '@/features/carte/services/placeSearch';
import { AddressSheet } from '../components/address/AddressSheet';
import { IdeaSheet } from '../components/thread/IdeaSheet';
import { savedAddressesService } from '../services/savedAddressesService';

jest.mock('@/shared/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'alice' } }) }));
jest.mock('@/features/carte/components/MapViewComponent', () => ({ MapViewComponent: () => null }));
jest.mock('@/features/carte/services/placeSearch', () => ({ getPlaceSearchProvider: jest.fn() }));
jest.mock('../hooks/usePlaceIdeas', () => ({
  usePlaceIdeas: () => ({ places: [], isSearching: false }),
}));
jest.mock('../services/savedAddressesService', () => ({
  savedAddressesService: { fetchMine: jest.fn(), save: jest.fn(), remove: jest.fn() },
}));

const service = jest.mocked(savedAddressesService);
const HIT = { address: '1 rue du Test, 75001 Paris', latitude: 48.85, longitude: 2.35 };
const TOM = { id: 'a1', name: 'Chez Tom', address: HIT.address };
const ZOE = { id: 'a2', name: 'Chez Zoé', address: '2 rue du Lac, 74000 Annecy' };

const searchAddresses = jest.fn();
const onSubmit = jest.fn();
const onClose = jest.fn();
const onDone = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest
    .mocked(getPlaceSearchProvider)
    .mockReturnValue({ id: 'test', search: jest.fn(), searchAddresses });
  searchAddresses.mockResolvedValue([HIT]);
  onSubmit.mockResolvedValue(true);
  service.fetchMine.mockResolvedValue([]);
  service.save.mockResolvedValue('a1');
  service.remove.mockResolvedValue();
});

afterEach(() => jest.useRealTimers());

const search = () => act(async () => jest.advanceTimersByTime(300));

describe('AddressSheet', () => {
  const renderSheet = (initialName = '') =>
    render(
      <AddressSheet
        initialName={initialName}
        actionTitle="Proposer"
        onClose={onClose}
        onSubmit={onSubmit}
        onDone={onDone}
      />,
    );

  it('saves the idea with the address picked', async () => {
    const { getByTestId } = renderSheet('Soirée chez Tom');
    expect(getByTestId('btn-submit-address')).toBeDisabled();

    fireEvent.changeText(getByTestId('input-address'), '1 rue du test');
    await search();
    expect(getByTestId('address-osm-attribution')).toBeTruthy();
    fireEvent.press(getByTestId(`address-${HIT.address}`));
    expect(getByTestId('input-address').props.value).toBe(HIT.address);
    fireEvent.press(getByTestId('btn-submit-address'));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(service.save).toHaveBeenCalledWith('alice', 'Soirée chez Tom', HIT);
    expect(onSubmit).toHaveBeenCalledWith('Soirée chez Tom', 'a1');
  });

  it('needs a name, and an address picked in the list', async () => {
    const { getByTestId } = renderSheet();
    fireEvent.changeText(getByTestId('input-address'), '1 rue du test');
    await search();
    fireEvent.press(getByTestId(`address-${HIT.address}`));
    expect(getByTestId('btn-submit-address')).toBeDisabled();

    fireEvent.changeText(getByTestId('input-address-name'), 'Chez Tom');
    expect(getByTestId('btn-submit-address')).toBeEnabled();
    fireEvent.changeText(getByTestId('input-address'), '1 rue du tes');
    expect(getByTestId('btn-submit-address')).toBeDisabled();
  });

  it('says when no address is found, and when the search or the saving fails', async () => {
    const { getByTestId, getByText } = renderSheet('Chez Tom');
    searchAddresses.mockResolvedValueOnce([]);
    fireEvent.changeText(getByTestId('input-address'), 'xxxxxx');
    await search();
    expect(getByText('Aucune adresse trouvée. Ajoute la ville.')).toBeTruthy();

    searchAddresses.mockRejectedValueOnce(new Error('offline'));
    fireEvent.changeText(getByTestId('input-address'), '1 rue');
    await search();
    expect(getByText(/Recherche d’adresse indisponible/)).toBeTruthy();

    fireEvent.changeText(getByTestId('input-address'), '1 rue du test');
    await search();
    fireEvent.press(getByTestId(`address-${HIT.address}`));
    service.save.mockRejectedValueOnce(new Error('RLS'));
    await act(async () => fireEvent.press(getByTestId('btn-submit-address')));
    expect(getByText(/Impossible d’enregistrer cette adresse/)).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('IdeaSheet: addresses', () => {
  const renderIdeas = async () => {
    service.fetchMine.mockResolvedValue([TOM, ZOE]);
    const screen = render(
      <IdeaSheet title="On va où ?" around={[]} onClose={onClose} onSubmit={onSubmit} />,
    );
    await act(async () => undefined);
    return screen;
  };

  it('proposes again an address saved before, found by its name or its street', async () => {
    const { getByTestId, queryByTestId } = await renderIdeas();
    expect(getByTestId('saved-address-a1')).toBeTruthy();
    fireEvent.changeText(getByTestId('input-idea'), 'annecy');
    expect(queryByTestId('saved-address-a1')).toBeNull();

    await act(async () => fireEvent.press(getByTestId('saved-address-a2')));
    expect(onSubmit).toHaveBeenCalledWith('Chez Zoé', 'a2');
    expect(service.save).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('deletes an address once confirmed', async () => {
    const { getByTestId, queryByTestId, getByText } = await renderIdeas();
    fireEvent.press(getByTestId('btn-remove-address-a1'));
    expect(service.remove).not.toHaveBeenCalled();
    await act(async () => fireEvent.press(getByText('Supprimer')));
    expect(service.remove).toHaveBeenCalledWith('a1');
    expect(queryByTestId('saved-address-a1')).toBeNull();
    expect(getByTestId('saved-address-a2')).toBeTruthy();
  });

  it('keeps the text already typed as the name', async () => {
    const { getByTestId } = await renderIdeas();
    fireEvent.changeText(getByTestId('input-idea'), 'Soirée jeux');
    fireEvent.press(getByTestId('btn-idea-address'));
    expect(getByTestId('input-address-name').props.value).toBe('Soirée jeux');
  });
});
