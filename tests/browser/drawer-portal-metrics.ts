/** Reads the host, modal shell and its two independently styled surfaces. */
export function readDrawerPortalGeometry() {
  const host = document.querySelector('.drawer-portal-host');
  const root = document.querySelector<HTMLElement>('.ant-drawer-open, dialog.ant-drawer[open]');
  const mask = root?.querySelector('.ant-drawer-mask');
  const wrapper = root?.querySelector('.ant-drawer-content-wrapper');
  if (!host || !root || !mask || !wrapper) {
    return null;
  }

  /** Keeps fractional CSS pixels from browser transforms in the reference capture. */
  function box(element: Element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const css = getComputedStyle(root);
  return {
    host: box(host),
    root: box(root),
    mask: box(mask),
    wrapper: box(wrapper),
    size: [Number.parseFloat(css.width), Number.parseFloat(css.height)]
  };
}
