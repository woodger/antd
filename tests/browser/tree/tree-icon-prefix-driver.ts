import type { Locator, Page } from '@playwright/test';

export const treeIconProfiles = [
  { id: 'canonical', root: 'ant', tree: 'ant-tree', direction: 'ltr' },
  { id: 'provider-rtl', root: 'suite', tree: 'suite-tree', direction: 'rtl' },
  { id: 'local', root: 'suite', tree: 'work-tree', direction: 'ltr' }
] as const;

export const treeIconTheme = { token: { motion: false } };
export const treeIconNodes = [
  { key: 'open', value: 'open', title: 'Open folder', children: [
    { key: 'file', value: 'file', title: 'Visible file', isLeaf: true }
  ] },
  { key: 'closed', value: 'closed', title: 'Closed folder', children: [
    { key: 'hidden', value: 'hidden', title: 'Hidden file', isLeaf: true }
  ] }
];

/** Records the icon classes independently of the surrounding component's namespace. */
async function glyphs(locator: Locator, prefix: string, artwork: boolean, includeTitle = false) {
  return locator.evaluateAll((nodes, { prefix, artwork, includeTitle }) => nodes.map(svg => {
    const icon = svg.parentElement;
    if (!icon) {
      throw new Error('Expected a tree glyph wrapper');
    }

    const { fontSize, verticalAlign, animationName, animationDuration } = getComputedStyle(icon);
    const computed = getComputedStyle(svg);
    const classes = [...icon.classList];
    const rowTitle = includeTitle ? icon.closest(`.${prefix}-treenode`)
      ?.querySelector(`.${prefix}-title`)?.textContent : undefined;
    return {
      name: svg.getAttribute('data-icon'),
      ...(rowTitle !== undefined && { rowTitle }),
      classes: classes.filter(name => /^(anticon|glyph|moved)(-|$)/.test(name)),
      treeClasses: classes.filter(name => name.startsWith(`${prefix}-`))
        .map(name => name.slice(prefix.length + 1)),
      fontSize, verticalAlign,
      ...(animationName !== 'none' || computed.animationName !== 'none' ? {
        spins: [animationName !== 'none', computed.animationName !== 'none'], animationDuration
      } : { transform: computed.transform }),
      ...(artwork && {
        viewBox: svg.getAttribute('viewBox'),
        paths: [...svg.querySelectorAll('path')].map(path => path.getAttribute('d'))
      })
    };
  }), { prefix, artwork, includeTitle });
}

/** Changes the namespace through the provider without shifting focus out of the widget. */
export async function renameTreeIcons(page: Page, value: string) {
  await page.getByRole('textbox', { name: 'Tree icon prefix', exact: true })
    .evaluate((input: HTMLInputElement, next) => {
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  await page.locator(`[data-tree-icon-namespace="${value}"]`).waitFor();
}

/** Checks a prefix update during active loads in a standalone Tree and a portaled TreeSelect. */
export async function observeTreeIcons(page: Page, tree: string, innerTree: string) {
  const field = page.getByRole('combobox', { name: 'Icon choices', exact: true });
  const portal = page.locator('#tree-icon-portal');
  const panel = portal.getByRole('tree');
  const pendingTree = page.locator('#tree-icon-loading');
  const loading = pendingTree.locator(`.${tree}-switcher-loading-icon svg`);
  const choiceLoading = panel.locator(`.${innerTree}-switcher-loading-icon svg`);
  const requests = page.locator('#tree-icon-requests');

  /** Samples each renderer with the same branch topology before and after the update. */
  async function frame(artwork: boolean) {
    return {
      ordinary: await glyphs(page.locator('#tree-icon-base svg'), tree, artwork),
      lines: await glyphs(page.locator('#tree-icon-lines svg'), tree, artwork),
      directory: await glyphs(page.locator('#tree-icon-directory svg'), tree, artwork),
      inferred: await glyphs(page.locator('#tree-icon-inferred svg'), tree, artwork),
      loading: await glyphs(loading, tree, artwork),
      choices: await glyphs(panel.locator('svg'), innerTree, artwork, true),
      reset: await glyphs(page.locator('#tree-icon-reset svg'), tree, false),
      requests: await requests.textContent()
    };
  }

  await pendingTree.locator(`.${tree}-switcher_close`).click();
  await loading.waitFor();
  await field.click();
  const pending = panel.locator(`.${innerTree}-treenode`).filter({ hasText: /Pending choice branch/ });
  await pending.locator(`.${innerTree}-switcher_close`).click();
  await choiceLoading.waitFor();
  await field.focus();

  const original = await choiceLoading.evaluateHandle(svg => ({
    svg, tree: svg.closest('[role="tree"]'), editor: document.activeElement
  }));
  try {
    const initial = await frame(true);
    await renameTreeIcons(page, 'moved');
    const moved = await frame(false);
    const retained = await choiceLoading.evaluate((svg, before) => ({
      glyph: svg === before.svg,
      tree: svg.closest('[role="tree"]') === before.tree,
      focused: before.editor?.getAttribute('role') === 'combobox'
        && document.activeElement === before.editor
    }), original);

    await page.locator('#tree-icon-finish').dispatchEvent('click');
    await pendingTree.getByText('Loaded tree file', { exact: true }).waitFor();
    await panel.getByText('Loaded choice file', { exact: true }).click();
    const choice = await page.locator('#tree-icon-choice').textContent();
    return { initial, moved, retained, choice };
  }
  finally {
    await original.dispose();
  }
}
