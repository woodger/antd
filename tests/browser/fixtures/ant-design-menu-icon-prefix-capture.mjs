// Captures Menu, Dropdown, and the shared overflow glyph from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  dropdownIconItems, menuIconOverflowItems, menuIconProfiles, menuIconTheme, observeMenuIcons
} from '../menu/menu-icon-prefix-driver.ts';

const viewport = { width: 1180, height: 850 };

/** Uses public composition, including a real nested menu portal outside the ConfigProvider. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, theme, items, dropdownItems }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Button, ConfigProvider, Dropdown, Menu, Tabs } = antd;
    const prefixCls = profile.id === 'local' ? profile.menu : undefined;
    const dropdownPrefix = profile.id === 'local' ? profile.dropdown : undefined;
    const getPopupContainer = () => document.getElementById('menu-icon-portals');
    const tabItems = items.map(item => ({ ...item, children: 'Tab panel' }));

    /** Distinguishes one authored glyph from the other fields with the same label. */
    function mark(field, namespace) {
      return h('span', { className: `${namespace} own-mark`, 'data-menu-icon-mark': field }, '+');
    }

    /** Supplies a narrow Menu with the default indicator. */
    function overflow(name) {
      return h('section', { id: `menu-icons-${name}`, style: { width: 240 } },
        h(Menu, { prefixCls, mode: 'horizontal', items }));
    }

    /** Keeps the Menu branches and Dropdown trigger stable when only the provider value changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [request, setRequest] = useState('');
      const authoredMenu = (field, icon, rest = {}) => h(Menu, { prefixCls, mode: 'inline',
        items: [{ key: 'item', label: 'A command', itemIcon: mark(field, icon) }], ...rest });
      return h('main', { 'data-menu-icon-prefix-value': namespace },
        h('input', { id: 'menu-icon-prefix-value', 'aria-label': 'Menu icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'menu-icon-command' }, request),
        h('div', { id: 'menu-icon-portals' }),
        h(ConfigProvider, {
          theme, prefixCls: profile.root, direction: profile.direction, iconPrefixCls: namespace, getPopupContainer
        },
        overflow('horizontal'),
        h(ConfigProvider, { iconPrefixCls: 'anticon' }, overflow('reset')),
        h('section', { id: 'menu-icons-tabs', style: { width: 240 } }, h(Tabs, { items: tabItems })),
        authoredMenu('inline', namespace),
        authoredMenu('collapsed', namespace, { inlineCollapsed: true }),
        h(ConfigProvider, { iconPrefixCls: '' }, authoredMenu('inherited', namespace)),
        h(ConfigProvider, { iconPrefixCls: 'local' }, authoredMenu('local', 'local')),
        h(Menu, { prefixCls, mode: 'vertical', openKeys: ['branch'], items: [
          { key: 'branch', label: 'Permanent branch', children: [
            { key: 'leaf', label: 'Permanent leaf', itemIcon: mark('branch', namespace) }
          ] }
        ] }),
        h('section', { id: 'menu-icons-dropdown' }, h(Dropdown, {
          prefixCls: dropdownPrefix, trigger: ['click'], menu: {
            items: dropdownItems, triggerSubMenuAction: 'click', onClick: info => setRequest(info.key)
          }
        }, h(Button, { icon: h('span', {
          className: `${namespace} ${namespace}-down`, 'data-authored-down': true
        }, '+') }, 'Commands')))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: menuIconTheme, items: menuIconOverflowItems, dropdownItems: dropdownIconItems });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a fresh page for each namespace and rejects browser errors and warnings. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of menuIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeMenuIcons(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: menuIconProfiles };
  const directions = { ltr: cases.canonical, rtl: cases['provider-rtl'] };
  writeFileSync(output, JSON.stringify({ reference, directions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
