import { test, expect } from '../test';
import reference from '../fixtures/ant-design-table-style-reference.json' with { type: 'json' };

/** Reads the accepted inline declarations for the table and its two pager owners. */
function styles(slots: typeof reference.slots) {
  const read = (owner: string, name: string, keys: string[]) => {
    const node = document.querySelector<HTMLElement>(owner + ' .sample-' + name);
    if (!node) return null;

    const values = keys.map(key => [key, node.style.getPropertyValue(key)]);
    return Object.fromEntries(values.filter(([, value]) => value !== ''));
  };
  const entries = Object.entries(slots);
  const pagers = entries.filter(([name]) => name.startsWith('pager-'));

  return {
    table: Object.fromEntries(entries.map(([name, keys]) => [name, read('#style-table', name, keys)])),
    pager: Object.fromEntries(pagers.map(([name, keys]) => [name, read('#style-pager', name, keys)]))
  };
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

test('Table and Pagination CSS objects follow the source slot and pager precedence', async ({ page }) => {
  await page.goto('/?fixture=table-style');
  const phase = page.getByLabel('Table style phase', { exact: true });
  const editor = page.getByLabel('Editor 1', { exact: true });
  const pager = page.locator('#style-pager .ant-pagination-item-active');
  await editor.fill('Edited one');
  await editor.evaluate((field: HTMLInputElement) => field.setSelectionRange(2, 5));
  const original = await editor.elementHandle();

  for (const [index, frame] of reference.frames.entries()) {
    if (index > 0) await phase.selectOption(String(index));

    await expect.poll(() => page.evaluate(styles, reference.slots)).toEqual(frame.declarations);
    await expect(pager).toHaveText(frame.pageNumber);
    const field = await editor.evaluate((node: HTMLInputElement, before) => ({
      value: node.value,
      focus: node.ownerDocument.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd],
      sameNode: node === before
    }), original);
    expect(field).toEqual(frame.field);
  }
  await original?.dispose();
});
