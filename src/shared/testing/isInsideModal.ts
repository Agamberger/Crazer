import { Modal } from 'react-native';

interface RenderedNode {
  type: unknown;
  parent: RenderedNode | null;
}

/**
 * Tells whether a rendered element is drawn inside a React Native `Modal` (which would cover the
 * tab bar).
 *
 * @param element - element returned by a Testing Library query
 * @returns `true` when one of its ancestors is a `Modal`
 */
export function isInsideModal(element: RenderedNode): boolean {
  for (let node = element.parent; node; node = node.parent) {
    if (node.type === Modal) return true;
  }
  return false;
}
