import { placeItemToCreatePlaceDto, PlaceItem } from '../types/carte';

const tilePlace: PlaceItem = {
  id: 'osm-tile/42',
  title: 'Chez Paul',
  category: 'resto',
  latitude: 43.58,
  longitude: 1.45,
  address: 'Adresse non renseignée',
  rating: 0,
  reviewsCount: 0,
};

describe('placeItemToCreatePlaceDto', () => {
  it('never stores the « unknown address » placeholder as an address', () => {
    const dto = placeItemToCreatePlaceDto(tilePlace, 'alice');
    expect(dto.address).toBeNull();
    expect(dto.street).toBeNull();
    expect(dto.city).toBeNull();
  });

  it('keeps a real address', () => {
    const dto = placeItemToCreatePlaceDto({ ...tilePlace, address: '3 rue X, 31000 Toulouse' });
    expect(dto.address).toBe('3 rue X, 31000 Toulouse');
    expect(dto.street).toBe('3 rue X');
  });
});
