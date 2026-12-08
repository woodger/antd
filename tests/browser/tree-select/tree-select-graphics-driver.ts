/** Reads row artwork across the React spans and the native TreeSelect controls. */
export function readTreeSelectGraphics() {
  function part(row: Element, suffix: string) {
    return Array.from(row.querySelectorAll('[class]')).find(element =>
      Array.from(element.classList).some(name => name.endsWith(suffix))
    );
  }

  return Array.from(document.querySelectorAll('[data-graphics-row]'), row => {
    const switcher = part(row, '-tree-switcher');
    const icon = part(row, '-tree-iconEle');
    return {
      key: row.getAttribute('data-graphics-row'),
      switcher: switcher ? {
        text: switcher.textContent.trim(),
        svg: Boolean(switcher.querySelector('svg')),
        leaf: Array.from(switcher.classList).some(name => name.endsWith('-switcher-noop')),
        loading: Boolean(part(switcher, '-switcher-loading-icon'))
      } : null,
      icon: icon ? {
        text: icon.textContent.trim(),
        custom: Array.from(icon.classList).some(name => name.endsWith('-icon__customize'))
      } : null
    };
  });
}
