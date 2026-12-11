// Runs the same menu composition and command observations against both published APIs.
import type { Locator, Page } from '@playwright/test';

export const breadcrumbMenuOptionProfiles = ['snippet', 'renderer', 'dropdown', 'titles'] as const;
export type BreadcrumbMenuOptionProfile = typeof breadcrumbMenuOptionProfiles[number];

export const breadcrumbMenuShapes = ['omitted', 'empty', 'listed', 'undefined'] as const;
export type BreadcrumbMenuShape = typeof breadcrumbMenuShapes[number];

export const breadcrumbMenuEntries = [
  {
    type: 'group', key: 'group', title: ['Group ', 0], label: null,
    children: [{ key: 'group-child', label: 'Grouped command' }]
  },
  { type: 'divider', key: 'divider' },
  {
    type: 'submenu', title: ['Alternate pages ', 0], popupClassName: 'breadcrumb-options-branch',
    children: [
      { key: 'detail', label: 'Nested detail', title: 'Nested hint', 'data-option-entry': 'detail' }
    ]
  },
  {
    type: 'submenu', key: 'preferred', title: 'Native hint', label: 'Preferred branch',
    children: [{ key: 'other', label: 'Other command' }]
  },
  { key: 0, label: 0, title: 'Suppressed zero title', 'data-option-entry': 'zero' },
  { label: false, title: 'Suppressed false title', 'data-option-entry': 'false' },
  {
    key: 'relative', title: 'Relative title', path: '/details', href: '#other',
    'data-option-entry': 'relative'
  },
  { key: 'bare', title: 'Bare href', href: '#bare', 'data-option-entry': 'bare' }
] as const;

export const breadcrumbListedEntries = [{ key: 'listed', label: 'Listed command' }] as const;

/** Presses the actual target while the popup animation clock is paused. */
async function press(page: Page, target: Locator) {
  await target.waitFor();
  const box = await target.boundingBox();
  if (!box) throw new Error('Missing Breadcrumb press target ' + target);

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.clock.runFor(180);
}

/** Reads whether popupRender received an origin and the draft survived the owner update. */
function readOrigin(page: Page, shape: BreadcrumbMenuShape) {
  return page.evaluate(shape => {
    const panel = document.querySelector('.breadcrumb-options-panel');
    const editor = panel?.querySelector<HTMLInputElement>('#breadcrumb-options-draft');
    if (!panel || !editor) throw new Error('Missing Breadcrumb options editor');

    const list = panel.querySelector('[role="menu"]');
    const origin = panel.querySelector('[data-breadcrumb-origin]');
    return {
      shape,
      origin: origin?.getAttribute('data-breadcrumb-origin'),
      list: list?.checkVisibility() ?? false,
      commands: Array.from(list?.querySelectorAll('[role="menuitem"]') ?? [],
        row => row.textContent?.trim() ?? ''),
      draft: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      focused: document.activeElement === editor,
      retained: Reflect.get(window, '__comparedBreadcrumbEditor') === editor
    };
  }, shape);
}

/** Changes the menu prop without moving the editor's DOM focus. */
export async function observeBreadcrumbMenuOrigin(page: Page) {
  await press(page, page.locator('[data-breadcrumb-options-arrow]'));
  const editor = page.locator('#breadcrumb-options-draft');
  await editor.fill('Kept draft value');
  await editor.evaluate(node => {
    if (!(node instanceof HTMLInputElement)) throw new Error('Expected a draft input');

    node.setSelectionRange(2, 7);
    Reflect.set(window, '__comparedBreadcrumbEditor', node);
  });

  const frames = [await readOrigin(page, 'omitted')];
  for (const shape of ['empty', 'listed', 'undefined', 'omitted'] as const) {
    await page.locator(`[data-options-shape="${shape}"]`).dispatchEvent('click');
    await page.locator(`[data-current-shape="${shape}"]`).waitFor();
    await page.clock.runFor(150);
    frames.push(await readOrigin(page, shape));
  }
  return frames;
}

/** Captures the displayed title fallback, retained link behavior, and native title. */
function readEntryTitles(page: Page) {
  return page.evaluate(() => {
    const panel = document.querySelector('.breadcrumb-options-panel');
    if (!panel) throw new Error('Missing Breadcrumb options menu');

    const branches = panel.querySelectorAll('.ant-dropdown-menu-submenu-title');
    const group = panel.querySelector('.ant-dropdown-menu-item-group-title');
    const commands = ['relative', 'bare', 'zero', 'false'].map(key => {
      const row = panel.querySelector(`[data-option-entry="${key}"]`);
      const link = row instanceof HTMLAnchorElement ? row : row?.querySelector('a');
      if (!row) throw new Error('Missing Breadcrumb options command ' + key);

      return { key, label: row.textContent?.trim() ?? '', href: link?.getAttribute('href') ?? null };
    });
    return {
      group: group?.textContent?.trim() ?? '',
      branches: Array.from(branches, branch => ({
        label: branch.textContent?.trim() ?? '',
        title: branch.getAttribute('title')
      })),
      commands
    };
  });
}

/** Uses the branch's real trigger and reads selected keys, label data, and native navigation. */
export async function observeBreadcrumbMenuTitles(page: Page) {
  await press(page, page.locator('[data-breadcrumb-options-arrow]'));
  const panel = page.locator('.breadcrumb-options-panel');
  await panel.waitFor();
  const titles = await readEntryTitles(page);

  await press(page, panel.locator('.ant-dropdown-menu-submenu-title').first());
  const nested = page.locator('.breadcrumb-options-branch [data-option-entry="detail"]');
  await nested.waitFor();
  const nestedTitle = await nested.getAttribute('title');
  await press(page, nested);
  await press(page, panel.locator('[data-option-entry="zero"]'));
  await press(page, panel.locator('[data-option-entry="false"]'));
  await press(page, panel.locator('a[href="#options/details"]'));
  await page.waitForFunction(() => location.hash === '#options/details');

  const journal = await page.locator('#breadcrumb-options-events').textContent();
  return {
    titles, nestedTitle,
    visible: await panel.isVisible(),
    hash: new URL(page.url()).hash,
    events: JSON.parse(journal ?? '[]') as unknown[][]
  };
}
