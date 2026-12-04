import type { Page } from '@playwright/test';
import reference from '../../reference/ant-design-layout-suffix-reference.json'
  with { type: 'json' };
import { test, expect } from '../test';

type Sample = (typeof reference.cases)[number];
const sections = ['header', 'content', 'footer'] as const;
const parts = ['root', ...sections] as const;

/** Reads mounted semantic tags, classes, and the rules that apply to their layout role. */
function readLayout(page: Page, profile: Sample['profile']) {
  return page.evaluate(({ profile, parts }) => {
    const scope = `${profile.provider ?? 'ant'}-layout`;
    return Object.fromEntries(parts.map(part => {
      const node = document.getElementById(`layout-suffix-${part}`);
      if (!node) throw new Error(`Missing Layout ${part}`);

      const classes = [...node.classList].filter(name => name === scope || name === profile.prefix
        || name.startsWith(`${scope}-`) && name !== `${scope}-css-var`);
      const style = getComputedStyle(node);
      return [part, { tag: node.localName, classes, suffixAttribute: node.getAttribute('suffixCls'),
        display: style.display, direction: style.flexDirection, flex: style.flex,
        minHeight: style.minHeight, background: style.backgroundColor, padding: style.padding }];
    }));
  }, { profile, parts });
}

/** Keeps the measured native section styles when an explicit full prefix takes precedence. */
function expectedLayout({ profile, client }: Sample) {
  if (!profile.prefix) return client;

  const baseline = reference.cases[0].client;
  const expected = { ...client };
  for (const part of sections) {
    expected[part] = { ...baseline[part], classes: client[part].classes };
  }
  return expected;
}

for (const entry of reference.cases) {
  test(`Layout suffix selects the expected class and styles in ${entry.profile.id}`, async ({ page }) => {
    await page.goto('/?fixture=layout-suffix');
    await page.locator(`[data-layout-case="${entry.profile.id}"]`).click();

    await expect.poll(() => readLayout(page, entry.profile)).toEqual(expectedLayout(entry));
  });
}

test('Layout updates authored suffixes while retaining the focused editor', async ({ page }) => {
  await page.goto('/?fixture=layout-suffix');
  const input = page.getByRole('textbox', { name: 'Layout draft' });
  await input.fill('Layout draft');
  await input.evaluate((node: HTMLInputElement) => node.setSelectionRange(2, 6));
  const original = await input.elementHandle();

  for (const { id, layout, draft } of reference.live) {
    const entry = reference.cases.find(({ profile }) => profile.id === id);
    if (!entry) throw new Error(`Missing Layout suffix case ${id}`);

    await page.locator(`[data-layout-case="${id}"]`).dispatchEvent('click');
    await expect.poll(() => readLayout(page, entry.profile)).toEqual(layout);
    await expect(input).toBeFocused();
    const current = await input.evaluate((node: HTMLInputElement, original) => ({
      focused: node === document.activeElement, sameNode: node === original,
      value: node.value, selection: [node.selectionStart, node.selectionEnd]
    }), original);
    expect(current).toEqual(draft);
  }
});
