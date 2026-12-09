// Resolves the hover boundary when a portaled submenu crosses a shadow root.

/** When moving into an open ShadowRoot, the browser supplies the host instead of the target inside it. */
export function getMenuHoverRelatedTarget(event: MouseEvent, entering: boolean): Node | null {
  const target = event.relatedTarget;
  if (!(target instanceof Node)) {
    return null;
  }
  if (entering || !(target instanceof Element) || !target.shadowRoot) {
    return target;
  }

  let hit = target.shadowRoot.elementFromPoint(event.clientX, event.clientY);
  while (hit?.shadowRoot) {
    const inner = hit.shadowRoot.elementFromPoint(event.clientX, event.clientY);
    if (!inner || inner === hit) break;
    hit = inner;
  }
  return hit ?? target;
}
