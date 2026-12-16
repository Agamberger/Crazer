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

  it('keeps a real address of a custom place', () => {
    const dto = placeItemToCreatePlaceDto({
      ...tilePlace,
      id: 'custom-1',
      address: '3 rue X, 31000 Toulouse',
    });
    expect(dto.address).toBe('3 rue X, 31000 Toulouse');
    expect(dto.street).toBe('3 rue X');
  });
});

describe('placeItemToCreatePlaceDto — OpenStreetMap places (ODbL)', () => {
  const detailedOsmPlace: PlaceItem = {
    ...tilePlace,
    address: '3 rue X, 31000 Toulouse',
    description: 'Une brasserie',
    phone: '+33 5 61 00 00 00',
    website: 'https://chez-paul.example',
    openingHours: ['Mo-Sa 12:00-23:00'],
    priceRange: '€€',
    isOpenNow: true,
    images: ['https://example.com/photo.jpg'],
    imageUrl: 'https://example.com/photo.jpg',
    rating: 4.2,
    reviewsCount: 12,
    osmDetails: {
      address: '3 rue X, Toulouse',
      openingHours: ['Mo-Sa 12:00-23:00'],
      phone: '+33 5 61 00 00 00',
      website: 'https://chez-paul.example',
      socialLinks: [],
      cuisines: ['french'],
      products: [],
      features: [],
    },
  };

  it('stores only name, position, category and the OSM element id', () => {
    const dto = placeItemToCreatePlaceDto(detailedOsmPlace, 'alice');

    expect(dto).toMatchObject({
      name: 'Chez Paul',
      category: 'resto',
      latitude: 43.58,
      longitude: 1.45,
      source: 'osm',
      source_id: 'tile/42',
      created_by: 'alice',
    });
  });

  it('does not copy the OSM address, phone, website or opening hours into places', () => {
    const dto = placeItemToCreatePlaceDto(detailedOsmPlace, 'alice');

    expect(dto.address).toBeNull();
    expect(dto.street).toBeNull();
    expect(dto.city).toBeNull();
    expect(dto.postcode).toBeNull();
    expect(dto.phone).toBeNull();
    expect(dto.website).toBeNull();
    expect(dto.opening_hours).toBeNull();
    expect(dto.description).toBeNull();
    expect(dto.price_range).toBeNull();
    expect(dto.images).toEqual([]);
    expect(dto.rating).toBeNull();
  });

  it('keeps no OSM-derived value in tags or metadata', () => {
    const dto = placeItemToCreatePlaceDto(detailedOsmPlace, 'alice');

    expect(dto.tags).toEqual(['resto']);
    expect(dto.metadata).not.toHaveProperty('rawOpeningHours');
    expect(dto.metadata).not.toHaveProperty('isOpenNow');
    expect(dto.metadata).not.toHaveProperty('priceRange');
    expect(JSON.stringify(dto)).not.toContain('Mo-Sa');
    expect(JSON.stringify(dto)).not.toContain('chez-paul.example');
    expect(JSON.stringify(dto)).not.toContain('rue X');
  });

  it('still stores the full data of a custom place', () => {
    const dto = placeItemToCreatePlaceDto({ ...detailedOsmPlace, id: 'custom-1' }, 'alice');

    expect(dto.source).toBe('custom');
    expect(dto.phone).toBe('+33 5 61 00 00 00');
    expect(dto.opening_hours).toBe('Mo-Sa 12:00-23:00');
    expect(dto.address).toBe('3 rue X, 31000 Toulouse');
  });
});
