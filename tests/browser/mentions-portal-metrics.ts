/** Reads the prefix, textarea and rendered menu in viewport and portal CSS coordinates. */
export function readMentionsPortalGeometry() {
  const root = document.querySelector('.mentions-portal-stage .ant-mentions');
  const editor = root?.querySelector('textarea');
  const prefix = root?.querySelector('.ant-mentions-measure > span:first-of-type');
  const target = document.querySelector('.mentions-portal-target');
  const popup = target?.querySelector<HTMLElement>('.ant-mentions-dropdown');
  if (!editor || !prefix?.textContent || !popup?.offsetWidth || popup.parentNode !== target) {
    return null;
  }

  /** Retains the precision needed for fractional transforms and visual scroll positions. */
  function box(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const css = getComputedStyle(popup);
  const placement = popup.className.match(/\bant-mentions-dropdown-placement-([a-zA-Z]+)\b/)?.[1];
  return {
    editor: box(editor),
    prefix: box(prefix),
    popup: box(popup),
    size: [Number.parseFloat(css.width), Number.parseFloat(css.height)],
    placement: placement ?? null
  };
}
