// Captures editable Tabs glyphs, spacing, and live edit requests from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTabsEditIcons, tabsEditIconItems, tabsEditIconProfiles, tabsEditIconTheme
} from '../tabs/tabs-edit-icon-prefix-driver.ts';

const viewport = { width: 1100, height: 740 };

/** Mounts editable Tabs with a separate More container and a nested default icon scope. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, items }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, Fragment, useState } = React;
    const { ConfigProvider, Tabs } = antd;
    const prefixCls = profile.id === 'local' ? profile.tabs : undefined;
    const getPopupContainer = () => document.getElementById('tabs-edit-icon-portals');

    /** Updates the provider value while keeping the active tab and the menu owner mounted. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [edits, setEdits] = useState([]);
      const [selection, setSelection] = useState([]);
      const label = h(Fragment, null,
        h('span', { className: namespace, 'data-tabs-authored-label': true }, '+'),
        h('span', null, 'First tab'));
      const closeIcon = h('span', { className: namespace, 'data-tabs-authored-close': true }, '×');
      const sourceItems = items.map(item => {
        if (item.key === 'first') return { ...item, label };
        if (item.key === 'custom') return { ...item, closeIcon };
        return item;
      });

      /** Records the add event or removal key without applying the edit to the item list. */
      function edit(target, action) {
        setEdits(current => [...current, [action, typeof target === 'string' ? target : target.type]]);
      }

      return h('main', { 'data-tabs-edit-prefix': namespace },
        h('input', { 'aria-label': 'Tabs icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'tabs-edit-icon-events' }, JSON.stringify(edits)),
        h('output', { id: 'tabs-edit-icon-selection' }, JSON.stringify(selection)),
        h('div', { id: 'tabs-edit-icon-portals' }),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme, getPopupContainer },
        h(ConfigProvider, { iconPrefixCls: '' },
          h('section', { style: { width: 360 } }, h(Tabs, {
            id: 'tabs-edit-icon-owner', type: 'editable-card', items: sourceItems,
            prefixCls, more: { trigger: ['click'] }, onEdit: edit,
            onTabClick: key => setSelection(current => [...current, ['click', key]]),
            onChange: key => setSelection(current => [...current, ['change', key]])
          }))),
        h(ConfigProvider, { iconPrefixCls: 'anticon' }, h(Tabs, {
          id: 'tabs-edit-icon-reset', type: 'editable-card',
          items: [{ key: 'reset', label: 'Reset icon prefix' }]
        }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: tabsEditIconTheme, items: tabsEditIconItems });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses an independent page for each combination of component and icon prefixes. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tabsEditIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTabsEditIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  assert.deepEqual(cases.local, cases.canonical);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: tabsEditIconProfiles };
  const directions = { ltr: cases.canonical, rtl: cases['provider-rtl'] };
  writeFileSync(output, JSON.stringify({ reference, directions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
