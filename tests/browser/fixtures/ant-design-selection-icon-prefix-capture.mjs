// Records icon namespaces from Ant Design's published release without changing its styles.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import {
  iconPrefixProfiles, observeSelectionIcons, selectionIconHierarchy, selectionIconOptions
} from '../config-provider/selection-icon-prefix-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1040, height: 820 };

/** Identifies the exact archives and scripts used to render the examples. */
function digest(data) {
  return createHash('sha256').update(data).digest('hex');
}

/** Verifies the published archive and executable bytes separately. */
function readScript({ name, member, sha256, scriptSha256 }) {
  const filename = `.upstream/artifacts/${name}`;
  assert.equal(digest(readFileSync(filename)), sha256, name);
  const script = execFileSync('tar', ['-xOzf', filename, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(script), scriptSha256, member);
  return script.toString();
}

/** Renders the same field and provider hierarchy as the Svelte fixture. */
async function mount(page, scripts, { componentPrefix }) {
  await page.setContent('<main id="mount"></main><div id="selection-icon-portal" data-selection-icon-field></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ options, hierarchy, componentPrefix }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Select, AutoComplete, TreeSelect, Cascader } = antd;

    /** Gives each field an independent public observation boundary. */
    function field(id, Type, props) {
      return h('section', { id, 'data-selection-icon-field': true,
        style: { width: 270, marginBottom: 7 } }, h(Type, { style: { width: 260 }, ...props }));
    }

    /** Keeps the popup in an element outside the provider's DOM subtree. */
    function popupContainer() {
      return document.getElementById('selection-icon-portal');
    }

    /** Changes just the outer icon namespace while the editor and popup remain mounted. */
    function Fixture() {
      const [iconPrefix, setIconPrefix] = useState('glyph');
      return h(React.Fragment, null, field('outside', Select, { loading: true, options }),
        h('button', { id: 'selection-icon-rename', type: 'button', onClick: () => setIconPrefix('moved') },
          'Rename icons'),
        h(ConfigProvider, { prefixCls: componentPrefix, iconPrefixCls: iconPrefix,
          theme: { token: { motion: false } }, getPopupContainer: popupContainer },
        field('select', Select, { mode: 'multiple', allowClear: true, defaultValue: ['alpha'], options }),
        field('loading', Select, { loading: true, defaultValue: 'alpha', options }),
        field('auto', AutoComplete, { loading: true, defaultValue: 'Alpha', allowClear: true, options }),
        field('tree', TreeSelect, { multiple: true, loading: true, allowClear: true,
          defaultValue: ['leaf'], treeData: hierarchy }),
        field('cascade', Cascader, { multiple: true, loading: true, allowClear: true,
          defaultValue: [['alpha', 'leaf']], options: hierarchy }),
        field('panel', Cascader.Panel, { options: hierarchy }),
        field('authored', Select, { options,
          suffixIcon: h('span', { className: 'authored-icon', 'aria-hidden': true }, '+') }),
        h(ConfigProvider, { iconPrefixCls: '' }, field('inherit', Select, { loading: true, options })),
        h(ConfigProvider, { iconPrefixCls: 'local' }, field('override', Select, { loading: true, options })),
        h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset', Select, { loading: true, options }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { options: selectionIconOptions, hierarchy: selectionIconHierarchy, componentPrefix });
  assert.equal(actual, version);
}

/** Starts a fresh page for each combination of component and icon prefixes. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of iconPrefixProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeSelectionIcons(page, profile.componentPrefix);
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { version, revision, archives, dayjs: dayjsPin,
    viewport, locale, timeZone, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
