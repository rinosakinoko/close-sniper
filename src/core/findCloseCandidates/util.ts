export function getFrameWindow(
  elem: Element,
): (Window & typeof globalThis) | null {
  const win = elem.ownerDocument.defaultView;
  return win || null;
}
