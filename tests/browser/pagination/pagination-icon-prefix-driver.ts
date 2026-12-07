import type { Locator, Page } from '@playwright/test';

export const paginationIconProfiles = [
  { id: 'canonical', rootPrefix: 'ant', prefix: 'ant-pagination', direction: 'ltr' },
  { id: 'provider-rtl', rootPrefix: 'suite', prefix: 'suite-pagination', direction: 'rtl' },
  { id: 'local', rootPrefix: 'suite', prefix: 'pager', direction: 'ltr' }
] as const;

export const paginationIconTheme = {
  token: { fontSize: 16, colorTextDisabled: '#656d78', colorPrimary: '#146cac', motion: false }
};
export const paginationIconRecords = Array.from({ length: 12 }, (_, index) => ({
  key: String(index + 1), title: `Record ${index + 1}`
}));
export const paginationIconOptions = {
  total: 300, defaultCurrent: 10, defaultPageSize: 10, showSizeChanger: false
};
export const transferIconPagination = { pageSize: 1, simple: false, showLessItems: true };

type IconProfile = typeof paginationIconProfiles[number];

/** Reads each paging glyph in the order of its own control, including hidden hover artwork. */
async function readIcons(root: Locator, prefix: string, includeArtwork = false) {
  return root.evaluate((node, { prefix, includeArtwork }) => {
    const glyphs = [];
    const namespace = /^(?:anticon|glyph|moved|local)(?:-|$)/;
    for (const part of ['prev', 'jump-prev', 'jump-next', 'next']) {
      const control = node.querySelector(`:scope > li.${prefix}-${part}`);
      if (!control) {
        continue;
      }

      for (const svg of control.querySelectorAll('svg')) {
        const owner = svg.parentElement;
        const classes = Array.from(owner?.classList ?? []).filter(token => namespace.test(token));
        const layer = svg.closest(`.${prefix}-item-link-icon, .${prefix}-item-ellipsis`);
        const { width, height, color } = getComputedStyle(svg);
        glyphs.push({ part, classes, width, height, color,
          opacity: layer ? getComputedStyle(layer).opacity : '1',
          ...(includeArtwork && {
            viewBox: svg.getAttribute('viewBox'), path: svg.querySelector('path')?.getAttribute('d')
          })
        });
      }
    }
    return glyphs;
  }, { prefix, includeArtwork });
}

/** Reads the nearest provider and the two delegated pagers without counting their child icons. */
async function readScopes(page: Page, rootPrefix: string) {
  const shared = `${rootPrefix}-pagination`;
  const scopes: [string, string][] = [
    ['outside', 'ant-pagination'], ['inherit', shared], ['local', shared], ['reset', shared],
    ['table', shared], ['transfer', shared]
  ];
  const result: Record<string, string[][]> = {};
  for (const [scope, prefix] of scopes) {
    const list = page.locator(`#pager-${scope} ul.${prefix}`).first();
    const icons = await readIcons(list, prefix);
    result[scope] = icons.map(icon => icon.classes);
  }
  return result;
}

/** Renames only the icon scope without moving the pointer or focus. */
async function renameIcons(page: Page, namespace: string) {
  await page.locator('#pager-icon-prefix-value').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, namespace);
  await page.locator(`[data-pager-icon-prefix-value="${namespace}"]`).waitFor();
}

/** Measures paging paint and checks that a namespace change keeps the draft and the glyph node. */
export async function observePaginationIcons(page: Page, profile: IconProfile) {
  const { prefix, rootPrefix } = profile;
  const list = page.locator(`#pager-primary ul.${prefix}`);
  const field = list.locator(`.${prefix}-options-quick-jumper input`);
  const fastForward = list.locator(`.${prefix}-jump-next`);
  await field.fill('12');
  await page.mouse.move(1170, 740);
  const original = await field.evaluateHandle((input: HTMLInputElement, prefix) => {
    input.setSelectionRange(0, 1, 'backward');
    const list = input.closest('ul');
    const glyph = list?.querySelector(`.${prefix}-jump-next .${prefix}-item-ellipsis svg`);
    return { input, glyph };
  }, prefix);

  try {
    const initial = { icons: await readIcons(list, prefix, true), scopes: await readScopes(page, rootPrefix) };
    await fastForward.hover();
    const hovered = await readIcons(list, prefix);
    const transitions = [];
    for (const namespace of ['moved', 'anticon']) {
      await renameIcons(page, namespace);
      const draft = await field.evaluate((input: HTMLInputElement, before) => ({
        sameField: input === before.input,
        sameGlyph: Boolean(before.glyph && input.closest('ul')?.contains(before.glyph)),
        focused: document.activeElement === input, value: input.value,
        selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
      }), original);
      transitions.push({ namespace, draft, icons: await readIcons(list, prefix),
        scopes: await readScopes(page, rootPrefix) });
    }

    await fastForward.click();
    const jumped = await list.locator(`.${prefix}-item-active`).textContent();
    await list.locator(`.${prefix}-prev`).click();
    const previous = await list.locator(`.${prefix}-item-active`).textContent();

    const shared = `${rootPrefix}-pagination`;
    const transfer = page.locator(`#pager-transfer ul.${shared}`).first();
    const transferJump = transfer.locator(`.${shared}-jump-next`);
    await transferJump.hover();
    const transferIcons = await readIcons(transfer, shared);
    await transferJump.click();
    const transferred = await transfer.locator(`.${shared}-item-active`).textContent();
    const record = await page.locator('#pager-transfer').getByText('Record 4', { exact: true }).count();
    const authored = await page.locator('#pager-authored [data-pager-authored]').evaluateAll(nodes =>
      nodes.map(node => node.getAttribute('class')));
    const events = await page.locator('#pager-icon-events').textContent();

    return { initial, hovered, transitions, transferIcons, authored,
      actions: { jumped, previous, transferred, record, events } };
  }
  finally {
    await original.dispose();
  }
}
