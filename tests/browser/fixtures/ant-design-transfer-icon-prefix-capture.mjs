// Measures Transfer glyphs and native-equivalent paint against the pinned React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTransferIcons, readTransferIcons, transferIconLocale, transferIconProfiles,
  transferIconRecords, transferIconTheme
} from '../transfer/transfer-icon-prefix-driver.ts';

const viewport = { width: 1180, height: 860 };

/** Mounts the same selection, removal, and authored-button scenarios as the package fixture. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, records, locale, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Button, ConfigProvider, Transfer } = antd;
    const prefixCls = profile.id === 'local' ? profile.prefix : undefined;
    const defaults = { dataSource: records, render: item => item.title, locale };

    /** Associates a stable selector with one public Transfer configuration. */
    function field(name, props) {
      return h('section', { id: `transfer-icons-${name}` }, h(Transfer, { ...defaults,
        prefixCls: name === 'outside' ? undefined : prefixCls, ...props }));
    }

    /** Records only moves and removals while retaining both controlled target lists. */
    function Fixture() {
      const [iconPrefix, rename] = useState('glyph');
      const [targets, setTargets] = useState(['t']);
      const [oneway, setOneWay] = useState(['t', 'z']);
      const [requests, record] = useState([]);
      const menu = h('span', { 'data-own-icon': 'menu', className: 'own-menu' }, '+');
      const mark = h('span', { 'data-own-icon': 'action', className: `${iconPrefix} own-action` }, '+');
      const action = h(Button, { size: 'small', type: 'primary', icon: mark }, 'Authored action');

      /** Accepts the update and records the requested target and moved keys in order. */
      function accept(set) {
        return (keys, direction, movedKeys) => {
          set(keys);
          const request = JSON.stringify([direction, movedKeys, keys]);
          record(previous => [...previous, request]);
        };
      }

      return h('main', { 'data-transfer-icon-prefix-value': iconPrefix },
        h('input', { id: 'transfer-icon-prefix-value', 'aria-label': 'Transfer icon prefix',
          defaultValue: 'glyph', onInput: event => rename(event.currentTarget.value) }),
        h('output', { id: 'transfer-icon-requests' }, requests.join('|')),
        h(ConfigProvider, { theme }, field('outside'),
          h(ConfigProvider, { prefixCls: profile.rootPrefix, direction: profile.direction, iconPrefixCls: iconPrefix },
            field('main', { showSearch: true, targetKeys: targets, onChange: accept(setTargets),
              actions: ['Move records', 'Return records'] }),
            field('oneway', { oneWay: true, targetKeys: oneway, onChange: accept(setOneWay) }),
            h(ConfigProvider, { iconPrefixCls: '' }, field('inherit')),
            h(ConfigProvider, { iconPrefixCls: 'local' }, field('local')),
            h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset')),
            field('authored', { selectedKeys: ['a'], selectionsIcon: menu, actions: [action] }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, records: transferIconRecords, locale: transferIconLocale, theme: transferIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Records unstyled sizes before applying the source icon token and native button font through CSS. */
async function adaptNativeControlPaint(page, { prefix, rootPrefix }) {
  const root = page.locator('#transfer-icons-main');
  const normal = await readTransferIcons(root, prefix, rootPrefix);
  const oneway = await readTransferIcons(page.locator('#transfer-icons-oneway'), prefix, rootPrefix);
  const menuWidth = normal.find(icon => icon.part === 'menu').width;
  const removeWidth = oneway.find(icon => icon.part === 'remove').width;
  const iconWidth = normal.find(icon => icon.part === 'action').width;
  await page.addStyleTag({ content: `main .${prefix}-list-header .${rootPrefix}-dropdown-trigger {
    font-size: ${iconWidth};
  }
  #transfer-icons-oneway .${prefix}-list-content-item-remove {
    font: inherit;
  }` });
  return { menuWidth, removeWidth };
}

/** Repeats the frozen scenarios without accepting page warnings or errors. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of transferIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      const rawSizes = await adaptNativeControlPaint(page, profile);
      cases[profile.id] = { rawSizes, observation: await observeTransferIcons(page, profile) };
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: transferIconProfiles };
  const directions = { ltr: cases.canonical, rtl: cases['provider-rtl'] };
  writeFileSync(output, JSON.stringify({ reference, directions }, null, 2) + '\n');
}
finally {
  await browser.close();
}
