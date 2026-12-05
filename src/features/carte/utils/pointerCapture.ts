const BUTTON_SELECTOR = '[role="button"]';

interface PointerCaptureElement {
  setPointerCapture: (pointerId: number) => void;
}

interface ClosestElement {
  closest: (selector: string) => unknown;
}

const isPointerCaptureElement = (value: unknown): value is PointerCaptureElement =>
  typeof value === 'object' &&
  value !== null &&
  'setPointerCapture' in value &&
  typeof value.setPointerCapture === 'function';

const isClosestElement = (value: unknown): value is ClosestElement =>
  typeof value === 'object' &&
  value !== null &&
  'closest' in value &&
  typeof value.closest === 'function';

/**
 * On the web, keeps a pointer that is pressed on a view (outside its buttons) on that view:
 * otherwise, once the pointer moves over an iframe (the map), the iframe swallows its moves and
 * release, and the gesture never ends. Buttons are left alone so their clicks still work.
 * Off the web, views are not DOM elements and nothing happens.
 *
 * @param container - the pressed view (`event.currentTarget`)
 * @param target - the element under the pointer (`event.target`)
 * @param pointerId - id of the pressed pointer
 * @returns `true` when the pointer was captured
 */
export function capturePointerOutsideButtons(
  container: unknown,
  target: unknown,
  pointerId: number,
): boolean {
  if (!isPointerCaptureElement(container) || !isClosestElement(target)) return false;
  if (target.closest(BUTTON_SELECTOR)) return false;
  try {
    container.setPointerCapture(pointerId);
    return true;
  } catch {
    return false;
  }
}
