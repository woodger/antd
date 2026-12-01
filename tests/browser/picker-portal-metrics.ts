/** Captures both layout CSS units and the panel's physical bounds inside the custom portal. */
export function readPickerPortalGeometry() {
  const anchor = document.querySelector('.picker-portal-stage .ant-picker');
  const target = document.querySelector('.picker-portal-target');
  const popup = target?.querySelector<HTMLElement>('.ant-picker-dropdown');
  if (!anchor || !popup?.offsetWidth || popup.parentNode !== target) return null;

  /** Keeps enough precision to distinguish alignment at fractional scales from viewport rounding. */
  function box(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const css = getComputedStyle(popup);
  const placement = popup.className.match(/\bant-picker-dropdown-placement-([a-zA-Z]+)\b/)?.[1];
  const minWidth = css.minWidth.endsWith('px') ? Number.parseFloat(css.minWidth) : null;
  const wrapper = popup.querySelector('.ant-picker-range-wrapper');
  const arrow = wrapper?.querySelector('.ant-picker-range-arrow');
  const container = wrapper?.querySelector('.ant-picker-panel-container');
  return {
    anchor: box(anchor),
    popup: box(popup),
    size: [Number.parseFloat(css.width), Number.parseFloat(css.height)],
    minWidth,
    placement: placement ?? null,
    range: arrow && container ? { arrow: box(arrow), panel: box(container) } : null
  };
}
