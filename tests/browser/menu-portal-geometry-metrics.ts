/** Measures the branch and submenu in viewport CSS pixels in either implementation. */
export function readMenuPortalGeometry() {
  const anchor = document.querySelector('#menu-portal-host .ant-menu-submenu-title');
  const frame = document.querySelector('#menu-portal-frame');
  const portal = document.querySelector('#menu-portal-target');
  const popup = document.querySelector<HTMLElement>('.portal-audit-submenu');
  if (!anchor || !frame || !portal || !popup?.offsetWidth) {
    return null;
  }

  /** Stores layout fractions while ignoring insignificant floating-point differences. */
  function measure(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const placement = popup.className.match(/\bant-menu-submenu-placement-([a-zA-Z]+)\b/)?.[1];
  return {
    anchor: measure(anchor),
    popup: measure(popup),
    placement: placement ?? null,
    portaled: popup.parentElement === portal,
    scroll: [scrollY, frame.scrollTop]
  };
}
