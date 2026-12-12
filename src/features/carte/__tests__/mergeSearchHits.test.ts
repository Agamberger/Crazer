import { PlaceItem } from '../types/carte';
import { PlaceSearchHit } from '../types/placeSearch';
import { MAX_SEARCH_HITS, mergeSearchHits, searchLoadedPlaces } from '../utils/mergeSearchHits';

const place = (id: string, title: string, latitude = 43.5751, longitude = 1.4517): PlaceItem => ({
  id,
  title,
  category: 'resto',
  latitude,
  longitude,
  address: 'x',
  rating: 0,
  reviewsCount: 0,
});

const area: PlaceSearchHit = {
  kind: 'area',
  key: 'relation/1',
  name: 'Toulouse',
  latitude: 43.6,
  longitude: 1.44,
};

describe('searchLoadedPlaces', () => {
  const places = [
    place('1', 'Brasserie Vieilledent'),
    place('2', 'Café de l’Été', 43.6, 1.4),
    place('3', 'Le Bar'),
  ];

  it('needs every word, ignoring accents and case', () => {
    expect(searchLoadedPlaces(places, 'brasserie VIEILLEDENT').map((p) => p.id)).toEqual(['1']);
    expect(searchLoadedPlaces(places, 'cafe ete').map((p) => p.id)).toEqual(['2']);
    expect(searchLoadedPlaces(places, 'vieilledent bar')).toEqual([]);
  });

  it('forgives a typo of one letter in a word of 5 letters or more (« vielledent »)', () => {
    const typo = [place('1', 'Brasserie Vieilledent'), place('2', 'Le Bar')];
    expect(searchLoadedPlaces(typo, 'vielledent').map((p) => p.id)).toEqual(['1']);
    expect(searchLoadedPlaces(typo, 'brasserie vieiledent').map((p) => p.id)).toEqual(['1']);
    expect(searchLoadedPlaces(typo, 'vieilledant').map((p) => p.id)).toEqual(['1']);
    expect(searchLoadedPlaces(typo, 'baar')).toEqual([]);
    expect(searchLoadedPlaces(typo, 'vielled')).toEqual([]);
  });

  it('finds nothing for a blank text and keeps at most 4 places', () => {
    expect(searchLoadedPlaces(places, '   ')).toEqual([]);
    const many = Array.from({ length: 9 }, (_, i) => place(String(i), `Bar ${i}`, 43 + i, 1));
    expect(searchLoadedPlaces(many, 'bar')).toHaveLength(4);
  });
});

describe('mergeSearchHits', () => {
  it('keeps one hit per place across sources, the first source winning, places before areas', () => {
    const loaded = [place('osm-tile/18567387531', 'Brasserie Vieilledent')];
    const crazer = [place('b1111111-1111-1111-1111-111111111111', 'Vieilledent', 43.5752, 1.4518)];
    const remote: PlaceSearchHit[] = [
      area,
      { kind: 'place', place: place('osm-tile/18567387531', 'Brasserie Vieilledent') },
      { kind: 'place', place: place('osm-tile/9', 'Le Bar', 43.7, 1.5) },
    ];

    const hits = mergeSearchHits(loaded, crazer, remote);

    expect(hits.map((hit) => (hit.kind === 'place' ? hit.place.id : hit.key))).toEqual([
      'osm-tile/18567387531',
      'osm-tile/9',
      'relation/1',
    ]);
  });

  it('shows at most 8 hits', () => {
    const remote = Array.from({ length: 20 }, (_, i): PlaceSearchHit => ({
      kind: 'place',
      place: place(`osm-tile/${i}1`, `Lieu ${i}`, 40 + i, 1),
    }));
    expect(mergeSearchHits([], [], remote)).toHaveLength(MAX_SEARCH_HITS);
  });

  it('keeps room for the first two areas when places fill the list', () => {
    const remote: PlaceSearchHit[] = [
      ...Array.from({ length: 12 }, (_, i): PlaceSearchHit => ({
        kind: 'place',
        place: place(`osm-tile/${i}1`, `Toulouse ${i}`, 40 + i, 1),
      })),
      area,
      { ...area, key: 'relation/2', name: 'Toulouse-Lautrec' },
      { ...area, key: 'relation/3', name: 'Autre' },
    ];

    const hits = mergeSearchHits([], [], remote);

    expect(hits).toHaveLength(MAX_SEARCH_HITS);
    expect(hits.filter((hit) => hit.kind === 'area').map((hit) => hit.key)).toEqual([
      'relation/1',
      'relation/2',
    ]);
  });
});
