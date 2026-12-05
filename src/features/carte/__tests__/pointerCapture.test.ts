import { capturePointerOutsideButtons } from '../utils/pointerCapture';

const container = () => ({ setPointerCapture: jest.fn() });
const target = (insideButton: boolean) => ({
  closest: jest.fn((selector: string) =>
    insideButton && selector === '[role="button"]' ? {} : null,
  ),
});

describe('capturePointerOutsideButtons', () => {
  it('captures a drag starting on text, so the map iframe cannot swallow its moves and release', () => {
    const view = container();
    expect(capturePointerOutsideButtons(view, target(false), 7)).toBe(true);
    expect(view.setPointerCapture).toHaveBeenCalledWith(7);
  });

  it('leaves a press on a button alone, so its click still works', () => {
    const view = container();
    expect(capturePointerOutsideButtons(view, target(true), 7)).toBe(false);
    expect(view.setPointerCapture).not.toHaveBeenCalled();
  });

  it('does nothing off the web, where views are not DOM elements', () => {
    expect(capturePointerOutsideButtons({}, {}, 1)).toBe(false);
    expect(capturePointerOutsideButtons(null, target(false), 1)).toBe(false);
  });

  it('ignores a capture refused by the browser', () => {
    const view = {
      setPointerCapture: jest.fn(() => {
        throw new Error('InvalidPointerId');
      }),
    };
    expect(capturePointerOutsideButtons(view, target(false), 1)).toBe(false);
  });
});
