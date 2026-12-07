import type { Locator, Page } from '@playwright/test';

export const tabsEditIconProfiles = [
  { id: 'canonical', root: 'ant', tabs: 'ant-tabs', direction: 'ltr' },
  { id: 'provider-rtl', root: 'suite', tabs: 'suite-tabs', direction: 'rtl' },
  { id: 'local', root: 'suite', tabs: 'work-tabs', direction: 'ltr' }
] as const;

export const tabsEditIconTheme = { token: { marginSM: 11, motion: false } };
export const tabsEditIconItems = [
  { key: 'first', label: 'First tab', children: 'First panel' },
  { key: 'custom', label: 'Custom close tab', children: 'Custom panel' },
  ...Array.from({ length: 5 }, (_, index) => ({
    key: `entry-${index}`, label: `Overflow tab ${index + 1}`
  })),
  { key: 'last', label: 'Last overflow tab' }
];

type TabsEditIconProfile = typeof tabsEditIconProfiles[number];

/** Reads only the dedicated icon wrapper and its actual SVG artwork. */
async function glyph(control: Locator, artwork: boolean) {
  return control.locator('svg').evaluate((svg, artwork) => {
    const icon = svg.parentElement;
    if (!icon) {
      throw new Error('Expected the Tabs icon wrapper');
    }

    const classes = [...icon.classList].filter(name => /^(anticon|glyph|moved)(-|$)/.test(name));
    return { classes, ...(artwork && {
      name: svg.getAttribute('data-icon'), viewBox: svg.getAttribute('viewBox'),
      paths: [...svg.querySelectorAll('path')].map(path => path.getAttribute('d'))
    }) };
  }, artwork);
}

/** Records the icon-specific spacing, including on caller-provided markup. */
async function spacing(icon: Locator) {
  return icon.evaluate(node => {
    const { marginLeft, marginRight, verticalAlign } = getComputedStyle(node);
    return { marginLeft, marginRight, verticalAlign };
  });
}

/** Changes provider state without taking focus from the open More menu. */
export async function renameTabsEditIcons(page: Page, value: string) {
  await page.getByRole('textbox', { name: 'Tabs icon prefix', exact: true })
    .evaluate((input: HTMLInputElement, next) => {
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  await page.locator(`[data-tabs-edit-prefix="${value}"]`).waitFor();
}

/** Observes live edit icons, CSS, and callbacks through the public Tabs controls. */
export async function observeTabsEditIcons(page: Page, { tabs, root }: TabsEditIconProfile) {
  const owner = page.locator('#tabs-edit-icon-owner');
  const add = owner.locator(`.${tabs}-nav-add:visible`);
  const remove = owner.locator(`.${tabs}-tab-remove`).first();
  const more = owner.locator(`.${tabs}-nav-more:visible`);
  const portals = page.locator('#tabs-edit-icon-portals');
  const overflow = portals.locator(`.${tabs}-dropdown-menu-item-remove`).last();
  const reset = page.locator(`#tabs-edit-icon-reset .${root}-tabs-nav-add:visible`);

  /** Samples the header and the same open popup before and after the provider changes. */
  async function frame(artwork: boolean) {
    const label = owner.locator('[data-tabs-authored-label]');
    const close = owner.locator('[data-tabs-authored-close]');
    return {
      add: await glyph(add, artwork), remove: await glyph(remove, artwork),
      overflow: await glyph(overflow, artwork), reset: await glyph(reset, false),
      labelSpace: await spacing(label), authorCloseSpace: await spacing(close),
      defaultCloseSpace: await spacing(remove.locator('svg').locator('..'))
    };
  }

  await add.click();
  await more.click();
  await overflow.waitFor();
  await overflow.focus();
  const selected = owner.getByRole('tab', { selected: true });
  const original = await overflow.evaluateHandle(node => ({ node, svg: node.querySelector('svg') }));
  try {
    const initial = await frame(true);
    await renameTabsEditIcons(page, 'moved');
    const moved = await frame(false);
    const retained = await overflow.evaluate((node, before) => ({
      button: node === before.node,
      glyph: node.querySelector('svg') === before.svg,
      focused: document.activeElement === node
    }), original);

    const selectionBefore = await selected.textContent();
    await overflow.press('Enter');
    const edits = await page.locator('#tabs-edit-icon-events').textContent();
    const selectionEvents = await page.locator('#tabs-edit-icon-selection').textContent();
    const selectionAfter = await selected.textContent();
    return { initial, moved, retained, edits, selectionBefore, selectionAfter, selectionEvents };
  }
  finally {
    await original.dispose();
  }
}
