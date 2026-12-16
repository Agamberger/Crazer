import { osmElementKey, osmElementOfTilePlaceId, toOsmElementRef } from '../utils/osmElement';
import { pickUsefulTags, tagsToDetails, USEFUL_OSM_TAG_KEYS } from '../utils/osmTags';

describe('pickUsefulTags', () => {
  it('drops the tags of no use to the user and blank or too long values', () => {
    expect(
      pickUsefulTags({
        name: ' Le Bar ',
        'ref:FR:SIRET': '89104045300013',
        operator: 'EURL',
        check_date: '2025-07-14',
        phone: '   ',
        website: `https://${'a'.repeat(300)}.fr`,
        wheelchair: 'yes',
      }),
    ).toEqual({ name: 'Le Bar', wheelchair: 'yes' });
  });

  it('lists every key the details read', () => {
    expect(USEFUL_OSM_TAG_KEYS).toEqual(
      expect.arrayContaining(['contact:street', 'diet:vegan', 'internet_access:fee', 'name:fr']),
    );
  });
});

describe('tagsToDetails', () => {
  it('prefers addr:* and completes the city from the municipality around the place', () => {
    expect(
      tagsToDetails(
        { 'addr:housenumber': '2', 'addr:street': 'Rue A', 'contact:street': 'Rue B' },
        'Toulouse',
      ).address,
    ).toBe('2 Rue A, Toulouse');
    expect(
      tagsToDetails(
        { 'contact:street': 'Avenue Jules Julien', 'contact:housenumber': '30' },
        'Toulouse',
      ).address,
    ).toBe('30 Avenue Jules Julien, Toulouse');
    expect(
      tagsToDetails(
        { 'addr:street': 'Rue A', 'addr:postcode': '31000', 'addr:city': 'Toulouse' },
        'X',
      ).address,
    ).toBe('Rue A, 31000 Toulouse');
  });

  it('gives no address without a street, even when the town is known', () => {
    expect(tagsToDetails({ 'addr:city': 'Toulouse' }, 'Toulouse').address).toBeUndefined();
  });

  it('keeps only web links, and builds the profile link of a bare account name', () => {
    const details = tagsToDetails({
      website: 'javascript:alert(1)',
      'contact:website': 'https://ignored.fr',
      facebook: '@lebar',
      instagram: 'not a valid account!',
    });
    expect(details.website).toBeUndefined();
    expect(details.socialLinks).toEqual([
      { network: 'facebook', url: 'https://www.facebook.com/lebar' },
    ]);
    expect(tagsToDetails({ 'contact:website': 'www.lebar.fr' }).website).toBe(
      'https://www.lebar.fr',
    );
  });

  it('reads the phone from phone, contact:phone or contact:mobile', () => {
    expect(tagsToDetails({ 'contact:mobile': '+33 6' }).phone).toBe('+33 6');
    expect(tagsToDetails({ phone: '+33 5', 'contact:phone': '+33 1' }).phone).toBe('+33 5');
  });

  it('turns seating, diet, accessibility and wifi tags into facts', () => {
    expect(
      tagsToDetails({
        outdoor_seating: 'yes',
        indoor_seating: 'no',
        organic: 'yes',
        'diet:vegetarian': 'only',
        'diet:vegan': 'yes',
        wheelchair: 'limited',
        internet_access: 'wlan',
        'internet_access:fee': 'no',
      }).features,
    ).toEqual([
      'outdoor_seating',
      'organic',
      'vegetarian_only',
      'vegan',
      'wheelchair_limited',
      'wifi_free',
    ]);
    expect(tagsToDetails({ wheelchair: 'yes', internet_access: 'yes' }).features).toEqual([
      'wheelchair',
      'wifi',
    ]);
    expect(tagsToDetails({ wheelchair: 'no', internet_access: 'no' }).features).toEqual([]);
  });

  it('splits cuisines and products, and keeps a French name that differs from the name', () => {
    const details = tagsToDetails({
      name: 'Oldtooth',
      'name:fr': 'Vieilledent',
      cuisine: 'pizza; italian',
      product: 'beer;sodas',
    });
    expect(details).toMatchObject({
      frenchName: 'Vieilledent',
      cuisines: ['pizza', 'italian'],
      products: ['beer', 'sodas'],
    });
    expect(tagsToDetails({ name: 'Le Bar', 'name:fr': 'Le Bar' }).frenchName).toBeUndefined();
  });
});

describe('OSM elements', () => {
  it('decodes the OSM element of a tile place id', () => {
    expect(osmElementOfTilePlaceId('osm-tile/422')).toEqual({ type: 'way', id: 42 });
    expect(osmElementOfTilePlaceId('osm-tile/73')).toEqual({ type: 'relation', id: 7 });
  });

  it('decodes nothing from an id that does not encode an element', () => {
    expect(osmElementOfTilePlaceId('osm-tile/1')).toBeNull();
    expect(osmElementOfTilePlaceId('osm-tile/120')).toBeNull();
    expect(osmElementOfTilePlaceId('osm-tile/Le Bar@43.60000,1.44000')).toBeNull();
    expect(osmElementOfTilePlaceId('uuid-1')).toBeNull();
    expect(osmElementOfTilePlaceId(`osm-tile/${'9'.repeat(25)}`)).toBeNull();
  });

  it('narrows the elements of an Overpass answer and keys them', () => {
    expect(toOsmElementRef('node', 5)).toEqual({ type: 'node', id: 5 });
    expect(toOsmElementRef('area', 5)).toBeNull();
    expect(toOsmElementRef('node', '5')).toBeNull();
    expect(osmElementKey({ type: 'node', id: 5 })).toBe('node/5');
  });
});
