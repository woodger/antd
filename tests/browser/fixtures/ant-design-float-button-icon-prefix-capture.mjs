// Measures glyph sizing, focus, and BackTop in the published Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  floatIconPosition, floatIconProfiles, floatIconTheme, observeFloatIcons
} from '../float-button/float-button-icon-prefix-driver.ts';

const viewport = { width: 960, height: 600 };

/** Mounts real FloatButtons under a provider whose owner can rename the icon namespace. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, style, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState, useCallback } = React;
    const { ConfigProvider, FloatButton } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;
    const props = { prefixCls, style };

    /** Keeps the scroll target and user controls mounted through every provider update. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);
      const scroller = useRef(null);
      const target = useCallback(() => scroller.current, []);

      /** Logs the public callbacks the owner observes. */
      function record(event) {
        setEvents(events => [...events, event]);
      }

      const icon = h('span', { 'data-float-authored': true, className: namespace }, '+');
      return h('main', { 'data-float-icon-namespace': namespace },
        h('input', { 'aria-label': 'Float icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'float-icon-events' }, JSON.stringify(events)),
        h('div', { id: 'float-icon-scroll', ref: scroller, style: { height: 100, overflow: 'auto' } },
          h('div', { style: { height: 600 } }, 'Scroll target')),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(FloatButton, { ...props, 'aria-label': 'Floating button' }),
        h(FloatButton, { ...props, 'aria-label': 'Authored icon', icon }),
        h(FloatButton, { ...props, 'aria-label': 'Icon with text', icon, shape: 'square', content: 'Go' }),
        h(FloatButton.Group, { ...props, 'aria-label': 'Floating actions', trigger: 'click',
          placement: 'bottom', onOpenChange: open => record(`open:${open}`) },
        h(FloatButton, { 'aria-label': 'Grouped action' })),
        h(FloatButton.BackTop, { ...props, 'aria-label': 'Scroll to top', target, visibilityHeight: 60,
          showProgress: true, duration: 0, onClick: () => record('back') }),
        h(ConfigProvider, { iconPrefixCls: 'anticon' },
          h(FloatButton, { ...props, 'aria-label': 'Default icon prefix' }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, style: floatIconPosition, theme: floatIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a clean page for each scope so React CSS caches cannot carry over between profiles. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of floatIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeFloatIcons(page, profile.root);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: floatIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, result: cases.canonical }, null, 2) + '\n');
}
finally {
  await browser.close();
}
