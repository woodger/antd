import type { Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-splitter-panels-reference.json' with { type: 'json' };
import { expect, test } from '../test';

const host = (page: Page) => page.locator('.declared-splitter');
const panels = (root: Locator) => root.locator(':scope > .ant-splitter-panel');

/** Reads the same layout, content, and live editor state as the React capture. */
async function readPanels(root: Locator) {
  return panels(root).evaluateAll(elements => elements.map(panel => ({
    id: panel.classList.contains('declared-panel-alpha') ? 'alpha' : 'beta',
    basis: panel.style.flexBasis,
    grow: panel.style.flexGrow,
    background: panel.style.backgroundColor,
    hidden: panel.classList.contains('ant-splitter-panel-hidden'),
    label: panel.querySelector('[data-declared-label]')?.textContent ?? null,
    draft: panel.querySelector('input')?.value ?? null
  })));
}

type PanelSnapshot = Awaited<ReturnType<typeof readPanels>>[number];

/** Waits for the DOM after resize, collapse or a keyed reorder. */
async function comparePanels(root: Locator, expected: readonly PanelSnapshot[]) {
  await expect.poll(() => readPanels(root)).toEqual(expected);
}

/** Moves the dragger on the portion outside the collapse buttons. */
async function drag(page: Page, root: Locator) {
  const separator = root.getByRole('separator');
  const box = await separator.boundingBox();
  if (!box) {
    throw new Error('Missing Splitter dragger');
  }

  const x = box.x + box.width / 2;
  const y = box.y + box.height / 4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y);
  await page.mouse.up();
}

/** Takes the collapse action without moving focus to the button. */
async function collapse(root: Locator, side: 'start' | 'end') {
  const button = root.getByRole('button', { name: `Toggle ${side} panel`, exact: true });
  await button.dispatchEvent('click');
}

test.beforeEach(async ({ page }) => {
  const clock = new Date('2026-01-01T12:00:00Z');
  await page.clock.setFixedTime(clock);
});

test('Splitter.Panel applies local resize and each panel destroyOnHidden setting', async ({
  page
}) => {
  await page.goto('/?fixture=splitter-panels');
  const root = host(page);
  const state = reference.browser.local;
  const alpha = root.getByRole('textbox', { name: 'Alpha editor', exact: true });
  const beta = root.getByRole('textbox', { name: 'Beta editor', exact: true });
  await comparePanels(root, state.initial);
  await expect(page.getByLabel('Panel ref')).toHaveText('DIV');
  const alphaNode = await alpha.elementHandle();

  await drag(page, root);

  await comparePanels(root, state.dragged);
  await alpha.fill('Kept draft');
  await collapse(root, 'start');

  await comparePanels(root, state.startCollapsed);
  expect(await alpha.evaluate(node => node === document.activeElement))
    .toBe(state.startRetainedFocus);
  await collapse(root, 'end');

  await comparePanels(root, state.startRestored);
  expect(await alpha.evaluate((node, before) => node === before, alphaNode))
    .toBe(state.startRetainedNode);

  await beta.fill('Discarded draft');
  const betaNode = await beta.elementHandle();
  await collapse(root, 'end');

  await comparePanels(root, state.endCollapsed);
  await expect(beta).toHaveCount(0);
  await collapse(root, 'start');

  await comparePanels(root, state.endRestored);
  expect(await beta.evaluate((node, before) => node === before, betaNode))
    .toBe(state.endRetainedNode);
  await expect(page.getByLabel('Panel events')).toHaveText(JSON.stringify(state.events));
});

test('Splitter.Panel reports controlled proposals and adopts the accepted sizes', async ({ page }) => {
  await page.goto('/?fixture=splitter-panels&controlled');
  const root = host(page);
  const state = reference.browser.controlled;
  await comparePanels(root, state.rejected);

  await drag(page, root);

  await comparePanels(root, state.rejected);
  await page.getByRole('button', { name: 'Accept resize', exact: true }).click();
  const later = new Date('2026-01-01T12:00:01Z');
  await page.clock.setFixedTime(later);
  await drag(page, root);

  await comparePanels(root, state.accepted);
  await expect(page.getByLabel('Panel events')).toHaveText(JSON.stringify(state.events));
});

for (const source of ['panels', 'positions', 'items']) {
  test(`Splitter keeps positional geometry when reordering ${source}`, async ({ page }) => {
    await page.goto(`/?fixture=splitter-panels&source=${source}`);
    const root = host(page);
    const state = reference.browser.local;
    const first = panels(root).first();
    const editor = first.locator('input');
    await comparePanels(root, state.initial);
    const originalPanel = await first.elementHandle();
    const originalEditor = await editor.elementHandle();
    await drag(page, root);
    await editor.fill('Kept draft');
    await panels(root).last().locator('input').fill('Right draft');
    await editor.focus();

    await page.getByRole('button', { name: 'Reverse panels', exact: true }).dispatchEvent('click');

    const editorRetained = source === 'positions';
    if (editorRetained) {
      await comparePanels(root, state.reordered);
    }
    else {
      // A change of snippet at the same position remounts its contents in Svelte.
      const defaults = new Map(reference.ssr.local.map(panel => [panel.id, panel.draft]));
      const reordered = state.reordered.map(panel => ({
        ...panel, draft: defaults.get(panel.id) ?? null
      }));
      await comparePanels(root, reordered);
    }

    expect(await first.evaluate((node, before) => node === before, originalPanel))
      .toBe(state.reorderedRetainedPanel);
    expect(await editor.evaluate((node, before) => node === before, originalEditor))
      .toBe(editorRetained && state.reorderedRetainedNode);
    expect(await editor.evaluate(node => node === document.activeElement))
      .toBe(editorRetained && state.reorderedRetainedFocus);
  });
}

test('Splitter chooses items and restores declarations on the same measured root', async ({
  page
}) => {
  await page.goto('/?fixture=splitter-panels');
  const root = host(page);
  const declarations = page.locator('[data-ant-splitter-panel-declarations]');
  await comparePanels(root, reference.browser.local.initial);
  const original = await root.elementHandle();
  await drag(page, root);

  await page.getByRole('button', { name: 'Use items', exact: true }).click();

  await expect(declarations).toHaveCount(0);
  await expect(root.locator('.array-panel')).toHaveCount(2);
  await comparePanels(root, reference.browser.local.dragged);

  await page.getByRole('button', { name: 'Use declarations', exact: true }).click();

  await expect(declarations).toHaveCount(1);
  await expect(root.locator('.array-panel')).toHaveCount(0);
  await comparePanels(root, reference.browser.local.dragged);
  expect(await root.evaluate((node, before) => node === before, original)).toBe(true);
});
