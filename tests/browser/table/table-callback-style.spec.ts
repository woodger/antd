import { test, expect } from '../test';
import reference from '../fixtures/ant-design-table-callback-style-reference.json'
  with { type: 'json' };

/** Reads authored inline styles on real nodes, including virtual rows and cells. */
function readStyles(keys: typeof reference.settings.keys) {
  const selectors: Record<string, string> = {
    headRow: '[data-header-row-callback]',
    headCell: '[data-header-cell-callback]',
    row: '[data-row-callback]',
    cell: '[data-cell-callback]'
  };

  return Object.fromEntries(Object.entries(keys).map(([slot, properties]) => {
    const node = document.querySelector<HTMLElement>(selectors[slot]);
    if (!node) return [slot, null];

    const values = properties.map(key => [key, node.style.getPropertyValue(key)]);
    return [slot, Object.fromEntries(values.filter(([, value]) => value !== ''))];
  }));
}

test.use({ viewport: reference.reference.viewport, reducedMotion: 'reduce' });

for (const virtual of reference.layouts) {
  test(`Table callbacks and slots combine CSS objects with virtual=${virtual}`, async ({ page }) => {
    await page.goto(`/?fixture=table-callback-style&virtual=${virtual}`);
    const phase = page.getByLabel('Table callback style phase', { exact: true });
    const editor = page.getByLabel('Editor 0', { exact: true });
    const { selection, editorDraft, attributes, keys } = reference.settings;
    await editor.fill(editorDraft);
    await editor.evaluate((field: HTMLInputElement, [start, end]) => {
      field.setSelectionRange(start, end);
    }, selection);
    const original = await editor.elementHandle();

    for (const [index, frame] of reference.frames.entries()) {
      if (index > 0) await phase.selectOption(String(index));

      const declarations = {
        ...frame.declarations,
        headRow: {
          ...frame.declarations.headRow,
          'font-weight': String(attributes.headerRow.fontWeight),
          '--header-row-callback': attributes.headerRow['--header-row-callback']
        }
      };
      await expect.poll(() => page.evaluate(readStyles, keys)).toEqual(declarations);
      const field = await editor.evaluate((node: HTMLInputElement, before) => ({
        value: node.value,
        focused: node.ownerDocument.activeElement === node,
        selection: [node.selectionStart, node.selectionEnd],
        sameNode: node === before
      }), original);
      expect(field).toEqual(frame.field);
    }
    await original?.dispose();
  });
}
