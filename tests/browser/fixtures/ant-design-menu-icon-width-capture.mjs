// Separate the text icon's font-dependent advance from the horizontal Menu geometry.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import metrics from './ant-design-menu-metrics.json' with { type: 'json' };
import { measureMenuIconWidth } from '../menu/menu-icon-width.ts';

const locale = 'ru-RU';
const { timeZone } = antDesignReactReference;

/** Mount the original horizontal menus, keeping CSS variables isolated between presets. */
function mountMenus(presets) {
  const h = React.createElement;
  const items = [
    { key: 'selected', label: 'Selected' },
    { key: 'normal', label: 'Normal', icon: h('span', null, '★'), className: 'sample-normal' },
    { key: 'disabled', label: 'Disabled', disabled: true },
    { key: 'danger', label: 'Danger', danger: true },
    { key: 'parent', label: 'Parent', children: [{ key: 'leaf', label: 'Leaf' }] }
  ];

  /** Restore algorithm references and explicit undefined tokens from the archived preset. */
  function provider({ name, config }) {
    const menu = config.components?.Menu;
    for (const [key, value] of Object.entries(menu ?? {})) {
      if (value?.$type === 'undefined') menu[key] = undefined;
    }
    if (Array.isArray(menu?.algorithm)) menu.algorithm = menu.algorithm.map(key => antd.theme[key]);
    if (config.algorithm) config.algorithm = config.algorithm.map(key => antd.theme[key]);
    config.cssVar = { ...config.cssVar, key: 'menu-' + name };

    const menus = ['light', 'dark'].map(theme => h(antd.Menu, {
      key: theme, items, mode: 'horizontal', theme, multiple: true,
      selectedKeys: ['selected', 'leaf'], openKeys: []
    }));
    const row = h('section', { id: name, style: { width: 1100 } }, menus);

    return h(antd.ConfigProvider, { theme: config, key: name }, row);
  }

  const host = document.createElement('main');
  document.body.append(host);
  ReactDOM.createRoot(host).render(presets.map(provider));
  return antd.version;
}

/** Read the icon and its parent in the same layout pass, before CSSOM rounds the width string. */
function readItem(item) {
  const icon = item.querySelector('.ant-menu-item-icon');
  const style = getComputedStyle(icon);
  const widthWithoutIcon = item.getBoundingClientRect().width - icon.getBoundingClientRect().width;

  return {
    width: getComputedStyle(item).width,
    widthWithoutIcon,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    minWidth: style.minWidth
  };
}

/** Verify that a standalone glyph accounts for the entire difference from the archived item. */
async function measurePreset(page, { name, metrics }) {
  const root = page.locator('#' + name);
  const light = await root.locator('.ant-menu-light .sample-normal').evaluate(readItem);
  const dark = await root.locator('.ant-menu-dark .sample-normal').evaluate(readItem);
  assert.deepEqual(light, dark, name);

  const { width, ...style } = light;
  const archivedWidth = metrics['horizontal-light-normal'].width;
  // The old capture recorded only the total. Accept an integral advance only if both
  // reconstructed CSS widths match the original strings exactly.
  const archivedIconWidth = Math.round(parseFloat(archivedWidth) - style.widthWithoutIcon);
  const probe = { ...style, archivedIconWidth };
  const measured = await page.evaluate(measureMenuIconWidth, probe);
  assert.deepEqual(measured, { width, archivedWidth }, name);
  const icon = metrics['horizontal-light-icon'];
  assert.equal(icon.fontSize, style.fontSize);
  assert.equal(icon.minWidth, style.minWidth);
  assert.equal(metrics['horizontal-light-normal'].fontWeight, style.fontWeight);

  const { fontFamily, widthWithoutIcon } = style;
  return { name, fontFamily, widthWithoutIcon, archivedIconWidth };
}

/** Use a fresh page for each pass so font and theme state cannot leak across captures. */
async function capture(browser, scripts) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1400 }, locale, timezoneId: timeZone
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  try {
    for (const content of scripts) await page.addScriptTag({ content });
    const presets = metrics.cases.map(({ name, config }) => ({ name, config }));
    assert.equal(await page.evaluate(mountMenus, presets), antDesignReactReference.version);
    await page.locator('.sample-normal').last().waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().map(animation => animation.finished));
    });

    const cases = [];
    for (const sample of metrics.cases) cases.push(await measurePreset(page, sample));
    assert.deepEqual(errors, []);
    return cases;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-menu-icon-width.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, locale, browser: browser.version(), repeat: 2 };
  const { fontFamily } = cases[0];
  const items = {};
  for (const sample of cases) {
    assert.equal(sample.fontFamily, fontFamily);
    const { widthWithoutIcon, archivedIconWidth } = sample;
    items[sample.name] = { widthWithoutIcon, archivedIconWidth };
  }

  writeFileSync(output, JSON.stringify({ reference, fontFamily, items }, null, 2) + '\n');
}
finally {
  await browser.close();
}
