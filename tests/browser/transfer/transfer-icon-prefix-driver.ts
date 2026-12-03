import type { Locator, Page } from '@playwright/test';

export const transferIconProfiles = [
  { id: 'canonical', rootPrefix: 'ant', prefix: 'ant-transfer', direction: 'ltr' },
  { id: 'provider-rtl', rootPrefix: 'suite', prefix: 'suite-transfer', direction: 'rtl' },
  { id: 'local', rootPrefix: 'suite', prefix: 'lists', direction: 'ltr' }
] as const;

export const transferIconTheme = {
  token: { fontSize: 16, colorTextDisabled: '#656d78', colorTextSecondary: '#295879',
    colorBorder: '#9aabba', motion: false }
};
export const transferIconRecords = [
  { key: 'a', title: 'Alpha' }, { key: 'b', title: 'Alpine' }, { key: 'c', title: 'Beta' },
  { key: 't', title: 'Target' }, { key: 'z', title: 'Locked', disabled: true }
];
export const transferIconLocale = {
  selectAll: 'Select all records', deselectAll: 'Deselect all records',
  selectInvert: 'Invert selection', remove: 'Remove record'
};

type IconProfile = typeof transferIconProfiles[number];

/** Measures Transfer-owned glyphs and skips the clear button from the inner Input. */
export async function readTransferIcons(field: Locator, prefix: string, root: string, artwork = false) {
  return field.evaluate((node, { prefix, root, artwork }) => {
    const glyphs = [];
    const selectors = {
      search: `.${prefix}-list-search .${root}-input-prefix svg`,
      menu: `.${prefix}-list-header .${root}-dropdown-trigger svg`,
      action: `.${prefix}-actions button svg`,
      remove: `.${prefix}-list-content-item-remove svg`
    };
    const namespace = /^(?:anticon|glyph|moved|local)(?:-|$)/;
    for (const [part, selector] of Object.entries(selectors)) {
      for (const svg of node.querySelectorAll(selector)) {
        const classes = Array.from(svg.parentElement?.classList ?? []).filter(token => namespace.test(token));
        const { width, height, color } = getComputedStyle(svg);
        glyphs.push({ part, classes, width, height, color, ...(artwork && {
          viewBox: svg.getAttribute('viewBox'), path: svg.querySelector('path')?.getAttribute('d')
        }) });
      }
    }
    return glyphs;
  }, { prefix, root, artwork });
}

/** Reads token changes in sibling and nested namespaces and on caller-supplied markup. */
async function readScopes(page: Page, profile: IconProfile) {
  const { prefix, rootPrefix } = profile;
  const scopes: Record<string, string[][]> = {};
  for (const id of ['outside', 'inherit', 'local', 'reset']) {
    const icons = await readTransferIcons(page.locator(`#transfer-icons-${id}`),
      id === 'outside' ? 'ant-transfer' : prefix, id === 'outside' ? 'ant' : rootPrefix);
    scopes[id] = icons.map(icon => icon.classes);
  }
  const authored = await page.locator('#transfer-icons-authored [data-own-icon]').evaluateAll((nodes, root) =>
    nodes.map(node => ({ classes: Array.from(node.classList).filter(name => name !== `${root}-dropdown-trigger`
      && name !== `${root}-dropdown-rtl`), fontSize: getComputedStyle(node).fontSize })), rootPrefix);
  return { scopes, authored };
}

/** Renames only icon classes without disturbing the pointer or focused control. */
async function renameIcons(page: Page, namespace: string) {
  await page.locator('#transfer-icon-prefix-value').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, namespace);
  await page.locator(`[data-transfer-icon-prefix-value="${namespace}"]`).waitFor();
}

/** Checks a selected row and the same focused input and search glyph after a namespace change. */
async function observeSearch(page: Page, main: Locator, profile: IconProfile) {
  const { prefix, rootPrefix } = profile;
  const source = main.locator(`.${prefix}-section`).first();
  const field = source.locator(`.${prefix}-list-search input`);
  await source.getByText('Alpha', { exact: true }).click();
  await field.fill('Al');
  const original = await field.evaluateHandle((input: HTMLInputElement, { prefix, rootPrefix }) => {
    input.setSelectionRange(0, 1, 'backward');
    const wrapper = input.closest(`.${prefix}-list-search`);
    const glyph = wrapper?.querySelector(`.${rootPrefix}-input-prefix svg`);
    return { input, wrapper, glyph };
  }, { prefix, rootPrefix });

  try {
    await renameIcons(page, 'moved');
    return await field.evaluate((input: HTMLInputElement, before) => ({
      value: input.value, focus: document.activeElement === input, sameField: input === before.input,
      sameGlyph: Boolean(before.glyph && before.wrapper?.contains(input) && before.wrapper.contains(before.glyph)),
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
    }), original);
  }
  finally {
    await original.dispose();
  }
}

/** Retains an open selection menu when its trigger returns to the canonical namespace. */
async function observeMenu(page: Page, source: Locator, rootPrefix: string) {
  const trigger = source.locator(`.${rootPrefix}-dropdown-trigger`).first();
  await trigger.click();
  const menu = page.getByRole('menu').filter({ hasText: 'Select all records' });
  await menu.waitFor();
  const original = await menu.elementHandle();

  try {
    await renameIcons(page, 'anticon');
    const sameMenu = await menu.evaluate((node, before) => node === before, original);
    await menu.getByRole('menuitem', { name: 'Select all records', exact: true }).click();
    await menu.waitFor({ state: 'hidden' });
    return sameMenu;
  }
  finally {
    await original.dispose();
  }
}

/** Observes the glyphs and dispatches the actual selection, move, and removal controls. */
export async function observeTransferIcons(page: Page, profile: IconProfile) {
  const { prefix, rootPrefix } = profile;
  const main = page.locator('#transfer-icons-main');
  const oneway = page.locator('#transfer-icons-oneway');
  const source = main.locator(`.${prefix}-section`).first();
  const target = main.locator(`.${prefix}-section`).last();
  await page.mouse.move(1160, 8);

  const initial = { main: await readTransferIcons(main, prefix, rootPrefix, true),
    oneway: await readTransferIcons(oneway, prefix, rootPrefix, true), ...await readScopes(page, profile) };
  const draft = await observeSearch(page, main, profile);
  const beforeMenu = await source.locator(`.${prefix}-list-content-item input[type="checkbox"]`)
    .evaluateAll(nodes => nodes.map(node => (node as HTMLInputElement).checked));
  const moved = { main: await readTransferIcons(main, prefix, rootPrefix),
    oneway: await readTransferIcons(oneway, prefix, rootPrefix), ...await readScopes(page, profile) };
  const sameMenu = await observeMenu(page, source, rootPrefix);
  const reset = { main: await readTransferIcons(main, prefix, rootPrefix), ...await readScopes(page, profile) };

  await main.locator(`.${prefix}-actions button`).first().click();
  const movedTitles = await target.locator(`.${prefix}-list-content-item-text`).allTextContents();
  const remove = oneway.getByRole('button', { name: 'Remove record', exact: true }).first();
  const disabledRemove = await oneway.getByRole('button', { name: 'Remove record', exact: true }).last().isDisabled();
  await remove.click();
  const remainingTitles = await oneway.locator(`.${prefix}-section`).last()
    .locator(`.${prefix}-list-content-item-text`).allTextContents();
  const requests = await page.locator('#transfer-icon-requests').textContent();

  return { initial, draft, beforeMenu, moved, sameMenu, reset,
    actions: { requests, movedTitles, remainingTitles, disabledRemove } };
}
