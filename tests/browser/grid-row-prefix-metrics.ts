// Compare row classes and child dimensions after prefix substitution.
export function snapshotGridRowPrefix() {
  // Removes internal runtime classes and sorts the rest for comparison.
  const classes = (node: Element) => [...node.classList].filter(name =>
    !name.startsWith('css-') && !/^s-[\w-]{12}$/.test(name)
      && !name.endsWith('-css-var') && !name.endsWith('-source-theme')).sort();
  // Saves individual computed declarations. Serialized image is compared by property names.
  const style = (node: Element, properties: string[]) => {
    const computed = getComputedStyle(node);
    return Object.fromEntries(properties.map(property => {
      const value = computed.getPropertyValue(property);
      // Some Chromium versions serialize flex-end as flow-end. Keep the capture's keyword.
      const normalized = property === 'align-items' && value === 'flow-end' ? 'flex-end' : value;
      return [property, normalized];
    }));
  };

  return Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('[data-grid-row-prefix-scope]')].map(host => {
      const row = host.querySelector('.fixture-row-prefix')!;
      const bounds = row.getBoundingClientRect();

      return [host.dataset.gridRowPrefixScope!, {
        classes: classes(row),
        row: style(row, ['display', 'flex-flow', 'justify-content', 'align-items', 'direction',
          'margin-inline-start', 'margin-inline-end', 'row-gap', 'font-size']),
        columns: [...row.children].map(col => {
          const box = col.getBoundingClientRect();
          return { width: box.width, height: box.height, x: box.x - bounds.x, y: box.y - bounds.y,
            style: style(col, ['padding-inline-start', 'padding-inline-end', 'flex', 'min-width']) };
        })
      }];
    })
  );
}
