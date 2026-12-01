/** Records both the painted rectangles and the used CSS width in the portal's layout. */
export function readDropdownPortalGeometry() {
  const popup = document.querySelector<HTMLElement>('.dropdown-portal-popup');
  const anchor = document.getElementById('dropdown-portal-trigger');
  const portal = document.getElementById('dropdown-portal');
  if (!popup?.offsetWidth || !anchor || popup.parentNode !== portal) return null;

  /** Keeps browser layout fractions while dropping insignificant floating-point noise. */
  function box(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const arrow = popup.querySelector('.ant-dropdown-arrow');
  const style = getComputedStyle(popup);
  const placement = popup.className.match(/\bant-dropdown-placement-([a-zA-Z]+)\b/)?.[1];
  return {
    anchor: box(anchor),
    popup: box(popup),
    arrow: arrow ? box(arrow) : null,
    width: Number.parseFloat(style.width),
    placement: placement ?? null
  };
}
