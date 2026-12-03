import type { Locator, Page } from '@playwright/test';

export const menuIconProfiles = [
  { id: 'canonical', root: 'ant', menu: 'ant-menu', dropdown: 'ant-dropdown', direction: 'ltr' },
  { id: 'provider-rtl', root: 'suite', menu: 'suite-menu', dropdown: 'suite-dropdown', direction: 'rtl' },
  { id: 'local', root: 'suite', menu: 'navigation', dropdown: 'commands', direction: 'ltr' }
] as const;

export const menuIconTheme = {
  token: { fontSize: 16, colorIcon: '#236095', colorTextDisabled: '#656d78', motion: false },
  components: { Menu: { iconSize: 19, collapsedIconSize: 25, iconMarginInlineEnd: 11 } }
};
export const menuIconOverflowItems = Array.from({ length: 8 }, (_, index) => ({
  key: `entry-${index}`, label: `Entry number ${index + 1}`
}));
export const dropdownIconItems = [
  { key: 'branch', label: 'Branch options', children: [
    { key: 'nested', label: 'Nested actions', children: [{ key: 'run', label: 'Run action' }] }
  ] },
  { key: 'disabled', label: 'Unavailable options', disabled: true,
    children: [{ key: 'never', label: 'Unavailable command' }] }
];

type IconProfile = typeof menuIconProfiles[number];

/** Reads the glyph namespace separately from the component's structural classes. */
async function glyphs(locator: Locator, artwork = false, paint = true) {
  return locator.evaluateAll((nodes, { artwork, paint }) => nodes.map(node => {
    const { width, height, color } = getComputedStyle(node);
    const namespace = /^(?:anticon|glyph|moved|local)(?:-|$)/;
    const classes = Array.from(node.parentElement?.classList ?? []).filter(token => namespace.test(token));
    return { classes, ...(paint && { width, height, color }), ...(artwork && {
      viewBox: node.getAttribute('viewBox'), path: node.querySelector('path')?.getAttribute('d')
    }) };
  }), { artwork, paint });
}

/** Reads the token-sized authored marks in inline, collapsed, and portaled menus. */
async function authored(page: Page) {
  const fields = ['inline', 'collapsed', 'branch', 'inherited', 'local'];
  const marks = fields.map(field => `[data-menu-icon-mark="${field}"]`).join(',');
  return page.locator(marks).evaluateAll(nodes => Object.fromEntries(nodes.map(node => {
    const style = getComputedStyle(node);
    return [node.getAttribute('data-menu-icon-mark'), {
      classes: [...node.classList].filter(token => /^(?:glyph|moved|local|anticon|own-mark)$/.test(token)),
      fontSize: style.fontSize, minWidth: style.minWidth
    }];
  })));
}

/** Changes only the inherited icon namespace, leaving open controls and pointer state in place. */
async function renameIcons(page: Page, value: string) {
  await page.locator('#menu-icon-prefix-value').evaluate((input: HTMLInputElement, next) => {
    input.value = next;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await page.locator(`[data-menu-icon-prefix-value="${value}"]`).waitFor();
}

/** Reads the native controls shared with the React scenarios by their component selectors. */
export async function observeMenuIcons(page: Page, profile: IconProfile) {
  const { root, menu, dropdown } = profile;
  const portals = page.locator('#menu-icon-portals');
  const indicator = page.locator(`#menu-icons-horizontal .${menu}-overflow-item-rest svg:visible`);
  const resetIndicator = page.locator(`#menu-icons-reset .${menu}-overflow-item-rest svg:visible`);
  const tabIndicator = page.locator(`#menu-icons-tabs .${root}-tabs-nav-more svg:visible`);
  const trigger = page.locator('#menu-icons-dropdown').getByRole('button', { name: /Commands$/ });
  const arrows = portals.locator(`.${dropdown}-menu-submenu-arrow svg:visible`);
  const nested = portals.getByRole('menuitem', { name: /^Nested actions/ });
  await indicator.waitFor();
  await tabIndicator.waitFor();
  await portals.getByText('Permanent leaf', { exact: true }).waitFor();
  await trigger.click();
  await portals.getByText('Branch options', { exact: true }).click();
  await nested.focus();

  const original = await nested.evaluateHandle((node, arrowPrefix) => ({
    node, glyph: node.querySelector(`.${arrowPrefix}-menu-submenu-arrow svg`)
  }), dropdown);
  try {
    const initial = { indicator: await glyphs(indicator, true),
      tabs: await glyphs(tabIndicator, true, false), arrows: await glyphs(arrows, true),
      reset: await glyphs(resetIndicator, false, false), marks: await authored(page),
      triggerFont: await trigger.locator('[data-authored-down]').evaluate(node => getComputedStyle(node).fontSize) };
    await renameIcons(page, 'moved');
    const retained = await nested.evaluate((node, before) => ({
      node: node === before.node, glyph: Boolean(before.glyph && node.contains(before.glyph)),
      focused: document.activeElement === node || node.contains(document.activeElement)
    }), original);
    const moved = { indicator: await glyphs(indicator), tabs: await glyphs(tabIndicator, false, false),
      arrows: await glyphs(arrows), reset: await glyphs(resetIndicator, false, false), marks: await authored(page),
      triggerFont: await trigger.locator('[data-authored-down]').evaluate(node => getComputedStyle(node).fontSize) };

    await portals.getByText('Nested actions', { exact: true }).click();
    await portals.getByText('Run action', { exact: true }).click();
    const request = await page.locator('#menu-icon-command').textContent();
    return { initial, retained, moved, request };
  }
  finally {
    await original.dispose();
  }
}
