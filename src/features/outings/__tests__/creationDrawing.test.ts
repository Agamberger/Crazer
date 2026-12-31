import { ILLUSTRATION_COLORS } from '@/shared/theme';
import { creationDrawing, CreationDrawingInput } from '../utils/creationDrawing';
import { faceColor, wishIllustration } from '../utils/illustrationUtils';

const empty: CreationDrawingInput = {
  stage: 'who',
  moments: [],
  lastInviteeId: null,
  lastWish: null,
};

describe('creationDrawing', () => {
  it('follows the friend chosen last, then on its own page the latest moment of the day', () => {
    expect(creationDrawing(empty)).toEqual({ icon: 'people', color: null });
    expect(creationDrawing({ ...empty, lastInviteeId: 'bob' })).toEqual({
      icon: 'people',
      color: faceColor('bob'),
    });
    expect(creationDrawing({ ...empty, stage: 'when', moments: ['afternoon', 'evening'] })).toEqual(
      { icon: 'moon', color: ILLUSTRATION_COLORS.sky.evening },
    );
    expect(creationDrawing({ ...empty, stage: 'when' })).toEqual({ icon: 'moon', color: null });
  });

  it('follows the last wish, and disappears on the invitation', () => {
    expect(creationDrawing({ ...empty, stage: 'wishes' })).toEqual({
      icon: 'sparkles',
      color: null,
    });
    expect(
      creationDrawing({ ...empty, stage: 'wishes', lastWish: { title: 'Ciné', placeId: null } }),
    ).toEqual({ icon: 'film', color: ILLUSTRATION_COLORS.wishes.cinema });
    expect(creationDrawing({ ...empty, stage: 'invitation' })).toBeNull();
  });
});

describe('illustrationUtils', () => {
  it('draws a known wish whatever its spelling, a place and anything else', () => {
    expect(wishIllustration('cine').icon).toBe('film');
    expect(wishIllustration('Burger Gourmet', true).icon).toBe('location');
    expect(wishIllustration('Karaoké').icon).toBe('sparkles');
  });

  it('gives a person the same color every time', () => {
    expect(faceColor('bob')).toBe(faceColor('bob'));
    expect(ILLUSTRATION_COLORS.faces).toContain(faceColor('3f0c1b7e-91b2'));
  });
});
