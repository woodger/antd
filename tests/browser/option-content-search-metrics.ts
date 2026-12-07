/** Reads only the visible heading and option text in the open popup. */
export function readOptionSearchRows(profile: string): string[] {
  const popup = [...document.querySelectorAll('.ant-select-dropdown')].find(element =>
    element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible'
  );
  if (!popup) {
    return [];
  }

  const selector = profile === 'tree-select'
    ? '.ant-select-tree-title, .ant-tree-title' : '.ant-select-item-group, .ant-select-item-option-content';
  return [...popup.querySelectorAll(selector)].filter(element => element.getClientRects().length > 0)
    .map(element => element.textContent?.trim() ?? '');
}
