import { sampleKeyframes } from '../keyframes';

describe('sampleKeyframes', () => {
  it('keeps straight segments as they are', () => {
    expect(
      sampleKeyframes([
        { at: 0, value: 0 },
        { at: 1, value: 10 },
        { at: 3, value: 4 },
      ]),
    ).toEqual({ inputRange: [0, 1, 3], outputRange: [0, 10, 4] });
  });

  it('samples an eased segment, and ends exactly on its value', () => {
    const { inputRange, outputRange } = sampleKeyframes([
      { at: 1, value: 0 },
      { at: 2, value: 8, easing: (progress) => progress ** 2 },
    ]);
    expect(inputRange).toHaveLength(9);
    expect(inputRange[4]).toBe(1.5);
    expect(outputRange[4]).toBe(2);
    expect(outputRange[8]).toBe(8);
  });
});
