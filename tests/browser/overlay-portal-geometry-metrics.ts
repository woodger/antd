import type { TooltipAlignConfig } from '@woodger/antd';

/** Reads physical boxes and the documented alignment payload from either framework. */
export function readOverlayPortalGeometry() {
  const anchor = document.querySelector('#geometry-anchor');
  const frame = document.querySelector('#geometry-frame');
  const portal = document.querySelector('#geometry-portal');
  const popup = document.querySelector<HTMLElement>('.geometry-overlay');
  const arrow = popup?.querySelector('.ant-tooltip-arrow, .ant-popover-arrow, .ant-popconfirm-arrow');
  const output = document.querySelector('[aria-label="Overlay alignment"]');
  const placement = popup?.className.match(/\bant-\w+-placement-([a-zA-Z]+)\b/)?.[1] ?? null;
  if (!anchor || !frame || !portal || !popup || !arrow || !output?.textContent || !popup.offsetWidth) {
    return null;
  }

  /** Preserves typical browser layout fractions without depending on floating-point noise. */
  function measure(node: Element) {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  const alignment: TooltipAlignConfig = JSON.parse(output.textContent);
  return {
    anchor: measure(anchor), popup: measure(popup), arrow: measure(arrow), placement,
    portaled: portal.contains(popup), scroll: [scrollY, frame.scrollTop],
    alignment: {
      points: alignment.points,
      offset: alignment.offset,
      htmlRegion: alignment.htmlRegion
    }
  };
}
