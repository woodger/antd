/** Independent projection of real Source/Native DOM; CSS heights are read from inline phases. */
export function readTreeMotion(prefix: string) {
  const root = document.querySelector(`.${prefix}`);
  const group = root?.querySelector<HTMLElement>(`.${prefix}-treenode-motion`);
  const keys = (node: Element | null | undefined) => node
    ? [...node.querySelectorAll<HTMLElement>('[data-tree-motion-key]')].map(n => n.dataset.treeMotionKey)
    : [];
  return {
    keys: keys(root),
    expanded: root ? [...root.querySelectorAll(`[aria-expanded="true"]`)]
      .filter(n => n.classList.contains(`${prefix}-treenode`))
      .map(n => n.querySelector<HTMLElement>('[data-tree-motion-key]')?.dataset.treeMotionKey) : [],
    group: group ? {
      keys: keys(group),
      className: group.className,
      height: group.style.height,
      opacity: group.style.opacity,
      transition: group.style.transition,
      cssTransition: getComputedStyle(group).transition,
      scrollHeight: group.scrollHeight
    } : null
  };
}

/** Records authored declarations and the rows held by the current motion group. */
export function readTreeMotionStyles(group: HTMLElement, properties: readonly string[]) {
  const entries = properties.map(name => [name, group.style.getPropertyValue(name)]);
  const titles = [...group.querySelectorAll('.ant-tree-title')].map(title => title.textContent);

  return { css: Object.fromEntries(entries), titles };
}
