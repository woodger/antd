// Replays the same handle options and native drag in both Tree builds.
import type { Page } from '@playwright/test';

export const treeDragHandleProfiles = [
  { id: 'tree', prefix: 'ant-tree', direction: 'ltr' },
  { id: 'directory', prefix: 'files-tree', direction: 'rtl' }
] as const;
export type TreeDragHandleProfile = (typeof treeDragHandleProfiles)[number];
export const treeDragHandleViewport = { width: 880, height: 560 };
export const treeDragHandleMarkupCss = `
  #tree-drag-handle[data-phase="markup"] .ant-tree-draggable-icon,
  #tree-drag-handle[data-phase="markup"] .files-tree-draggable-icon {
    width: 120px;
  }
`;
export const treeDragHandlePhases = [
  'default', 'predicate', 'text', 'number', 'zero', 'empty-string', 'null',
  'true', 'empty-array', 'markup', 'hidden', 'off'
] as const;
export type TreeDragHandlePhase = (typeof treeDragHandlePhases)[number];
export const treeDragHandleValues = {
  text: 'Move', number: 2, zero: 0, 'empty-string': '', null: null,
  true: true, 'empty-array': [], hidden: false
} as const;
export const treeDragHandleRows = [
  { key: 'source', title: 'Source', movable: true },
  { key: 'target', title: 'Target', movable: true },
  { key: 'fixed', title: 'Fixed', movable: false },
  { key: 'disabled', title: 'Disabled', disabled: true, movable: true }
] as const;
export type TreeDragHandleRow = (typeof treeDragHandleRows)[number];

/** Reads the actual handle and the row's draggable and selected state. */
function readDragHandles(prefix: string) {
  const tree = document.querySelector('#tree-drag-handle');
  const rows = tree?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? [];
  return [...rows].map(row => {
    const handle = row.querySelector('.' + prefix + '-draggable-icon');
    const title = row.querySelector('.' + prefix + '-title');
    const icon = handle?.querySelector('svg[data-icon]');
    return {
      title: title?.textContent,
      draggable: row.draggable,
      dragging: row.classList.contains('dragging'),
      selected: row.getAttribute('aria-selected'),
      handle: handle ? {
        text: handle.textContent,
        visibility: getComputedStyle(handle).visibility,
        glyph: icon?.getAttribute('data-icon') ?? null,
        hasIconPrefix: Boolean(icon?.parentElement?.classList.contains('grip-icon-holder')),
        parts: [...handle.querySelectorAll('[data-drag-handle-part]')].map(node => node.outerHTML)
      } : null
    };
  });
}

/** Advances the owner without moving native focus. */
async function advance(page: Page, phase: TreeDragHandlePhase) {
  await page.getByRole('button', { name: 'Next drag handle', exact: true }).dispatchEvent('click');
  await page.waitForFunction(phase => {
    return document.getElementById('tree-drag-handle')?.getAttribute('data-phase') === phase;
  }, phase);
}

/** Removes the handle mid-drag and drops onto a different row. */
async function dragWhileHidingHandle(page: Page, prefix: string) {
  const grip = page.locator('[role=treeitem]').first().locator('[data-drag-handle-part=grip]');
  const target = page.locator('[role=treeitem]').nth(1);
  const start = await grip.boundingBox();
  if (!start) {
    throw new Error('Missing the bounds of the authored handle');
  }

  const startX = start.x + start.width / 2;
  const startY = start.y + start.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  let pending: ReturnType<typeof readDragHandles>;
  try {
    await page.mouse.move(startX + 12, startY, { steps: 5 });
    await page.locator('[role=treeitem].dragging').waitFor();
    await advance(page, 'hidden');
    pending = await page.evaluate(readDragHandles, prefix);

    const end = await target.boundingBox();
    if (!end) {
      throw new Error('Missing the bounds of the drop target after hiding the handle');
    }
    const endX = end.x + end.width * 0.5;
    const endY = end.y + end.height * 0.75;
    await page.mouse.move(endX, endY, { steps: 8 });
    await page.mouse.move(endX + 2, endY, { steps: 2 });
  }
  finally {
    await page.mouse.up();
  }

  await page.waitForFunction(() => {
    const events = document.getElementById('tree-drag-handle-events')?.textContent;
    return events?.includes('drop:source:target:') && events.includes('end:source');
  });
  return pending;
}

/** Measures handle presence, live updates and the resulting native drag actions. */
export async function observeTreeDragHandles(page: Page, profile: TreeDragHandleProfile) {
  const { prefix } = profile;
  await page.addStyleTag({ content: treeDragHandleMarkupCss });
  const editor = page.getByRole('textbox', { name: 'Drag handle draft' });
  const root = page.getByRole('tree');
  const source = page.locator('.' + prefix + '-treenode[role=treeitem]').first();
  const originalRoot = await root.elementHandle();
  const originalSource = await source.elementHandle();
  await editor.fill('Retained draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5, 'backward'));
  try {
    const frames = [{ phase: 'default', rows: await page.evaluate(readDragHandles, prefix) }];
    for (const phase of treeDragHandlePhases.slice(1, -2)) {
      await advance(page, phase);
      frames.push({ phase, rows: await page.evaluate(readDragHandles, prefix) });
    }
    const draft = await editor.evaluate((node: HTMLInputElement) => ({
      focused: node === document.activeElement, value: node.value,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }));

    const pending = await dragWhileHidingHandle(page, prefix);
    frames.push({ phase: 'hidden-during-drag', rows: pending });
    frames.push({ phase: 'hidden', rows: await page.evaluate(readDragHandles, prefix) });
    await advance(page, 'off');
    frames.push({ phase: 'off', rows: await page.evaluate(readDragHandles, prefix) });

    const events = await page.locator('#tree-drag-handle-events').textContent();
    const retained = {
      tree: await root.evaluate((node, original) => node === original, originalRoot),
      row: await source.evaluate((node, original) => node === original, originalSource)
    };
    return { frames, draft, retained, events };
  }
  finally {
    await Promise.all([originalRoot.dispose(), originalSource.dispose()]);
  }
}
