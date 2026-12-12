// Captures the stock Sider controls from the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSiderIcons, siderIconCases, siderIconFrameStyle, siderIconGridStyle, siderIconProfiles,
  siderIconTheme
} from '../layout/sider-icon-prefix-driver.ts';

const viewport = { width: 980, height: 560 };

/** Mounts separate Siders so each trigger can be measured and activated in place. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, cases, theme, grid, frame }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Layout } = antd;
    const prefixCls = profile.id === 'local-rtl' ? profile.sider : undefined;
    const resolvedTheme = profile.compact ? { ...theme, algorithm: antd.theme.compactAlgorithm } : theme;
    const custom = h('svg', { 'data-authored-sider-icon': '', width: 11, height: 11,
      viewBox: '0 0 11 11' }, h('circle', { cx: 5.5, cy: 5.5, r: 4 }));

    /** Updates the icon provider independently of the native text input and Sider state. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);

      return h('main', { id: 'sider-icon-fixture', 'data-sider-icon-namespace': namespace },
        h('input', { id: 'sider-icon-namespace', 'aria-label': 'Sider icon namespace',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'sider-icon-events' }, JSON.stringify(events)),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme: resolvedTheme },
        h('div', { style: grid }, cases.map(({ id, ...props }) =>
          h(Layout, { key: id, style: frame }, h(Layout.Sider, {
            ...props, prefixCls, id: `sider-icon-${id}`, collapsible: true,
            trigger: id === 'authored' ? custom : undefined,
            onCollapse: (collapsed, type) => setEvents(log => [...log, [id, collapsed, type]])
          }, id === 'normal' ? h('input', { id: 'sider-icon-draft', 'aria-label': 'Sidebar draft' }) : null)
          )))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, cases: siderIconCases, theme: siderIconTheme, grid: siderIconGridStyle,
    frame: siderIconFrameStyle });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs every profile in a separate document and CSS cache. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of siderIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeSiderIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: siderIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
