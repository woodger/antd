/** Reads the layout from the live portal and the last public alignment payload. */
export function readTabsMorePortalGeometry() {
  const anchor = document.querySelector('.ant-tabs-nav-more');
  const portal = document.querySelector('.position-container');
  const popup = portal?.querySelector<HTMLElement>('.ant-tabs-dropdown');
  const output = document.querySelector('[aria-label="Tabs portal alignment"]');
  const align = JSON.parse(output?.textContent || 'null');
  if (!anchor || !popup?.offsetWidth || popup.parentNode !== portal || !align) return null;

  /** Keeps normal layout fractions and removes floating-point noise. */
  function box(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const arrow = popup.querySelector('.ant-tabs-dropdown-arrow');
  const style = getComputedStyle(popup);
  const placement = popup.className.match(/\bant-tabs-dropdown-placement-([a-zA-Z]+)\b/)?.[1];
  return {
    anchor: box(anchor),
    popup: box(popup),
    arrow: arrow ? box(arrow) : null,
    size: [Number.parseFloat(style.width), Number.parseFloat(style.height)],
    offsets: ['--arrow-x', '--arrow-y'].map(name => Number.parseFloat(style.getPropertyValue(name))),
    placement: placement ?? null,
    align
  };
}
