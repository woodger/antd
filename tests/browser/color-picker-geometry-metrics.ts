/** Records physical viewport coordinates from the same elements in both frameworks. */
export function readColorPickerGeometry() {
  const anchor = document.querySelector('#geometry-anchor');
  const frame = document.querySelector('#geometry-frame');
  const portal = document.querySelector('#geometry-portal');
  const panel = document.querySelector<HTMLElement>('.ant-popover');
  const arrow = panel?.querySelector('.ant-popover-arrow');
  const placement = panel?.className.match(/\bant-popover-placement-([a-zA-Z]+)\b/)?.[1];
  if (!anchor || !frame || !portal || !panel || !arrow || !placement || !panel.offsetWidth) {
    return null;
  }

  // The capture retains layout fractions while ignoring insignificant floating-point noise.
  function measure(element: Element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height].map(value => Math.round(value * 100) / 100);
  }

  return {
    anchor: measure(anchor), panel: measure(panel), arrow: measure(arrow),
    placement, portaled: portal.contains(panel), scroll: [scrollY, frame.scrollTop]
  };
}
