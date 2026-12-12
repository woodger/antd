// Captures a half-rated Rate and authored, themed, and reset stars in Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeRateIcons, rateIconProfiles, rateIconTheme } from '../rate/rate-icon-prefix-driver.ts';

const viewport = { width: 880, height: 560 };

/** Mounts a real Rate owner whose icon namespace can change independently of the value. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Rate } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;
    const character = h('span', { className: 'authored-mark', 'data-rate-authored': true }, '+');

    /** Keeps the same controls mounted when the provider value changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);

      /** Records the native keyboard and value callbacks in the order they are delivered. */
      function record(event) {
        setEvents(events => [...events, event]);
      }

      return h('main', { 'data-rate-icon-namespace': namespace },
        h('input', { 'aria-label': 'Rate icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'rate-icon-events' }, JSON.stringify(events)),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: '' },
          h('section', { id: 'rate-icon-half' }, h(Rate, {
            prefixCls, 'aria-label': 'Half rating', defaultValue: 1.5, count: 3, allowHalf: true,
            onChange: value => record(`change:${value}`),
            onKeyDown: event => record(`key:${event.defaultPrevented}`)
          })),
          h('section', { id: 'rate-icon-large' }, h(Rate, {
            prefixCls, 'aria-label': 'Large rating', size: 'large', count: 1, disabled: true
          })),
          h('section', { id: 'rate-icon-authored' }, h(Rate, {
            prefixCls, 'aria-label': 'Authored mark', count: 1, character
          }))),
        h(ConfigProvider, { iconPrefixCls: 'anticon' },
          h('section', { id: 'rate-icon-reset' }, h(Rate, {
            prefixCls, 'aria-label': 'Default star prefix', count: 1, size: 'small'
          })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: rateIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads each configuration in its own document so the React stylesheet cache is fresh. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of rateIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      const list = page.locator('#rate-icon-half ul');
      const rootAttributes = await list.evaluate(node => ({
        role: node.getAttribute('role'), label: node.getAttribute('aria-label')
      }));
      const result = await observeRateIcons(page, profile);
      cases[profile.id] = { rootAttributes, result };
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
  for (const sample of Object.values(cases)) assert.deepEqual(sample, cases.canonical);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: rateIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, ...cases.canonical }, null, 2) + '\n');
}
finally {
  await browser.close();
}
