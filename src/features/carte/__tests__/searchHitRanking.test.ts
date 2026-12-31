import { PlaceItem } from '../types/carte';
import { PlaceSearchHit } from '../types/placeSearch';
import { rankNearbyAndWorldwide } from '../utils/searchHitRanking';

const place = (id: string, title: string): PlaceSearchHit => ({
  kind: 'place',
  place: {
    id,
    title,
    category: 'resto',
    latitude: 0,
    longitude: 0,
    address: '',
    rating: 0,
    reviewsCount: 0,
  } satisfies PlaceItem,
});

const area = (key: string, name: string): PlaceSearchHit => ({
  kind: 'area',
  key,
  name,
  latitude: 0,
  longitude: 0,
});

const namesOf = (hits: readonly PlaceSearchHit[]): string[] =>
  hits.map((hit) => (hit.kind === 'place' ? hit.place.title : hit.name));

describe('rankNearbyAndWorldwide', () => {
  it('puts a far hit named exactly what was typed before the nearby partial matches', () => {
    const nearby = [area('way/1', 'Rue de Lyon'), area('way/2', 'Gare de Lyon')];
    const worldwide = [area('relation/3', 'Lyon'), area('way/1', 'Rue de Lyon')];

    expect(namesOf(rankNearbyAndWorldwide('lyon', nearby, worldwide))).toEqual([
      'Lyon',
      'Rue de Lyon',
      'Gare de Lyon',
    ]);
  });

  it('ignores case, accents, extra spaces and punctuation when comparing with the typed text', () => {
    const nearby = [area('way/1', 'Rue de Saint-Etienne')];
    const worldwide = [area('relation/2', 'Saint-Étienne'), area('relation/3', "L'Isle-Adam")];

    expect(namesOf(rankNearbyAndWorldwide('  SAINT  etienne ', nearby, worldwide))[0]).toBe(
      'Saint-Étienne',
    );
    expect(namesOf(rankNearbyAndWorldwide('l isle adam', nearby, worldwide))[0]).toBe(
      "L'Isle-Adam",
    );
  });

  it('keeps a nearby exact match before a far exact match', () => {
    const nearby = [place('osm-tile/1', 'Pizza Napoli')];
    const worldwide = [place('osm-tile/2', 'Pizza Napoli')];

    expect(
      rankNearbyAndWorldwide('pizza napoli', nearby, worldwide).map((hit) =>
        hit.kind === 'place' ? hit.place.id : hit.key,
      ),
    ).toEqual(['osm-tile/1', 'osm-tile/2']);
  });

  it('puts the nearby hits before the far ones when nothing matches the typed text exactly', () => {
    const nearby = [place('osm-tile/1', 'Boulangerie Chez Jules')];
    const worldwide = [place('osm-tile/2', 'Boulangerie Chamagnieu')];

    expect(namesOf(rankNearbyAndWorldwide('boulang', nearby, worldwide))).toEqual([
      'Boulangerie Chez Jules',
      'Boulangerie Chamagnieu',
    ]);
  });

  it('keeps each hit once, whichever request found it', () => {
    const hit = place('osm-tile/1', 'Pizza 1');

    expect(rankNearbyAndWorldwide('pizza', [hit], [hit, hit])).toHaveLength(1);
  });

  it('does not put a far place named exactly like a generic text before the nearby places', () => {
    const nearby = [place('osm-tile/1', 'Boulangerie Chez Jules')];
    const worldwide = [place('osm-tile/2', 'Boulangerie'), place('osm-tile/3', 'Boulangerie Bis')];

    expect(namesOf(rankNearbyAndWorldwide('boulangerie', nearby, worldwide))).toEqual([
      'Boulangerie Chez Jules',
      'Boulangerie',
      'Boulangerie Bis',
    ]);
  });
});
